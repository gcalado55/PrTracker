import * as React from 'react';
import { View } from 'react-native';

import {
  AlertDialog, AlertDialogCancel, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { editableVolume, GOAL_ML, limitsLabel, parseEditedVolume, SUGGESTED_GOAL, type VolumeUnit, volumeLabel } from '@/lib/volume';

import { FormDialogContent } from '@/components/form-dialog-content';
import { FIELD_MAX_SCALE } from '@/components/use-large-text';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goalMl: number | null;
  unit: VolumeUnit;
  onSave: (ml: number | null) => Promise<void>;
};

/** Set, change or remove the daily goal. */
export function WaterGoalDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <FormDialogContent>
        {open ? <GoalForm {...rest} onDone={() => onOpenChange(false)} /> : null}
      </FormDialogContent>
    </AlertDialog>
  );
}

function GoalForm({ goalMl, unit, onSave, onDone }: Omit<Props, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const [text, setText] = React.useState(goalMl === null ? String(SUGGESTED_GOAL[unit]) : editableVolume(goalMl, unit));
  const [error, setError] = React.useState<string | null>(null);
  const [removing, setRemoving] = React.useState(false);
  const busy = React.useRef(false);

  async function run(ml: number | null) {
    if (busy.current) return;
    setError(null);
    busy.current = true;
    try {
      await onSave(ml);
      onDone();
    } catch {
      setError('Couldn’t save your goal. Please try again.');
      busy.current = false;
    }
  }

  function save() {
    const ml = parseEditedVolume(text, unit, GOAL_ML, goalMl);
    if (ml === null) setError(`Enter a goal ${limitsLabel(GOAL_ML, unit)}.`);
    else void run(ml);
  }

  if (removing) {
    return (
      <>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove your daily goal?</AlertDialogTitle>
          <AlertDialogDescription>From today on, you’ll have no goal. Earlier days keep the goal they had.</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? <Text accessibilityLiveRegion="polite" className="text-destructive text-sm">{error}</Text> : null}
        <AlertDialogFooter>
          <AlertDialogCancel><Text>Cancel</Text></AlertDialogCancel>
          <Button testID="water-goal-confirm-remove" variant="destructive" onPress={() => { void run(null); }}>
            <Text>Remove goal</Text>
          </Button>
        </AlertDialogFooter>
      </>
    );
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Daily goal</AlertDialogTitle>
        <AlertDialogDescription>
          {goalMl === null
            ? 'How much water you want to drink each day. The amount here is only a starting point.'
            : 'The new goal counts from today. Earlier days keep the goal they had.'}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <View className="gap-1.5">
        <View className="flex-row items-center">
          <Input
            testID="water-goal-input"
            maxFontSizeMultiplier={FIELD_MAX_SCALE}
            className="h-11 flex-1 pr-14 font-semibold text-lg"
            value={text}
            onChangeText={(next) => { setText(next); setError(null); }}
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={save}
            selectTextOnFocus
            accessibilityLabel={`Daily goal in ${volumeLabel(unit)}`}
          />
          <Text maxFontSizeMultiplier={FIELD_MAX_SCALE} className="text-muted-foreground absolute right-3 font-medium">{volumeLabel(unit)}</Text>
        </View>
        {error ? <Text testID="water-goal-error" accessibilityLiveRegion="polite" className="text-destructive text-sm">{error}</Text> : null}
      </View>
      <AlertDialogFooter>
        <Button testID="water-goal-save" onPress={save}><Text>Save</Text></Button>
        <AlertDialogCancel><Text>Cancel</Text></AlertDialogCancel>
        {/* Last here is first on a phone: away from Save. */}
        {goalMl !== null ? (
          <Button testID="water-goal-remove" variant="ghost" onPress={() => { setError(null); setRemoving(true); }}>
            <Text className="text-destructive">Remove goal</Text>
          </Button>
        ) : null}
      </AlertDialogFooter>
    </>
  );
}
