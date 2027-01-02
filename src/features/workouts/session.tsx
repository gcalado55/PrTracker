import { useSessionUnit } from './use-session-unit';
import * as React from 'react';
import { AccessibilityInfo, Platform, Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTopoMotion } from '@/components/topo/use-topo-motion';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/components/screen';
import { RubberSection } from '@/components/rubber-section';
import { RubberModalScroll } from '@/components/rubber-modal-scroll';
import { Icon } from '@/components/icon';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { powersync } from '@/db/database';
import { newId } from '@/db/ids';
import { formatLiftWeight, formatWeightValue, type WeightUnit } from '@/lib/units';
import type { Exercise } from '@/features/exercises/exercise-model';
import { ExercisePicker } from './exercise-picker';
import { ExerciseMenu } from './exercise-menu';
import { InlineSetEditor, SetEditor, type SetDraft } from './set-editor';
import { createWorkoutRepository } from './workout-repository';
import { previousSet, suggestNextSet } from './progression';
import type { EffectiveItem, EffectiveSession, EffectiveSlot, WorkoutRead } from './workout-reads';
import { useWorkoutScope, useWorkoutWorkspace } from './workout-scope';
import { useWorkouts, type WorkoutWatchDatabase } from './use-workouts';
import { WorkoutActionBar } from './workout-action-bar';
import { CompletionMark, SetSweep } from './workout-graphics';
import { FocusMotion } from '@/components/focus-motion';
export { useSessionUnit } from './use-session-unit';

