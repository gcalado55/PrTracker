import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { AccessibilityInfo, ActivityIndicator, Keyboard, Platform, View } from 'react-native';

import { GoalSummary } from '@/components/goal-summary';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { FIELD_MAX_SCALE, useLargeText } from '@/components/use-large-text';
import { WeekTracker } from '@/components/week-tracker';
import {
  BODY_WEIGHT_KG, formatWeight, formatWeightChange, formatWeightLeft, formatWeightValue, parseWeightInput, toKg, type WeightUnit,
} from '@/lib/units';
import { cn } from '@/lib/utils';

import { formatAgo } from './format';
import { GoalDialog } from './goal-dialog';
import { formatTimeLeft, type GoalProgress, goalProgress, pacePerWeek, streak, thisWeek } from './log-insights';
import type { Goal } from './use-goal-weight';
import { summarize, type WeighIn } from './use-weigh-ins';
import { WeightScale } from './weight-scale';
import { Stat } from './weight-trend';

type Props = {
  /** Newest first. */
  weighIns: WeighIn[];
  unit: WeightUnit;
  goal: Goal | null;
  canChangeGoal: boolean;
  onLog: (weightKg: number) => Promise<void>;
  onGoal: (goal: Goal | null) => Promise<void>;
};

/** Progress → Log: this week, the latest weight against the goal, and logging. In the same order as Water → Log. */
export function WeightLog({ weighIns, unit, goal: savedGoal, canChangeGoal, onLog, onGoal }: Props) {
  const [editing, setEditing] = React.useState(false);
  const large = useLargeText();
  const { latest, avg7, weekChange } = summarize(weighIns);
  // A goal counts from a weigh-in, so with none left there's nothing to compare.
  const goal = latest ? savedGoal : null;
  const pace = pacePerWeek(weighIns);
  const progress = goal && latest ? goalProgress(goal, latest.weightKg, pace) : null;

  async function log(kg: number) {
    await onLog(kg);
    confirmLogged(kg, savedGoal, unit);
  }

  return (
    <>
      {/* As on Water: without a goal there's nothing to track. */}
      {goal ? <WeightWeek weighIns={weighIns} /> : null}

      <GoalSummary
        testID="weight"
        visual={(width) => <WeightScale width={width} goal={goal} kg={latest?.weightKg ?? null} unit={unit} reached={progress?.reached ?? false} />}
        value={latest ? formatWeightValue(latest.weightKg, unit) : null}
        unit={unit}
        when={latest ? formatAgo(latest.measuredAt) : undefined}
        goal={goal && latest && progress ? {
          detail: `Goal ${formatWeight(goal.goalKg, unit)}`,
          left: formatWeightLeft(latest.weightKg, goal.goalKg, unit),
          reached: progress.reached,
        } : null}
        hint={latest ? 'Set a goal to use the scale.' : 'Log your first weigh-in, then set a goal weight.'}
        button={latest ? { name: 'goal weight', isSet: goal !== null, disabled: !canChangeGoal, onPress: () => setEditing(true) } : null}
      />

      <WeightInput unit={unit} onLog={log} />

      {latest ? (
        <View className={large ? 'gap-3' : 'flex-row gap-3'}>
          {/* A tile takes its share of a row, so in a column each gets a row of its own. */}
          <View className={large ? 'flex-row' : 'flex-1 flex-row'}><Stat label="7-day average" value={avg7 === null ? null : formatWeight(avg7, unit)} empty="Weigh in to see it" testID="weight-avg7" /></View>
          <View className={large ? 'flex-row' : 'flex-1 flex-row'}><Stat label="vs last week" value={weekChange === null ? null : formatWeightChange(weekChange, unit)} empty="Needs two weeks" testID="weight-week-change" /></View>
        </View>
      ) : null}

      {goal && progress ? (
        <View className="gap-1">
          {progress.reached ? null : <Text testID="goal-eta" className="text-sm">{estimate(progress, pace, unit)}</Text>}
          <Text className="text-muted-foreground text-sm">{`Started at ${formatWeight(goal.startKg, unit)}.${progress.reached ? '' : ` ${progress.percent}% of the way there.`}`}</Text>
        </View>
      ) : null}

      {latest ? <GoalDialog open={editing} onOpenChange={setEditing} goal={goal} currentKg={latest.weightKg} unit={unit} onSave={onGoal} /> : null}
    </>
  );
}

