import * as React from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { TodaySection } from '@/features/today/today-section';
import { formatVolume, formatVolumeLeft, formatVolumeValue, type VolumeUnit, volumeLabel } from '@/lib/volume';

import { confirmAdded } from './announce';
import { DaySwitcher } from './day-switcher';
import { EntryDialog, type EntryTarget } from './entry-dialog';
import { formatTime } from './format';
import { QuickAdd } from './quick-add';
import { WaterReadError } from './read-status';
import { type Read, useWaterActions, useWaterEntries } from './use-water';
import { WaterGoalDialog } from './water-goal-dialog';
import { addDays, dayKey, entriesOn, fillOf, type GoalChange, goalOn, goalReached, startOfDay, sumMl } from './water-model';
import { WaterVisual } from './water-visual';

/** Water → Log: one day's total, adding drinks, the day's drinks and the goal. */
export function WaterLog({ now, unit, goalRead, goals }: { now: Date; unit: VolumeUnit; goalRead: Read; goals: GoalChange[] }) {
  // null = today, so an open screen moves on by itself at midnight.
  const [picked, setPicked] = React.useState<Date | null>(null);
  const [target, setTarget] = React.useState<EntryTarget | null>(null);
  const [editingGoal, setEditingGoal] = React.useState(false);
  const today = startOfDay(now);
  const day = picked ?? today;
  const isToday = dayKey(day) === dayKey(today);
  const read = useWaterEntries(day, addDays(day, 1));
  const actions = useWaterActions();

  const entries = entriesOn(read.entries, day);
  const total = read.ready ? sumMl(entries) : null;
  const goal = goalRead.ready ? goalOn(goals, dayKey(day)) : null;
  const currentGoal = goalRead.ready ? goalOn(goals, dayKey(today)) : null;

  function show(next: Date) {
    setPicked(dayKey(next) >= dayKey(today) ? null : startOfDay(next));
  }

  async function add(ml: number) {
    await actions.add(ml);
    confirmAdded((total ?? 0) + ml, unit);
  }

  async function save(ml: number, at: Date, id: string | null) {
    if (id) await actions.update(id, ml, at);
    else await actions.add(ml, at);
  }

  return (
    <>
      <DaySwitcher day={day} now={now} onDay={show} />

      <WaterReadError reads={[read, goalRead]} />

      <View className="flex-row items-center gap-6">
        <WaterVisual fill={total === null ? 0 : goalRead.ready ? fillOf(total, goal) : 0} />
        <DayTotal total={total} failed={read.error} goal={goal} goalKnown={goalRead.ready} unit={unit} />
      </View>

      {isToday ? (
        <QuickAdd key={unit} unit={unit} onAdd={add} />
      ) : (
        <Button testID="water-add-earlier" variant="secondary" onPress={() => setTarget({ day })}>
          <Icon name="add" size={18} />
          <Text>Add a drink</Text>
        </Button>
      )}

      <TodaySection icon="list" title="Drinks" detail={entries.length ? `${entries.length} ${entries.length === 1 ? 'drink' : 'drinks'}` : undefined}>
        {read.ready && !entries.length ? (
          <Text testID="water-empty" className="text-muted-foreground">
            {isToday ? 'Nothing logged yet today. Tap an amount above after your next glass.' : 'Nothing logged this day.'}
          </Text>
        ) : null}
        <View>
          {entries.map((entry, index) => (
            <View key={entry.id}>
              {index ? <Separator /> : null}
              <Pressable
                testID="water-entry"
                accessibilityRole="button"
                accessibilityLabel={`${formatVolume(entry.ml, unit)} at ${formatTime(entry.at)}. Edit`}
                onPress={() => setTarget({ entry })}
                className="min-h-12 flex-row items-center justify-between gap-3 active:opacity-70">
                <Text className="text-muted-foreground">{formatTime(entry.at)}</Text>
                <View className="flex-row items-center gap-3">
                  <Text className="font-semibold">{formatVolume(entry.ml, unit)}</Text>
                  <Icon name="next" size={16} color="muted-foreground" />
                </View>
              </Pressable>
            </View>
          ))}
        </View>
      </TodaySection>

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
            <View className="flex-row items-center justify-between gap-3">
              <Text testID="water-goal" className="font-bold text-2xl">{formatVolume(currentGoal, unit)}</Text>
              <Button testID="water-goal-edit" variant="ghost" size="sm" accessibilityLabel="Edit daily goal" onPress={() => setEditingGoal(true)}>
                <Text>Edit</Text>
              </Button>
            </View>
          )}
        </TodaySection>
      ) : null}

      <EntryDialog target={target} now={now} unit={unit} onClose={() => setTarget(null)} onSave={save} onDelete={actions.remove} />
      <WaterGoalDialog open={editingGoal} onOpenChange={setEditingGoal} goalMl={currentGoal} unit={unit} onSave={actions.setGoal} />
    </>
  );
}

function DayTotal({ total, failed, goal, goalKnown, unit }: {
  total: number | null; failed: boolean; goal: number | null; goalKnown: boolean; unit: VolumeUnit;
}) {
  const reached = total !== null && goal !== null && goalReached(total, goal);
  return (
    <View accessible accessibilityLiveRegion={Platform.OS === 'web' ? 'polite' : undefined} className="flex-1 gap-1">
      <View className="flex-row flex-wrap items-baseline gap-x-1.5">
        <Text testID="water-total" className="text-primary-text font-bold text-[44px] leading-[52px]">
          {total === null ? '–' : formatVolumeValue(total, unit)}
        </Text>
        <Text className="text-muted-foreground font-medium text-lg">{volumeLabel(unit)}</Text>
      </View>
      {total === null ? (
        failed ? null : <Text className="text-muted-foreground text-sm">Loading…</Text>
      ) : goal !== null ? (
        <>
          <Text className="text-muted-foreground text-sm">{`of ${formatVolume(goal, unit)} · ${Math.floor((total / goal) * 100 + 1e-6)}%`}</Text>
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
