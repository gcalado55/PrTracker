import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

import { addPeriods, daysIn, endOfToday, MAX_RANGE_YEARS, monthLabel, rangeWindow, startOf, type Window, windowLabel } from './periods';

/** Quick picks, all ending today. */
const PRESETS: { label: string; a11y: string; window: () => Window }[] = [
  { label: '1 mo', a11y: 'Last month', window: () => monthsBack(1) },
  { label: '3 mo', a11y: 'Last 3 months', window: () => monthsBack(3) },
  { label: '6 mo', a11y: 'Last 6 months', window: () => monthsBack(6) },
  { label: '1 yr', a11y: 'Last year', window: () => monthsBack(12) },
  { label: '2 yr', a11y: 'Last 2 years', window: () => monthsBack(24) },
];

function monthsBack(months: number): Window {
  const end = endOfToday();
  return { start: addPeriods(end, 'month', -months), end };
}

/** Monday first, like the weeks on the chart. 1 Jan 2024 was a Monday. */
const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(new Date(2024, 0, 1 + i))
);

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The window shown now; the calendar opens on it. */
  value: Window;
  onConfirm: (window: Window) => void;
};

/**
 * Pick the chart's date range: tap the first day, then the last (or the
 * same day again for one day). No day after today, and no range longer than
 * MAX_RANGE_YEARS: days too far from the first tap are greyed out.
 */
export function RangePicker({ open, onOpenChange, value, onConfirm }: Props) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="w-[340px] max-w-full gap-3 p-4">
        {/* Mounted only while open, so it starts from `value` every time. */}
        <RangeCalendar
          value={value}
          onConfirm={(w) => {
            onConfirm(w);
            onOpenChange(false);
          }}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RangeCalendar({ value, onConfirm }: { value: Window; onConfirm: (window: Window) => void }) {
  const today = startOf(new Date(), 'day');
  const [first, setFirst] = React.useState(value.start);
  // null while waiting for the second tap.
  const [last, setLast] = React.useState<Date | null>(addPeriods(value.end, 'day', -1));
  const [month, setMonth] = React.useState(() => startOf(addPeriods(value.end, 'day', -1), 'month'));

  const isCurrentMonth = month.getTime() === startOf(today, 'month').getTime();
  // While picking the last day: it has to be within MAX_RANGE_YEARS of the first, either way.
  const limitAfter = addPeriods(first, 'year', MAX_RANGE_YEARS);
  const limitBefore = addPeriods(first, 'year', -MAX_RANGE_YEARS);

  function tap(day: Date) {
    if (last !== null) {
      setFirst(day);
      setLast(null);
    } else if (day < first) {
      setLast(first);
      setFirst(day);
    } else {
      setLast(day);
    }
  }

  function preset(w: Window) {
    setFirst(w.start);
    setLast(addPeriods(w.end, 'day', -1));
    setMonth(startOf(today, 'month'));
  }

  // The month's days, with blanks before the 1st so it starts on its weekday (Monday first).
  const cells: (Date | null)[] = Array.from({ length: (month.getDay() + 6) % 7 }, () => null);
  for (let d = month; d.getMonth() === month.getMonth(); d = addPeriods(d, 'day', 1)) cells.push(d);
  // Always six rows, so the dialog keeps its size (and its buttons their place) from month to month.
  while (cells.length < 42) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  const chosen = last ? rangeWindow(first, last) : null;

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Dates</AlertDialogTitle>
      </AlertDialogHeader>

      <View className="flex-row flex-wrap gap-2">
        {PRESETS.map((p) => {
          // Green while the picked days are exactly this preset's.
          const w = p.window();
          const active =
            last !== null &&
            first.getTime() === w.start.getTime() &&
            last.getTime() === addPeriods(w.end, 'day', -1).getTime();
          return (
            <Button
              key={p.label}
              testID="range-preset"
              size="sm"
              variant="secondary"
              className={cn('h-12 min-w-14 flex-1 px-1', active && 'bg-accent')}
              onPress={() => preset(w)}
              accessibilityLabel={p.a11y}
              accessibilityState={{ selected: active }}>
              <Text className={cn('text-xs', active && 'font-semibold text-accent-foreground')}>{p.label}</Text>
            </Button>
          );
        })}
      </View>

      <View className="flex-row items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          onPress={() => setMonth(addPeriods(month, 'month', -1))}
          accessibilityLabel="Previous month">
          <Icon name="back" size={18} color="foreground" />
        </Button>
        <Text className="font-semibold">{monthLabel(month)}</Text>
        <Button
          variant="ghost"
          size="icon"
          disabled={isCurrentMonth}
          onPress={() => setMonth(addPeriods(month, 'month', 1))}
          accessibilityLabel="Next month">
          <Icon name="next" size={18} color={isCurrentMonth ? 'muted-foreground' : 'foreground'} />
        </Button>
      </View>

      <View>
        <View className="flex-row">
          {WEEKDAYS.map((w, i) => (
            <Text key={i} className="text-muted-foreground flex-1 text-center text-xs">
              {w}
            </Text>
          ))}
        </View>
        {weeks.map((week, w) => (
        <View key={w} className="flex-row">
          {week.map((day, i) => {
            if (!day) return <View key={i} className="h-10 flex-1" />;
            const t = day.getTime();
            const disabled = day > today || (last === null && (day >= limitAfter || day <= limitBefore));
            const isFirst = t === first.getTime();
            const isLast = last !== null && t === last.getTime();
            const inRange = last !== null && first < last && day >= first && day <= last;
            const isEnd = isFirst || isLast;
            return (
              <Pressable
                key={i}
                testID="range-day"
                className="h-10 flex-1 items-center justify-center"
                disabled={disabled}
                onPress={() => tap(day)}
                accessibilityRole="button"
                accessibilityState={{ disabled, selected: isEnd }}
                accessibilityLabel={windowLabel(rangeWindow(day, day))}>
                {inRange ? (
                  <View
                    className="bg-primary/20 absolute top-1 bottom-1"
                    style={{ left: isFirst ? '50%' : 0, right: isLast ? '50%' : 0 }}
                  />
                ) : null}
                {/* Radius as a number: `rounded-full` (an infinite radius) draws a square on Android.
                    Keyed on isEnd so the circle is a new view when it turns on: Android drew a
                    square when only the fill was added to an existing view. */}
                <View
                  key={isEnd ? 'end' : 'day'}
                  style={{ borderRadius: 16 }}
                  className={cn('h-8 w-8 items-center justify-center', isEnd && 'bg-primary')}>
                  <Text
                    className={cn(
                      'text-sm',
                      isEnd && 'text-primary-foreground font-semibold',
                      !isEnd && t === today.getTime() && 'font-bold',
                      disabled && 'opacity-30'
                    )}>
                    {day.getDate()}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        ))}
      </View>

      <Text testID="range-summary" className="text-muted-foreground text-center text-sm">
        {chosen
          ? `${windowLabel(chosen)} · ${daysIn(chosen) === 1 ? '1 day' : `${daysIn(chosen)} days`}`
          : `Now tap the last day (up to ${MAX_RANGE_YEARS} years).`}
      </Text>

      <AlertDialogFooter>
        <AlertDialogCancel>
          <Text>Cancel</Text>
        </AlertDialogCancel>
        <Button testID="range-confirm" disabled={!chosen} onPress={() => chosen && onConfirm(chosen)}>
          <Text>Show</Text>
        </Button>
      </AlertDialogFooter>
    </>
  );
}
