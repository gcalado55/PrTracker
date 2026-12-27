import * as React from 'react';
import { View } from 'react-native';

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { formatDate } from '@/features/weight/format';
import type { WeightUnit } from '@/lib/units';

import { ExerciseActionError } from './exercise-actions';
import type { Exercise, RecordedSet } from './exercise-model';
import { SetFields, useSetFields } from './set-fields';
import { setLabel } from './set-text';
import { useExerciseActions } from './use-exercises';

type Props = { exercise: Exercise; set: RecordedSet | null; unit: WeightUnit; onClose: () => void };

/** Correct a recorded set, or delete it after confirming. Its day stays the same. */
export function SetDialog({ exercise, set, unit, onClose }: Props) {
  return (
    <AlertDialog open={!!set} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="w-[340px] max-w-full">
        {/* Mounted per set, so the fields start from it every time. */}
        {set ? <SetForm key={set.id} exercise={exercise} set={set} unit={unit} onClose={onClose} /> : null}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function SetForm({ exercise, set, unit, onClose }: Props & { set: RecordedSet }) {
  const { updateSet, deleteSet } = useExerciseActions();
  const fields = useSetFields(exercise.kind, unit, set);
  const [confirming, setConfirming] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);

  async function run(action: () => Promise<void>, failed: string) {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await action();
      onClose();
    } catch (error) {
      setFailure(error instanceof ExerciseActionError ? error.message : failed);
      setBusy(false);
    }
  }

  function save() {
    const values = fields.read();
    if (values) void run(() => updateSet(set.id, values), 'Couldn’t save this set. Try again.');
  }

  const error = failure ? <Text testID="set-failure" accessibilityLiveRegion="polite" className="text-destructive text-sm">{failure}</Text> : null;

  if (confirming) {
    return (
      <>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this set?</AlertDialogTitle>
          <AlertDialogDescription>{`${setLabel(exercise.kind, set, unit)} · ${formatDate(set.startedAt)}`}</AlertDialogDescription>
        </AlertDialogHeader>
        {error}
        <AlertDialogFooter>
          <Button testID="set-delete-cancel" variant="outline" disabled={busy} onPress={() => { setFailure(null); setConfirming(false); }}>
            <Text>Cancel</Text>
          </Button>
          <Button testID="set-delete-confirm" variant="destructive" disabled={busy} onPress={() => { void run(() => deleteSet(set.id), 'Couldn’t delete this set. Try again.'); }}>
            <Text>Delete</Text>
          </Button>
        </AlertDialogFooter>
      </>
    );
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Edit set</AlertDialogTitle>
        <AlertDialogDescription>{`${exercise.name} · ${formatDate(set.startedAt)}`}</AlertDialogDescription>
      </AlertDialogHeader>
      <SetFields testID="edit" kind={exercise.kind} unit={unit} isDumbbell={exercise.equipment === 'dumbbell'} fields={fields} onEdit={() => setFailure(null)} />
      {error}
      <View className="gap-2">
        {/* Side by side, so the tallest form still fits above the keyboard. */}
        <View className="flex-row gap-2">
          <Button testID="set-cancel" variant="outline" disabled={busy} onPress={onClose} className="flex-1">
            <Text>Cancel</Text>
          </Button>
          <Button testID="set-save" disabled={busy} onPress={save} className="flex-1">
            <Text>Save</Text>
          </Button>
        </View>
        <Button testID="set-delete" variant="ghost" disabled={busy} onPress={() => { setFailure(null); setConfirming(true); }}>
          <Text className="text-destructive">Delete set</Text>
        </Button>
      </View>
    </>
  );
}
