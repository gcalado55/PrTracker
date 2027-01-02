import * as React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/screen';
import { RubberSection } from '@/components/rubber-section';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ExerciseMenu } from '@/features/workouts/exercise-menu';
import { InlineSetEditor } from '@/features/workouts/set-editor';

/** Disposable design fixture. It never reads or writes workout data. */
export default function WorkoutReferencePreview() {
  const [info,setInfo]=React.useState(false);
  const [collapsed,setCollapsed]=React.useState(false);
  const [menu,setMenu]=React.useState(false),[review,setReview]=React.useState(false),[remove,setRemove]=React.useState(false),[removed,setRemoved]=React.useState(false);
  const trigger=React.useRef<{focus?:()=>void}|null>(null);
  function closeMenu(restore=true){setMenu(false);if(restore)setTimeout(()=>trigger.current?.focus?.(),50);}
  if (!__DEV__) return <Screen title="Unavailable"><Text>This preview is unavailable.</Text></Screen>;
  return <Screen title="Workout" subtitle="Development preview · no data saved" onBack={()=>{if(router.canGoBack())router.back();else router.replace('/guest-workouts');}} backdrop="faded" backdropOpacity={0.35}>
    {menu?<Pressable accessibilityRole="button" accessibilityLabel="Dismiss exercise actions" onPress={()=>closeMenu()} className="absolute inset-0 z-10" />:null}
    {removed?<Button onPress={()=>setRemoved(false)}><Text>Restore preview exercise</Text></Button>:<View className={menu?'relative z-20':'relative'}><RubberSection className="border-border gap-2 border-b pb-4">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1 gap-1"><View className="flex-row items-center gap-1"><Text numberOfLines={1} accessibilityLabel="Squat (Barbell)" className="text-primary-text min-w-0 flex-1 text-base font-semibold underline">Squat (Barbell)</Text><Pressable accessibilityRole="button" accessibilityLabel="Exercise details" accessibilityState={{expanded:info}} onPress={()=>setInfo(value=>!value)} hitSlop={4} className="h-10 w-8 items-center justify-center"><Text className="text-muted-foreground">ⓘ</Text></Pressable></View><Text className="text-muted-foreground text-xs">NOW · 1 / 4 SETS</Text>{info?<Text className="text-muted-foreground text-xs">Reference preview</Text>:null}</View>
        <View className="flex-row items-center"><Pressable ref={(node:unknown)=>{trigger.current=node as {focus?:()=>void}|null;}} accessibilityRole="button" accessibilityLabel="Actions for Squat (Barbell)" onKeyDown={event=>{if(event.nativeEvent.key==='Escape' && menu){event.preventDefault();closeMenu();}}} accessibilityState={{expanded:menu}} onPress={()=>setMenu(value=>!value)} hitSlop={4} className="h-10 w-8 items-center justify-center"><Text className="text-muted-foreground text-xl">⋯</Text></Pressable><View className="bg-foreground/5 rounded-full px-3 py-1"><Text className="text-muted-foreground text-xs">2m</Text></View><Pressable accessibilityRole="button" accessibilityLabel={collapsed?'Expand sets':'Collapse sets'} accessibilityState={{expanded:!collapsed}} onPress={()=>setCollapsed(value=>!value)} hitSlop={4} className="h-10 w-8 items-center justify-center"><Icon name="next" size={18} color="muted-foreground" style={{transform:[{rotate:collapsed?'0deg':'90deg'}]}} /></Pressable></View>
      </View>
      {review?<View className="border-border gap-2 rounded-lg border p-3"><Text className="font-semibold">Preview: recorded set 1 · 115 kg × 8</Text><Button variant="outline" onPress={()=>{setReview(false);setTimeout(()=>trigger.current?.focus?.(),50);}}><Text>Back</Text></Button></View>:null}
      {!collapsed?<View className="gap-1">
        <View className="border-border flex-row items-center gap-1 border-b pb-2"><Text className="text-muted-foreground w-9 text-xs">SET</Text><Text className="text-muted-foreground flex-1 text-xs">LAST TIME</Text><Text className="text-muted-foreground w-14 text-center text-xs">KG</Text><Text className="text-muted-foreground w-10 text-center text-xs">REPS</Text><View className="w-5" /></View>
        <View className="border-border flex-row min-h-10 items-center gap-1 border-b px-1"><Text className="w-9 font-semibold">1</Text><Text className="text-muted-foreground flex-1 text-xs">8 × 110 kg</Text><Text className="w-14 text-center font-semibold">115</Text><Text className="w-10 text-center font-semibold">8</Text><View className="border-primary bg-primary h-5 w-5 items-center justify-center rounded-full border"><Icon name="done" size={13} color="primary-foreground" /></View></View>
        <View className="bg-primary/10 gap-3 rounded-xl p-3"><InlineSetEditor unit="kg" setNumber={2} previousLabel="Last time: 8 × 110 kg" initialReps={8} initialWeightKg={115} onClose={()=>{}} onSaved={()=>{}} onSave={async()=>{}} /></View>
        {[3,4].map(number=><View key={number} className="border-border flex-row min-h-10 items-center gap-1 border-b px-1"><Text className="text-muted-foreground w-9">{number}</Text><Text className="text-muted-foreground flex-1 text-xs">—</Text><Text className="text-muted-foreground w-14 text-center">—</Text><Text className="text-muted-foreground w-10 text-center">—</Text><View className="border-border h-5 w-5 rounded-full border" /></View>)}
      </View>:null}
    </RubberSection>{menu?<><Pressable accessibilityRole="button" accessibilityLabel="Dismiss exercise actions" onPress={()=>closeMenu()} className="absolute inset-0 z-10" /><ExerciseMenu label="Actions for Squat (Barbell)" onClose={()=>closeMenu()} actions={[
      {label:review?'Hide recorded sets':'Review recorded sets',onPress:()=>{closeMenu(false);setReview(value=>!value);}},
      {label:'Move up',disabled:true,onPress:()=>{}}, {label:'Move down',disabled:true,onPress:()=>{}},
      {label:'Remove exercise',destructive:true,onPress:()=>{closeMenu(false);setRemove(true);}},
    ]}/></>:null}</View>}
    <AlertDialog open={remove} onOpenChange={setRemove}><AlertDialogContent><AlertDialogTitle>Remove Squat (Barbell)?</AlertDialogTitle><AlertDialogDescription>This affects only the disposable preview.</AlertDialogDescription><Button variant="destructive" onPress={()=>{setRemove(false);setRemoved(true);}}><Text>Remove</Text></Button><Button variant="outline" onPress={()=>{setRemove(false);setTimeout(()=>trigger.current?.focus?.(),50);}}><Text>Cancel</Text></Button></AlertDialogContent></AlertDialog>
  </Screen>;
}
