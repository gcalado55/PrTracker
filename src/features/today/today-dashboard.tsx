import * as React from 'react';
import { Pressable, View } from 'react-native';
import { router, useRootNavigationState } from 'expo-router';
import { powersync } from '@/db/database';
import { newId } from '@/db/ids';
import { createWorkoutRepository } from '@/features/workouts/workout-repository';
import { useWorkoutScope } from '@/features/workouts/workout-scope';
import { Text } from '@/components/ui/text';
import { ConsistencyGraph } from './consistency-graph';
import { dayKey, distinctTodayWorkouts, futureItems, itemsOn, templatesOn, weekDays } from './today-model';
import { useToday } from './use-today';
import { TodaySection } from './today-section';
import { AvailableEntry, UnavailableEntry, UpcomingCard, WorkoutDetails } from './workout-card';

type Read = { isLoading: boolean; isFetching: boolean; error?: Error; refresh?: () => Promise<void> };
function ReadStatus({ reads }: { reads: Read[] }) {
  const unique = [...new Set(reads)];
  const failed = unique.filter(read => read.error);
  const retryable = failed.filter(read => read.refresh);
  if (!failed.length && !unique.some(read => read.isLoading || read.isFetching)) return null;
  return <View className="gap-1">
    {unique.some(read => read.isLoading || read.isFetching) ? <Text className="text-sm text-muted-foreground">Loading local data…</Text> : null}
    {failed.length ? <><Text className="text-sm text-destructive">Some local data could not be read.</Text>{retryable.length ? <Pressable accessibilityRole="button" onPress={() => { retryable.forEach(read => { void read.refresh?.(); }); }} className="min-h-10 justify-center"><Text className="font-semibold text-primary-text">Retry</Text></Pressable> : null}{retryable.length < failed.length ? <Text className="text-sm text-muted-foreground">Retry is unavailable for some local reads.</Text> : null}</> : null}
  </View>;
}

