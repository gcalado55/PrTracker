import { useWindowDimensions, View } from 'react-native';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { TodaySection } from './today-section';
import { activityStatus, activityWeeks, weekSummary, type ActivityDay } from './today-model';

const STATUS_STYLE = {
  none: 'bg-foreground/10',
  done: 'bg-primary-text/65',
  partial: 'bg-primary-text/30',
  missed: 'bg-destructive/60',
};
const LEGEND = [['done', 'Done'], ['partial', 'Partial'], ['missed', 'Missed']] as const;

/** One status square. Missed also gets a cross, so it never relies on telling red from green. */
function StatusCell({ status, size }: { status: keyof typeof STATUS_STYLE; size: number }) {
  return <View className={'items-center justify-center rounded-[2px] ' + STATUS_STYLE[status]} style={{ width: size, height: size }}>
    {status === 'missed' ? <Icon name="close" size={Math.round(size * 0.7)} weight="bold" color="foreground" /> : null}
  </View>;
}

/** The square grid and color treatment from the approved Today preview. */
export function ConsistencyGraph({ days, unavailable }: { days: ActivityDay[]; unavailable: boolean }) {
  const weeks = activityWeeks(days);
  const { width } = useWindowDimensions();
  const gap = 4;
  const cell = Math.min(18, Math.max(8, Math.floor((width - 72 - 18 - gap * Math.max(0, weeks.length - 1)) / Math.max(1, weeks.length))));
  return <TodaySection icon="progress" title="Consistency" detail={`Last ${weeks.length || 12} weeks`}>
    {unavailable ? <Text className="text-muted-foreground">Activity history unavailable.</Text> : <>
      <View className="flex-row" style={{ gap }}>
        <View style={{ width: 12, gap }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <View key={index} className="justify-center" style={{ height: cell }}><Text maxFontSizeMultiplier={1.2} className="text-muted-foreground" style={{ fontSize: 9, lineHeight: 12 }}>{day}</Text></View>)}
        </View>
        {weeks.map((week, index) => <View key={index} accessible accessibilityLabel={weekSummary(week)} style={{ gap }}>
          {week.map((day, dayIndex) => <StatusCell key={dayIndex} status={day ? activityStatus(day) : 'none'} size={cell} />)}
        </View>)}
      </View>
      <View className="flex-row flex-wrap gap-3">
        {LEGEND.map(([status, label]) => <View key={status} className="flex-row items-center gap-1.5">
          <StatusCell status={status} size={14} />
          <Text className="text-xs text-muted-foreground">{label}</Text>
        </View>)}
      </View>
    </>}
  </TodaySection>;
}
