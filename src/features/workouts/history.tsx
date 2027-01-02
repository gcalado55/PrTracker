import * as React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/screen';
import { RubberSection } from '@/components/rubber-section';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { powersync } from '@/db/database';
import { parseTimestamp } from '@/db/time';
import { formatDate } from '@/features/weight/format';
import { formatLiftWeight, type WeightUnit } from '@/lib/units';
import type { EffectiveSlot } from './workout-reads';
import { useWorkoutScope, useWorkoutWorkspace } from './workout-scope';
import { useWorkouts, type WorkoutWatchDatabase } from './use-workouts';

export function formatWorkoutDate(value:string) {const date=parseTimestamp(value);return Number.isFinite(date.getTime())?formatDate(date):'Date unavailable';}
export function formatHistoricalSet(slot:EffectiveSlot,unit:WeightUnit) {
 if(!slot.completedAt)return 'Incomplete';
 if(slot.reps!==null && slot.weightKg!==null)return `${slot.reps} reps · ${formatLiftWeight(slot.weightKg,unit)}`;
 const legacy=slot.legacy;
 if(typeof legacy?.duration_seconds==='number')return `${legacy.duration_seconds} sec`;
 if(typeof legacy?.distance_m==='number')return `${legacy.distance_m} m`;
 if(slot.reps!==null)return `${slot.reps} ${slot.reps===1?'rep':'reps'}`;
 return 'Recorded set';
}
export function WorkoutHistory() {
 const {scope,current}=useWorkoutScope(),{guest}=useWorkoutWorkspace();
 const read=useWorkouts(powersync as unknown as WorkoutWatchDatabase,scope,current);
 const sessions=read.data?.sessions.filter(session=>session.state==='completed')??[];
 function back(){if(router.canGoBack())router.back();else router.replace(guest?'/guest-workouts':'/(tabs)');}
 return <Screen title="History" subtitle="Your completed workouts." backdropRoute="history" collapsibleTitle onBack={back}>
  <View className="gap-4">
   {read.loading&&!read.data?<Text>Loading history…</Text>:null}
   {read.error?<View className="gap-2"><Text accessibilityRole="alert">Could not load history. {read.data?'Showing saved results.':''}</Text><Button variant="outline" onPress={read.retry}><Text>Try again</Text></Button></View>:null}
   {read.data && sessions.length===0?<Text className="text-muted-foreground">No completed workouts yet.</Text>:null}
   {sessions.map(session=><RubberSection key={session.id}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${session.name}, ${formatWorkoutDate(session.startedAt)}`} onPress={()=>router.push({pathname:'/workout-detail',params:{id:session.id}})} className="border-border min-h-12 gap-1 border-b pb-4 active:opacity-70">
    <Text className="text-muted-foreground text-sm">{formatWorkoutDate(session.startedAt)}</Text><Text className="text-lg font-semibold">{session.name}</Text>
    {session.items.length===0?<Text className="text-muted-foreground">No recorded sets.</Text>:session.items.map(item=>{const recorded=item.slots.filter(slot=>slot.completedAt).length;return <Text key={item.id} className="text-muted-foreground text-sm">{item.name}{item.unavailable?' · unavailable':''} · {recorded} {recorded===1?'set':'sets'}</Text>})}
   </Pressable></RubberSection>)}
  </View>
 </Screen>;
}
