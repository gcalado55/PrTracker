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
  const [nameError, setNameError] = React.useState<string | null>(null);
  const nameInput = React.useRef<{ focus: () => void } | null>(null);
  const scroll = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [expanded, setExpanded] = React.useState({ body_region: !!initial?.body_region, muscle: !!initial?.muscle, equipment: !!initial?.equipment });
  const choices: Record<ChoiceField, readonly string[]> = { body_region: regions, muscle: draft.body_region ? musclesByRegion[draft.body_region as keyof typeof musclesByRegion] ?? [] : [], equipment: equipmentChoices, kind: kindChoices };
  const titles: Record<ChoiceField, string> = { body_region: 'Body region', muscle: 'Specific muscle', equipment: 'Equipment', kind: 'Log by' };
  async function save() {
    if (submitting.current) return;
    setError(null);
    setNameError(null);
    const length = Array.from(draft.name.trim()).length;
    if (length < 1 || length > 80) {
      setNameError(length < 1 ? 'Enter an exercise name.' : 'Use no more than 80 characters.');
      scroll.current?.scrollTo({ y: 0, animated: false });
      nameInput.current?.focus();
      return;
    }
    let valid: ExerciseDraft;
    try { valid = validateExercise(draft); } catch (problem) { setError(problem instanceof Error ? problem.message : 'Check the exercise details.'); return; }
    submitting.current = true;
    setBusy(true);
    try { await onSave(valid); } catch { setError('Could not save this exercise on this device. Your entries are still here; try again.'); } finally { submitting.current = false; setBusy(false); }
  }
  function select(field: ChoiceField, choice: string | null) {
    setDraft(value => ({ ...value, [field]: choice, ...(field === 'body_region' ? { muscle: null } : {}) }));
    if (field === 'body_region') setExpanded(previous => ({ ...previous, muscle: false }));
  }
  const modes: Record<string, [string, 'exercises' | 'profile' | 'timer' | 'goal']> = {
    weight_reps: ['Weight & reps', 'exercises'], bodyweight: ['Bodyweight', 'profile'],
    time: ['Time', 'timer'], distance: ['Distance', 'goal'],
  };
  function options(field: ChoiceField) {
    if (!choices[field].length) return null;
    const optional = field === 'body_region' || field === 'muscle' || field === 'equipment' ? field : null;
    const collapsed = optional !== null && !expanded[optional];
    return <View className="gap-1 border-t border-border/60 pt-4">
      {optional ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: !collapsed }}
        accessibilityLabel={`${titles[field]}, ${draft[field] ? labelChoice(draft[field]!) : 'optional'}`}
        onPress={() => setExpanded(previous => ({ ...previous, [optional]: !previous[optional] }))}
        className="min-h-12 flex-row items-center justify-between gap-2 active:opacity-70">
        <Text className="flex-1 text-base font-semibold">{titles[field]}</Text>
        <Text className="text-muted-foreground text-sm">{draft[field] ? labelChoice(draft[field]!) : 'Optional'}</Text>
        <Icon name="next" size={17} color="muted-foreground" style={{ transform: [{ rotate: collapsed ? '90deg' : '270deg' }] }} />
      </Pressable> : <Text className="text-base font-semibold">{titles[field]}</Text>}
      {!collapsed && <>
      <View className="-mx-1 flex-row flex-wrap gap-y-1">
        {choices[field].map(choice => {
          const selected = draft[field] === choice;
          const mode = field === 'kind' ? modes[choice] : undefined;
          const label = mode?.[0] ?? labelChoice(choice);
          return <Pressable key={choice} accessibilityRole="button" accessibilityLabel={label}
            accessibilityState={{ selected }} disabled={busy} onPress={() => select(field, selected ? null : choice)}
            className="min-h-12 px-1 py-0.5 active:opacity-60"
            style={{width: '50%'}}>
            <View className={selected
              ? 'flex-1 flex-row items-center gap-2 rounded-lg border border-primary-text bg-accent px-1.5'
              : 'flex-1 flex-row items-center gap-2 rounded-lg border border-border/60 px-1.5'}>
              {mode && <Icon name={selected ? 'done' : mode[1]} size={18} color={selected ? 'primary-text' : 'muted-foreground'} weight={selected ? 'bold' : 'regular'} />}
              <Text className={selected ? 'text-primary-text flex-1 text-sm font-semibold' : 'flex-1 text-sm font-semibold'}>{label}</Text>
              {selected && !mode && <Icon name="done" size={16} color="primary-text" weight="bold" />}
            </View>
          </Pressable>;
        })}
      </View>
      </>}
    </View>;
  }
  return <View style={{flexShrink:1, minHeight:0}}>
    <ScrollView ref={scroll} showsVerticalScrollIndicator={false} style={{flexShrink:1}} contentContainerStyle={{paddingHorizontal:20, paddingBottom:16, gap:16}}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" nestedScrollEnabled>
      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          <Text className="text-muted-foreground text-sm font-medium">Exercise name</Text>
          <Text className="text-muted-foreground text-xs">{draft.name ? Array.from(draft.name.trim()).length + ' / 80' : 'Required'}</Text>
        </View>
        <Input ref={(node: unknown) => { nameInput.current = node as { focus: () => void } | null; }} testID="exercise-name-input" accessibilityLabel="Exercise name" aria-invalid={!!nameError}
          className={nameError ? 'border-destructive' : undefined} value={draft.name}
          onChangeText={name => { setDraft(value => ({ ...value, name })); if (nameError) setNameError(null); }} editable={!busy} placeholder="e.g. Incline bench press"/>
        {nameError && <Text accessibilityRole="alert" className="text-destructive text-sm">{nameError}</Text>}
      </View>
      {options('kind')}
      {options('body_region')}
      {expanded.body_region && options('muscle')}
      {options('equipment')}
    </ScrollView>
    <View className="border-border/60 gap-2 border-t px-5 pt-3" style={{paddingBottom:Math.max(16,insets.bottom)}}>
      {error && <Text accessibilityRole="alert" className="text-destructive text-sm">{error}</Text>}
      <Button testID="save-exercise" onPress={save} disabled={busy}><Text>{busy ? 'Saving…' : initial ? 'Save changes' : 'Add exercise'}</Text></Button>
      {!embedded && <Button variant="outline" onPress={onCancel} disabled={busy}><Text>Cancel</Text></Button>}
    </View>
  </View>;
}
