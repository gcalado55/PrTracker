import * as React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { RubberModalScroll } from '@/components/rubber-modal-scroll';
import { Icon } from '@/components/icon';
import { RubberSection } from '@/components/rubber-section';
import { Text } from '@/components/ui/text';
import { powersync } from '@/db/database';
import { newId } from '@/db/ids';
import { createWorkoutRepository } from './workout-repository';
import { useWorkoutScope, useWorkoutWorkspace } from './workout-scope';
import { useWorkouts, type WorkoutWatchDatabase } from './use-workouts';
import { WeeklyPlan } from './weekly-plan';
import { selectFeaturedWorkout } from './featured-workout';
import type { EffectiveTemplate } from './workout-reads';
import { workoutProgressionSuggestions } from './progression';

function ProgressionNotice({count,onPress}:{count:number;onPress:()=>void}) {
 return count>0?<Pressable accessibilityRole="button" onPress={onPress} className="min-h-12 flex-row items-center gap-1.5 self-start" accessibilityLabel={`Weight increase suggested for ${count} ${count===1?'exercise':'exercises'}`}>
   <Icon name="progress" size={16} color="primary-text"/>
   <Text className="text-primary-text text-sm">Weight increase suggested{count>1?` · ${count} exercises`:''}</Text>
 </Pressable>:null;
}

function ExercisePreview({template}:{template:EffectiveTemplate}) {
 const names=template.items.slice(0,3).map(item=>item.name);
 if(!names.length) return null;
 return <Text className="text-muted-foreground text-sm" numberOfLines={2}>
   {names.join(' · ')}{template.items.length>names.length?` · +${template.items.length-names.length}`:''}
 </Text>;
}

