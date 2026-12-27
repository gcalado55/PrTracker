import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { Keyboard, Platform, View } from 'react-native';

import { DayPicker } from '@/components/day-picker';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { formatDate } from '@/features/weight/format';
import type { WeightUnit } from '@/lib/units';

import { ExerciseActionError } from './exercise-actions';
import { type Exercise, type SetValues } from './exercise-model';
import { SetFields, useSetFields } from './set-fields';
import { setLabel } from './set-text';
import { useExerciseActions } from './use-exercises';

type Props = {
  exercise: Exercise;
  unit: WeightUnit;
  /** What the fields start with. Later changes don't touch what's typed. */
  start: SetValues;
};

/** Record sets for today or an earlier day. Values stay after saving, so the next set is one tap. */
export function RecordSets({ exercise, unit, start }: Props) {
  const { addSet } = useExerciseActions();
  const fields = useSetFields(exercise.kind, unit, start);
  /** null = today, also after midnight. */
  const [day, setDay] = React.useState<Date | null>(null);
  const [picking, setPicking] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [result, setResult] = React.useState<{ failed: boolean; message: string } | null>(null);
  const dayLabel = day ? formatDate(day) : 'Today';

  async function log() {
    if (saving) return;
    setResult(null);
    const values = fields.read();
    if (!values) return;
    setSaving(true);
    try {
      await addSet(exercise.id, day ?? new Date(), values);
      setResult({ failed: false, message: `Logged ${setLabel(exercise.kind, values, unit)}${day ? ` for ${dayLabel}` : ''}` });
      Keyboard.dismiss();
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      setResult({ failed: true, message: error instanceof ExerciseActionError ? error.message : 'Couldn’t save this set. Try again.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <View testID="record-sets" className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        <Text role="heading" aria-level={2} className="shrink text-base font-semibold">Log a set</Text>
        <Button testID="record-day" variant="secondary" size="sm" className="min-h-10" onPress={() => { Keyboard.dismiss(); setPicking(true); }} accessibilityLabel={`Date: ${dayLabel}`}>
          <Icon name="calendar" size={18} />
          <Text>{dayLabel}</Text>
        </Button>
      </View>
      <SetFields testID="record" kind={exercise.kind} unit={unit} isDumbbell={exercise.equipment === 'dumbbell'} fields={fields} onEdit={() => setResult(null)} />
      <Button testID="record-save" disabled={saving} accessibilityState={{ busy: saving, disabled: saving }} onPress={() => { void log(); }}>
        <Text>Log set</Text>
      </Button>
      {result ? (
        <Text testID="record-result" accessibilityLiveRegion="polite" className={result.failed ? 'text-destructive text-sm' : 'text-muted-foreground text-sm'}>{result.message}</Text>
      ) : null}
      <DayPicker
        open={picking}
        onOpenChange={setPicking}
        value={day ?? new Date()}
        onChange={(next) => {
          setDay(next.toDateString() === new Date().toDateString() ? null : next);
          setResult(null);
        }}
      />
    </View>
  );
}
