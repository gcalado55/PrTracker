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

/** Monday first. 1 Jan 2024 was a Monday. */
const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(new Date(2024, 0, 1 + i))
);
const monthName = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });

const dayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const monthOf = (d: Date, months = 0) => new Date(d.getFullYear(), d.getMonth() + months, 1);

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Date;
  /** Called with the day's local midnight. */
  onChange: (day: Date) => void;
};

/** Pick one day, today at the latest: a tap chooses it and closes. Looks like the chart's range picker. */
export function DayPicker({ open, onOpenChange, value, onChange }: Props) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {/* p-3 keeps each day at least 40 px wide on a 360 px screen. */}
      <AlertDialogContent className="w-[340px] max-w-full gap-3 p-3">
        {/* Mounted only while open, so it starts on `value`'s month every time. */}
        <DayCalendar
          value={value}
          onChange={(day) => {
            onChange(day);
            onOpenChange(false);
          }}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DayCalendar({ value, onChange }: Pick<Props, 'value' | 'onChange'>) {
  const [today] = React.useState(() => dayOf(new Date()));
  const [month, setMonth] = React.useState(() => monthOf(value));
  const chosen = dayOf(value).getTime();
  const isCurrentMonth = month.getTime() === monthOf(today).getTime();

  // Blanks before the 1st put it on its weekday. Always six rows, so the dialog keeps its size.
  const blanks = (month.getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const weeks = Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const date = w * 7 + i - blanks + 1;
      return date >= 1 && date <= count ? new Date(month.getFullYear(), month.getMonth(), date) : null;
    })
  );

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Date</AlertDialogTitle>
      </AlertDialogHeader>
      <View className="flex-row items-center justify-between">
        <Button testID="day-previous-month" variant="ghost" size="icon" onPress={() => setMonth(monthOf(month, -1))} accessibilityLabel="Previous month">
          <Icon name="back" size={18} color="foreground" />
        </Button>
        <Text accessibilityLiveRegion="polite" className="font-semibold">{monthName.format(month)}</Text>
        <Button testID="day-next-month" variant="ghost" size="icon" disabled={isCurrentMonth} onPress={() => setMonth(monthOf(month, 1))} accessibilityLabel="Next month">
          <Icon name="next" size={18} color={isCurrentMonth ? 'muted-foreground' : 'foreground'} />
        </Button>
      </View>
      <View>
        <View className="flex-row" aria-hidden>
          {WEEKDAYS.map((w, i) => (
            <Text key={i} className="text-muted-foreground flex-1 text-center text-xs">{w}</Text>
          ))}
        </View>
        {weeks.map((week, w) => (
          <View key={w} className="flex-row">
            {week.map((day, i) => {
              if (!day) return <View key={i} className="h-10 flex-1" />;
              const disabled = day > today;
              const selected = day.getTime() === chosen;
              return (
                <Pressable
                  key={i}
                  testID={`day-${day.getDate()}`}
                  className="h-10 flex-1 items-center justify-center"
                  disabled={disabled}
                  onPress={() => onChange(day)}
                  accessibilityRole="button"
                  accessibilityState={{ disabled, selected }}
                  accessibilityLabel={fullDate.format(day)}>
                  {/* Numeric radius and key: see range-picker.tsx (Android draws a square otherwise). */}
                  <View
                    key={selected ? 'chosen' : 'day'}
                    style={{ borderRadius: 16 }}
                    className={cn('h-8 w-8 items-center justify-center', selected && 'bg-primary')}>
                    <Text
                      className={cn(
                        'text-sm',
                        selected && 'text-primary-foreground font-semibold',
                        !selected && day.getTime() === today.getTime() && 'font-bold',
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
      <AlertDialogFooter>
        <AlertDialogCancel>
          <Text>Cancel</Text>
        </AlertDialogCancel>
      </AlertDialogFooter>
    </>
  );
}
