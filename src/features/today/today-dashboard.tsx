import * as React from 'react';
import { Pressable, View } from 'react-native';
import { useRootNavigationState } from 'expo-router';
import { GlassCard } from '@/components/glass/glass-card';
import { Text } from '@/components/ui/text';
import { ConsistencyGraph } from './consistency-graph';
import { dayKey, futureItems, itemsOn, templatesOn, weekDays } from './today-model';
import { useToday } from './use-today';
import { UnavailableEntry, UpcomingCard, WorkoutDetails } from './workout-card';

type Read = { isLoading: boolean; isFetching: boolean; error?: Error; refresh?: () => Promise<void> };
function ReadStatus({ reads }: { reads: Read[] }) {
  const failed = reads.filter(read => read.error);
  const retryable = failed.filter(read => read.refresh);
  return <View className="gap-1">
    {reads.some(read => read.isLoading || read.isFetching) ? <Text className="text-sm text-muted-foreground">Loading local data…</Text> : null}
    {failed.length ? <><Text className="text-sm text-destructive">Some local data could not be read.</Text>{retryable.length ? <Pressable accessibilityRole="button" onPress={() => { retryable.forEach(read => { void read.refresh?.(); }); }} className="min-h-10 justify-center"><Text className="font-semibold text-primary-text">Retry</Text></Pressable> : null}{retryable.length < failed.length ? <Text className="text-sm text-muted-foreground">Retry is unavailable for some local reads.</Text> : null}</> : null}
  </View>;
}

export function TodayDashboard() {
  const data = useToday();
  const navigation = useRootNavigationState();
  const stack = navigation?.routes.find(route => route.name === '__root')?.state ?? navigation;
  const tab = stack?.routes.find(route => route.name === '(tabs)')?.state;
  const visible = stack?.routes[stack.index ?? 0]?.name === '(tabs)' && (!tab || tab.routes[tab.index ?? 0]?.name === 'index');
  const week = weekDays(data.now);
  const weekKey = dayKey(week[0]);
  const [selection, setSelection] = React.useState(() => ({ owner: data.owner, week: weekKey, day: dayKey(data.now) }));
  const selected = selection.owner === data.owner && selection.week === weekKey ? selection.day : dayKey(data.now);
  const date = week.find(day => dayKey(day) === selected) ?? data.now;
  const dated = itemsOn(data.sessions.filter(item => item.date !== null).map(item => ({ ...item, date: item.date! })), date);
  const templates = templatesOn(data.plans, date);
  const upcoming = futureItems(data.sessions.filter(item => item.date !== null).map(item => ({ ...item, date: item.date! })), data.now);
  const historyUnavailable = data.historyReads.some(read => read.isLoading || read.error);
  return <View className="gap-5">
    {data.readers}
    <View className="flex-row flex-wrap justify-between gap-y-2" accessibilityLabel="Select a day">
      {week.map(day => {
        const key = dayKey(day);
        const active = key === selected;
        return <Pressable key={key} accessibilityRole="button" accessibilityLabel={day.toLocaleDateString(undefined, { dateStyle: 'full' })} accessibilityState={{ selected: active }} aria-pressed={active} onPress={() => setSelection({ owner: data.owner, week: weekKey, day: key })} className={`min-h-10 min-w-10 items-center justify-center rounded-lg px-1 ${active ? 'bg-primary' : 'bg-foreground/5'}`}>
          <Text className={`text-xs ${active ? 'text-primary-foreground' : 'text-muted-foreground'}`}>{day.toLocaleDateString(undefined, { weekday: 'short' })}</Text>
          <Text className={`font-semibold ${active ? 'text-primary-foreground' : ''}`}>{day.getDate()}{key === dayKey(data.now) ? '·' : ''}</Text>
        </Pressable>;
      })}
    </View>
    <GlassCard className="gap-4 px-5 py-5">
      <Text className="text-xl font-semibold">{selected === dayKey(data.now) ? "Today's workout" : date.toLocaleDateString(undefined, { weekday: 'long' })}</Text>
      <ReadStatus reads={data.historyReads} />
      {!data.historyReads[0].isLoading && !data.historyReads[0].error && !dated.length ? <Text className="text-muted-foreground">No dated workout for this day.</Text> : null}
      {dated.map(item => <View key={item.id} className="gap-3"><Text className="font-semibold">{item.name}</Text><Text className="text-sm text-muted-foreground">Recorded session</Text><WorkoutDetails workout={item} /><UnavailableEntry label={`Start ${item.name}`} /></View>)}
      {templates.length ? <Text className="font-semibold">Weekday plans</Text> : null}
      <ReadStatus reads={data.planReads} />
      {templates.map(item => <View key={item.id} className="gap-3"><Text className="font-semibold">{item.name}</Text>{data.planReads[1].error && !item.exercises.length ? <Text className="text-sm text-muted-foreground">Plan details could not be read.</Text> : <WorkoutDetails workout={item} />}<UnavailableEntry label={`Start ${item.name}`} /></View>)}
      {!dated.length && !templates.length ? <UnavailableEntry label="Start empty workout" /> : null}
    </GlassCard>
    <GlassCard className="gap-4 px-5 py-5">
      <Text className="text-xl font-semibold">Start a workout</Text>
      <UnavailableEntry label="Start empty workout" />
      <Text className="font-semibold">Plans</Text>
      <ReadStatus reads={data.planReads} />
      {!data.planReads[0].isLoading && !data.planReads[0].error && !data.plans.length ? <Text className="text-muted-foreground">No plans available.</Text> : null}
      {data.plans.map(plan => <UnavailableEntry key={plan.id} label={`Start ${plan.name}`} />)}
    </GlassCard>
    <ReadStatus reads={data.historyReads} />
    <ConsistencyGraph days={data.activity} unavailable={historyUnavailable || !!data.planReads[0].isLoading || !!data.planReads[0].error} />
    <Text className="text-xl font-semibold">Upcoming workouts</Text>
    {historyUnavailable ? <Text className="text-muted-foreground">Upcoming workouts unavailable.</Text> : upcoming.length ? upcoming.map(item => <UpcomingCard key={item.id} workout={item} visible={visible} />) : <Text className="text-muted-foreground">No upcoming workouts available.</Text>}
  </View>;
}
