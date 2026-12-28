import * as React from 'react';
import { View } from 'react-native';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { FormDialogContent } from '@/components/form-dialog-content';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { FIELD_MAX_SCALE } from '@/components/use-large-text';
import { BODY_WEIGHT_KG, formatWeight, formatWeightValue, parseWeightInput, toKg, type WeightUnit } from '@/lib/units';

import { startForNewGoal } from './log-insights';
import type { Goal } from './use-goal-weight';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: Goal | null;
  /** The latest weigh-in: a new goal starts from it. */
  currentKg: number;
  unit: WeightUnit;
  onSave: (goal: Goal | null) => Promise<void>;
};

/** Set, change or remove the body weight goal. */
export function GoalDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <FormDialogContent>
        {/* Mounted only while open, so the field starts fresh every time. */}
        {open ? <GoalForm {...rest} onDone={() => onOpenChange(false)} /> : null}
      </FormDialogContent>
    </AlertDialog>
  );
}

function GoalForm({ goal, currentKg, unit, onSave, onDone }: Omit<Props, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const [text, setText] = React.useState(goal ? formatWeightValue(goal.goalKg, unit) : '');
  const [error, setError] = React.useState<string | null>(null);
  const [removing, setRemoving] = React.useState(false);
  const busy = React.useRef(false);
  const limits = `${formatWeightValue(BODY_WEIGHT_KG.min, unit, 0)} and ${formatWeightValue(BODY_WEIGHT_KG.max, unit, 0)} ${unit}`;

  async function run(next: Goal | null) {
    if (busy.current) return;
    setError(null);
    busy.current = true;
    try {
      await onSave(next);
      onDone();
    } catch {
      setError('Couldn’t save your goal. Please try again.');
      busy.current = false;
    }
  }

  function save() {
    const value = parseWeightInput(text);
    const kg = value === null ? null : toKg(value, unit);
    if (kg === null || kg < BODY_WEIGHT_KG.min || kg > BODY_WEIGHT_KG.max) {
      setError(`Enter a weight between ${limits}.`);
      return;
    }
    void run({ goalKg: kg, startKg: startForNewGoal(goal, kg, currentKg) });
  }

  if (removing) {
    return (
      <>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove your goal weight?</AlertDialogTitle>
          <AlertDialogDescription>The weight you started from goes too. A new goal starts from your latest weigh-in.</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? <Text accessibilityLiveRegion="polite" className="text-destructive text-sm">{error}</Text> : null}
        <AlertDialogFooter>
          <AlertDialogCancel><Text>Cancel</Text></AlertDialogCancel>
          <Button testID="goal-confirm-remove" variant="destructive" onPress={() => { void run(null); }}>
            <Text>Remove goal</Text>
          </Button>
        </AlertDialogFooter>
      </>
    );
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Goal weight</AlertDialogTitle>
        <AlertDialogDescription>
          {`The weight you're aiming for. You're at ${formatWeight(currentKg, unit)} now.`}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <View className="gap-1.5">
        <View className="flex-row items-center">
          <Input
            testID="goal-input"
            maxFontSizeMultiplier={FIELD_MAX_SCALE}
            className="h-11 flex-1 pr-10 font-semibold text-lg"
            value={text}
            onChangeText={(t) => {
              setText(t);
              if (error) setError(null);
            }}
            placeholder="Goal"
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={save}
            autoFocus
            accessibilityLabel={`Goal weight in ${unit}`}
          />
          <Text maxFontSizeMultiplier={FIELD_MAX_SCALE} className="text-muted-foreground absolute right-3 font-medium">{unit}</Text>
        </View>
        {error ? (
          <Text testID="goal-error" accessibilityLiveRegion="polite" className="text-destructive text-sm">
            {error}
          </Text>
        ) : null}
      </View>
      <AlertDialogFooter>
        <Button testID="goal-save" disabled={!text.trim()} onPress={save}>
          <Text>Save</Text>
        </Button>
        <AlertDialogCancel>
          <Text>Cancel</Text>
        </AlertDialogCancel>
        {/* Last here is first on a phone: away from Save. */}
        {goal ? (
          <Button testID="goal-remove" variant="ghost" onPress={() => { setError(null); setRemoving(true); }}>
            <Text className="text-destructive">Remove goal</Text>
          </Button>
        ) : null}
      </AlertDialogFooter>
    </>
  );
}
