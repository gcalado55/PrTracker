import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { formatVolume, type VolumeUnit } from '@/lib/volume';

import { EntryDialog, type EntryTarget } from './entry-dialog';
import { formatDay, formatTime } from './format';
import { PeriodSwitcher } from './period-switcher';
import { WaterReadError } from './read-status';
import { useFirstEntry, useWaterActions, useWaterEntries, useWaterGoals } from './use-water';
import { type DrinkDay, drinkDays, hasNewer, hasOlder, periodOf, shiftPeriod, type WaterEntry } from './water-model';

/**
 * The Drinks screen: a month at a time, one row per day with its total and a
 * check when the goal was reached. Tapping a day opens its drinks, and tapping
 * a drink changes or deletes it. `day` starts open.
 */
export function DrinkList({ day, now, unit }: { day: Date; now: Date; unit: VolumeUnit }) {
  const [period, setPeriod] = React.useState(() => periodOf('month', day));
  // undefined: nothing tapped yet, so `day` is open, or the newest day when `day` has no drinks.
  const [openKey, setOpenKey] = React.useState<string | null | undefined>(undefined);
  const [target, setTarget] = React.useState<EntryTarget | null>(null);
  const read = useWaterEntries(period.start, period.end);
  const goalRead = useWaterGoals();
  const firstRead = useFirstEntry();
  const actions = useWaterActions();

  const ready = read.ready && goalRead.ready && firstRead.ready;
  const days = React.useMemo(() => drinkDays(read.entries, goalRead.goals), [read.entries, goalRead.goals]);
  const start = days.find((d) => d.date.getTime() === day.getTime()) ?? days[0];
  const open = openKey === undefined ? start?.key : openKey;

  if (read.error || goalRead.error || firstRead.error) return <WaterReadError reads={[read, goalRead, firstRead]} />;
  if (firstRead.ready && !firstRead.first) {
    return <Text testID="drinks-empty" className="text-muted-foreground">No drinks yet. Log one on the Water tab.</Text>;
  }

  return (
    <View testID="drink-list" className="gap-3">
      <PeriodSwitcher period={period} older={hasOlder(period, firstRead.first)} newer={hasNewer(period, now)}
        onMove={(by) => { setPeriod(shiftPeriod(period, by)); setOpenKey(null); }} />
      {ready && !days.length ? <Text testID="drinks-month-empty" className="text-muted-foreground">Nothing logged this month.</Text> : null}
      {ready ? (
        <View>
          {days.map((d, index) => (
            <View key={d.key}>
              {index ? <Separator /> : null}
              <DayRow day={d} now={now} unit={unit} open={open === d.key} onToggle={() => setOpenKey(open === d.key ? null : d.key)}
                onEntry={(entry) => setTarget({ entry })} />
            </View>
          ))}
        </View>
      ) : null}
      <EntryDialog target={target} now={now} unit={unit} onClose={() => setTarget(null)} onDelete={actions.remove}
        onSave={async (ml, at, id) => { if (id) await actions.update(id, ml, at); }} />
    </View>
  );
}

function DayRow({ day, now, unit, open, onToggle, onEntry }: {
  day: DrinkDay; now: Date; unit: VolumeUnit; open: boolean; onToggle: () => void; onEntry: (entry: WaterEntry) => void;
}) {
  const count = day.entries.length === 1 ? '1 drink' : `${day.entries.length} drinks`;
  return (
    <View>
      <Pressable
        testID="drink-day"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        accessibilityLabel={`${formatDay(day.date, now)}: ${formatVolume(day.totalMl, unit)}, ${count}${day.reached ? ', goal reached' : ''}`}
        onPress={onToggle}
        className="min-h-14 flex-row items-center gap-3 active:opacity-70">
        {/* Wraps under the date with large text. */}
        <View className="flex-1 flex-row flex-wrap items-center justify-between gap-x-3">
          <View>
            <Text className="font-semibold">{formatDay(day.date, now)}</Text>
            <Text className="text-muted-foreground text-sm">{count}</Text>
          </View>
          <View className="flex-row items-center gap-3">
            {day.reached ? <Icon name="done" size={18} weight="bold" color="primary-text" /> : null}
            <Text className="font-semibold">{formatVolume(day.totalMl, unit)}</Text>
          </View>
        </View>
        <Icon name="next" size={16} color="muted-foreground" style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }} />
      </Pressable>
      {open ? (
        <Animated.View entering={FadeIn.duration(180)} className="bg-foreground/5 mb-3 rounded-lg px-4">
          {day.entries.map((entry, index) => (
            <View key={entry.id}>
              {index ? <Separator /> : null}
              <Pressable
                testID="water-entry"
                accessibilityRole="button"
                accessibilityLabel={`${formatVolume(entry.ml, unit)} at ${formatTime(entry.at)}. Edit`}
                onPress={() => onEntry(entry)}
                className="min-h-12 flex-row flex-wrap content-center items-center justify-between gap-x-3 active:opacity-70">
                <Text className="text-muted-foreground">{formatTime(entry.at)}</Text>
                <View className="flex-row items-center gap-4">
                  <Text>{formatVolume(entry.ml, unit)}</Text>
                  <Text className="text-muted-foreground font-medium text-sm">Edit</Text>
                </View>
              </Pressable>
            </View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}
