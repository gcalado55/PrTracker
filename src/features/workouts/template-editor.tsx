import * as React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/screen';
import { RubberSection } from '@/components/rubber-section';
import { RubberModalScroll } from '@/components/rubber-modal-scroll';
import { Icon } from '@/components/icon';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { powersync } from '@/db/database';
import { newId } from '@/db/ids';
import type { Exercise } from '@/features/exercises/exercise-model';
import { ExercisePicker } from './exercise-picker';
import { ExerciseMenu } from './exercise-menu';
import { NumericStepper } from './numeric-stepper';
import { createWorkoutRepository, type TemplateItemDraft } from './workout-repository';
import type { EffectiveTemplate } from './workout-reads';
import { useWorkoutScope, useWorkoutWorkspace } from './workout-scope';
import { useWorkouts, type WorkoutWatchDatabase } from './use-workouts';
import { useSessionUnit } from './use-session-unit';
import { workoutProgressionSuggestions } from './progression';
import { formatLiftWeight, formatWeightValue, fromKg, parseLiftWeight, type WeightUnit } from '@/lib/units';

type DraftItem={key:string;id?:string;exerciseId:string;origin:'personal'|'shared';name:string;unavailable:boolean;setCount:number|null;minReps:number|null;maxReps:number|null;targetKg:number|null};
function back(guest:boolean){if(router.canGoBack())router.back();else router.replace(guest?'/guest-workouts':'/(tabs)/plans');}
export function TemplateEditor({id,initialItemId}:{id?:string;initialItemId?:string}) {
 const {scope,current}=useWorkoutScope(),{guest}=useWorkoutWorkspace();
 const read=useWorkouts(powersync as unknown as WorkoutWatchDatabase,scope,current);
 const template=id?read.data?.templates.find(row=>row.id===id):undefined;
 return <Screen title={id?'Edit workout':'Create workout'} subtitle="Choose exercises and working set targets." onBack={()=>back(guest)} backdrop="faded">
   {read.loading && !read.data?<Text>Loading workout…</Text>:read.error && !read.data?<View className="gap-3"><Text accessibilityRole="alert">Could not load workout.</Text><Button variant="outline" onPress={read.retry}><Text>Try again</Text></Button></View>:id && !template?<Text accessibilityRole="alert">This workout is unavailable.</Text>:<TemplateForm key={`${read.scope}:${id??'new'}`} template={template} initialItemId={initialItemId} suggested={template?workoutProgressionSuggestions(template,read.data?.sessions??[]):new Set()} />}
 </Screen>;
}
function TemplateForm({template,suggested,initialItemId}:{template?:EffectiveTemplate;suggested:Set<string>;initialItemId?:string}) {
 const {scope,current}=useWorkoutScope(),{guest}=useWorkoutWorkspace();
 const [base]=React.useState(template);
 const [name,setName]=React.useState(template?.name??'');
 const [items,setItems]=React.useState<DraftItem[]>(()=>template?.items.map(item=>({key:item.id,id:item.id,exerciseId:item.exerciseId,origin:item.origin==='personal'?'personal':'shared',name:item.name,unavailable:item.unavailable,setCount:item.setCount,minReps:item.minReps,maxReps:item.maxReps,targetKg:item.targetKg}))??[]);
 const [picker,setPicker]=React.useState(false),[targetKey,setTargetKey]=React.useState<string|null>(()=>initialItemId && suggested.has(initialItemId)?initialItemId:null),[deleting,setDeleting]=React.useState(false),[busy,setBusy]=React.useState(false),[error,setError]=React.useState<string|null>(null);
 const [menuKey,setMenuKey]=React.useState<string|null>(null);
 const menuTriggers=React.useRef(new Map<string,{focus?:()=>void}>());
 const targetTriggers=React.useRef(new Map<string,{focus?:()=>void}>());
 const saving=React.useRef(false);
 const target=items.find(item=>item.key===targetKey);
 const repository=React.useMemo(()=>createWorkoutRepository({store:powersync,newId}),[]);
 const owner=scope.kind==='account'?scope.ownerId:null;
 const {unit}=useSessionUnit(owner);
 function closeMenu(restore=true){const key=menuKey;setMenuKey(null);if(restore && key)setTimeout(()=>menuTriggers.current.get(key)?.focus?.(),50);}
 function closeTarget(){const key=targetKey;setTargetKey(null);if(key)setTimeout(()=>targetTriggers.current.get(key)?.focus?.(),50);}
 function add(exercise:Exercise) {setItems(previous=>[...previous,{key:newId(),exerciseId:exercise.id,origin:exercise.origin==='personal'?'personal':'shared',name:exercise.name,unavailable:false,setCount:3,minReps:5,maxReps:8,targetKg:null}]);}
 function move(index:number,direction:-1|1) {setItems(previous=>{const next=[...previous],other=index+direction;if(other<0||other>=next.length)return previous;[next[index],next[other]]=[next[other],next[index]];return next;});}
 async function save(){
   if(saving.current)return;
   try {
     if(items.some(item=>item.unavailable))throw new Error('Replace or remove unavailable exercises.');
     if(items.some(item=>item.setCount===null||item.minReps===null||item.maxReps===null))throw new Error('Set the working sets and repetition range for each exercise.');
     const drafts:TemplateItemDraft[]=items.map(item=>({id:item.id,exerciseId:item.exerciseId,origin:item.origin,setCount:item.setCount!,minReps:item.minReps!,maxReps:item.maxReps!,targetKg:item.targetKg}));
     saving.current=true;setBusy(true);setError(null);
     await repository.saveTemplate({scope,id:base?.id,expectedRevision:base?.revision??null,expectedSyncRevision:base?.syncRevision??null,name,items:drafts,current});back(guest);
   }catch(problem){setError(problem instanceof Error?problem.message:'Could not save workout. Try again.');}finally{saving.current=false;setBusy(false);}
 }
 async function remove(){if(!base||saving.current)return;saving.current=true;setBusy(true);setError(null);try{await repository.deleteTemplate({scope,id:base.id,expectedRevision:base.revision,expectedSyncRevision:base.syncRevision??null,current});setDeleting(false);back(guest);}catch(problem){setError(problem instanceof Error?problem.message:'Could not delete workout. Try again.');setDeleting(false);}finally{saving.current=false;setBusy(false);}}
 return <View className="relative gap-4">
   {menuKey?<Pressable accessibilityRole="button" accessibilityLabel="Dismiss exercise actions" onPress={()=>closeMenu()} className="absolute inset-0 z-10"/>:null}
   <View className="gap-2"><Text>Workout name</Text><Input value={name} onChangeText={setName} placeholder="Workout name" accessibilityLabel="Workout name" testID="workout-name" /></View>
   <Text className="text-lg font-semibold">Exercises</Text>
   {items.length===0?<Text className="text-muted-foreground">Add an exercise to build this workout.</Text>:null}
   {items.map((item,index)=><View key={item.key} className={menuKey===item.key?'relative z-20':'relative'}><RubberSection className="border-border gap-2 border-b pb-4">
     <Text className="font-semibold">{index+1}. {item.name}{item.unavailable?' · unavailable':''}</Text>
     <Text className="text-muted-foreground text-sm">{item.setCount??'—'} sets · {item.minReps??'—'}–{item.maxReps??'—'} reps</Text>
     {item.targetKg!==null?<Text className="text-muted-foreground text-sm">Target · {formatLiftWeight(item.targetKg,unit)}</Text>:null}
     {suggested.has(item.key) && base?.items.find(row=>row.id===item.key)?.targetKg===item.targetKg?<Pressable accessibilityRole="button" accessibilityLabel={`Weight increase suggested for ${item.name}, edit targets`} onPress={()=>setTargetKey(item.key)} className="min-h-12 justify-center"><Text className="text-primary-text text-sm font-semibold">↗ Weight increase suggested</Text></Pressable>:null}
     <View className="flex-row items-center justify-between gap-2"><Button ref={(node:unknown)=>{if(node)targetTriggers.current.set(item.key,node as {focus?:()=>void});else targetTriggers.current.delete(item.key);}} variant="outline" onPress={()=>setTargetKey(item.key)} accessibilityLabel={`Edit targets for ${item.name}`}><Text>Edit targets</Text></Button>
       <Pressable ref={(node:unknown)=>{if(node)menuTriggers.current.set(item.key,node as {focus?:()=>void});else menuTriggers.current.delete(item.key);}} className="h-12 w-12 items-center justify-center" accessibilityRole="button" accessibilityLabel={`Actions for ${item.name}`} accessibilityState={{expanded:menuKey===item.key}} onKeyDown={Platform.OS==='web'?event=>{if(event.nativeEvent.key==='Escape' && menuKey){event.preventDefault();closeMenu();}}:undefined} onPress={()=>setMenuKey(value=>value===item.key?null:item.key)}><Text className="text-muted-foreground text-xl">⋯</Text></Pressable></View>
   </RubberSection>{menuKey===item.key?<><Pressable accessibilityRole="button" accessibilityLabel="Dismiss exercise actions" onPress={()=>closeMenu()} className="absolute inset-0 z-10"/><ExerciseMenu label={`Actions for ${item.name}`} onClose={()=>closeMenu()} actions={[
     {label:'Move up',disabled:index===0,onPress:()=>{closeMenu();move(index,-1);}},
     {label:'Move down',disabled:index===items.length-1,onPress:()=>{closeMenu();move(index,1);}},
     {label:'Remove exercise',destructive:true,onPress:()=>{closeMenu(false);setItems(previous=>previous.filter(value=>value.key!==item.key));}},
   ]}/></>:null}</View>)}
   <Button variant="outline" onPress={()=>setPicker(true)}><Text>Add exercise</Text></Button>
   {error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}
   <Button disabled={busy} onPress={()=>void save()} testID="save-workout"><Text>{busy?'Saving…':'Save workout'}</Text></Button>
   {template?<Button variant="ghost" disabled={busy} onPress={()=>setDeleting(true)}><Text className="text-destructive">Delete workout</Text></Button>:null}
   <ExercisePicker open={picker} owner={owner} onClose={()=>setPicker(false)} onSelect={add} />
   {target?<TargetEditor key={`${target.key}:${unit}`} item={target} unit={unit} onClose={closeTarget} onSave={values=>{setItems(previous=>previous.map(item=>item.key===target.key?{...item,...values}:item));closeTarget();}} />:null}
   <AlertDialog open={deleting} onOpenChange={value=>{if(!busy)setDeleting(value);}}><AlertDialogContent><AlertDialogTitle>Delete {template?.name}?</AlertDialogTitle><AlertDialogDescription>Completed workout history stays on this device.</AlertDialogDescription><Button variant="destructive" disabled={busy} onPress={()=>void remove()}><Text>Delete workout</Text></Button><Button variant="outline" disabled={busy} onPress={()=>setDeleting(false)}><Text>Cancel</Text></Button></AlertDialogContent></AlertDialog>
 </View>;
}
function TargetEditor({item,unit,onClose,onSave}:{item:DraftItem;unit:WeightUnit;onClose:()=>void;onSave:(value:{setCount:number;minReps:number;maxReps:number;targetKg:number|null})=>void}) {
 const [sets,setSets]=React.useState(item.setCount===null?'':String(item.setCount)),[min,setMin]=React.useState(item.minReps===null?'':String(item.minReps)),[max,setMax]=React.useState(item.maxReps===null?'':String(item.maxReps)),[error,setError]=React.useState<string|null>(null);
 const [weight,setWeight]=React.useState(item.targetKg===null?'':formatWeightValue(item.targetKg,unit,2));
 function save(){const setCount=Number(sets),minReps=Number(min),maxReps=Number(max);if(![sets,min,max].every(value=>/^\d{1,3}$/.test(String(value??'').trim()))||setCount<1||setCount>20||minReps<1||maxReps>100||minReps>maxReps){setError('Enter 1–20 sets and a rep range from 1 to 100, with minimum no greater than maximum.');return;}const weightText=String(weight??'').trim();const targetKg=weightText===''?null:parseLiftWeight(weightText,unit,item.targetKg??undefined);if(weightText!==''&&targetKg===null){setError('Choose a valid target weight.');return;}onSave({setCount,minReps,maxReps,targetKg});}
 return <AlertDialog open onOpenChange={value=>{if(!value)onClose();}}><AlertDialogContent className="w-full max-w-sm gap-4 rounded-2xl p-5" style={{maxHeight:'92%'}}>
   <View className="flex-row items-start gap-2">
     <View className="flex-1 gap-1"><Text className="text-primary-text text-xs font-semibold uppercase">Workout targets</Text><AlertDialogTitle>{item.name}</AlertDialogTitle></View>
     <Pressable accessibilityRole="button" accessibilityLabel="Close target editor" onPress={onClose} className="border-border h-12 w-12 items-center justify-center rounded-full border active:opacity-60"><Icon name="close" size={20} color="muted-foreground"/></Pressable>
   </View>
   <RubberModalScroll style={{flexShrink:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:16}}>
     <AlertDialogDescription>Set the working sets and rep range for this exercise.</AlertDialogDescription>
     <View className="border-border gap-3 border-y py-3">
       <NumericStepper label="Sets" value={sets} onChange={value=>{setSets(value);setError(null);}} minimum={1} maximum={20} decimals={0}/>
       <View className="flex-row gap-3">
         <NumericStepper label="Min reps" value={min} onChange={value=>{setMin(value);setError(null);}} minimum={1} maximum={100} decimals={0}/>
         <NumericStepper label="Max reps" value={max} onChange={value=>{setMax(value);setError(null);}} minimum={1} maximum={100} decimals={0}/>
       </View>
     </View>
     <View className="gap-1"><NumericStepper label={`Target weight (${unit})`} value={weight} onChange={value=>{setWeight(value);setError(null);}} minimum={0} maximum={Math.floor(fromKg(1000,unit)*100)/100} decimals={2} increment={0.25}/>
       <Text className="text-muted-foreground text-sm">Optional · enter an exact weight or use the buttons.</Text>
       {weight!==''?<Button variant="ghost" className="self-start px-0" onPress={()=>{setWeight('');setError(null);}}><Text>Clear weight</Text></Button>:null}
     </View>
     {error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}
   </RubberModalScroll>
   <View className="flex-row gap-2"><Button variant="outline" className="h-12 flex-1" onPress={onClose}><Text>Cancel</Text></Button><Button className="h-12 flex-1" onPress={save}><Text>Save targets</Text></Button></View>
 </AlertDialogContent></AlertDialog>;
}
