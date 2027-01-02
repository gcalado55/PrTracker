import * as React from 'react';
import { Pressable, View } from 'react-native';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { stepSetValue } from './set-input';

export function NumericStepper({label,value,onChange,minimum,maximum,decimals,disabled=false,testID,suffix,compact=false,increment=1}:{label:string;value:string;onChange:(value:string)=>void;minimum:number;maximum:number;decimals:number;disabled?:boolean;testID?:string;increment?:number;compact?:boolean;suffix?:string}) {
 return <View className="flex-1 gap-1"><Text className="text-muted-foreground text-sm">{label}{compact && suffix && suffix!==label.toLowerCase()?` (${suffix})`:''}</Text><View className="flex-row items-center">
   <Pressable className="border-border bg-background/80 h-12 w-10 items-center justify-center rounded-md border active:opacity-60" disabled={disabled} accessibilityRole="button" accessibilityState={{disabled}} accessibilityLabel={`Decrease ${label}`} onPress={()=>onChange(stepSetValue(value,-1,minimum,maximum,decimals,increment))}><Text className="text-lg">−</Text></Pressable>
   <Input className="border-border bg-foreground/5 h-12 min-w-0 flex-1 rounded-md border px-0 text-center text-base font-bold shadow-none dark:bg-background/80" value={String(value??'')} onChangeText={onChange} editable={!disabled} keyboardType={decimals?'decimal-pad':'number-pad'} inputMode={decimals?'decimal':'numeric'} accessibilityLabel={label} placeholder="—" testID={testID} />
   <Pressable className="border-border bg-background/80 h-12 w-10 items-center justify-center rounded-md border active:opacity-60" disabled={disabled} accessibilityRole="button" accessibilityState={{disabled}} accessibilityLabel={`Increase ${label}`} onPress={()=>onChange(stepSetValue(value,1,minimum,maximum,decimals,increment))}><Text className="text-lg">+</Text></Pressable>
 </View></View>;
}
