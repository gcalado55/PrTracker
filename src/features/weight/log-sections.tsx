import * as React from 'react';
import { View } from 'react-native';

import { GlassCard } from '@/components/glass/glass-card';
import { Icon, type IconName } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { formatWeight, formatWeightChange, formatWeightValue, type WeightUnit } from '@/lib/units';
import { cn } from '@/lib/utils';

import { GoalDialog } from './goal-dialog';
import { formatTimeLeft, goalProgress, pacePerWeek, streak, thisWeek } from './log-insights';
import type { Goal } from './use-goal-weight';
import type { WeighIn } from './use-weigh-ins';

/**
 * A titled block on Progress → Log, with no glass, lined up with the title
 * like the body weight card above it.
 */
function Section({
  icon,
  title,
  action,
  testID,
  children,
}: {
  icon: IconName;
  title: string;
  action?: React.ReactNode;
  testID?: string;
  children: React.ReactNode;
}) {
  return (
    <GlassCard testID={testID} variant="none" style={{ paddingVertical: 8, gap: 16 }}>
      <CardHeader>
        <View className="min-h-9 flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Icon name={icon} size={20} color="muted-foreground" />
            <CardTitle>{title}</CardTitle>
          </View>
          {action}
        </View>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </GlassCard>
  );
}

/** Goal weight: how much is left, a bar for the way done, and when you'd get there at your recent pace. */
export function GoalSection({
  weighIns,
  goal,
  canChange,
  unit,
  onSave,
}: {
  /** Newest first. */
  weighIns: WeighIn[];
  goal: Goal | null;
  canChange: boolean;
  unit: WeightUnit;
  onSave: (goal: Goal | null) => Promise<void>;
}) {
  const [editing, setEditing] = React.useState(false);
  const latest = weighIns[0];
  const pace = pacePerWeek(weighIns);
  const progress = goal && latest ? goalProgress(goal, latest.weightKg, pace) : null;

  const action =
    goal && latest ? (
      <Button testID="goal-edit" variant="ghost" size="sm" disabled={!canChange} onPress={() => setEditing(true)}>
        <Text>Edit</Text>
      </Button>
    ) : null;

  return (
    <Section testID="goal-section" icon="goal" title="Goal" action={action}>
      {!latest ? (
        <Text className="text-muted-foreground">Log your first weigh-in, then set a goal weight.</Text>
      ) : !goal || !progress ? (
        <View className="items-start gap-3">
          <Text className="text-muted-foreground">
            Set a goal weight to see how far you have left and when you could get there.
          </Text>
          <Button testID="goal-set" variant="outline" size="sm" disabled={!canChange} onPress={() => setEditing(true)}>
            <Icon name="add" size={16} color="foreground" />
            <Text>Set goal</Text>
          </Button>
        </View>
      ) : (
        <View className="gap-3">
          <View className="flex-row items-end justify-between gap-3">
            {/* Only the big number is lime; the words around it and the small goal weight stay plain. */}
            <Text testID="goal-remaining" className="font-bold text-2xl">
              {progress.reached ? (
                'Goal reached'
              ) : (
                <>
                  <Text className="text-primary-text font-bold text-2xl">{formatWeightValue(progress.remainingKg, unit)}</Text>
                  {` ${unit} to go`}
                </>
              )}
            </Text>
            <Text className="text-muted-foreground text-sm">{`Goal ${formatWeight(goal.goalKg, unit)}`}</Text>
          </View>
          <View
            className="bg-foreground/10 h-2 overflow-hidden"
            style={{ borderRadius: 4 }}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(progress.done * 100) }}>
            <View className="bg-primary-text h-full" style={{ width: `${progress.done * 100}%`, borderRadius: 4 }} />
          </View>
          <Text className="text-muted-foreground text-sm">
            {`Started at ${formatWeight(goal.startKg, unit)} · ${Math.round(progress.done * 100)}% of the way`}
          </Text>
          {progress.reached ? null : (
            <Text testID="goal-eta" className="text-sm">
              {progress.weeksLeft !== null && pace !== null
                ? `${capitalize(formatTimeLeft(progress.weeksLeft))} at your recent pace (${formatWeightChange(pace, unit)} a week).`
                : progress.offTrack
                  ? `Your weight hasn't been moving toward it over the last 4 weeks.`
                  : 'Keep logging: after a week or so of weigh-ins you’ll see when you could get there.'}
            </Text>
          )}
        </View>
      )}
      {latest ? (
        <GoalDialog
          open={editing}
          onOpenChange={setEditing}
          goal={goal}
          currentKg={latest.weightKg}
          unit={unit}
          onSave={onSave}
        />
      ) : null}
    </Section>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
const WEEKDAY_LONG = new Intl.DateTimeFormat(undefined, { weekday: 'long' });

/**
 * This week, Monday to Sunday, and the streak. Each day's circle: a lime check for a
 * weigh-in, a red X for a missed day, an hourglass for today while it's still open.
 */
export function WeekSection({ weighIns }: { weighIns: WeighIn[] }) {
  const days = thisWeek(weighIns);
  const inARow = streak(weighIns);
  const loggedToday = days.some((d) => d.isToday && d.logged);

  return (
    <Section
      testID="week-section"
      icon="calendar"
      title="This week"
      action={
        <View className="flex-row items-center gap-1">
          <Icon name="streak" size={16} color={inARow >= 3 ? 'primary-text' : 'muted-foreground'}
            weight={inARow >= 3 ? 'fill' : 'regular'} />
          <Text testID="streak" className="text-muted-foreground text-sm">
            {inARow > 1 ? `${inARow} days in a row` : inARow === 1 ? '1 day in a row' : 'No streak yet'}
          </Text>
        </View>
      }>
      <View className="gap-3">
        <View className="flex-row justify-between">
          {days.map((d) => (
            <View
              key={d.date.getTime()}
              className="items-center gap-1.5"
              accessible
              accessibilityLabel={`${WEEKDAY_LONG.format(d.date)}: ${
                d.logged ? 'weighed in' : d.isToday ? 'not weighed in yet' : d.isFuture ? 'still to come' : 'no weigh-in'
              }`}>
              <Text className={cn('text-xs', d.isToday ? 'font-bold' : 'text-muted-foreground')}>
                {WEEKDAY.format(d.date)}
              </Text>
              {/* Radius as a number: `rounded-full` draws a square on Android. */}
              <View
                key={d.logged ? 'logged' : d.missed ? 'missed' : 'empty'}
                style={{ borderRadius: 16 }}
                className={cn(
                  'h-8 w-8 items-center justify-center',
                  d.logged ? 'bg-primary' : d.missed ? 'bg-destructive/15' : 'bg-foreground/5',
                  d.isToday && !d.logged && 'border-foreground/40 border-2',
                  d.isFuture && 'opacity-40'
                )}>
                {d.logged ? (
                  <Icon name="done" size={16} color="primary-foreground" weight="bold" />
                ) : d.missed ? (
                  <Icon name="close" size={14} color="destructive" weight="bold" />
                ) : d.isToday ? (
                  <Icon name="pending" size={14} color="muted-foreground" weight="bold" />
                ) : null}
              </View>
            </View>
          ))}
        </View>
        {loggedToday ? null : (
          <Text className="text-muted-foreground text-sm">
            {inARow > 0 ? 'Weigh in today to keep your streak going.' : 'Weigh in today to start a streak.'}
          </Text>
        )}
      </View>
    </Section>
  );
}
