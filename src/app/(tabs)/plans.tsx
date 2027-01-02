import { Screen } from '@/components/screen';
import { Pressable, StyleSheet, View } from 'react-native';
import { Glass } from '@/components/glass/glass';
import { router } from 'expo-router';
import { Icon } from '@/components/icon';
import * as React from 'react';
import { TemplateLibrary } from '@/features/workouts/templates';
export default function PlansScreen() {
 const [pickerOpen,setPickerOpen]=React.useState(false);
 return <Screen title="Workouts" backdropRoute="plans" backdrop="faded" collapsibleTitle
   floatingAction={<View className="items-end gap-2">
   <Pressable accessibilityRole="button" accessibilityLabel="Start or resume workout" onPress={()=>setPickerOpen(true)}
     className="h-12 w-12 items-center justify-center rounded-full active:opacity-80">
     <View pointerEvents="none" style={StyleSheet.absoluteFill}><Glass radius={24} style={StyleSheet.absoluteFill} /></View>
     <View pointerEvents="none" className="z-10 items-center justify-center">
       <Icon name="play" weight="fill" size={21} color="foreground" />
     </View>
   </Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Create workout" onPress={()=>router.push('/workout-template')}
     className="bg-primary h-14 w-14 items-center justify-center rounded-full shadow-lg active:opacity-80">
     <Icon name="add" weight="bold" size={28} color="primary-foreground" />
   </Pressable></View>}>
   <TemplateLibrary hideCreate openPicker={pickerOpen} onPickerChange={setPickerOpen} />
 </Screen>;
}
