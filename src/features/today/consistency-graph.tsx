import { View } from 'react-native';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { TodaySection } from './today-section';
import { activityStatus, activityWeeks, dayKey, daysTrained, monthStarts, weekSummary, type ActivityDay } from './today-model';

type Status = ReturnType<typeof activityStatus>;
const DONE = 'bg-primary-text/85 dark:bg-primary-text/65';
const STATUS_STYLE: Record<Status, string> = {
  none: 'bg-foreground/10',
  done: DONE,
  partial: 'bg-primary-text/30',
  missed: 'bg-destructive/60',
};
const LEGEND = [['done', 'Done'], ['partial', 'Partial'], ['missed', 'Missed']] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const GAP = 4;
/** Phones always fill the page's width. On a tablet or in a browser, the squares stop growing here. */
const MAX_WIDTH = 560;
const LABEL = 'text-muted-foreground text-[11px] leading-[14px]';
const LABEL_MAX_SCALE = 1.2;
/** Fits a W at the largest label size. */
const LETTER_WIDTH = 14;

/** One status square, as wide as its column. Partial is half full and missed has a cross, so neither relies on color alone. */
function StatusCell({ status, isToday, future }: { status: Status; isToday?: boolean; future?: boolean }) {
  return <View className={cn('aspect-square w-full items-center justify-center overflow-hidden rounded-[3px]', STATUS_STYLE[status], future && 'opacity-40')}>
    {status === 'partial' ? <View className={cn('absolute inset-x-0 bottom-0 h-1/2', DONE)} /> : null}
    {status === 'missed' ? <Icon name="close" size={12} weight="bold" color="foreground" /> : null}
    {isToday ? <View className="absolute inset-0 rounded-[3px] border-2 border-foreground" /> : null}
  </View>;
}

/** The last 12 weeks, a column per week, across the whole section. */
export function ConsistencyGraph({ days, now, unavailable }: { days: ActivityDay[]; now: Date; unavailable: boolean }) {
  const weeks = activityWeeks(days);
  const months = monthStarts(weeks);
  const today = dayKey(now);
  const trained = daysTrained(days);
  return <TodaySection icon="progress" title="Consistency" detail={unavailable ? undefined : `${trained} ${trained === 1 ? 'day' : 'days'} trained in ${weeks.length} weeks`}>
    {unavailable ? <Text className="text-muted-foreground">Activity history unavailable.</Text> : <>
      <View testID="consistency-graph" className="w-full" style={{ gap: GAP, maxWidth: MAX_WIDTH }}>
        <View className="flex-row" style={{ gap: GAP }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
          <View style={{ width: LETTER_WIDTH }} />
          {months.map((month, index) => <View key={index} className="h-4 flex-1">
            {/* Wider than its column: the next columns have no name of their own. */}
            {month ? <Text numberOfLines={1} maxFontSizeMultiplier={LABEL_MAX_SCALE} className={cn(LABEL, 'absolute left-0 top-0 w-12')}>{month.toLocaleDateString(undefined, { month: 'short' })}</Text> : null}
          </View>)}
        </View>
        <View className="flex-row" style={{ gap: GAP }}>
          <View style={{ width: LETTER_WIDTH }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
            {/* Out of the layout, so the squares alone set the height. Large text would otherwise push the letters off their rows. */}
            <View className="absolute inset-0" style={{ gap: GAP }}>
              {DAYS.map((day, index) => <View key={index} className="flex-1 justify-center"><Text maxFontSizeMultiplier={LABEL_MAX_SCALE} className={LABEL}>{day}</Text></View>)}
            </View>
          </View>
          {weeks.map((week, index) => <View key={index} accessible accessibilityLabel={weekSummary(week)} className="flex-1" style={{ gap: GAP }}>
            {week.map((day, dayIndex) => <StatusCell key={dayIndex} status={day ? activityStatus(day) : 'none'} isToday={!!day && dayKey(day.date) === today} future={day?.future} />)}
          </View>)}
        </View>
      </View>
      <View className="flex-row flex-wrap gap-3">
        {LEGEND.map(([status, label]) => <View key={status} className="flex-row items-center gap-1.5">
          <View className="w-4"><StatusCell status={status} /></View>
          <Text className="text-xs text-muted-foreground">{label}</Text>
        </View>)}
      </View>
    </>}
  </TodaySection>;
}
