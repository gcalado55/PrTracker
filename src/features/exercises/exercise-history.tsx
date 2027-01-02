import * as React from 'react';
import { Pressable, View } from 'react-native';
import { powersync } from '@/db/database';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { formatWeight } from '@/lib/units';
import { formatDate } from '@/features/weight/format';
import { useSessionUnit } from '@/features/workouts/session';
import { useOptionalWorkoutScope } from '@/features/workouts/workout-scope';
import { useWorkouts, type WorkoutWatchDatabase } from '@/features/workouts/use-workouts';
import { exerciseActuals, type ProgressRange } from './exercise-progress';
import { MotionSection } from './exercise-motion';

export function ExerciseHistory({id,owner}:{id:string;owner:string|null}) {
 const context=useOptionalWorkoutScope();
 if(!context || (context.scope.kind==='account' && context.scope.ownerId!==owner) || (context.scope.kind==='guest' && owner!==null)) return <MotionSection><Text className="text-lg font-semibold">History</Text><Text className="text-muted-foreground">Open your workout workspace to see local history.</Text></MotionSection>;
 return <ScopedHistory id={id} context={context}/>;
}
function ScopedHistory({id,context}:{id:string;context:NonNullable<ReturnType<typeof useOptionalWorkoutScope>>}) {
 const [range,setRange]=React.useState<ProgressRange>('year');
 const read=useWorkouts(powersync as unknown as WorkoutWatchDatabase,context.scope,context.current);
 const {unit}=useSessionUnit(context.scope.kind==='account'?context.scope.ownerId:null);
 const now=new Date();
 const rows=read.data?exerciseActuals(read.data,id,range,now):[];
 const hasHistory=!!read.data && (range==='all' ? rows.length>0 : exerciseActuals(read.data,id,'all',now).length>0);
 return <MotionSection><Text className="text-lg font-semibold">History</Text>
  {hasHistory && <View className="self-start flex-row rounded-xl border border-border bg-foreground/5 p-1">{(['month','year','all'] as const).map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:range===value}} aria-pressed={range===value} onPress={()=>setRange(value)} className={`min-h-12 justify-center rounded-lg px-3 active:bg-foreground/10 ${range===value?'bg-accent':''}`}><Text className={range===value?'font-semibold text-accent-foreground':'text-muted-foreground'}>{value==='month'?'Month':value==='year'?'Year':'All time'}</Text></Pressable>)}</View>}
  {read.loading&&!read.data?<Text>Loading history…</Text>:null}
  {read.error?<View className="gap-2"><Text accessibilityRole="alert">Could not load exercise history. {read.data?'Showing saved results.':''}</Text><Button variant="outline" onPress={read.retry}><Text>Try again</Text></Button></View>:null}
  {read.data && rows.length===0?<Text className="text-muted-foreground">{hasHistory ? 'No recorded sets in this range.' : 'No sets recorded for this exercise yet.'}</Text>:null}
  {rows.map(row=><View key={`${row.sessionId}:${row.id}`} className="border-border flex-row justify-between gap-2 border-b py-2"><Text className="text-muted-foreground">{formatDate(row.completedAt)}</Text><Text>{row.reps} {row.reps===1?'rep':'reps'} · {formatWeight(row.weightKg,unit,2)}</Text></View>)}
 </MotionSection>;
}