export function TemplateLibrary({secondaryCreate=false,hideCreate=false,openPicker=false,onPickerChange}:{secondaryCreate?:boolean;hideCreate?:boolean;openPicker?:boolean;onPickerChange?:(open:boolean)=>void}) {
 const {scope,current}=useWorkoutScope();
 const workspace=useWorkoutWorkspace();
 const read=useWorkouts(powersync as unknown as WorkoutWatchDatabase,scope,current);
 const [busy,setBusy]=React.useState(false),[error,setError]=React.useState<string|null>(null);
 const [picking,setPicking]=React.useState(false);
 function closePicker(){setPicking(false);setError(null);onPickerChange?.(false);}
 const pending=React.useRef(false);
 const active=read.data?.sessions.find(session=>session.state==='active'||session.state==='paused');
 const featured=read.data?selectFeaturedWorkout(read.data.templates,read.data.sessions,new Date()):undefined;
 async function start(templateId?:string,revision?:number,syncRevision?:number|null){
   if(pending.current)return;pending.current=true;setBusy(true);setError(null);
   try {const session=await createWorkoutRepository({store:powersync,newId}).startSession({scope,templateId,expectedTemplateRevision:revision,expectedTemplateSyncRevision:syncRevision,current});closePicker();router.push({pathname:'/workout-session',params:{id:session.id}});}
   catch(problem){setError(problem instanceof Error?problem.message:'Could not start workout. Try again.');}finally{pending.current=false;setBusy(false);}
 }
 function resume(){if(active)router.push({pathname:'/workout-session',params:{id:active.id}});}
 function showSuggestions(template:EffectiveTemplate){
   const ids=workoutProgressionSuggestions(template,read.data?.sessions??[]);
   router.push({pathname:'/workout-template',params:{id:template.id,...(ids.size===1?{itemId:[...ids][0]}:{})}});
 }
 return <View className="gap-4">
   {read.loading?<Text>Loading workouts…</Text>:null}
   {read.error?<View className="gap-2"><Text accessibilityRole="alert">Could not load workouts. {read.data?'Showing saved results.':''}</Text><Button variant="outline" onPress={read.retry}><Text>Try again</Text></Button></View>:null}
   {read.data?<WeeklyPlan key={read.data.scope} templates={read.data.templates} disabled={busy || !!read.error}/>:null}
   {!onPickerChange || !hideCreate?<View className="gap-2">
     {!onPickerChange?<Button variant="ghost" disabled={busy || !read.data || !!read.error} onPress={()=>{setError(null);setPicking(true);}}><Icon name="play" size={19} /><Text>Start / resume workout</Text></Button>:null}
     {!hideCreate?<Button variant={secondaryCreate?"outline":"default"} size="lg" className="rounded-full" onPress={()=>router.push('/workout-template')} testID="create-workout">
       <View className="border-primary-foreground/25 h-8 w-8 items-center justify-center rounded-full border"><Icon name="add" size={21} color={secondaryCreate?'foreground':'primary-foreground'} /></View>
       <Text>Create workout</Text>
     </Button>:null}
   </View>:null}
   <Text role="heading" aria-level={2} className="text-xl font-semibold">Your workouts</Text>
   {error && !openPicker && !picking?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}
   {read.data?.templates.length===0?<Text className="text-muted-foreground">No workouts yet. Create one to plan your exercises.</Text>:null}
   {featured?<RubberSection className="border-border gap-3 border-b pb-4">
     <View className="gap-1">
       <Text className="text-2xl font-bold">{featured.name}</Text>
       <Text className="text-muted-foreground text-sm">{featured.items.length} {featured.items.length===1?'exercise':'exercises'}{featured.items.some(item=>item.unavailable)?' · includes unavailable exercises':''}</Text>
       <ExercisePreview template={featured}/>
       <ProgressionNotice count={workoutProgressionSuggestions(featured,read.data?.sessions??[]).size} onPress={()=>showSuggestions(featured)}/>
     </View>
     <View className="flex-row flex-wrap items-center gap-2">
       <Button variant="outline" disabled={busy || !!read.error} onPress={()=>{
         if(active){if(active.sourceTemplateId===featured.id)resume();else {setError(null);setPicking(true);onPickerChange?.(true);}}
         else void start(featured.id,featured.revision,featured.syncRevision);
       }}>
         <Icon name="play" size={18} weight="fill" color="primary-text"/><Text className="text-primary-text">{active?(active.sourceTemplateId===featured.id?'Resume workout':'Resume current'):'Start workout'}</Text>
       </Button>
       <Button variant="ghost" accessibilityLabel={`Edit ${featured.name}`} onPress={()=>router.push({pathname:'/workout-template',params:{id:featured.id}})}><Icon name="edit" size={18}/><Text>Edit</Text></Button>
     </View>
   </RubberSection>:null}
   {read.data?.templates.filter(template=>template.id!==featured?.id).map(template=><RubberSection key={template.id} className={`border-border min-h-20 flex-row items-center gap-3 border-b py-3 ${hideCreate?'pr-12':''}`}>
     <View className="min-w-0 flex-1 gap-1">
       <Text className="text-xl font-bold">{template.name}</Text>
       <Text className="text-muted-foreground text-sm">{template.items.length} {template.items.length===1?'exercise':'exercises'}{template.items.some(item=>item.unavailable)?' · includes unavailable exercises':''}</Text>
       <ExercisePreview template={template}/>
       <ProgressionNotice count={workoutProgressionSuggestions(template,read.data?.sessions??[]).size} onPress={()=>showSuggestions(template)}/>
     </View>
     <Button variant="ghost" className="px-2" accessibilityLabel={`Edit ${template.name}`} onPress={()=>router.push({pathname:'/workout-template',params:{id:template.id}})}><Icon name="edit" size={18}/><Text>Edit</Text></Button>
   </RubberSection>)}
   {!workspace.guest?<View className={hideCreate?'items-start pr-16':'items-start'}>
     <Button variant="ghost" className="px-0" onPress={workspace.openGuest}><Text>Use guest workouts</Text></Button>
     <Button variant="ghost" className="px-0" onPress={workspace.requestAssociation}><Text>Associate guest workouts</Text></Button>
   </View>:null}
   <AlertDialog open={openPicker || picking} onOpenChange={open=>{if(!busy){if(open)setPicking(true);else closePicker();}}}>
     <AlertDialogContent className="gap-3" style={{maxHeight:'85%'}}>
       <AlertDialogTitle>Start or resume workout</AlertDialogTitle>
       <AlertDialogDescription>{active?'Resume your unfinished session to continue training.':'Choose a saved workout or start an empty session.'}</AlertDialogDescription>
       <RubberModalScroll style={{maxHeight:340}}>
         {read.loading?<Text className="text-muted-foreground py-2">Loading workouts…</Text>:null}
         {read.error?<Text accessibilityRole="alert" className="text-destructive">Could not refresh workouts. Close and try again.</Text>:null}
         {active?<Pressable className="border-border min-h-14 flex-row items-center gap-3 border-b py-2" accessibilityRole="button" disabled={busy} onPress={()=>{closePicker();resume();}}>
           <Icon name="play" color="primary-text" size={22}/><View className="flex-1"><Text className="font-semibold">Resume {active.name}</Text><Text className="text-muted-foreground text-sm">{active.state==='paused'?'Paused':'In progress'}</Text></View><Icon name="next" size={16}/>
         </Pressable>:null}
         {!active && !read.error?read.data?.templates.map(template=><Pressable key={template.id} accessibilityRole="button" disabled={busy}
           className="border-border min-h-14 flex-row items-center gap-3 border-b py-2" onPress={async()=>{await start(template.id,template.revision,template.syncRevision);}}>
           <View className="flex-1"><Text className="font-semibold">{template.name}</Text><Text className="text-muted-foreground text-sm">{template.items.length} exercises</Text></View><Icon name="next" size={16} color="muted-foreground"/>
         </Pressable>):null}
         {!active && read.data && !read.error?<Button variant="outline" disabled={busy} className="mt-2" onPress={()=>void start()}><Icon name="play" size={18}/><Text>Start empty workout</Text></Button>:null}
         {!active && !read.data?.templates.length?<Text className="text-muted-foreground py-2">No saved workouts yet.</Text>:null}
       </RubberModalScroll>
       {error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}
       <Button variant="ghost" disabled={busy} onPress={closePicker}><Text>Cancel</Text></Button>
     </AlertDialogContent>
   </AlertDialog>
 </View>;
}
