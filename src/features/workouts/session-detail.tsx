import * as React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/screen';
import { RubberSection } from '@/components/rubber-section';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { powersync } from '@/db/database';
import { newId } from '@/db/ids';
import { formatHistoricalSet, formatWorkoutDate } from './history';
import { SetEditor } from './set-editor';
import { useSessionUnit } from './session';
import { createWorkoutRepository } from './workout-repository';
import type { EffectiveItem, EffectiveSession, EffectiveSlot } from './workout-reads';
import { useWorkoutScope } from './workout-scope';
import { useWorkouts, type WorkoutWatchDatabase } from './use-workouts';

export function SessionDetail({id}:{id:string}) {
 const {scope,current}=useWorkoutScope();
 const read=useWorkouts(powersync as unknown as WorkoutWatchDatabase,scope,current);
 const session=read.data?.sessions.find(value=>value.id===id && value.state==='completed');
 function back(){if(router.canGoBack())router.back();else router.replace('/history');}
 return <Screen title={session?.name??'Workout'} subtitle={session?formatWorkoutDate(session.startedAt):'Completed workout'} onBack={back} backdrop="faded">
  {read.loading&&!read.data?<Text>Loading workout…</Text>:read.error&&!read.data?<View className="gap-3"><Text accessibilityRole="alert">Could not load workout.</Text><Button variant="outline" onPress={read.retry}><Text>Try again</Text></Button></View>:!session?<Text accessibilityRole="alert">This workout is unavailable.</Text>:<DetailContent session={session} onDeleted={back}/>}
  {read.error && read.data?<Text accessibilityRole="alert" className="text-destructive">Could not refresh workout. Showing saved results.</Text>:null}
 </Screen>;
}
type LegacyActual={reps:number;weightKg:number;completedAt:string};
type Pending={type:'delete-session';revision:number;syncRevision:number|null}|{type:'delete-set';slotId:string;revision:number;syncRevision:number|null;expectedLegacyActual?:LegacyActual}|{type:'edit-set';slotId:string;revision:number;syncRevision:number|null;expectedLegacyActual?:LegacyActual;actual:{reps:number;weightKg:number};operationId:string};
function DetailContent({session,onDeleted}:{session:EffectiveSession;onDeleted:()=>void}) {
 const {scope,current}=useWorkoutScope(),{unit}=useSessionUnit(scope.kind==='account'?scope.ownerId:null);
 const [edit,setEdit]=React.useState<{item:EffectiveItem;slot:EffectiveSlot;revision:number;syncRevision:number|null}|null>(null),[pending,setPending]=React.useState<Pending|null>(null),[busy,setBusy]=React.useState(false),[error,setError]=React.useState<string|null>(null);
 const running=React.useRef(false),repository=React.useMemo(()=>createWorkoutRepository({store:powersync,newId}),[]);
 async function confirm(){if(!pending||running.current)return;running.current=true;setBusy(true);setError(null);try{
  if(pending.type==='delete-session'){await repository.deleteCompletedSession({scope,id:session.id,expectedRevision:pending.revision,expectedSyncRevision:pending.syncRevision,confirmed:true,current});setPending(null);onDeleted();}
  else {await repository.completedSetAction({scope,sessionId:session.id,slotId:pending.slotId,expectedRevision:pending.revision,expectedSyncRevision:pending.syncRevision,expectedLegacyActual:pending.expectedLegacyActual,confirmed:true,action:pending.type==='edit-set'?'correct':'delete',actual:pending.type==='edit-set'?pending.actual:undefined,operationId:pending.type==='edit-set'?pending.operationId:undefined,current});setPending(null);}
 }catch(problem){setError(problem instanceof Error?problem.message:'Could not save. Try again.');}finally{running.current=false;setBusy(false);}}
 return <View className="gap-4">
  {session.items.length===0?<Text className="text-muted-foreground">No recorded exercises.</Text>:session.items.map(item=><RubberSection key={item.id} className="border-border gap-2 border-b pb-4"><Text className="text-lg font-semibold">{item.name}{item.unavailable?' · unavailable':''}</Text>
   {item.slots.length===0?<Text className="text-muted-foreground">No recorded sets.</Text>:item.slots.map((slot,index)=><View key={slot.id} className="gap-1"><Text>Set {index+1}: {formatHistoricalSet(slot,unit)}</Text>{slot.completedAt?<View className="flex-row flex-wrap gap-2">{slot.reps!==null && slot.weightKg!==null && item.kind==='weight_reps'?<Button variant="outline" accessibilityLabel={`Edit set ${index+1} for ${item.name}`} onPress={()=>setEdit({item,slot,revision:session.revision,syncRevision:session.syncRevision??null})}><Text>Edit set</Text></Button>:null}<Button variant="ghost" accessibilityLabel={`Delete set ${index+1} for ${item.name}`} onPress={()=>{setError(null);setPending({type:'delete-set',slotId:slot.id,revision:session.revision,syncRevision:session.syncRevision??null,expectedLegacyActual:slot.reps!==null && slot.weightKg!==null && slot.completedAt?{reps:slot.reps,weightKg:slot.weightKg,completedAt:slot.completedAt}:undefined});}}><Text className="text-destructive">Delete set</Text></Button></View>:null}</View>)}
  </RubberSection>)}
  <Button variant="ghost" onPress={()=>{setError(null);setPending({type:'delete-session',revision:session.revision,syncRevision:session.syncRevision??null});}}><Text className="text-destructive">Delete workout</Text></Button>
  {edit?<SetEditor open title="Edit set" unit={unit} initialReps={edit.slot.reps} initialWeightKg={edit.slot.weightKg} onClose={()=>setEdit(null)} onSave={async actual=>{setError(null);const slot=edit.slot;setPending({type:'edit-set',slotId:slot.id,revision:edit.revision,syncRevision:edit.syncRevision,expectedLegacyActual:slot.reps!==null && slot.weightKg!==null && slot.completedAt?{reps:slot.reps,weightKg:slot.weightKg,completedAt:slot.completedAt}:undefined,actual,operationId:newId()});}}/>:null}
  <AlertDialog open={!!pending} onOpenChange={open=>{if(!open&&!busy)setPending(null);}}><AlertDialogContent><AlertDialogTitle>{pending?.type==='delete-session'?'Delete workout?':pending?.type==='delete-set'?'Delete this set?':'Save set changes?'}</AlertDialogTitle><AlertDialogDescription>{pending?.type==='delete-session'?'This removes the completed workout from history.':'Other workout details stay unchanged.'}</AlertDialogDescription>{error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}<Button variant={pending?.type==='edit-set'?'default':'destructive'} disabled={busy} onPress={()=>void confirm()}><Text>{pending?.type==='edit-set'?'Save changes':'Delete'}</Text></Button><Button variant="outline" disabled={busy} onPress={()=>setPending(null)}><Text>Cancel</Text></Button></AlertDialogContent></AlertDialog>
 </View>;
}
