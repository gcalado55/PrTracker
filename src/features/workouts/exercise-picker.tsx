import * as React from 'react';
import { Pressable } from 'react-native';
import { RubberModalScroll } from '@/components/rubber-modal-scroll';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { powersync } from '@/db/database';
import { useExercises, type WatchDatabase } from '@/features/exercises/use-exercises';
import type { Exercise } from '@/features/exercises/exercise-model';

type Props={open:boolean;owner:string|null;onClose:()=>void;onSelect:(exercise:Exercise)=>void};
export function ExercisePicker({open,owner,onClose,onSelect}:Props) {
 const [search,setSearch]=React.useState('');
 const read=useExercises(powersync as unknown as WatchDatabase,owner);
 const rows=read.rows.filter(row=>!row.archived_at && row.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
 return <AlertDialog open={open} onOpenChange={value=>{if(!value)onClose();}}><AlertDialogContent className="gap-4" style={{maxHeight:'85%'}}>
   <AlertDialogTitle>Choose an exercise</AlertDialogTitle>
   <AlertDialogDescription>Only weight and repetitions exercises can be recorded in a workout.</AlertDialogDescription>
   <Input accessibilityLabel="Search exercises" placeholder="Search exercises" value={search} onChangeText={setSearch} />
   {read.loading?<Text>Loading exercises…</Text>:read.error?<><Text accessibilityRole="alert">Could not load exercises.</Text><Button variant="outline" onPress={read.retry}><Text>Try again</Text></Button></>:<RubberModalScroll keyboardShouldPersistTaps="handled" style={{maxHeight:300}}>
     {rows.length===0?<Text className="text-muted-foreground">No exercises match your search.</Text>:rows.map(row=><Pressable key={`${row.origin}:${row.id}`} className="border-border min-h-12 justify-center border-b px-2 py-2 active:bg-foreground/5" accessibilityRole="button" accessibilityState={{disabled:row.kind!=='weight_reps'}} disabled={row.kind!=='weight_reps'} accessibilityLabel={row.kind==='weight_reps'?`Select ${row.name}`:`${row.name}, unsupported metric`} onPress={()=>{onSelect(row);onClose();}}><Text className={row.kind!=='weight_reps'?'text-muted-foreground':''}>{row.name}{row.kind!=='weight_reps'?' · unsupported':''}</Text></Pressable>)}
   </RubberModalScroll>}
   <Button variant="outline" onPress={onClose}><Text>Cancel</Text></Button>
 </AlertDialogContent></AlertDialog>;
}
