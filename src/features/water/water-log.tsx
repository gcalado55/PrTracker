import * as React from 'react';
import { View } from 'react-native';

import { GoalSummary } from '@/components/goal-summary';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { formatVolume, formatVolumeLeft, formatVolumeValue, type VolumeUnit, volumeLabel } from '@/lib/volume';

import { confirmAdded, confirmRemoved } from './announce';
import { EntryDialog } from './entry-dialog';
import { QuickAdd } from './quick-add';
import { ReminderSettingsSection } from './reminder-settings';
import { WaterReadError } from './read-status';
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

      <GoalSummary
        testID="water"
        visual={(width) => <WaterVisual width={width} fill={total === null ? 0 : goalRead.ready ? fillOf(total, goal) : 0} />}
        value={total === null ? null : formatVolumeValue(total, unit)}
        unit={volumeLabel(unit)}
        goal={total !== null && goal !== null ? {
          detail: `of ${formatVolume(goal, unit)} · ${goalPercent(total, goal)}%`,
          left: formatVolumeLeft(total, goal, unit),
          reached: goalReached(total, goal),
        } : null}
        hint={total === null ? (read.error ? null : 'Loading…') : !goalRead.ready ? null : isToday ? 'Set a goal to fill the glass.' : 'No goal for this day.'}
        // A change counts from today on, so earlier days don't offer it.
        button={isToday && goalRead.ready ? { name: 'daily goal', isSet: goal !== null, onPress: () => setEditingGoal(true) } : null}
      />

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
