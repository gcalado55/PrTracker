import * as React from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icon';
import { RubberSection } from '@/components/rubber-section';
import { RubberModalScroll } from '@/components/rubber-modal-scroll';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { powersync } from '@/db/database';
import { newId } from '@/db/ids';
import { createWorkoutRepository } from './workout-repository';
import type { EffectiveTemplate } from './workout-reads';
import { useWorkoutScope } from './workout-scope';

export const weekdays = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] as const;
type Selection = { day:number; templates:EffectiveTemplate[]; selected:Set<string> };

export function WeeklyPlan({templates, disabled=false}:{templates:EffectiveTemplate[];disabled?:boolean}) {
  const {scope,current}=useWorkoutScope();
  const [selection,setSelection]=React.useState<Selection|null>(null);
  const [busy,setBusy]=React.useState(false);
  const [error,setError]=React.useState<string|null>(null);
  const pending=React.useRef(false);
  function open(day:number) {
    setError(null);
    setSelection({day,templates,selected:new Set(templates.filter(item=>(item.weekdays & (1<<day))!==0).map(item=>item.id))});
  }
  function toggle(id:string) {
    setSelection(previous=>{
      if(!previous) return previous;
      const selected=new Set(previous.selected);
      if(selected.has(id)) selected.delete(id); else selected.add(id);
      return {...previous,selected};
    });
  }
  async function save() {
    if(!selection || pending.current) return;
    pending.current=true;setBusy(true);setError(null);
    const bit=1<<selection.day;
    const changes=selection.templates.flatMap(item=>{
      const mask=selection.selected.has(item.id)?item.weekdays|bit:item.weekdays&~bit;
      return mask===item.weekdays?[]:[{id:item.id,weekdays:mask,expectedRevision:item.revision,expectedSyncRevision:item.syncRevision}];
    });
    try {
      await createWorkoutRepository({store:powersync,newId}).saveWeekdayAssignments({scope,changes,current});
      setSelection(null);
    } catch(problem) {
      setError(problem instanceof Error?problem.message:'Could not save the schedule. Try again.');
    } finally {pending.current=false;setBusy(false);}
  }
  return <View className="gap-3">
    <View className="gap-1">
      <Text role="heading" aria-level={2} className="text-lg font-semibold">Weekly plan</Text>
      <Text className="text-sm text-muted-foreground">Repeats every week</Text>
    </View>
    <View>
      {weekdays.map((day,index)=>{
        const assigned=templates.filter(item=>(item.weekdays & (1<<index))!==0);
        const label=assigned.length?assigned.map(item=>item.name).join(', '):'Rest day';
        return <RubberSection key={day}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${day}, ${label}`} disabled={disabled}
            onPress={()=>open(index)} className={`min-h-12 flex-row items-center gap-3 py-2 ${index<6?'border-border border-b':''}`}>
            <Text className="w-24 font-semibold">{day}</Text>
            <Text numberOfLines={2} className={`flex-1 text-right text-sm ${assigned.length?'text-foreground':'text-muted-foreground'}`}>{label}</Text>
            <Icon name="next" size={16} color="muted-foreground" />
          </Pressable>
        </RubberSection>;
      })}
    </View>
    <AlertDialog open={!!selection} onOpenChange={value=>{if(!value&&!busy)setSelection(null);}}>
      <AlertDialogContent className="gap-3" style={{maxHeight:'85%'}}>
        <AlertDialogTitle>{selection?weekdays[selection.day]:''}</AlertDialogTitle>
        <AlertDialogDescription>Select workouts for this day. Leave all unselected for a rest day.</AlertDialogDescription>
        <RubberModalScroll style={{maxHeight:300}}>
          {selection?.templates.length===0?<Text className="py-3 text-muted-foreground">Create a workout to schedule it here.</Text>:null}
          {selection?.templates.map(item=><Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{checked:selection.selected.has(item.id)}} disabled={busy} onPress={()=>toggle(item.id)}
            className="border-border min-h-12 flex-row items-center justify-between gap-3 border-b py-2">
            <Text className="flex-1">{item.name}</Text>
            <Text className={selection.selected.has(item.id)?'text-primary-text font-semibold':'text-muted-foreground'}>{selection.selected.has(item.id)?'✓':'○'}</Text>
          </Pressable>)}
        </RubberModalScroll>
        {error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}
        <Button className="min-h-12" disabled={busy || !selection} onPress={()=>void save()}><Text>{busy?'Saving…':'Save schedule'}</Text></Button>
        <Button className="min-h-12" variant="ghost" disabled={busy} onPress={()=>setSelection(null)}><Text>Cancel</Text></Button>
      </AlertDialogContent>
    </AlertDialog>
  </View>;
}
