import * as React from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';

import { Icon, type IconName } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/**
 * What a day's circle shows. Each has its own shape, so none depends on color.
 * With a record, done: lime check. partial: a ring filled to `share`, 0 to 1. logged: `icon`, when there was nothing to measure it against.
 * Without, missed: red X. open: hourglass, today and still possible. planned: barbell, a later day with a workout. none: blank, nothing to say. future: faded.
 */
export type DayMark =
  | { state: 'done' | 'missed' | 'open' | 'planned' | 'none' | 'future' }
  | { state: 'partial'; share: number }
  | { state: 'logged'; icon: IconName };

export type TrackerDay = {
  date: Date;
  isToday: boolean;
  mark: DayMark;
  /** What happened that day, for screen readers: "weighed in", "2,000 ml, goal reached". Null while it's being read. */
  status: string | null;
};

type Props = {
  testID: string;
  /** The line above the days, at the left: "This week", or the shown day. */
  title: string;
  titleTestID?: string;
  /** At the right of the title. */
  action?: React.ReactNode;
  /** Monday to Sunday. Null without a goal: there's nothing to track, so only the title's line shows. */
  days: TrackerDay[] | null;
  /** For a page about one day: which day it shows, and what tapping another one does. */
  selected?: Date;
  onDay?: (day: Date) => void;
  /** Lets days still to come be tapped, for a page that shows what's planned. */
  canPickFuture?: boolean;
};

const LETTER = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
/** Letters share a row of seven, so they grow only a little with the phone's text size. */
const LETTER_MAX_SCALE = 1.6;

/** The week at the top of a page that has a goal, a circle per day. Used on Progress, Water and Today. */
export function WeekTracker({ testID, title, titleTestID, action, days, selected, onDay, canPickFuture }: Props) {
  return (
    <View testID={testID} className="gap-1">
      {/* With large text the action goes under the title when both don't fit. */}
      <View className="flex-row flex-wrap items-center justify-between gap-x-2">
        <Text testID={titleTestID} role="heading" aria-level={2} accessibilityLiveRegion={onDay ? 'polite' : undefined} className="shrink font-semibold">{title}</Text>
        {action}
      </View>
      {days ? (
        // A little wider than the page, so the circles, not the highlight, line up with it.
        <View className="-mx-1 flex-row" accessibilityLabel={onDay ? 'Select a day' : undefined}>
          {days.map((day, index) => (
            <Day key={day.date.getTime()} testID={`${testID}-day-${index}`} day={day} selected={selected?.getTime() === day.date.getTime()} onDay={onDay} canPickFuture={canPickFuture} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const CELL = 'min-h-16 flex-1 items-center justify-center gap-1 rounded-lg py-1.5';

function Day({ testID, day: { date, isToday, mark, status }, selected, onDay, canPickFuture }: {
  testID: string; day: TrackerDay; selected: boolean; onDay?: (day: Date) => void; canPickFuture?: boolean;
}) {
  const label = `${date.toLocaleDateString(undefined, { dateStyle: 'full' })}${isToday ? ', today' : ''}${status ? `: ${status}` : ''}`;
  const content = (
    <>
      <Text maxFontSizeMultiplier={LETTER_MAX_SCALE}
        className={cn('text-xs', selected ? 'text-accent-foreground font-semibold' : 'text-muted-foreground', isToday && 'font-bold', isToday && !selected && 'text-foreground')}>
        {LETTER.format(date)}
      </Text>
      <DayCircle mark={mark} isToday={isToday} />
    </>
  );
  if (!onDay) return <View testID={testID} accessible accessibilityLabel={label} className={CELL}>{content}</View>;
  const blocked = mark.state === 'future' && !canPickFuture;
  return (
    <Pressable testID={testID} disabled={blocked} onPress={() => onDay(date)}
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled: blocked }} aria-pressed={selected}
      className={cn(CELL, selected ? 'bg-accent' : 'active:opacity-70')}>
      {content}
    </Pressable>
  );
}

const SIZE = 32;

function DayCircle({ mark, isToday }: { mark: DayMark; isToday: boolean }) {
  if (mark.state === 'partial') return <ShareRing share={mark.share} />;
  const { state } = mark;
  return (
    // Radius as a number: `rounded-full` draws a square on Android.
    <View
      key={state === 'done' || state === 'missed' ? state : 'empty'}
      style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2 }}
      className={cn(
        'items-center justify-center',
        state === 'done' ? 'bg-primary' : state === 'missed' ? 'bg-destructive/15' : 'bg-foreground/5',
        isToday && state === 'open' && 'border-foreground/40 border-2',
        state === 'future' && 'opacity-40'
      )}>
      {state === 'done' ? <Icon name="done" size={16} color="primary-foreground" weight="bold" />
        : state === 'missed' ? <Icon name="close" size={14} color="destructive" weight="bold" />
        : state === 'open' ? <Icon name="pending" size={14} color="muted-foreground" weight="bold" />
        : state === 'planned' ? <Icon name="exercises" size={14} color="muted-foreground" weight="bold" />
        : state === 'logged' ? <Icon name={mark.icon} size={14} color="muted-foreground" weight="fill" /> : null}
    </View>
  );
}

const STROKE = 4;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/** The day's share of its goal. */
function ShareRing({ share }: { share: number }) {
  const track = useResolveClassNames('text-foreground').color as string | undefined;
  const fill = useResolveClassNames('text-primary-text').color as string | undefined;
  return (
    <Svg width={SIZE} height={SIZE}>
      <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={track} strokeOpacity={0.14} strokeWidth={STROKE} fill="none" />
      <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={fill} strokeWidth={STROKE} strokeLinecap="round" fill="none"
        strokeDasharray={[LENGTH * share, LENGTH]} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} />
    </Svg>
  );
}
