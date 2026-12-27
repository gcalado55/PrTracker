import * as React from 'react';

import { Text } from '@/components/ui/text';
import { type WeekCircle, WeekCircles } from '@/components/week-circles';
import { TodaySection } from '@/features/today/today-section';

import { useWaterEntries } from './use-water';
import { barsIn, type GoalChange, periodOf, startOfDay, summarizePeriod, totalsByDay } from './water-model';

/** This week, Monday to Sunday: which days reached their goal. Always the current week. Hidden while no day has a goal. */
export function GoalWeek({ now, goals, first }: { now: Date; goals: GoalChange[]; first: Date | null }) {
  const today = startOfDay(now);
  const week = periodOf('week', today);
  const read = useWaterEntries(week.start, week.end);
  const totals = totalsByDay(read.entries);
  const bars = barsIn(week, totals, goals, today);
  const { goalDays, goalDaysOf } = summarizePeriod(week, totals, goals, first, today);

  // A failed read is reported by the day's total above; showing missed days here would be wrong.
  if (!read.ready || !bars.some((bar) => bar.goalMl !== null)) return null;

  const days = bars.map((bar): WeekCircle => {
    const isToday = bar.start.getTime() === today.getTime();
    const day = { date: bar.start, isToday };
    if (bar.future) return { ...day, state: 'future', status: 'still to come' };
    if (bar.reached) return { ...day, state: 'done', status: 'goal reached' };
    if (bar.goalMl === null) return { ...day, state: 'none', status: 'no goal' };
    if (isToday) return { ...day, state: 'open', status: 'goal not reached yet' };
    // Days before the first drink ever logged aren't missed.
    if (!first || bar.start < startOfDay(first)) return { ...day, state: 'none', status: 'before your first drink' };
    return { ...day, state: 'missed', status: 'goal not reached' };
  });

  return (
    <TodaySection icon="calendar" title="This week" detail={goalDaysOf ? `${goalDays} of ${goalDaysOf} goal days` : undefined}>
      <WeekCircles days={days} />
      {goalDaysOf ? null : <Text className="text-muted-foreground text-sm">Reach your goal today to get your first check.</Text>}
    </TodaySection>
  );
}
