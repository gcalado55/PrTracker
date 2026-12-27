import { router } from 'expo-router';
import * as React from 'react';
import { Platform, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TITLE_MAX_SCALE } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TodaySection } from '@/features/today/today-section';
import { formatVolume, formatVolumeLeft, formatVolumeValue, type VolumeUnit, volumeLabel } from '@/lib/volume';

import { confirmAdded } from './announce';
import { DaySwitcher } from './day-switcher';
import { EntryDialog } from './entry-dialog';
import { GoalWeek } from './goal-week';
import { QuickAdd } from './quick-add';
import { ReminderSettingsSection } from './reminder-settings';
import { WaterReadError } from './read-status';
import { useLargeText } from './use-large-text';
import { type Read, useWaterActions, useWaterEntries } from './use-water';
import { WaterGoalDialog } from './water-goal-dialog';
import { addDays, dayKey, fillOf, type GoalChange, goalOn, goalPercent, goalReached, startOfDay, sumMl } from './water-model';
import { WaterVisual } from './water-visual';

/** Water → Log: one day's total against the goal, and adding drinks. The drinks themselves are on their own screen. */
export function WaterLog({ now, unit, goalRead, goals, firstRead, first }: {
  now: Date; unit: VolumeUnit; goalRead: Read; goals: GoalChange[]; firstRead: Read; first: Date | null;
}) {
  // null = today, so an open screen moves on by itself at midnight.
  const [picked, setPicked] = React.useState<Date | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [editingGoal, setEditingGoal] = React.useState(false);
  const large = useLargeText();
  const today = startOfDay(now);
  const day = picked ?? today;
  const isToday = dayKey(day) === dayKey(today);
  const read = useWaterEntries(day, addDays(day, 1));
  const actions = useWaterActions();

  const total = read.ready ? sumMl(read.entries) : null;
  const goal = goalRead.ready ? goalOn(goals, dayKey(day)) : null;
  const currentGoal = goalRead.ready ? goalOn(goals, dayKey(today)) : null;

  function show(next: Date) {
    setPicked(dayKey(next) >= dayKey(today) ? null : startOfDay(next));
  }

  async function add(ml: number) {
    await actions.add(ml);
    void confirmAdded(actions.totalToday, unit);
  }

  return (
    <>
      <DaySwitcher day={day} now={now} onDay={show} />

      <WaterReadError reads={[read, goalRead, firstRead]} />

      <View className={large ? 'gap-4' : 'flex-row items-center gap-6'}>
        <WaterVisual fill={total === null ? 0 : goalRead.ready ? fillOf(total, goal) : 0} />
        <View className={`items-start gap-3 ${large ? '' : 'flex-1'}`}>
          <DayTotal total={total} failed={read.error} goal={goal} goalKnown={goalRead.ready} unit={unit} />
          <Button testID="water-drinks" variant="outline" size="sm" accessibilityLabel="See every drink"
            onPress={() => router.push({ pathname: '/drinks', params: { day: dayKey(day) } })}>
            <Icon name="list" size={18} />
            <Text>Drinks</Text>
          </Button>
        </View>
      </View>

      {read.ready && !read.entries.length ? (
        <Text testID="water-empty" className="text-muted-foreground">
          {isToday ? 'Nothing logged yet today. Tap an amount after your next glass.' : 'Nothing logged this day.'}
        </Text>
      ) : null}

      {isToday ? (
        <QuickAdd key={unit} unit={unit} onAdd={add} />
      ) : (
        <Button testID="water-add-earlier" variant="secondary" onPress={() => setAdding(true)}>
          <Icon name="add" size={18} />
          <Text>Add a drink</Text>
        </Button>
      )}

      {goalRead.ready && firstRead.ready ? <GoalWeek now={now} goals={goals} first={first} /> : null}

      {goalRead.ready ? (
        <TodaySection icon="goal" title="Daily goal">
          {currentGoal === null ? (
            <View className="items-start gap-3">
              <Text className="text-muted-foreground">Set a daily goal to fill the glass and count the days you reach it.</Text>
              <Button testID="water-goal-set" variant="outline" size="sm" onPress={() => setEditingGoal(true)}>
                <Icon name="add" size={18} />
                <Text>Set goal</Text>
              </Button>
            </View>
          ) : (
            <View className="flex-row flex-wrap items-center justify-between gap-3">
              <Text testID="water-goal" className="font-bold text-2xl">{formatVolume(currentGoal, unit)}</Text>
              <Button testID="water-goal-edit" variant="ghost" size="sm" accessibilityLabel="Edit daily goal" onPress={() => setEditingGoal(true)}>
                <Text>Edit</Text>
              </Button>
            </View>
          )}
        </TodaySection>
      ) : null}

      <ReminderSettingsSection hasGoal={currentGoal !== null} />

      <EntryDialog target={adding ? { day } : null} now={now} unit={unit} onClose={() => setAdding(false)} onSave={(ml, at) => actions.add(ml, at)} onDelete={actions.remove} />
      <WaterGoalDialog open={editingGoal} onOpenChange={setEditingGoal} goalMl={currentGoal} unit={unit} onSave={actions.setGoal} />
    </>
  );
}

function DayTotal({ total, failed, goal, goalKnown, unit }: {
  total: number | null; failed: boolean; goal: number | null; goalKnown: boolean; unit: VolumeUnit;
}) {
  const reached = total !== null && goal !== null && goalReached(total, goal);
  return (
    <View accessible accessibilityLiveRegion={Platform.OS === 'web' ? 'polite' : undefined} className="gap-1">
      <View className="flex-row flex-wrap items-baseline gap-x-1.5">
        <Text testID="water-total" maxFontSizeMultiplier={TITLE_MAX_SCALE} className="text-primary-text font-bold text-[44px] leading-[52px]">
          {total === null ? '–' : formatVolumeValue(total, unit)}
        </Text>
        <Text className="text-muted-foreground font-medium text-lg">{volumeLabel(unit)}</Text>
      </View>
      {total === null ? (
        failed ? null : <Text className="text-muted-foreground text-sm">Loading…</Text>
      ) : goal !== null ? (
        <>
          <Text className="text-muted-foreground text-sm">{`of ${formatVolume(goal, unit)} · ${goalPercent(total, goal)}%`}</Text>
          {reached ? (
            <View className="flex-row items-center gap-1.5">
              <Icon name="done" size={18} weight="bold" color="primary-text" />
              <Text testID="water-reached" className="font-semibold">Goal reached</Text>
            </View>
          ) : (
            <Text testID="water-left" className="font-semibold">{`${formatVolumeLeft(total, goal, unit)} to go`}</Text>
          )}
        </>
      ) : goalKnown ? (
        <Text className="text-muted-foreground text-sm">No goal for this day.</Text>
      ) : null}
    </View>
  );
}