function goBack(guest:boolean){if(router.canGoBack())router.back();else router.replace(guest?'/guest-workouts':'/(tabs)/plans');}
export function WorkoutSession({id}:{id:string}) {
 const {scope,current}=useWorkoutScope(),{guest}=useWorkoutWorkspace();
 const read=useWorkouts(powersync as unknown as WorkoutWatchDatabase,scope,current);
 const session=read.data?.sessions.find(value=>value.id===id);
 const [nextNotice,setNextNotice]=React.useState<{id:string;name:string}|null>(null);
 const noticeTimer=React.useRef<ReturnType<typeof setTimeout>|null>(null);
 React.useEffect(()=>()=>{if(noticeTimer.current)clearTimeout(noticeTimer.current);},[]);
 const announce=React.useCallback((id:string,name:string)=>{
   setNextNotice({id,name});
   if(Platform.OS==='ios') AccessibilityInfo.announceForAccessibility(`Next exercise: ${name}`);
   if(noticeTimer.current)clearTimeout(noticeTimer.current);
   noticeTimer.current=setTimeout(()=>setNextNotice(null),3000);
 },[]);
 const notice=nextNotice?<NextExerciseCue key={nextNotice.id} name={nextNotice.name}/>:null;
 if(session && read.data) return <SessionContent session={session} read={read.data} onNextExercise={announce} floatingAction={notice} refreshError={!!read.error}/>;
 return <Screen compactHeader scrollOnlyWhenNeeded workoutEntryMotion title="Workout" onBack={()=>goBack(guest)} backdrop="faded" backdropOpacity={0.35}>
   {read.loading?<Text>Loading workout…</Text>:read.error?<View className="gap-3"><Text accessibilityRole="alert">Could not load workout.</Text><Button variant="outline" onPress={read.retry}><Text>Try again</Text></Button></View>:<Text accessibilityRole="alert">This workout is unavailable.</Text>}
 </Screen>;
}
function SessionContent({session,read,onNextExercise,floatingAction,refreshError}:{session:EffectiveSession;read:WorkoutRead;onNextExercise:(id:string,name:string)=>void;floatingAction:React.ReactNode;refreshError:boolean}) {
 const {scope,current}=useWorkoutScope(),{guest}=useWorkoutWorkspace();
 const insets=useSafeAreaInsets();
 const exitTimer=React.useRef<ReturnType<typeof setTimeout>|null>(null);
 const [recentSlot,setRecentSlot]=React.useState<string|null>(null);
 const sweepTimer=React.useRef<ReturnType<typeof setTimeout>|null>(null);
 React.useEffect(()=>()=>{if(sweepTimer.current)clearTimeout(sweepTimer.current);},[]);
 useFocusEffect(React.useCallback(()=>()=>{if(exitTimer.current)clearTimeout(exitTimer.current);},[]));
 const owner=scope.kind==='account'?scope.ownerId:null;
 const {unit,choose}=useSessionUnit(owner);
 const [picker,setPicker]=React.useState(false),[busy,setBusy]=React.useState(false),[error,setError]=React.useState<string|null>(null);
 const [manage,setManage]=React.useState(false);
 const [viewedItemId,setViewedItemId]=React.useState<string|null>(null);
 const [reordering,setReordering]=React.useState(false);
 const [menuItem,setMenuItem]=React.useState<string|null>(null);
 const menuTriggers=React.useRef(new Map<string,{focus?:()=>void}>());
 const [infoItemId,setInfoItemId]=React.useState<string|null>(null);
 const infoItem=session.items.find(item=>item.id===infoItemId);
 const [drafts,setDrafts]=React.useState<Record<string,SetDraft>>({});
 const saveDraft=React.useCallback((key:string,draft:SetDraft)=>setDrafts(previous=>{const old=previous[key];return old && old.reps===draft.reps && old.weight===draft.weight && old.reference===draft.reference?previous:{...previous,[key]:draft};}),[]);
 const clearDraft=React.useCallback((key:string)=>setDrafts(previous=>{if(!(key in previous))return previous;const next={...previous};delete next[key];return next;}),[]);
 const [cancelledSlot,setCancelledSlot]=React.useState<string|null>(null);
 const [reviewSets,setReviewSets]=React.useState<Record<string,boolean>>({});
 const [edit,setEdit]=React.useState<{item:EffectiveItem;slot:EffectiveSlot;revision:number;operationId:string}|null>(null);
 const setTriggers=React.useRef(new Map<string,{focus?:()=>void}>());
 const [remove,setRemove]=React.useState<{type:'exercise'|'set'|'discard';id?:string;label:string}|null>(null);
 const removalTriggers=React.useRef(new Map<string,{focus?:()=>void}>());
 const pending=React.useRef(false);
 const repository=React.useMemo(()=>createWorkoutRepository({store:powersync,newId}),[]);
 const active=session.state==='active',paused=session.state==='paused';
 async function run(work:()=>Promise<unknown>) {if(pending.current)return;pending.current=true;setBusy(true);setError(null);try{await work();}catch(problem){setError(problem instanceof Error?problem.message:'Could not save. Try again.');}finally{pending.current=false;setBusy(false);}}
 function add(exercise:Exercise){void run(()=>repository.mutateSession({scope,sessionId:session.id,expectedRevision:session.revision,mutation:{type:'add-exercise',exerciseId:exercise.id,origin:exercise.origin==='personal'?'personal':'shared',setCount:3,minReps:5,maxReps:8,targetKg:null},current}));}
 function moveExercise(item:EffectiveItem,direction:-1|1){void run(()=>repository.mutateSession({scope,sessionId:session.id,expectedRevision:session.revision,mutation:{type:'move-exercise',itemId:item.id,direction},current}));}
 function moveSet(slot:EffectiveSlot,direction:-1|1){void run(()=>repository.mutateSession({scope,sessionId:session.id,expectedRevision:session.revision,mutation:{type:'move-set',slotId:slot.id,direction},current}));}
 function addSet(item:EffectiveItem){void run(()=>repository.mutateSession({scope,sessionId:session.id,expectedRevision:session.revision,mutation:{type:'add-set',itemId:item.id},current}));}
 async function confirmRemoval(){if(!remove)return;const selection=remove;await run(async()=>{if(selection.type==='discard')await repository.sessionAction({scope,id:session.id,expectedRevision:session.revision,action:'discard',current});else if(selection.type==='exercise')await repository.mutateSession({scope,sessionId:session.id,expectedRevision:session.revision,mutation:{type:'remove-exercise',itemId:selection.id!,confirmed:true},current});else await repository.mutateSession({scope,sessionId:session.id,expectedRevision:session.revision,mutation:{type:'remove-set',slotId:selection.id!,confirmed:true},current});setRemove(null);if(selection.type==='discard')goBack(guest);});}
 function editSet(item:EffectiveItem,slot:EffectiveSlot){setEdit({item,slot,revision:session.revision,operationId:newId()});}
 function closeSet(){const id=edit?.slot.id;setEdit(null);if(id)setTimeout(()=>setTriggers.current.get(id)?.focus?.(),50);}
 function closeMenu(restore=true){const id=menuItem;setMenuItem(null);if(restore && id)setTimeout(()=>menuTriggers.current.get(id)?.focus?.(),50);}
 function closeRemoval(){const key=remove?.type==='discard'?'discard':remove?.type && remove.id?`${remove.type}:${remove.id}`:null;setRemove(null);if(key)setTimeout(()=>removalTriggers.current.get(key)?.focus?.(),50);}
 const suggestion=edit && edit.slot.reps===null?suggestNextSet(read,edit.item,edit.slot.id):null;
 const isFilled=(slot:EffectiveSlot)=>slot.reps!==null && slot.weightKg!==null && slot.completedAt!==null;
 const allSlots=session.items.flatMap(item=>item.slots);
 const count=allSlots.filter(isFilled).length;
 const total=allSlots.length;
 const completedExercises=session.items.filter(item=>item.slots.length>0 && item.slots.every(isFilled)).length;
 const nextSlot=session.items.flatMap(item=>item.slots).find(slot=>!isFilled(slot));
 const currentItem=session.items.find(item=>item.slots.some(slot=>slot.id===nextSlot?.id)) ?? session.items[session.items.length-1];
 const viewedItem=session.items.find(item=>item.id===viewedItemId) ?? currentItem;
 const viewedIndex=session.items.findIndex(item=>item.id===viewedItem?.id);
 function navigateExercise(direction:-1|1) {
   const target=session.items[viewedIndex+direction];
   if(!target || busy)return;
   closeMenu(false);
   setViewedItemId(target.id===currentItem?.id?null:target.id);
 }

 async function logCurrent(item:EffectiveItem,slot:EffectiveSlot,actual:{reps:number;weightKg:number},revision:number,operationId:string) {
   const remaining=session.items.flatMap(value=>value.slots.filter(candidate=>!isFilled(candidate)&&candidate.id!==slot.id).map(()=>value));
   const next=remaining[0];
   await repository.recordSet({scope,sessionId:session.id,slotId:slot.id,expectedRevision:revision,operationId,actual,mode:'record',current});
   if(current()){
     setRecentSlot(slot.id);
     if(sweepTimer.current)clearTimeout(sweepTimer.current);
     sweepTimer.current=setTimeout(()=>setRecentSlot(null),600);
   }
   setViewedItemId(null);
   if(next && next.id!==item.id && !item.slots.some(candidate=>candidate.id!==slot.id && !isFilled(candidate)) && current()) {
     onNextExercise(operationId,next.name);
   }
 }
 return <Screen compactHeader scrollOnlyWhenNeeded workoutEntryMotion title={session.name} onBack={()=>goBack(guest)} backdrop="faded" backdropOpacity={0.35} floatingAction={floatingAction}
   bottomAction={active||paused?<WorkoutActionBar paused={paused} busy={busy}
     onPause={()=>void run(()=>repository.sessionAction({scope,id:session.id,expectedRevision:session.revision,action:paused?'resume':'pause',current}))}
     onFinish={()=>void run(async()=>{
       await repository.sessionAction({scope,id:session.id,expectedRevision:session.revision,action:'finish',current});
       exitTimer.current=setTimeout(()=>goBack(guest),500);
     })}
     onDiscard={()=>setRemove({type:'discard',label:'this workout'})}
     discardRef={node=>{if(node)removalTriggers.current.set('discard',node as {focus?:()=>void});else removalTriggers.current.delete('discard');}}/>:null}>
 <View className="relative gap-4">
   {refreshError?<Text accessibilityRole="alert" className="text-destructive">Could not refresh workout. Showing saved results.</Text>:null}
   {menuItem?<Pressable accessibilityRole="button" accessibilityLabel="Dismiss exercise actions" onPress={()=>closeMenu()} className="absolute inset-0 z-10" />:null}
   <View className="gap-1"><View className="min-h-8 flex-row items-center justify-between gap-2">
     {session.state==='completed'?<FocusMotion className="flex-1 flex-row items-center gap-1"><CompletionMark/><Text accessibilityLiveRegion="polite" className="text-primary-text text-sm font-semibold">Workout completed</Text></FocusMotion>:<Text className="text-muted-foreground flex-1 text-sm">{paused?'Paused':'In progress'}</Text>}
     {!owner?<Pressable accessibilityRole="button" accessibilityLabel={`Weight unit ${unit}, switch to ${unit==='kg'?'lb':'kg'}`} onPress={()=>choose(unit==='kg'?'lb':'kg')} className="min-h-12 justify-center px-2 active:opacity-60"><Text className="text-muted-foreground text-sm font-semibold">{unit} ⇄</Text></Pressable>:null}
     <Text className="text-muted-foreground text-sm">{count} / {total} sets</Text></View>
     <View accessibilityRole="progressbar" accessibilityLabel="Workout progress" accessibilityValue={{min:0,max:total||1,now:count,text:`${count} of ${total} sets recorded`}} className="bg-foreground/10 h-2 overflow-hidden rounded-full"><View className="bg-primary h-full rounded-full" style={{width:`${total?count/total*100:0}%`}} /></View></View>
   {(active||paused)?<View className="flex-row items-center gap-1"><Text className="text-muted-foreground flex-1 text-xs font-semibold">EXERCISES {completedExercises}/{session.items.length}</Text>
     {!manage && session.items.length>1?<>
       <Pressable accessibilityRole="button" accessibilityLabel="Previous exercise" accessibilityState={{disabled:viewedIndex<=0||busy}} disabled={viewedIndex<=0||busy} onPress={()=>navigateExercise(-1)} className="h-12 w-12 items-center justify-center active:opacity-60"><Icon name="back" size={20} color="muted-foreground" style={{opacity:viewedIndex<=0?0.35:1}}/></Pressable>
       <Pressable accessibilityRole="button" accessibilityLabel="Next exercise" accessibilityState={{disabled:viewedIndex>=session.items.length-1||busy}} disabled={viewedIndex>=session.items.length-1||busy} onPress={()=>navigateExercise(1)} className="h-12 w-12 items-center justify-center active:opacity-60"><Icon name="next" size={20} color="muted-foreground" style={{opacity:viewedIndex>=session.items.length-1?0.35:1}}/></Pressable>
     </>:null}
     <Pressable accessibilityRole="button" accessibilityLabel="Reorder exercises" accessibilityState={{disabled:!active||busy||session.items.length<2}} disabled={!active||busy||session.items.length<2} onPress={()=>setReordering(true)} className="h-12 w-12 items-center justify-center active:opacity-70"><View className="bg-foreground/5 h-9 w-9 items-center justify-center rounded-full"><Icon name="reorder" size={18} color="muted-foreground" /></View></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Add exercise" accessibilityState={{disabled:!active||busy}} disabled={!active||busy} onPress={()=>setPicker(true)} className="h-12 w-12 items-center justify-center active:opacity-70"><View className="bg-primary h-9 w-9 items-center justify-center rounded-full"><Icon name="add" size={20} color="primary-foreground" /></View></Pressable></View>:null}
   {session.items.length===0?<Text className="text-muted-foreground">Add an exercise to begin recording.</Text>:null}
   {!nextSlot && session.items.length>0 && (active||paused)?<Text className="font-semibold">All sets recorded</Text>:null}
   {manage && (active||paused) && session.items.length>0?<Button variant="ghost" accessibilityState={{expanded:manage}} onPress={()=>setManage(value=>!value)}><Text>{manage?'Back to current set':'Manage exercises and review sets'}</Text></Button>:null}
   <ExerciseSwipe pageKey={viewedItem?.id} pageIndex={viewedIndex} enabled={!manage && (active||paused) && session.items.length>1 && !menuItem && !busy} onNavigate={navigateExercise}>
   {session.items.map((item,index)=>(!manage && (active||paused) && item.id!==viewedItem?.id)?null:<View key={item.id} className={menuItem===item.id?"relative z-20":"relative"}><RubberSection className={manage?'border-border gap-2 border-b pb-4':'gap-2'}>
     <View className="gap-1">
       <View className="flex-row items-center gap-2">
         <Text accessibilityLabel={item.name} className="text-foreground min-w-0 flex-1 text-xl font-semibold">{item.name}{item.unavailable?' · unavailable':''}</Text>
         <Pressable className="h-12 w-12 items-center justify-center active:opacity-60" accessibilityRole="button" accessibilityLabel={`Exercise details for ${item.name}`} onPress={()=>setInfoItemId(item.id)}><Text className="text-muted-foreground text-lg">ⓘ</Text></Pressable>
         {!manage && (active||paused)?<Pressable ref={(node:unknown)=>{if(node){const ref=node as {focus?:()=>void};menuTriggers.current.set(item.id,ref);removalTriggers.current.set(`exercise:${item.id}`,ref);}else{menuTriggers.current.delete(item.id);removalTriggers.current.delete(`exercise:${item.id}`);}}} className="h-12 w-12 items-center justify-center active:opacity-60" onKeyDown={Platform.OS==='web'?event=>{if(event.nativeEvent.key==='Escape' && menuItem){event.preventDefault();closeMenu();}}:undefined} accessibilityRole="button" accessibilityLabel={`Actions for ${item.name}`} accessibilityState={{expanded:menuItem===item.id}} onPress={()=>setMenuItem(value=>value===item.id?null:item.id)}><Text className="text-muted-foreground text-xl">⋯</Text></Pressable>:null}
       </View>
     <Text className="text-muted-foreground text-xs">{!manage && active && nextSlot && item.id===currentItem?.id?'NOW · ':''}Exercise {index+1} of {session.items.length} · {item.slots.filter(isFilled).length} / {item.slots.length} sets</Text>
     </View>
     {manage && (active||paused) && item.slots.some(isFilled)?<Button variant="ghost" accessibilityState={{expanded:!!reviewSets[item.id]}} onPress={()=>setReviewSets(previous=>({...previous,[item.id]:!previous[item.id]}))}><Text>{reviewSets[item.id]?'Hide recorded sets':'Review recorded sets'}</Text></Button>:null}
     {!manage && (active||paused)?<View className="gap-1">
       <View className="flex-row items-center gap-1 border-border border-b pb-2"><Text className="text-muted-foreground w-9 text-xs">SET</Text><Text className="text-muted-foreground flex-1 text-xs">LAST TIME</Text><Text className="text-muted-foreground w-14 text-center text-xs">{unit}</Text><Text className="text-muted-foreground w-10 text-center text-xs">REPS</Text><View className="w-12" /></View>
       {item.slots.map((slot,slotIndex)=>{const filled=isFilled(slot),isCurrent=slot.id===nextSlot?.id;const prior=previousSet(read,session,item.exerciseId,slot.position);return <View key={slot.id} className={`relative overflow-hidden ${isCurrent?'bg-foreground/5 border-primary/30 rounded-xl border':slotIndex===item.slots.length-1?'':'border-border border-b'}`}>
         {filled && recentSlot===slot.id?<SetSweep key={slot.id}/>:null}
         {!isCurrent?<View className="flex-row min-h-10 items-center gap-1 px-1"><View className="w-9 flex-row items-center gap-0.5">{filled && active?<Icon name="done" size={14} color="primary-text"/>:null}<Text className={filled?'font-semibold':'text-muted-foreground'}>{slotIndex+1}</Text></View><Text className="text-muted-foreground flex-1 text-xs">{prior?`${formatWeightValue(prior.weightKg!,unit,2)} × ${prior.reps}`:'—'}</Text><Text className={`w-14 text-center ${filled?'font-semibold':'text-muted-foreground'}`}>{filled?formatWeightValue(slot.weightKg!,unit,2):'—'}</Text><Text className={`w-10 text-center ${filled?'font-semibold':'text-muted-foreground'}`}>{filled?slot.reps:'—'}</Text>{filled && active ? <Pressable ref={(node:unknown)=>{if(node)setTriggers.current.set(slot.id,node as {focus?:()=>void});else setTriggers.current.delete(slot.id);}} accessibilityRole="button" accessibilityLabel={`Edit set ${slotIndex+1} for ${item.name}`} disabled={busy || item.unavailable} accessibilityState={{disabled:busy || item.unavailable}} onPress={()=>editSet(item,slot)} className="h-12 w-12 items-center justify-center rounded-lg active:opacity-60"><Icon name="edit" size={20} color="muted-foreground"/></Pressable> : <View className={filled?"h-12 w-12 items-center justify-center":"h-8 w-12 items-center justify-center"}><View className={`h-5 w-5 items-center justify-center rounded-full border ${filled?'border-primary bg-primary':'border-border'}`}>{filled?<Icon name="done" size={13} color="primary-foreground"/>:null}</View></View>}</View>:null}
         {isCurrent && active?<View className="gap-3 p-3">{cancelledSlot!==slot.id && !item.unavailable?<CurrentSetForm key={`${slot.id}:${unit}`} unit={unit} item={item} slot={slot} setNumber={slotIndex+1} previousLabel={prior?`Last time: ${formatWeightValue(prior.weightKg!,unit,2)} ${unit} × ${prior.reps}`:undefined} revision={session.revision} suggestedWeight={suggestNextSet(read,item,slot.id)?.weightKg??null} draft={drafts[`${slot.id}:${unit}`]} onDraftChange={draft=>saveDraft(`${slot.id}:${unit}`,draft)} onCancel={()=>{clearDraft(`${slot.id}:${unit}`);setCancelledSlot(slot.id);}} onSave={async(actual,revision,operationId)=>{await logCurrent(item,slot,actual,revision,operationId);clearDraft(`${slot.id}:${unit}`);}}/>:<Button disabled={busy || item.unavailable} onPress={()=>setCancelledSlot(null)}><Text>{item.unavailable?'Exercise unavailable':'Record set'}</Text></Button>}</View>:null}
       </View>})}
     </View>:null}
     {!manage && (active||paused) && reviewSets[item.id]?<View className="border-border gap-2 border-t pt-3"><View className="flex-row items-center justify-between"><Text className="font-semibold">Recorded sets</Text><Button variant="ghost" onPress={()=>setReviewSets(previous=>({...previous,[item.id]:false}))}><Text>Close</Text></Button></View>{item.slots.filter(isFilled).length===0?<Text className="text-muted-foreground text-sm">No recorded sets yet.</Text>:item.slots.map((slot,slotIndex)=>isFilled(slot)?<View key={slot.id} className="border-border flex-row items-center gap-2 border-b py-1"><Text className="flex-1">Set {slotIndex+1} · {slot.reps} reps · {formatLiftWeight(slot.weightKg!,unit)}</Text>{active?<Button ref={(node:unknown)=>{if(node)setTriggers.current.set(slot.id,node as {focus?:()=>void});else setTriggers.current.delete(slot.id);}} variant="ghost" disabled={busy||item.unavailable} accessibilityLabel={`Edit set ${slotIndex+1} for ${item.name}`} onPress={()=>editSet(item,slot)}><Icon name="edit" size={18}/><Text>Edit</Text></Button>:null}</View>:null)}</View>:null}
     {(manage || !(active||paused))?item.slots.map((slot,slotIndex)=>{const filled=isFilled(slot);if(filled ? (active||paused) && manage && !reviewSets[item.id] : !active || (!manage && slot.id!==nextSlot?.id))return null;
       if(filled)return <View key={slot.id} className="border-border border-b py-2">
         <View className="flex-row items-center gap-3"><Icon name="done" size={16} color="muted-foreground"/><Text className="w-12 font-semibold">Set {slotIndex+1}</Text><View className="flex-1 flex-row gap-4"><View><Text className="text-muted-foreground text-xs">Reps</Text><Text className="font-semibold">{slot.reps}</Text></View><View><Text className="text-muted-foreground text-xs">Weight</Text><Text className="font-semibold">{formatLiftWeight(slot.weightKg!,unit)}</Text></View></View>{active && manage?<Button ref={(node:unknown)=>{if(node)setTriggers.current.set(slot.id,node as unknown as {focus?:()=>void});else setTriggers.current.delete(slot.id);}} variant="ghost" disabled={busy || item.unavailable} accessibilityLabel={`Edit set ${slotIndex+1} for ${item.name}`} onPress={()=>editSet(item,slot)}><Icon name="edit" size={18}/><Text>Edit</Text></Button>:null}</View>
         {active && manage?<View className="flex-row gap-1"><Button variant="ghost" disabled={busy || slotIndex===0} accessibilityLabel={`Move set ${slotIndex+1} up`} onPress={()=>moveSet(slot,-1)}><Text>Up</Text></Button><Button variant="ghost" disabled={busy || slotIndex===item.slots.length-1} accessibilityLabel={`Move set ${slotIndex+1} down`} onPress={()=>moveSet(slot,1)}><Text>Down</Text></Button><Button ref={(node:unknown)=>{const key=`set:${slot.id}`;if(node)removalTriggers.current.set(key,node as unknown as {focus?:()=>void});else removalTriggers.current.delete(key);}} variant="ghost" disabled={busy || item.slots.length<=1} accessibilityLabel={`Remove set ${slotIndex+1}`} onPress={()=>setRemove({type:'set',id:slot.id,label:`set ${slotIndex+1}`})}><Text>Remove</Text></Button></View>:null}
       </View>;
       return <View key={slot.id} className={manage?'border-border gap-2 border-t pt-2':'bg-foreground/5 gap-3 rounded-xl p-3'}>
       <Text className="font-semibold">Current set · {slotIndex+1} of {item.slots.length}</Text>
       {active && !manage && !filled && cancelledSlot!==slot.id && !item.unavailable?<CurrentSetForm key={`${slot.id}:${unit}`} unit={unit} item={item} slot={slot} revision={session.revision} suggestedWeight={suggestNextSet(read,item,slot.id)?.weightKg??null} onCancel={()=>setCancelledSlot(slot.id)} onSave={(actual,revision,operationId)=>logCurrent(item,slot,actual,revision,operationId)}/>:null}
       {active && (manage || filled || cancelledSlot===slot.id || item.unavailable)?<View className="flex-row flex-wrap gap-1">
         <Button ref={(node:unknown)=>{if(node)setTriggers.current.set(slot.id,node as unknown as {focus?:()=>void});else setTriggers.current.delete(slot.id);}} variant={manage || filled?"outline":"default"} disabled={busy || item.unavailable || slot.id!==nextSlot?.id} accessibilityLabel={`${filled?'Edit':'Record'} set ${slotIndex+1} for ${item.name}`} onPress={()=>!manage && !filled?setCancelledSlot(null):editSet(item,slot)}><Text>{filled?'Edit set':'Record set'}</Text></Button>
         {manage?<><Button variant="ghost" disabled={busy || slotIndex===0} accessibilityLabel={`Move set ${slotIndex+1} up`} onPress={()=>moveSet(slot,-1)}><Text>Up</Text></Button>
         <Button variant="ghost" disabled={busy || slotIndex===item.slots.length-1} accessibilityLabel={`Move set ${slotIndex+1} down`} onPress={()=>moveSet(slot,1)}><Text>Down</Text></Button>
         <Button ref={(node:unknown)=>{const key=`set:${slot.id}`;if(node)removalTriggers.current.set(key,node as unknown as {focus?:()=>void});else removalTriggers.current.delete(key);}} variant="ghost" disabled={busy || item.slots.length<=1} accessibilityLabel={`Remove set ${slotIndex+1}`} onPress={()=>setRemove({type:'set',id:slot.id,label:`set ${slotIndex+1}`})}><Text>Remove</Text></Button></>:null}
       </View>:null}</View>}):null}
     {active && manage?<View className="flex-row flex-wrap gap-1"><Button variant="outline" disabled={busy || item.slots.length>=20} onPress={()=>addSet(item)}><Text>Add set</Text></Button><Button ref={(node:unknown)=>{const key=`exercise:${item.id}`;if(node)removalTriggers.current.set(key,node as unknown as {focus?:()=>void});else removalTriggers.current.delete(key);}} variant="ghost" disabled={busy} accessibilityLabel={`Remove ${item.name}`} onPress={()=>setRemove({type:'exercise',id:item.id,label:item.name})}><Text>Remove exercise</Text></Button></View>:null}
   </RubberSection>{menuItem===item.id && !manage?<><Pressable accessibilityRole="button" accessibilityLabel="Dismiss exercise actions" onPress={()=>closeMenu()} className="absolute inset-0 z-10" /><ExerciseMenu label={`Actions for ${item.name}`} onClose={()=>closeMenu()} actions={[
     {label:reviewSets[item.id]?'Hide recorded sets':'Review recorded sets',onPress:()=>{closeMenu(false);setReviewSets(previous=>({...previous,[item.id]:!previous[item.id]}));}},
     {label:'Move up',disabled:!active||busy||index===0,onPress:()=>{closeMenu();moveExercise(item,-1);}},
     {label:'Move down',disabled:!active||busy||index===session.items.length-1,onPress:()=>{closeMenu();moveExercise(item,1);}},
     {label:'Remove exercise',destructive:true,disabled:!active||busy,onPress:()=>{closeMenu(false);setRemove({type:'exercise',id:item.id,label:item.name});}},
   ]}/></>:null}</View>)}
   </ExerciseSwipe>
   {!manage && (active||paused) && viewedItem?.id!==currentItem?.id && nextSlot?<Button variant="ghost" onPress={()=>setViewedItemId(null)}><Text>Return to current set</Text></Button>:null}
   <View className="border-border gap-2 border-t pt-2">
   {!manage && (active||paused) && session.items.length>0?<Button variant="ghost" onPress={()=>{closeMenu(false);setManage(true);}}><Text>Manage workout</Text></Button>:null}
   {error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}
   {!(active||paused)?<Button variant="outline" onPress={()=>goBack(guest)}><Text>Back to workouts</Text></Button>:null}
   </View>
   {session.state==='completed'?<Button variant="ghost" onPress={()=>router.push('/history')}><Text>Open history</Text></Button>:null}
   <AlertDialog open={reordering} onOpenChange={open=>{if(!busy)setReordering(open);}}><AlertDialogContent className="gap-3" style={{maxHeight:'85%'}}><AlertDialogTitle>Reorder exercises</AlertDialogTitle><AlertDialogDescription>Move exercises into your preferred order.</AlertDialogDescription><RubberModalScroll style={{maxHeight:360}}>{session.items.map((item,index)=><View key={item.id} className="border-border flex-row items-center gap-2 border-b py-2"><Text className="flex-1 font-semibold">{index+1}. {item.name}</Text><Button className="min-h-12" variant="ghost" disabled={busy||index===0} accessibilityLabel={`Move ${item.name} up`} onPress={()=>moveExercise(item,-1)}><Text>Up</Text></Button><Button className="min-h-12" variant="ghost" disabled={busy||index===session.items.length-1} accessibilityLabel={`Move ${item.name} down`} onPress={()=>moveExercise(item,1)}><Text>Down</Text></Button></View>)}</RubberModalScroll>{error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}<Button disabled={busy} onPress={()=>setReordering(false)}><Text>Done</Text></Button></AlertDialogContent></AlertDialog>
   <AlertDialog open={!!infoItem} onOpenChange={open=>{if(!open)setInfoItemId(null);}}>
     {infoItem?<AlertDialogContent overlayClassName="justify-end p-0" className="w-full max-w-[480px] rounded-b-none rounded-t-2xl p-0">
       <FocusMotion kind="sheet" className="gap-3 p-5" style={{paddingBottom:Math.max(insets.bottom,20)}}>
         <AlertDialogTitle>{infoItem.name}</AlertDialogTitle>
         <AlertDialogDescription>Exercise targets</AlertDialogDescription>
         <Text>{infoItem.setCount??'—'} sets · {infoItem.minReps??'—'}–{infoItem.maxReps??'—'} reps</Text>
         <Button variant="outline" onPress={()=>setInfoItemId(null)}><Text>Close</Text></Button>
       </FocusMotion>
     </AlertDialogContent>:null}
   </AlertDialog>
   <ExercisePicker open={picker} owner={owner} onClose={()=>setPicker(false)} onSelect={add}/>
   {edit?<SetEditor open unit={unit} targetWeightKg={edit.item.targetKg} initialReps={edit.slot.reps} initialWeightKg={edit.slot.weightKg??suggestion?.weightKg??null} onClose={closeSet} onSave={async actual=>{if(edit.slot.reps===null) await logCurrent(edit.item,edit.slot,actual,edit.revision,edit.operationId);else await repository.recordSet({scope,sessionId:session.id,slotId:edit.slot.id,expectedRevision:edit.revision,operationId:edit.operationId,actual,mode:'correct',current});}}/>:null}
   <AlertDialog open={!!remove} onOpenChange={value=>{if(!value&&!busy)closeRemoval();}}><AlertDialogContent><AlertDialogTitle>{remove?.type==='discard'?'Discard workout?':`Remove ${remove?.label}?`}</AlertDialogTitle><AlertDialogDescription>{remove?.type==='discard'?'This removes the unfinished workout and its recorded sets.':'Recorded sets in this selection will be removed.'}</AlertDialogDescription>{error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}<Button variant="destructive" disabled={busy} onPress={()=>void confirmRemoval()}><Text>{remove?.type==='discard'?'Discard workout':'Remove'}</Text></Button><Button variant="outline" disabled={busy} onPress={closeRemoval}><Text>Cancel</Text></Button></AlertDialogContent></AlertDialog>
 </View></Screen>;
}

function CurrentSetForm({unit,item,slot,setNumber,previousLabel,revision,suggestedWeight,draft,onDraftChange,onCancel,onSave}:{unit:WeightUnit;item:EffectiveItem;slot:EffectiveSlot;setNumber?:number;previousLabel?:string;revision:number;suggestedWeight:number|null;draft?:SetDraft;onDraftChange?:(draft:SetDraft)=>void;onCancel:()=>void;onSave:(actual:{reps:number;weightKg:number},revision:number,operationId:string)=>Promise<unknown>}) {
 const [captured]=React.useState(()=>({revision,operationId:newId()}));
 return <FocusMotion><InlineSetEditor unit={unit} draft={draft} onDraftChange={onDraftChange} setNumber={setNumber} previousLabel={previousLabel} initialReps={slot.reps} initialWeightKg={slot.weightKg??suggestedWeight} targetWeightKg={item.targetKg} onClose={onCancel} onSaved={()=>{}} onSave={async actual=>{await onSave(actual,captured.revision,captured.operationId);}}/></FocusMotion>;
}

function NextExerciseCue({name}:{name:string}) {
 const motion=useTopoMotion(true);
 const opacity=useSharedValue(1);
 const style=useAnimatedStyle(()=>({opacity:opacity.value}));
 React.useEffect(()=>{if(motion){opacity.set(0.6);opacity.set(withTiming(1,{duration:220}));}else {cancelAnimation(opacity);opacity.set(1);}return ()=>cancelAnimation(opacity);},[motion,opacity]);
 return <Animated.View pointerEvents="none" style={style} className="border-border bg-background rounded-lg border px-4 py-3"><Text accessibilityLiveRegion="polite" aria-live="polite" className="font-semibold">Next exercise: {name}</Text></Animated.View>;
}

function ExerciseSwipe({pageKey,pageIndex,enabled,onNavigate,children}:{pageKey?:string;pageIndex:number;enabled:boolean;onNavigate:(direction:-1|1)=>void;children:React.ReactNode}) {
 const motion=useTopoMotion(true);
 const opacity=useSharedValue(1);
 const x=useSharedValue(0);
 const previous=React.useRef({key:pageKey,index:pageIndex});
 React.useLayoutEffect(()=>{
   const old=previous.current;
   if(old.key!==pageKey && motion){
     x.set(pageIndex>=old.index?20:-20);opacity.set(0.7);
     x.set(withTiming(0,{duration:260,easing:Easing.out(Easing.cubic)}));opacity.set(withTiming(1,{duration:260,easing:Easing.out(Easing.cubic)}));
   } else {cancelAnimation(x);cancelAnimation(opacity);x.set(0);opacity.set(1);}
   previous.current={key:pageKey,index:pageIndex};
   return ()=>{cancelAnimation(x);cancelAnimation(opacity);};
 },[pageKey,pageIndex,motion,opacity,x]);
 const surface=useAnimatedStyle(()=>({opacity:opacity.get(),transform:[{translateX:x.get()},{scale:0.97+0.03*opacity.get()}]}));
 const swipe=usePanGesture({
   enabled,
   activeOffsetX:[-20,20],
   failOffsetY:[-15,15],
   onDeactivate:(event)=>{
     'worklet';
     if(event.translationX>50) scheduleOnRN(onNavigate,-1);
     else if(event.translationX< -50) scheduleOnRN(onNavigate,1);
   },
 });
 return <GestureDetector gesture={swipe}><Animated.View collapsable={false} style={surface}>{children}</Animated.View></GestureDetector>;
}
