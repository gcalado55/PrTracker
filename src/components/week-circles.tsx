import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export type WeekCircle = {
  date: Date;
  /** done: lime check. missed: red X. open: today, still possible. future: faded. none: nothing to show. */
  state: 'done' | 'missed' | 'open' | 'future' | 'none';
  isToday: boolean;
  /** What happened that day, for screen readers: "weighed in", "goal reached". */
  status: string;
};

const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
const WEEKDAY_LONG = new Intl.DateTimeFormat(undefined, { weekday: 'long' });

/** A row of days with a circle each, Monday to Sunday. Used by weigh-ins and water. */
export function WeekCircles({ days }: { days: WeekCircle[] }) {
  return (
    <View className="flex-row justify-between">
      {days.map(({ date, state, isToday, status }) => (
        <View
          key={date.getTime()}
          testID="week-day"
          className="items-center gap-1.5"
          accessible
          accessibilityLabel={`${WEEKDAY_LONG.format(date)}: ${status}`}>
          <Text className={cn('text-xs', isToday ? 'font-bold' : 'text-muted-foreground')}>{WEEKDAY.format(date)}</Text>
          {/* Radius as a number: `rounded-full` draws a square on Android. */}
          <View
            key={state === 'done' || state === 'missed' ? state : 'empty'}
            style={{ borderRadius: 16 }}
            className={cn(
              'h-8 w-8 items-center justify-center',
              state === 'done' ? 'bg-primary' : state === 'missed' ? 'bg-destructive/15' : 'bg-foreground/5',
              isToday && state !== 'done' && 'border-foreground/40 border-2',
              state === 'future' && 'opacity-40'
            )}>
            {state === 'done' ? (
              <Icon name="done" size={16} color="primary-foreground" weight="bold" />
            ) : state === 'missed' ? (
              <Icon name="close" size={14} color="destructive" weight="bold" />
            ) : state === 'open' ? (
              <Icon name="pending" size={14} color="muted-foreground" weight="bold" />
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}
