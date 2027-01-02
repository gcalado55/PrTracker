import * as React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Icon } from '@/components/icon';
import { Input } from '@/components/ui/input';

import { GlassCard } from '@/components/glass/glass-card';
import { EditorSurface, MotionSection } from './exercise-motion';
import { MuscleMap } from './muscle-map';
import { ExerciseHistory } from './exercise-history';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

import { Text } from '@/components/ui/text';
import type { Exercise } from './exercise-model';
import { labelChoice } from './exercise-editor';
import { ExerciseShare } from './exercise-sharing';

export function ExerciseDetails({ owner, rows, onSelect, exercise, onBack, onEdit, onArchive, onRestore }: { owner: string | null; rows: Exercise[]; onSelect: (id: string) => void; exercise: Exercise; onBack: () => void; onEdit?: () => void; onArchive?: () => Promise<void>; onRestore?: () => Promise<void> }) {
  const [confirm, setConfirm] = React.useState<'archive' | 'restore' | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const locked = React.useRef(false);
  const fields = [
    [exercise.muscle ? 'Muscle' : 'Region', exercise.muscle || exercise.body_region],
    ['Equipment', exercise.equipment],
    ['Tracking', exercise.kind],
  ] as const;
  async function perform(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(null);
    try { await action(); setConfirm(null); } catch { setError('Could not update this exercise on this device. Please try again.'); } finally { locked.current = false; setBusy(false); }
  }
  const key = JSON.stringify(['exercise-preferences', owner, exercise.id]);
  const [prefs, setPrefs] = React.useState({ favorite: false, rest: '', progression: '', goal: '', steps: '', notes: '' });
  const [ready, setReady] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState(prefs);
  React.useEffect(() => {
    let live = true;
    AsyncStorage.getItem(key).then(raw => {
      if (!live) return;
      if (raw) setPrefs(prev => ({...prev, ...JSON.parse(raw)}));
      setReady(true);
    }).catch(() => { if (live) setError('Could not load local preferences.'); });
    return () => { live = false; };
  }, [key]);
  const save = (next: typeof prefs, close = true) => perform(async () => {
    await AsyncStorage.setItem(key, JSON.stringify(next));
    setPrefs(next);
    if (close) setOpen(false);
  });
  const similar = rows.filter(row => row.id !== exercise.id && !row.archived_at &&
    (exercise.muscle ? row.muscle === exercise.muscle : exercise.body_region && row.body_region === exercise.body_region)).slice(0, 5);
  const invalid = !!draft.rest && !/^[1-9]\d{0,3}$/.test(draft.rest);
  const steps = prefs.steps.split('\n').filter(line => line.trim());
  const fieldsToEdit = [
    ['rest', 'Rest time in seconds (1-9999)'],
    ['progression', 'Progression strategy'],
    ['goal', 'Goal'],
    ['steps', 'How to (one step per line)'],
    ['notes', 'Notes'],
  ] as const;
  function closePreferences() {
    if (busy) return;
    setOpen(false);
    setError(null);
  }
  return <>
    <View className="flex-row items-center">
      <Pressable accessibilityLabel="Back to exercises" accessibilityRole="button" className="size-12 items-center justify-center rounded-full active:bg-foreground/10" onPress={onBack}><Icon name="back"/></Pressable>
      <View className="flex-1"/>
      {onEdit && !exercise.archived_at && <Pressable accessibilityLabel="Edit exercise" accessibilityRole="button" className="min-h-12 flex-row items-center justify-center gap-1 rounded-full px-3 active:bg-foreground/10" onPress={onEdit}><Icon name="edit" size={19}/><Text className="font-semibold">Edit</Text></Pressable>}
      <ExerciseShare exercise={exercise} />
      <Pressable accessibilityLabel={prefs.favorite?'Remove from favorites':'Favorite exercise'} accessibilityState={{selected:prefs.favorite}} accessibilityRole="button" disabled={!ready || busy} className="size-12 items-center justify-center rounded-full active:bg-foreground/10" onPress={() => void save({...prefs,favorite:!prefs.favorite},false)}><Icon name="favorite" size={22} weight={prefs.favorite ? 'fill':'regular'} color={prefs.favorite ? 'primary-text':'foreground'}/></Pressable>
    </View>
    {(exercise.muscle || exercise.body_region) && <MuscleMap preview rows={[]} muscle={exercise.muscle} region={exercise.muscle ? null : exercise.body_region} onRegion={() => {}} onMuscle={() => {}}/>}
    <MotionSection>
      <View className="flex-row flex-wrap gap-y-3">
        {fields.map(([label,value]) => value && <View key={label} className="w-1/3 gap-1 pr-2"><Text className="text-muted-foreground text-xs">{label}</Text><Text className="font-semibold">{value === 'weight_reps' ? 'Weight & reps' : labelChoice(value)}</Text></View>)}
      </View>
      {exercise.origin === 'personal' && <Text className="text-muted-foreground text-sm">Personal exercise</Text>}
      {error && !confirm && !open && <Text accessibilityRole="alert" className="text-destructive">{error}</Text>}
    </MotionSection>
    <MotionSection>
      <View className="flex-row items-center justify-between">
        <Text className="text-lg font-semibold">My training</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit training preferences" disabled={!ready || busy}
          className="min-h-12 min-w-12 flex-row items-center justify-end gap-2 rounded-lg px-2 active:bg-foreground/10"
          onPress={() => { setError(null); setDraft(prefs); setOpen(true); }}>
          <Icon name="edit" size={17} color="muted-foreground"/>
          <Text className="text-sm font-semibold">Edit training</Text>
        </Pressable>
      </View>
      {!prefs.rest && !prefs.progression && !prefs.goal && !steps.length && !prefs.notes &&
        <Text className="text-muted-foreground text-sm">Add a goal, technique steps or notes.</Text>}
      {!!prefs.rest && <View className="flex-row items-center gap-2">
        <Icon name="timer" size={17} color="muted-foreground"/>
        <Text>Rest {prefs.rest} s</Text>
      </View>}
      {!!prefs.progression && <View className="gap-1"><Text className="text-muted-foreground text-sm">Progression</Text><Text>{prefs.progression}</Text></View>}
      {!!prefs.goal && <View className="gap-1"><Text className="text-muted-foreground text-sm">Goal</Text><Text>{prefs.goal}</Text></View>}
      {!!prefs.notes && <View className="gap-1"><Text className="text-muted-foreground text-sm">Notes</Text><Text>{prefs.notes}</Text></View>}
    </MotionSection>
    {!!steps.length && <MotionSection>
      <Text className="text-lg font-semibold">How to</Text>
      {steps.map((line,index) => <View key={index} className="flex-row gap-3 py-1">
        <Text className="text-primary-text font-semibold">{index + 1}</Text>
        <Text className="flex-1">{line}</Text>
      </View>)}
    </MotionSection>}
    <ExerciseHistory id={exercise.id} owner={owner}/>
    {open && <AlertDialog open onOpenChange={value => { if (!value) closePreferences(); }}>
      <AlertDialogContent overlayClassName="justify-end p-0 bg-black/65"
        className="w-full gap-0 border-0 bg-transparent p-0 shadow-none animate-none"
        style={{maxHeight:'92%', maxWidth:480, width:'100%'}}>
        <EditorSurface creating={false}>
          <GlassCard pointerEvents="none" className="gap-0 py-0" style={{position:'absolute',top:0,bottom:0,right:0,left:0}}/>
          <View className="px-5 pb-4 pt-3">
            <View className="flex-row items-center justify-between">
              <AlertDialogTitle>My training</AlertDialogTitle>
              <Pressable accessibilityRole="button" accessibilityLabel="Close training preferences" disabled={busy}
                className="size-12 items-center justify-center active:opacity-60" onPress={closePreferences}>
                <Icon name="close" size={20}/>
              </Pressable>
            </View>
            <AlertDialogDescription>{exercise.name} &middot; Saved on this device</AlertDialogDescription>
          </View>
          <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:20,gap:16,paddingBottom:16}}>
            {fieldsToEdit.map(([id,title]) => <View key={id} className="gap-2">
              <Text className="text-sm font-semibold">{title}</Text>
              <Input accessibilityLabel={title} editable={!busy} keyboardType={id === 'rest' ? 'number-pad' : 'default'}
                multiline={id === 'steps' || id === 'notes'} className={id === 'steps' || id === 'notes' ? 'min-h-24 py-3' : ''}
                value={draft[id]} onChangeText={value => setDraft(prev => ({...prev,[id]:value}))}/>
              {id === 'rest' && invalid && <Text accessibilityRole="alert" className="text-destructive">Enter a whole number from 1 to 9999.</Text>}
            </View>)}
          </ScrollView>
          <View className="gap-2 border-t border-border/60 px-5 pb-6 pt-3">
            {error && <Text accessibilityRole="alert" className="text-destructive">{error}</Text>}
            <Button disabled={busy || invalid} onPress={() => void save(draft)}><Text>{busy ? 'Saving...' : 'Save changes'}</Text></Button>
          </View>
        </EditorSurface>
      </AlertDialogContent>
    </AlertDialog>}
    {!!similar.length && <MotionSection>
      <Text className="text-lg font-semibold">Similar exercises</Text>
      {similar.map(row => <Pressable key={row.id} accessibilityRole="button" onPress={() => onSelect(row.id)} className="min-h-12 flex-row items-center justify-between gap-2 border-b border-border/60 active:bg-foreground/5">
        <Text className="flex-1">{row.name}</Text><Icon name="next" size={18} color="muted-foreground"/>
      </Pressable>)}
    </MotionSection>}
      {exercise.origin === 'personal' && onArchive && !exercise.archived_at ? <Button variant="ghost" className="self-start" onPress={() => { setError(null); setConfirm('archive'); }}><Text>Archive exercise</Text></Button> : null}
      {exercise.origin === 'personal' && onRestore && exercise.archived_at ? <Button className="self-start" onPress={() => { setError(null); setConfirm('restore'); }} disabled={busy}><Text>Restore exercise</Text></Button> : null}

    {confirm ? <AlertDialog open onOpenChange={value => { if (!busy && !value) setConfirm(null); }}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>{confirm === 'archive' ? 'Archive this exercise?' : 'Restore this exercise?'}</AlertDialogTitle><AlertDialogDescription>{confirm === 'archive' ? 'It will be hidden from the active list. Existing workout references will remain available.' : 'It will return to your active exercise library.'}</AlertDialogDescription></AlertDialogHeader>
      {error ? <Text accessibilityRole="alert" className="text-destructive">{error}</Text> : null}
      <AlertDialogFooter><AlertDialogCancel disabled={busy}><Text>Cancel</Text></AlertDialogCancel><Button variant={confirm === 'archive' ? 'destructive' : 'default'} disabled={busy} onPress={() => { const action = confirm === 'archive' ? onArchive : onRestore; if (action) void perform(action); }}><Text>{busy ? 'Saving…' : confirm === 'archive' ? 'Archive' : 'Restore'}</Text></Button></AlertDialogFooter>
    </AlertDialogContent></AlertDialog> : null}
  </>;
}
