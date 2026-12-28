import { type DayMark, WeekTracker } from '@/components/week-tracker';
import { formatVolume, type VolumeUnit } from '@/lib/volume';

import { Arrows } from './arrows';
import { formatDay } from './format';
import { addDays, dayKey, sameDayInWeek, type WeekMark } from './water-model';

type Props = {
  /** The day Log shows. */
  day: Date;
  /** Whether there's a goal to track. Without one there's no week, and the arrows move by a day. */
  tracked: boolean;
  now: Date;
  /** Its week, Monday to Sunday. Null while it's being read: the days can be chosen, but say nothing yet. */
  marks: WeekMark[] | null;
  dates: Date[];
  unit: VolumeUnit;
  onDay: (day: Date) => void;
};

/** The shown day and arrows. With a goal, also its week: tap a day to show it. */
export function WeekPicker({ day, tracked, now, marks, dates, unit, onDay }: Props) {
  const shown = dayKey(day);
  const today = dayKey(now);
  return (
    <WeekTracker
      testID="water-week"
      title={formatDay(day, now)}
      titleTestID="water-day"
      action={tracked ? (
        <Arrows testID="water-week" previous="Previous week" next="Next week" newer={!dates.some((date) => dayKey(date) === today)} onMove={(by) => onDay(sameDayInWeek(day, by, now))} />
      ) : (
        <Arrows testID="water-day" previous="Previous day" next="Next day" newer={shown < today} onMove={(by) => onDay(addDays(day, by))} />
      )}
      days={tracked ? dates.map((date, index) => {
        const mark = marks?.[index];
        const key = dayKey(date);
        return { date, isToday: key === today, mark: mark ? markOf(mark) : { state: key > today ? 'future' : 'none' }, status: mark ? describe(mark, unit) : null };
      }) : null}
      selected={dates.find((date) => dayKey(date) === shown)}
      onDay={onDay}
    />
  );
}

function markOf({ state, share }: WeekMark): DayMark {
  if (state === 'partial') return { state, share };
  if (state === 'logged') return { state, icon: 'water' };
  return { state: state === 'reached' ? 'done' : state };
}

function describe({ state, ml, share, isToday }: WeekMark, unit: VolumeUnit): string {
  const amount = ml === null ? '' : formatVolume(ml, unit);
  switch (state) {
    case 'reached': return `${amount}, goal reached`;
    case 'partial': return `${amount}${isToday ? ' so far' : ''}, ${Math.floor(share * 100)}% of the goal`;
    case 'logged': return `${amount}${isToday ? ' so far' : ''}, no goal`;
    case 'open': return 'nothing logged yet';
    case 'missed':
    case 'none': return 'nothing logged';
    case 'future': return 'still to come';
  }
}