export function TodayDashboard() {
  const data = useToday();
  const {scope,current}=useWorkoutScope();
  const [busy,setBusy]=React.useState(false),[startError,setStartError]=React.useState<string|null>(null);
  const starting=React.useRef(false);
  const active=data.workoutRead.data?.sessions.find(session=>session.state==='active'||session.state==='paused');
  async function start(templateId?:string){
    if(starting.current)return;
    if(active){router.push({pathname:'/workout-session',params:{id:active.id}});return;}
    const template=templateId?data.workoutRead.data?.templates.find(item=>item.id===templateId):undefined;
    if(templateId&&!template){setStartError('This workout is unavailable.');return;}
    starting.current=true;setBusy(true);setStartError(null);
    try{const session=await createWorkoutRepository({store:powersync,newId}).startSession({scope,templateId,expectedTemplateRevision:template?.revision,expectedTemplateSyncRevision:template?.syncRevision,current});router.push({pathname:'/workout-session',params:{id:session.id}});}
    catch(problem){setStartError(problem instanceof Error?problem.message:'Could not start workout. Try again.');}finally{starting.current=false;setBusy(false);}
  }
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
  const completedIds=new Set(data.workoutRead.data?.sessions.filter(session=>session.state==='completed').map(session=>session.id)??[]);
  const completedDated=dated.filter(item=>completedIds.has(item.id)).sort((a,b)=>b.date.getTime()-a.date.getTime() || a.id.localeCompare(b.id));
  const visibleDated=dated.filter(item=>!completedIds.has(item.id) || item.id===completedDated[0]?.id);
  const activeShown=!!active && dated.some(item=>item.id===active.id);
  const shownSources=dated.map(item=>data.workoutRead.data?.sessions.find(session=>session.id===item.id)?.sourceTemplateId);
  if(active?.sourceTemplateId) shownSources.push(active.sourceTemplateId);
  const choices=distinctTodayWorkouts(data.plans,templatesOn(data.plans,date),shownSources);
  const templates=choices.scheduled;
  const showStartSection=(!active && !templates.length) || (!!active && !activeShown) || choices.other.length>0;
  const chooseSaved=!active && !templates.length && !choices.other.length && data.plans.length>0;
  const upcoming = futureItems(data.sessions.filter(item => item.date !== null).map(item => ({ ...item, date: item.date! })), data.now);
  const historyUnavailable = data.historyReads.some(read => read.isLoading || read.error);
  return <View className="gap-4">
    {data.readers}
    <ReadStatus reads={[...data.historyReads,...data.planReads]} />
    {startError?<Text accessibilityRole="alert" className="text-destructive">{startError}</Text>:null}
    <View className="flex-row gap-1" accessibilityLabel="Select a day">
      {week.map(day => {
        const key = dayKey(day);
        const active = key === selected;
        return <Pressable key={key} accessibilityRole="button" accessibilityLabel={day.toLocaleDateString(undefined, { dateStyle: 'full' })} accessibilityState={{ selected: active }} aria-pressed={active} onPress={() => setSelection({ owner: data.owner, week: weekKey, day: key })} className={`min-h-12 flex-1 items-center justify-center rounded-lg ${active ? 'bg-accent' : ''}`}>
          <Text className="text-xs text-muted-foreground">{day.toLocaleDateString(undefined, { weekday: 'short' })}</Text>
          <Text className={`font-semibold ${active ? 'text-primary-text' : ''}`}>{day.getDate()}{key === dayKey(data.now) ? '·' : ''}</Text>
        </Pressable>;
      })}
    </View>
    <TodaySection icon="today" title={selected === dayKey(data.now) ? "Today's workout" : date.toLocaleDateString(undefined, { weekday: 'long' })}>
      {!data.historyReads[0].isLoading && !data.historyReads[0].error && !data.planReads[0].isLoading && !data.planReads[0].error && !dated.length && !templates.length ? <Text className="text-muted-foreground">Rest day</Text> : null}
      {visibleDated.map(item => {const session=data.workoutRead.data?.sessions.find(value=>value.id===item.id);return <View key={item.id} className="gap-2"><Text className="text-2xl font-bold">{item.name}</Text><Text className="text-sm text-muted-foreground">{session?.state==='completed'?'Latest completed session':session?'In progress':'Scheduled preview'}</Text><WorkoutDetails workout={item} />{session?<AvailableEntry primary={session.id===active?.id} navigate={session.state==='completed'} label={session.state==='completed'?'View session':'Resume workout'} onPress={()=>router.push({pathname:session.state==='completed'?'/workout-detail':'/workout-session',params:{id:item.id}})} />:<UnavailableEntry label={`Start ${item.name}`} />}</View>})}
      {completedDated.length>1?<AvailableEntry navigate label={`View history · ${completedDated.length} sessions`} onPress={()=>router.push('/history')} />:null}
      {templates.length ? <Text className="font-semibold">Scheduled workouts</Text> : null}
      {templates.map((item,index) => <View key={item.id} className="gap-2"><Text className="text-2xl font-bold">{item.name}</Text>{data.planReads[1].error && !item.exercises.length ? <Text className="text-sm text-muted-foreground">Workout details could not be read.</Text> : <WorkoutDetails workout={item} />}<AvailableEntry primary={!active && index===0} navigate={!!active} disabled={busy} label={active?'View workout':'Start workout'} onPress={()=>active?router.push({pathname:'/workout-template',params:{id:item.id}}):void start(item.id)} /></View>)}
    </TodaySection>
    {showStartSection?<TodaySection icon="play" title={templates.length || choices.other.length ? "More workouts" : "Start a workout"}>
      {chooseSaved?<AvailableEntry primary navigate label="Choose a workout" onPress={()=>router.navigate('/(tabs)/plans')} />:null}
      {!activeShown && (active || !choices.other.length)?<AvailableEntry primary={!chooseSaved} disabled={busy || !data.workoutRead.data} label={active?`Resume ${active.name}`:"Start empty workout"} onPress={()=>void start()} />:null}
      {choices.other.length?<Text className="font-semibold">Saved workouts</Text>:null}
      {!data.planReads[0].isLoading && !data.planReads[0].error && !data.plans.length ? <Text className="text-muted-foreground">No saved workouts yet.</Text> : null}
      {choices.other.map((plan,index) => <AvailableEntry key={plan.id} primary={!active && !templates.length && index===0} navigate={!!active} disabled={busy} label={`${active?'View':'Start'} ${plan.name}`} onPress={()=>active?router.push({pathname:'/workout-template',params:{id:plan.id}}):void start(plan.id)} />)}
      {!active && choices.other.length>0 && !templates.length?<AvailableEntry disabled={busy || !data.workoutRead.data} label="Start empty workout" onPress={()=>void start()} />:null}
    </TodaySection>:null}
    <ConsistencyGraph days={data.activity} unavailable={historyUnavailable || !!data.planReads[0].isLoading || !!data.planReads[0].error} />
    {!historyUnavailable && upcoming.length>0?<TodaySection icon="calendar" title="Upcoming workouts">
      {upcoming.map(item => <UpcomingCard key={item.id} workout={item} visible={visible} />)}
    </TodaySection>:null}
  </View>;
}