function estimate({ weeksLeft, offTrack }: GoalProgress, pace: number | null, unit: WeightUnit): string {
  if (weeksLeft !== null && pace !== null) {
    const time = formatTimeLeft(weeksLeft);
    return `${time.charAt(0).toUpperCase()}${time.slice(1)} at your recent pace (${formatWeightChange(pace, unit)} a week).`;
  }
  return offTrack
    ? 'Your weight hasn’t been moving toward your goal over the last 4 weeks.'
    : 'Keep logging: after a week or so of weigh-ins you’ll see when you could get there.';
}

/** After a weigh-in is saved: a tap, and what the scale shows for screen readers. On web the text beside it is a live region. */
function confirmLogged(kg: number, goal: Goal | null, unit: WeightUnit) {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  const toGoal = !goal ? '' : goalProgress(goal, kg, null).reached ? ' Goal reached.' : ` ${formatWeightLeft(kg, goal.goalKg, unit)} to go.`;
  AccessibilityInfo.announceForAccessibility(`Saved ${formatWeight(kg, unit)}.${toGoal}`);
}

/**
 * This week, Monday to Sunday, and the streak. Each day's circle: a lime check for a
 * weigh-in, a red X for a missed day, an hourglass for today while it's still open.
 */
function WeightWeek({ weighIns }: { weighIns: WeighIn[] }) {
  const inARow = streak(weighIns);
  return (
    <WeekTracker
      testID="weight-week"
      title="This week"
      action={
        <View className="flex-row items-center gap-1">
          <Icon name="streak" size={16} color={inARow >= 3 ? 'primary-text' : 'muted-foreground'} weight={inARow >= 3 ? 'fill' : 'regular'} />
          <Text testID="streak" className="text-muted-foreground text-sm">
            {inARow > 1 ? `${inARow} days in a row` : inARow === 1 ? '1 day in a row' : 'No streak'}
          </Text>
        </View>
      }
      days={thisWeek(weighIns).map((d) => ({
        date: d.date,
        isToday: d.isToday,
        mark: { state: d.logged ? 'done' : d.missed ? 'missed' : d.isToday ? 'open' : d.isFuture ? 'future' : 'none' },
        status: d.logged ? 'weighed in' : d.isToday ? 'not weighed in yet' : d.isFuture ? 'still to come' : 'no weigh-in',
      }))}
    />
  );
}

function WeightInput({ unit, onLog }: { unit: WeightUnit; onLog: (weightKg: number) => Promise<void> }) {
  const [text, setText] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  // An error message names the unit, so drop it when the unit changes
  // (reset during render: https://react.dev/learn/you-might-not-need-an-effect).
  const [errorUnit, setErrorUnit] = React.useState(unit);
  if (unit !== errorUnit) {
    setErrorUnit(unit);
    setError(null);
  }

  async function log() {
    if (saving || !text.trim()) return;
    const value = parseWeightInput(text);
    const kg = value === null ? null : toKg(value, unit);
    if (kg === null || kg < BODY_WEIGHT_KG.min || kg > BODY_WEIGHT_KG.max) {
      setError(`Enter a weight between ${formatWeightValue(BODY_WEIGHT_KG.min, unit, 0)} and ${formatWeightValue(BODY_WEIGHT_KG.max, unit, 0)} ${unit}.`);
      return;
    }
    setSaving(true);
    try {
      await onLog(kg);
      setText('');
      setError(null);
      Keyboard.dismiss();
    } catch {
      setError('Couldn’t save this weigh-in. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View className="gap-1.5">
      <View className="flex-row items-center gap-2">
        <View className="flex-1 flex-row items-center">
          <Input
            testID="weight-input"
            maxFontSizeMultiplier={FIELD_MAX_SCALE}
            // A typed weight is bold; the hint isn't, or it reads as one.
            className={cn('h-12 pr-10', text ? 'font-semibold text-lg' : 'text-base')}
            value={text}
            editable={!saving}
            onChangeText={(next) => {
              setText(next);
              if (error) setError(null);
            }}
            placeholder="Today’s weight"
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={log}
            accessibilityLabel={`Weight in ${unit}`}
          />
          <Text maxFontSizeMultiplier={FIELD_MAX_SCALE} className="text-muted-foreground absolute right-3 font-medium">{unit}</Text>
        </View>
        <Button testID="weight-log" size="icon" className="h-12 w-12" onPress={log} disabled={saving || !text.trim()}
          accessibilityLabel="Save weigh-in" accessibilityState={{ busy: saving }}>
          {saving ? <ActivityIndicator size="small" /> : <Icon name="done" size={20} weight="bold" />}
        </Button>
      </View>
      {error ? <Text testID="weight-error" accessibilityLiveRegion="polite" className="text-destructive text-sm">{error}</Text> : null}
    </View>
  );
}
