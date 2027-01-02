import * as React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { TodaySection } from './today-section';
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
  const [width,setWidth]=React.useState(0);
  const gap = 4;
  const cell = Math.max(1,(width-12-gap*weeks.length)/Math.max(1,weeks.length));
  const empty = !days.some(day => day.completed || day.partial || day.missed);
  return <TodaySection icon="progress" title="Consistency" detail={`Last ${weeks.length || 12} weeks`}>
    {unavailable ? <Text className="text-muted-foreground">Activity history unavailable.</Text> : <>
      <View className="w-full flex-row" style={{ gap }} onLayout={event=>setWidth(event.nativeEvent.layout.width)}>
        <View style={{ width: 12, gap }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <Text key={index} className="text-muted-foreground" style={{ fontSize: 9, height: cell, lineHeight: cell }}>{day}</Text>)}
        </View>
        {weeks.map((week, index) => <View key={index} accessible accessibilityLabel={week.filter((day): day is ActivityDay => day !== null).map(description).join('; ')} style={{ gap,flex:1,minWidth:0 }}>
          {week.map((day, dayIndex) => <View key={dayIndex} className={'rounded-[2px] ' + STATUS_STYLE[day ? activityStatus(day) : 'none']} style={{ width:'100%',aspectRatio:1 }} />)}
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
  </TodaySection>;
}
