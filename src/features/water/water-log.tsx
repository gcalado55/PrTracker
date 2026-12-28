import * as React from 'react';
import { Platform, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TITLE_MAX_SCALE } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { formatVolume, formatVolumeLeft, formatVolumeValue, type VolumeUnit, volumeLabel } from '@/lib/volume';

import { confirmAdded, confirmRemoved } from './announce';
import { EntryDialog } from './entry-dialog';
import { QuickAdd } from './quick-add';
import { ReminderSettingsSection } from './reminder-settings';
import { WaterReadError } from './read-status';
import { useLargeText } from './use-large-text';
import { type Read, useWaterActions, useWaterEntries } from './use-water';
import { WaterGoalDialog } from './water-goal-dialog';
import {
  addDays, dayKey, entriesOn, fillOf, type GoalChange, goalOn, goalPercent, goalReached, periodOf, startOfDay, sumMl, totalsByDay, weekMarks,
} from './water-model';
import { WaterVisual } from './water-visual';
import { WeekPicker } from './week-picker';

type Props = {
  now: Date; unit: VolumeUnit; goalRead: Read; goals: GoalChange[]; firstRead: Read; first: Date | null;
  /** The shown day; null = today, so an open screen moves on by itself at midnight. */
  picked: Date | null;
  onPick: (day: Date | null) => void;
};

/** Water → Log: one day's total against the goal, and adding drinks. The drinks themselves are on their own screen. */
export function WaterLog({ now, unit, goalRead, goals, firstRead, first, picked, onPick }: Props) {
  const [adding, setAdding] = React.useState(false);
  const [editingGoal, setEditingGoal] = React.useState(false);
  // The drink added last, which can be undone until another day shows or Water is left.
  const [added, setAdded] = React.useState<{ id: string; day: string } | null>(null);
  const [undoFailed, setUndoFailed] = React.useState(false);
  const large = useLargeText();
  const today = startOfDay(now);
  const day = picked ?? today;
  const key = dayKey(day);
  const isToday = key === dayKey(today);
  // The whole week, so moving between its days shows them at once.
  const week = periodOf('week', day);
  const read = useWaterEntries(week.start, week.end);
  const actions = useWaterActions();

  const entries = entriesOn(read.entries, day);
  const total = read.ready ? sumMl(entries) : null;
  const goal = goalRead.ready ? goalOn(goals, key) : null;
  const ready = read.ready && goalRead.ready;
  const totals = totalsByDay(read.entries);
  // Read from the day itself: a drink changed or deleted in History shows as it is now, or not at all.
  const undoable = added && added.day === key ? entries.find((entry) => entry.id === added.id) : undefined;

  function show(next: Date) {
    setAdded(null);
    setUndoFailed(false);
    onPick(dayKey(next) >= dayKey(today) ? null : startOfDay(next));
  }

  async function add(ml: number, at = new Date()) {
    const id = await actions.add(ml, at);
    const on = dayKey(at);
    // The form can add to another day than the one shown: go there, so the drink and its Undo are in view.
    if (on !== key) show(at);
    setUndoFailed(false);
    setAdded({ id, day: on });
    void confirmAdded(on === dayKey(new Date()) ? actions.totalToday : null, unit);
  }

  async function undo(id: string) {
    try {
      await actions.remove(id);
      setAdded(null);
      setUndoFailed(false);
      void confirmRemoved(isToday ? actions.totalToday : null, unit);
    } catch {
      setUndoFailed(true);
    }
  }

  return (
    <>
      <WeekPicker day={day} tracked={goalRead.ready && goalOn(goals, dayKey(today)) !== null} now={now} unit={unit} onDay={show}
        dates={Array.from({ length: 7 }, (_, i) => addDays(week.start, i))}
        marks={ready && firstRead.ready ? weekMarks(week, totals, goals, first, now) : null} />

      <WaterReadError reads={[read, goalRead, firstRead]} />

      <View className={large ? 'gap-4' : 'flex-row items-center gap-6'}>
        <WaterVisual fill={total === null ? 0 : goalRead.ready ? fillOf(total, goal) : 0} />
        <View className={`items-start gap-3 ${large ? '' : 'flex-1'}`}>
          <DayTotal total={total} failed={read.error} goal={goal} goalKnown={goalRead.ready} isToday={isToday} unit={unit} />
          {/* A change counts from today on, so earlier days don't offer it. */}
          {isToday && goalRead.ready ? (
            <Button testID={goal === null ? 'water-goal-set' : 'water-goal-edit'} variant="outline" accessibilityLabel={goal === null ? 'Set daily goal' : 'Edit daily goal'}
              onPress={() => setEditingGoal(true)}>
              <Icon name="goal" size={18} />
              <Text>{goal === null ? 'Set goal' : 'Edit goal'}</Text>
            </Button>
          ) : null}
        </View>
      </View>

      <View className="gap-2">
        {isToday ? (
          <QuickAdd key={unit} unit={unit} onAdd={add} />
        ) : (
          <Button testID="water-add-earlier" variant="secondary" onPress={() => setAdding(true)}>
            <Icon name="add" size={18} />
            <Text>Add a drink</Text>
          </Button>
        )}
        {undoable ? (
          <View testID="water-added" className="min-h-12 flex-row items-center justify-between gap-2">
            <View className="shrink flex-row items-center gap-2">
              <Icon name="done" size={18} weight="bold" color="primary-text" />
              <Text className="shrink">{`Added ${formatVolume(undoable.ml, unit)}`}</Text>
            </View>
            <Button testID="water-undo" variant="ghost" className="-mr-4" accessibilityLabel={`Undo, remove ${formatVolume(undoable.ml, unit)}`} onPress={() => { void undo(undoable.id); }}>
              <Icon name="undo" size={18} />
              <Text>Undo</Text>
            </Button>
          </View>
        ) : read.ready && !entries.length ? (
          <Text testID="water-empty" className="text-muted-foreground pt-1">
            {isToday ? 'Nothing logged yet today. Tap an amount after your next glass.' : 'Nothing logged this day.'}
          </Text>
        ) : null}
        {undoFailed ? <Text testID="water-undo-error" accessibilityLiveRegion="polite" className="text-destructive text-sm">Couldn’t undo. Please try again.</Text> : null}
      </View>

      <ReminderSettingsSection hasGoal={goalRead.ready && goalOn(goals, dayKey(today)) !== null} />

      <EntryDialog target={adding ? { day } : null} now={now} unit={unit} onClose={() => setAdding(false)} onSave={(ml, at) => add(ml, at)} onDelete={actions.remove} />
      <WaterGoalDialog open={editingGoal} onOpenChange={setEditingGoal} goalMl={goal} unit={unit} onSave={actions.setGoal} />
    </>
  );
}

function DayTotal({ total, failed, goal, goalKnown, isToday, unit }: {
  total: number | null; failed: boolean; goal: number | null; goalKnown: boolean; isToday: boolean; unit: VolumeUnit;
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
        <Text className="text-muted-foreground text-sm">{isToday ? 'Set a goal to fill the glass.' : 'No goal for this day.'}</Text>
      ) : null}
    </View>
  );
}
