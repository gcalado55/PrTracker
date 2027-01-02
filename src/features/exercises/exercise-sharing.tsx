import * as React from 'react';
import * as Clipboard from 'expo-clipboard';
import { Pressable, ScrollView, View } from 'react-native';
import { GlassCard } from '@/components/glass/glass-card';
import { Icon } from '@/components/icon';
import { CardContent } from '@/components/ui/card';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { decodeExerciseCode, encodeExerciseCode } from './exercise-code';
import { labelChoice } from './exercise-editor';
import type { ExerciseDraft } from './exercise-model';

export function ExerciseShare({ exercise }: { exercise: ExerciseDraft }) {
  const [open, setOpen] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const code = React.useMemo(() => { try { return encodeExerciseCode(exercise); } catch { return null; } }, [exercise]);
  return <AlertDialog open={open} onOpenChange={value => { setOpen(value); if (!value) setMessage(''); }}>
    <AlertDialogTrigger asChild><Pressable accessibilityRole="button" accessibilityLabel="Share exercise code" disabled={!code} className="size-12 items-center justify-center rounded-full active:bg-foreground/10"><Icon name="share" size={21}/></Pressable></AlertDialogTrigger>
    <AlertDialogContent className="w-full border-0 bg-transparent p-0 shadow-none" style={{ maxWidth: 440, maxHeight: '85%' }}>
      <View className="bg-background overflow-hidden rounded-xl"><GlassCard><CardContent className="gap-3">
        <AlertDialogTitle>Share exercise</AlertDialogTitle>
        <AlertDialogDescription>This readable code contains the definition only, without history or statistics.</AlertDialogDescription>
        <ScrollView style={{ maxHeight: 240 }}><Text selectable accessibilityLabel="Exercise sharing code">{code}</Text></ScrollView>
        <Button onPress={async () => { if (!code) return; try { const copied = await Clipboard.setStringAsync(code); setMessage(copied ? 'Code copied.' : 'Could not copy. Select the code to copy it manually.'); } catch { setMessage('Could not copy. Select the code to copy it manually.'); } }}><Text>Copy code</Text></Button>
        {!!message && <Text accessibilityLiveRegion="polite" className="text-muted-foreground text-sm">{message}</Text>}
        <Button variant="outline" onPress={() => setOpen(false)}><Text>Close</Text></Button>
      </CardContent></GlassCard></View>
    </AlertDialogContent>
  </AlertDialog>;
}

export function ExerciseImport({ create }: { create: (draft: ExerciseDraft) => Promise<void> }) {
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState('');
  const [preview, setPreview] = React.useState<ExerciseDraft | null>(null);
  const [message, setMessage] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const submitting = React.useRef(false);
  function cancel() { if (busy) return; setPreview(null); setCode(''); setMessage(''); setOpen(false); }
  return <AlertDialog open={open} onOpenChange={value => { if (value) setOpen(true); else cancel(); }}>
    <AlertDialogTrigger asChild><Pressable accessibilityRole="button" accessibilityLabel="Import exercise code" className="size-12 items-center justify-center rounded-full active:bg-foreground/10"><Icon name="import" size={21}/></Pressable></AlertDialogTrigger>
    <AlertDialogContent className="w-full border-0 bg-transparent p-0 shadow-none" style={{ maxWidth: 440, maxHeight: '85%' }}>
      <View className="bg-background overflow-hidden rounded-xl"><GlassCard><CardContent className="gap-3">
        <AlertDialogTitle>Import exercise</AlertDialogTitle>
        <AlertDialogDescription>Paste a code and preview it before creating a new copy on this device.</AlertDialogDescription>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 12 }}>
          <Input accessibilityLabel="Exercise code" multiline value={code} editable={!busy} onChangeText={value => { setCode(value); setPreview(null); setMessage(''); }} placeholder="Paste exercise code" style={{ minHeight: 80, textAlignVertical: 'top' }} />
          <Button variant="outline" disabled={busy} onPress={() => { try { setPreview(decodeExerciseCode(code.trim())); setMessage(''); } catch { setPreview(null); setMessage('This code is invalid or unsupported.'); } }}><Text>Preview definition</Text></Button>
          {preview && <View className="gap-2"><Text className="font-semibold">{preview.name}</Text>
            {[preview.body_region, preview.muscle, preview.equipment, preview.kind].filter((value): value is string => !!value).map((value, index) => <Text key={index}>{labelChoice(value)}</Text>)}
            <Button disabled={busy} onPress={async () => {
              if (submitting.current) return; submitting.current = true; setBusy(true); setMessage('');
              try { await create(preview); setPreview(null); setCode(''); setMessage('Exercise imported.'); }
              catch { setMessage('Could not import this exercise. Your code is still here; try again.'); }
              finally { submitting.current = false; setBusy(false); }
            }}><Text>{busy ? 'Importing…' : 'Confirm import'}</Text></Button>
          </View>}
          {!!message && <Text accessibilityRole="alert">{message}</Text>}
        </ScrollView>
        <Button variant="outline" disabled={busy} onPress={cancel}><Text>Close</Text></Button>
      </CardContent></GlassCard></View>
    </AlertDialogContent>
  </AlertDialog>;
}
