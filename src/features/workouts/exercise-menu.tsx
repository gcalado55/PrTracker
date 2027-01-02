import * as React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';

export type ExerciseAction={label:string;onPress:()=>void;disabled?:boolean;destructive?:boolean};
/** Positioned relative to the exercise panel; parent provides outside-dismiss layer. */
export function ExerciseMenu({label,actions,onClose}:{label:string;actions:ExerciseAction[];onClose:()=>void}) {
 return <View accessibilityRole="menu" accessibilityLabel={label} onKeyDown={Platform.OS==='web'?event=>{if(event.nativeEvent.key==='Escape'){event.preventDefault();onClose();}}:undefined} className="border-border bg-background absolute right-3 top-12 z-30 w-52 rounded-xl border p-1 shadow-lg">
  {actions.map(action=><Pressable key={action.label} accessibilityRole="menuitem" accessibilityState={{disabled:!!action.disabled}} disabled={action.disabled} onPress={event=>{event.stopPropagation();action.onPress();}} className={`min-h-12 justify-center rounded-md px-3 active:bg-foreground/5 ${action.destructive?'border-border mt-1 border-t pt-1':''}`}><Text className={`${action.disabled?'text-muted-foreground':action.destructive?'text-destructive':'text-foreground'} text-sm`}>{action.label}</Text></Pressable>)}
 </View>;
}
