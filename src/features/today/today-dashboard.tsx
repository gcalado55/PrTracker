import * as React from 'react';
import { Pressable, View } from 'react-native';
import { useRootNavigationState } from 'expo-router';
import { Text } from '@/components/ui/text';
import { WeekTracker } from '@/components/week-tracker';
import { WaterCard } from '@/features/water/water-card';
import { ConsistencyGraph } from './consistency-graph';
import { EmptyToday } from './empty-today';
import { dayKey, futureItems, itemsOn, plannedAhead, selectedDay, templatesOn, weekDays, weekMarks, workoutStatus, type DayPick } from './today-model';
import { useToday } from './use-today';
import { TodaySection } from './today-section';
import { RecordedWorkout, StartButton, StartUnavailable, UpcomingCard, WorkoutDetails } from './workout-card';

type Read = { isLoading: boolean; isFetching: boolean; error?: Error; refresh?: () => Promise<void> };
/** Loading and errors for one group of reads. Shown once per group; background refreshes stay silent. */
function ReadStatus({ reads }: { reads: Read[] }) {
  const failed = reads.filter(read => read.error);
  const retryable = failed.filter(read => read.refresh);
  const loading = reads.some(read => read.isLoading || (read.error && read.isFetching));
  if (!loading && !failed.length) return null;
  return <View className="gap-1">
    {loading ? <Text accessibilityLiveRegion="polite" className="text-sm text-muted-foreground">Loading local data…</Text> : null}
    {failed.length ? <><Text accessibilityLiveRegion="polite" className="text-sm text-destructive">Some local data could not be read.</Text>{retryable.length ? <Pressable accessibilityRole="button" onPress={() => { retryable.forEach(read => { void read.refresh?.(); }); }} className="min-h-10 justify-center"><Text className="font-semibold text-primary-text">Retry</Text></Pressable> : null}{retryable.length < failed.length ? <Text className="text-sm text-muted-foreground">Retry is unavailable for some local reads.</Text> : null}</> : null}
  </View>;
}

export function TodayDashboard() {
  const data = useToday();
  const navigation = useRootNavigationState();
  const stack = navigation?.routes.find(route => route.name === '__root')?.state ?? navigation;
  const tab = stack?.routes.find(route => route.name === '(tabs)')?.state;
  const onTab = !tab || tab.routes[tab.index ?? 0]?.name === 'index';
  const visible = stack?.routes[stack.index ?? 0]?.name === '(tabs)' && onTab;
  const week = weekDays(data.now);
  const today = dayKey(data.now);
  const [pick, setPick] = React.useState<DayPick | null>(null);
  // Leaving for another tab drops the picked day, so Today always opens on today.
  if (!onTab && pick) setPick(null);
  const selected = selectedDay(pick, data.owner, data.now);
  const date = week.find(day => dayKey(day) === selected) ?? data.now;
  const dated = itemsOn(data.sessions.filter(item => item.date !== null).map(item => ({ ...item, date: item.date! })), date);
  // A plan already begun that day is shown as the workout itself, not as something to start again.
  const templates = templatesOn(data.plans, date).filter(plan => !dated.some(item => item.planId === plan.id));
  const upcoming = futureItems([...plannedAhead(data.plans, data.sessions, data.now), ...data.sessions.filter(item => item.date !== null).map(item => ({ ...item, date: item.date! }))], data.now);
  const historyFailed = data.historyReads.some(read => read.error);
  const plansFailed = !!data.planReads[0].error;
  const dayKnown = !data.historyReads[0].error && !plansFailed;
  const isToday = selected === today;
  const marks = weekMarks(week, data.now, data.activity, data.plans, data.sessions);
  const planned = dated.filter(item => workoutStatus(item, data.now) === 'planned');
  // The first workout still to do is the page's main action. An empty one is always about now, so it only shows for today.
  const main = planned[0]?.id ?? templates[0]?.id;
  const hasActivity = data.activity.some(day => day.completed || day.partial || day.missed);
  // The first read is one line for the whole page, so sections that turn out empty never flash by.
  if ([...data.historyReads, ...data.planReads].some(read => read.isLoading && !read.error)) {
    return <View>{data.readers}<Text accessibilityLiveRegion="polite" className="text-muted-foreground">Loading…</Text><WaterCard /></View>;
  }
  if (!historyFailed && !plansFailed && !data.plans.length && !data.sessions.length) {
    return <View className="gap-4">{data.readers}<EmptyToday /><WaterCard /></View>;
  }
  return <View className="gap-4">
    {data.readers}
    <TodaySection>
      <WeekTracker
        testID="today-week"
        title={isToday ? "Today's workout" : date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        titleTestID="today-day"
        days={week.map((day, index) => ({
          date: day,
          isToday: dayKey(day) === today,
          // After a failed read there's nothing certain to say about any day.
          mark: dayKnown ? marks[index].mark : { state: 'none' },
          status: dayKnown ? marks[index].status : null,
        }))}
        selected={date}
        onDay={day => setPick({ owner: data.owner, pickedOn: today, day: dayKey(day) })}
        canPickFuture
      />
      <ReadStatus reads={[...data.historyReads, ...data.planReads]} />
      {plansFailed ? <Text className="text-muted-foreground">Plans for this day could not be read.</Text> : null}
      {dayKnown && !dated.length && !templates.length ? <Text className="text-muted-foreground">{isToday ? 'Nothing planned today.' : selected < today ? 'No workout recorded.' : 'Nothing planned.'}</Text> : null}
      {dated.map(item => {
        const status = workoutStatus(item, data.now);
        return status === 'planned'
          ? <View key={item.id} className="gap-3"><Text className="text-2xl font-bold">{item.name}</Text><WorkoutDetails workout={item} /><StartButton label={`Start ${item.name}`} main={item.id === main} /></View>
          : <RecordedWorkout key={item.id} workout={item} now={data.now} finished={status === 'done'} />;
      })}
      {templates.map(item => <View key={item.id} className="gap-3"><Text className="text-2xl font-bold">{item.name}</Text>{data.planReads[1].error && !item.exercises.length ? <Text className="text-sm text-muted-foreground">Plan details could not be read.</Text> : <WorkoutDetails workout={item} />}<StartButton label={`Start ${item.name}`} main={item.id === main} /></View>)}
      {isToday ? <StartButton label="Start empty workout" /> : null}
      {isToday || main ? <StartUnavailable /> : null}
    </TodaySection>
    <WaterCard />
    {hasActivity || historyFailed || plansFailed ? <ConsistencyGraph days={data.activity} now={data.now} unavailable={historyFailed || plansFailed} /> : null}
    {upcoming.length || historyFailed || plansFailed ? <TodaySection icon="calendar" title="Upcoming workouts">
      {upcoming.map(item => <UpcomingCard key={item.id} workout={item} visible={visible} />)}
      {historyFailed || plansFailed ? <Text className="text-muted-foreground">Some upcoming workouts could not be read.</Text> : null}
    </TodaySection> : null}
  </View>;
}
