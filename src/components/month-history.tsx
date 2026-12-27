import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useRubberCardMotion } from '@/components/rubber-card-motion';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** Rows a month shows before "Show all". */
const PREVIEW = 5;

type HistoryProps = {
  /** Starts every testID inside, e.g. "weigh-in". */
  testID: string;
  /** Newest first. */
  years: number[];
  year: number;
  onYear: (year: number) => void;
  /** The year's `MonthSection`s, newest first. */
  children: React.ReactNode;
};

/** A long history, one year at a time and month by month, straight on the background (Weigh-ins, an exercise's History). */
export function MonthHistory({ testID, years, year, onYear, children }: HistoryProps) {
  const earlier = years[years.indexOf(year) + 1];
  return (
    <View testID={`${testID}-list`} className="gap-6">
      {years.length > 1 ? (
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {years.map((y) => (
            <Pressable
              key={y}
              testID={`${testID}-year-${y}`}
              onPress={() => onYear(y)}
              accessibilityRole="radio"
              accessibilityState={{ checked: y === year }}
              hitSlop={4}
              className={cn(
                'min-h-10 items-center justify-center rounded-lg px-4',
                y === year ? 'bg-accent' : 'bg-foreground/5 active:bg-muted'
              )}>
              <Text className={cn('text-sm', y === year ? 'text-accent-foreground font-semibold' : 'text-muted-foreground')}>
                {y}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {children}

      {earlier !== undefined ? (
        <Button testID={`${testID}-earlier`} variant="outline" onPress={() => onYear(earlier)}>
          <Text>See {earlier}</Text>
        </Button>
      ) : null}
    </View>
  );
}

type MonthProps = {
  /** As in `MonthHistory`. */
  testID: string;
  /** "2026-12" */
  id: string;
  /** "December" */
  title: string;
  /** "11 weigh-ins" */
  subtitle: string;
  /** The month in one number, with the words beside it. */
  summary: { value: string; label: string } | null;
  /** "−0.3 kg vs Nov" */
  comparison: string | null;
  /** One `DayRow` each, newest first. */
  rows: React.ReactElement[];
};

/** A month: its summary and how it compares, then its latest rows. */
export function MonthSection({ testID, id, title, subtitle, summary, comparison, rows }: MonthProps) {
  const motion = useRubberCardMotion();
  const [all, setAll] = React.useState(false);
  // One hidden row isn't worth a button.
  const canExpand = rows.length > PREVIEW + 1;

  return (
    <Animated.View testID={`${testID}-month-${id}`} onLayout={motion.onLayout} style={motion.style}>
      <View className="flex-row items-end justify-between gap-3 pb-2">
        <View className="shrink">
          <Text role="heading" aria-level={3} className="text-base font-semibold">{title}</Text>
          <Text className="text-muted-foreground text-sm">{subtitle}</Text>
        </View>
        <View className="items-end">
          {summary ? (
            <View className="flex-row items-baseline gap-1.5">
              <Text className="text-2xl font-bold">{summary.value}</Text>
              <Text className="text-muted-foreground text-sm">{summary.label}</Text>
            </View>
          ) : null}
          {comparison ? <Text className="text-muted-foreground text-sm">{comparison}</Text> : null}
        </View>
      </View>

      {canExpand && !all ? rows.slice(0, PREVIEW) : rows}

      {canExpand ? (
        <>
          <Separator />
          <Pressable
            testID={`${testID}-more-${id}`}
            onPress={() => setAll((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded: all }}
            className="min-h-12 justify-center active:opacity-70">
            <Text className="text-muted-foreground text-sm font-medium">{all ? 'Show fewer' : `Show all ${rows.length}`}</Text>
          </Pressable>
        </>
      ) : null}
    </Animated.View>
  );
}

type RowProps = {
  /** As in `MonthHistory`. */
  testID: string;
  date: Date;
  /** "Wed" */
  weekday: string;
  /** Since the entry before, e.g. "+0.8". */
  change: string | null;
  value: string;
  accessibilityLabel: string;
  open: boolean;
  onToggle: () => void;
  /** Shown below the row while it's open. */
  children: React.ReactNode;
};

/** One day: its date, the change and the value. Tapping it opens its details. */
export function DayRow({ testID, date, weekday, change, value, accessibilityLabel, open, onToggle, children }: RowProps) {
  return (
    <View>
      <Separator />
      <Pressable
        testID={`${testID}-row`}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={accessibilityLabel}
        className="min-h-12 flex-row items-center gap-3 active:opacity-70">
        {/* Day first in every language, so the numbers line up. */}
        <Text className="min-w-6 font-semibold">{date.getDate()}</Text>
        <Text className="text-muted-foreground flex-1 text-sm">{weekday}</Text>
        {change !== null ? <Text className="text-muted-foreground text-sm">{change}</Text> : null}
        <Text className="min-w-20 text-right font-semibold">{value}</Text>
      </Pressable>
      {open ? <Animated.View entering={FadeIn.duration(180)}>{children}</Animated.View> : null}
    </View>
  );
}
