import { useWindowDimensions, View } from 'react-native';
import { GlassCard } from '@/components/glass/glass-card';
import { Text } from '@/components/ui/text';
import { activityStatus, activityWeeks, type ActivityDay } from './today-model';

const STATUS_STYLE = {
  none: 'bg-foreground/10',
  done: 'bg-primary-text/65',
  partial: 'bg-primary-text/30',
  missed: 'bg-destructive/60',
};
const LEGEND = [['done', 'Done'], ['partial', 'Partial'], ['missed', 'Missed']] as const;

function description(day: ActivityDay) {
  const state = day.future ? 'future date' : day.completed && day.partial ? `${day.completed} done, ${day.partial} partial` : day.completed ? `${day.completed} done` : day.partial ? `${day.partial} partial` : day.missed ? 'missed' : 'no recorded activity';
  return `${day.date.toLocaleDateString(undefined, { dateStyle: 'full' })}: ${state}`;
}

/** The square grid and color treatment from the approved Today preview. */
export function ConsistencyGraph({ days, unavailable }: { days: ActivityDay[]; unavailable: boolean }) {
  const weeks = activityWeeks(days);
  const { width } = useWindowDimensions();
  const gap = 4;
  const cell = Math.min(18, Math.max(8, Math.floor((width - 72 - 18 - gap * Math.max(0, weeks.length - 1)) / Math.max(1, weeks.length))));
  const empty = !days.some(day => day.completed || day.partial || day.missed);
  return <GlassCard className="gap-3 px-4 py-4">
    <View className="flex-row items-center justify-between">
      <Text className="text-base font-semibold">Consistency</Text>
      <Text className="text-xs text-muted-foreground">Last {weeks.length || 12} weeks</Text>
    </View>
    {unavailable ? <Text className="text-muted-foreground">Activity history unavailable.</Text> : <>
      <View className="flex-row" style={{ gap }}>
        <View style={{ width: 12, gap }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <Text key={index} className="text-muted-foreground" style={{ fontSize: 9, height: cell, lineHeight: cell }}>{day}</Text>)}
        </View>
        {weeks.map((week, index) => <View key={index} accessible accessibilityLabel={week.filter((day): day is ActivityDay => day !== null).map(description).join('; ')} style={{ gap }}>
          {week.map((day, dayIndex) => <View key={dayIndex} className={'rounded-[2px] ' + STATUS_STYLE[day ? activityStatus(day) : 'none']} style={{ width: cell, height: cell }} />)}
        </View>)}
      </View>
      <View className="flex-row flex-wrap gap-3">
        {LEGEND.map(([status, label]) => <View key={status} className="flex-row items-center gap-1.5">
          <View className={'h-2.5 w-2.5 rounded-[2px] ' + STATUS_STYLE[status]} />
          <Text className="text-xs text-muted-foreground">{label}</Text>
        </View>)}
      </View>
      {empty ? <Text className="text-sm text-muted-foreground">No recorded activity in this period.</Text> : null}
    </>}
  </GlassCard>;
}
