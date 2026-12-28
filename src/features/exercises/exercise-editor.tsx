import * as React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon } from '@/components/icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';

import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { equipmentChoices, kindChoices, musclesByRegion, regions, validateExercise } from './exercise-model';
import type { Exercise, ExerciseDraft } from './exercise-model';

export const labelChoice = (value: string) => value.replaceAll('_', ' ').replace(/^\w/, first => first.toUpperCase());
const emptyDraft: ExerciseDraft = { name: '', body_region: null, muscle: null, equipment: null, kind: null };
type ChoiceField = 'body_region' | 'muscle' | 'equipment' | 'kind';

export function ExerciseEditor({ initial, onSave, onCancel, embedded = false }: { initial?: Exercise; onSave: (draft: ExerciseDraft) => Promise<void>; onCancel: () => void; embedded?: boolean }) {
  const [draft, setDraft] = React.useState<ExerciseDraft>(() => initial ? { name: initial.name, body_region: initial.body_region, muscle: initial.muscle, equipment: initial.equipment, kind: initial.kind } : emptyDraft);
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = React.useState(false);
  const submitting = React.useRef(false);
  const [error, setError] = React.useState<string | null>(null);
  const choices: Record<ChoiceField, readonly string[]> = { body_region: regions, muscle: draft.body_region ? musclesByRegion[draft.body_region as keyof typeof musclesByRegion] ?? [] : [], equipment: equipmentChoices, kind: kindChoices };
  const titles: Record<ChoiceField, string> = { body_region: 'Body region', muscle: 'Specific muscle', equipment: 'Equipment', kind: 'Log by' };
  async function save() {
    if (submitting.current) return;
    setError(null);
    let valid: ExerciseDraft;
    try { valid = validateExercise(draft); } catch (problem) { setError(problem instanceof Error ? problem.message : 'Check the exercise details.'); return; }
    submitting.current = true;
    setBusy(true);
    try { await onSave(valid); } catch { setError('Could not save this exercise on this device. Your entries are still here; try again.'); } finally { submitting.current = false; setBusy(false); }
  }
  function select(field: ChoiceField, choice: string | null) {
    setDraft(value => ({ ...value, [field]: choice, ...(field === 'body_region' ? { muscle: null } : {}) }));

  }
  const modes: Record<string, [string, 'exercises' | 'profile' | 'timer' | 'goal']> = {
    weight_reps: ['Weight & reps', 'exercises'], bodyweight: ['Bodyweight', 'profile'],
    time: ['Time', 'timer'], distance: ['Distance', 'goal'],
  };
  function options(field: ChoiceField) {
    if (!choices[field].length) return null;
    return <View className="gap-1 border-t border-border/60 pt-4">
      <Text className="text-muted-foreground text-sm font-medium">{titles[field]}</Text>
      <View className="-mx-2 flex-row flex-wrap gap-y-1">
        {choices[field].map(choice => {
          const selected = draft[field] === choice;
          const mode = field === 'kind' ? modes[choice] : undefined;
          const label = mode?.[0] ?? labelChoice(choice);
          return <Pressable key={choice} accessibilityRole="button" accessibilityLabel={label}
            accessibilityState={{ selected }} disabled={busy} onPress={() => select(field, selected ? null : choice)}
            className="min-h-12 px-0.5 py-0.5 active:opacity-60"
            style={{width: mode ? '50%' : '33.333%'}}>
            <View className={selected
              ? 'flex-1 flex-row items-center gap-2 rounded-lg border border-primary-text bg-accent px-1.5'
              : 'flex-1 flex-row items-center gap-2 rounded-lg border border-transparent px-1.5'}>
              {mode && <Icon name={mode[1]} size={18} color={selected ? 'primary-text' : 'muted-foreground'} />}
              <Text className={selected ? 'text-primary-text shrink text-sm font-semibold' : 'shrink text-sm font-semibold'}>{label}</Text>
            </View>
          </Pressable>;
        })}
      </View>
    </View>;
  }
  return <View style={{flexShrink:1, minHeight:0}}>
    <ScrollView showsVerticalScrollIndicator={false} style={{flexShrink:1}} contentContainerStyle={{paddingHorizontal:20, paddingBottom:16, gap:16}}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" nestedScrollEnabled>
      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          <Text className="text-muted-foreground text-sm font-medium">Exercise name</Text>
          <Text className="text-muted-foreground text-xs">{draft.name ? Array.from(draft.name.trim()).length + ' / 80' : 'Required'}</Text>
        </View>
        <Input testID="exercise-name-input" accessibilityLabel="Exercise name" value={draft.name}
          onChangeText={name => setDraft(value => ({ ...value, name }))} editable={!busy} placeholder="e.g. Incline bench press"/>
      </View>
      {options('kind')}
      {options('body_region')}
      {options('muscle')}
      {options('equipment')}
    </ScrollView>
    <View className="border-border/60 gap-2 border-t px-5 pt-3" style={{paddingBottom:Math.max(16,insets.bottom)}}>
      {error && <Text accessibilityRole="alert" className="text-destructive text-sm">{error}</Text>}
      <Button testID="save-exercise" onPress={save} disabled={busy}><Text>{busy ? 'Saving…' : initial ? 'Save changes' : 'Add exercise'}</Text></Button>
      {!embedded && <Button variant="outline" onPress={onCancel} disabled={busy}><Text>Cancel</Text></Button>}
    </View>
  </View>;
}
