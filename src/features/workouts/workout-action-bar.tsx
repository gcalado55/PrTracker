import * as React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Glass } from '@/components/glass/glass';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { useTopoMotion } from '@/components/topo/use-topo-motion';

export function WorkoutActionBar({paused,busy,onPause,onFinish,onDiscard,discardRef}:{
  paused:boolean;busy:boolean;onPause:()=>void;onFinish:()=>void;onDiscard:()=>void;
  discardRef:(node:unknown)=>void;
}) {
  const motion=useTopoMotion(true);
  const progress=useSharedValue(1);
  const [width,setWidth]=React.useState(0);
  React.useEffect(()=>{
    cancelAnimation(progress);
    if(motion){progress.set(0);progress.set(withSequence(withTiming(0.68,{duration:180,easing:Easing.out(Easing.cubic)}),withSpring(1,{damping:17,stiffness:180,mass:0.8})));}
    else progress.set(1);
    return ()=>cancelAnimation(progress);
  },[motion,progress]);
  const surface=useAnimatedStyle(()=>({opacity:Math.min(1,0.7+0.3*progress.get()),transform:[{translateY:12*(1-progress.get())},{scaleX:0.88+0.12*progress.get()},{scaleY:0.94+0.06*progress.get()}]}));
  const content=useAnimatedStyle(()=>({opacity:Math.min(1,Math.max(0,(progress.get()-0.2)/0.8))}));
  const gleam=useAnimatedStyle(()=>({opacity:Math.max(0,Math.sin(Math.min(1,progress.get())*Math.PI))*0.45,transform:[{translateX:(width+40)*progress.get()-40}]}));
  return <Animated.View onLayout={event=>setWidth(event.nativeEvent.layout.width)} style={surface} className="w-full max-w-[440px] self-center">
    <Glass radius={32} style={{padding:6}}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden',borderRadius:32}]}>
        <Animated.View style={[{position:'absolute',top:1,left:0,width:40,height:2,borderRadius:2},gleam]} className="bg-primary"/>
      </View>
      <Animated.View style={content} className="min-h-12 flex-row items-center gap-2">
        <Pressable accessibilityRole="button" accessibilityLabel={paused?'Resume workout':'Pause workout'} disabled={busy} accessibilityState={{disabled:busy}} onPress={onPause} className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full active:bg-foreground/10">
          <Icon name={paused?'play':'pause'} size={19}/><Text className="font-semibold">{paused?'Resume':'Pause'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Finish workout" disabled={busy} accessibilityState={{disabled:busy}} onPress={onFinish} className="bg-primary min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full active:opacity-80">
          <Icon name="done" size={19} color="primary-foreground"/><Text className="text-primary-foreground font-semibold">Finish</Text>
        </Pressable>
        <View className="bg-border h-7 w-px"/>
        <Pressable ref={discardRef} accessibilityRole="button" accessibilityLabel="Discard workout" disabled={busy} accessibilityState={{disabled:busy}} onPress={onDiscard} className="h-12 w-12 items-center justify-center rounded-full active:bg-destructive/10">
          <Icon name="delete" size={20} color="destructive"/>
        </Pressable>
      </Animated.View>
    </Glass>
  </Animated.View>;
}
