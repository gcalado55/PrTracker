import * as React from 'react';
import { View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';

import { ExerciseActionError, type ExerciseInput } from './exercise-actions';
import {
  type Equipment,
  EQUIPMENT,
  type Exercise,
  type ExerciseKind,
  KINDS,
  labelOf,
  nameError,
  type Region,
  REGIONS,
  similarExercises,
} from './exercise-model';
import { ExerciseRow } from './exercise-row';

const WHOLE_REGION = 'any';
const EQUIPMENT_OPTIONS = EQUIPMENT.map((id) => ({ id, label: labelOf(id) }));
const KIND_HINT: Record<ExerciseKind, string> = {
  weight_reps: 'Logged as weight and reps, like a bench press.',
  bodyweight: 'Logged as reps, with added weight if you use any, like a pull-up.',
  time: 'Logged as time, like a plank.',
  distance: 'Logged as distance, with time if you want, like a run.',
};

type Props = {
  initial: Partial<ExerciseInput>;
  /** Why the type can't be changed, or null when it can. */
  kindLocked?: string | null;
  /** Existing exercises to suggest while a name is typed. Leave out when editing. */
  suggestFrom?: readonly Exercise[];
  onSuggestion?: (exercise: Exercise) => void;
  submitLabel: string;
  onSubmit: (input: ExerciseInput) => Promise<void>;
};

/** Name, body region, muscle, equipment and type of the user's own exercise. */
export function ExerciseForm({ initial, kindLocked = null, suggestFrom, onSuggestion, submitLabel, onSubmit }: Props) {
  const [name, setName] = React.useState(initial.name ?? '');
  const [region, setRegion] = React.useState<Region | null>(initial.region ?? null);
  const [muscle, setMuscle] = React.useState<string | null>(initial.muscle ?? null);
  const [equipment, setEquipment] = React.useState<Equipment | null>(initial.equipment ?? null);
  const [kind, setKind] = React.useState<ExerciseKind>(initial.kind ?? 'weight_reps');
  /** Errors show after the first try to save, then follow what's typed. */
  const [tried, setTried] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);

  const suggestions = suggestFrom ? similarExercises(suggestFrom, name) : [];
  const muscles = REGIONS.find((r) => r.id === region)?.muscles ?? [];
  const nameProblem = nameError(name);
  // Too long can be said while typing; "Enter a name" would only nag.
  const shownNameProblem = tried || name.trim() ? nameProblem : null;

  async function submit() {
    setTried(true);
    setFailure(null);
    if (nameProblem || !region || !equipment || saving) return;
    setSaving(true);
    try {
      await onSubmit({ name, region, muscle, equipment, kind });
    } catch (error) {
      setFailure(error instanceof ExerciseActionError ? error.message : 'Couldn’t save this exercise. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View className="gap-6">
      <Field label="Name" error={shownNameProblem} testID="exercise-name-error">
        <Input
          testID="exercise-name"
          className="h-12 sm:h-12"
          value={name}
          onChangeText={setName}
          placeholder="For example, Belt squat"
          accessibilityLabel="Name"
          autoCapitalize="sentences"
          returnKeyType="done"
        />
        {suggestions.length ? (
          <View testID="exercise-suggestions" className="pt-2">
            <Text className="text-muted-foreground pb-2 text-sm">Already in your library? Using the same one keeps your history together.</Text>
            {suggestions.map((e) => (
              <ExerciseRow key={e.id} exercise={e} note={e.isArchived ? 'Archived' : undefined} onPress={() => onSuggestion?.(e)} />
            ))}
          </View>
        ) : null}
      </Field>

      <Field label="Body region" error={tried && !region ? 'Choose a body region.' : null} testID="exercise-region-error">
        <ChoiceChips
          testID="form-region"
          label="Body region"
          options={REGIONS}
          value={region}
          onChange={(next) => {
            if (next !== region) setMuscle(null);
            setRegion(next);
          }}
        />
      </Field>

      {muscles.length ? (
        <Field label="Main muscle (optional)">
          <ChoiceChips
            testID="form-muscle"
            label="Main muscle"
            options={[{ id: WHOLE_REGION, label: 'Any' }, ...muscles.map((id) => ({ id: id as string, label: labelOf(id) }))]}
            value={muscle ?? WHOLE_REGION}
            onChange={(next) => setMuscle(next === WHOLE_REGION ? null : next)}
          />
        </Field>
      ) : null}

      <Field label="Equipment" error={tried && !equipment ? 'Choose the equipment.' : null} testID="exercise-equipment-error">
        <ChoiceChips testID="form-equipment" label="Equipment" options={EQUIPMENT_OPTIONS} value={equipment} onChange={setEquipment} />
      </Field>

      <Field label="Type">
        <ChoiceChips testID="form-kind" label="Type" options={KINDS} value={kind} onChange={setKind} disabled={!!kindLocked} />
        <Text testID="exercise-kind-hint" className="text-muted-foreground text-sm">{kindLocked ?? KIND_HINT[kind]}</Text>
      </Field>

      <View className="gap-2">
        {failure ? <Text testID="exercise-save-error" accessibilityLiveRegion="polite" className="text-destructive text-sm">{failure}</Text> : null}
        <Button testID="exercise-save" disabled={saving} onPress={() => { void submit(); }}>
          <Text>{submitLabel}</Text>
        </Button>
      </View>
    </View>
  );
}

function Field({ label, error, testID, children }: { label: string; error?: string | null; testID?: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium">{label}</Text>
      {children}
      {error ? <Text testID={testID} accessibilityLiveRegion="polite" className="text-destructive text-sm">{error}</Text> : null}
    </View>
  );
}
