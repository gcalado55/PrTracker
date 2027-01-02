import * as React from 'react';
import { View } from 'react-native';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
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
      <AlertDialogContent className="w-[340px] max-w-full">
        {/* Mounted only while open, so the field starts fresh every time. */}
        <GoalForm {...rest} onDone={() => onOpenChange(false)} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function GoalForm({ goal, currentKg, unit, onSave, onDone }: Omit<Props, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const [text, setText] = React.useState(goal ? formatWeightValue(goal.goalKg, unit) : '');
  const [error, setError] = React.useState<string | null>(null);
  const limits = `${formatWeightValue(BODY_WEIGHT_KG.min, unit, 0)} and ${formatWeightValue(BODY_WEIGHT_KG.max, unit, 0)} ${unit}`;

  async function save() {
    const value = parseWeightInput(text);
    const kg = value === null ? null : toKg(value, unit);
    if (kg === null || kg < BODY_WEIGHT_KG.min || kg > BODY_WEIGHT_KG.max) {
      setError(`Enter a weight between ${limits}.`);
      return;
    }
    await onSave({ goalKg: kg, startKg: startForNewGoal(goal, kg, currentKg) });
    onDone();
  }

  async function remove() {
    await onSave(null);
    onDone();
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
          <Text className="text-muted-foreground absolute right-3 font-medium">{unit}</Text>
        </View>
        {error ? (
          <Text testID="goal-error" className="text-destructive text-sm">
            {error}
          </Text>
        ) : null}
      </View>
      <AlertDialogFooter>
        <Button testID="goal-save" disabled={!text.trim()} onPress={save}>
          <Text>Save goal</Text>
        </Button>
        {goal ? (
          <Button testID="goal-remove" variant="ghost" onPress={remove}>
            <Text className="text-destructive">Remove goal</Text>
          </Button>
        ) : null}
        <AlertDialogCancel>
          <Text>Cancel</Text>
        </AlertDialogCancel>
      </AlertDialogFooter>
    </>
  );
}
