import * as React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTopoMotion } from '@/components/topo/use-topo-motion';
import { useCSSVariable } from 'uniwind';

const AnimatedPath=Animated.createAnimatedComponent(Path);

/** A short stroke on the newly recorded row. It never intercepts input. */
export function SetSweep() {
  const motion=useTopoMotion(true);
  const color=useCSSVariable('--color-primary-text') as string;
  const progress=useSharedValue(1);
  React.useEffect(()=>{
    if(motion){progress.set(0);progress.set(withTiming(1,{duration:420,easing:Easing.out(Easing.cubic)}));}
    else progress.set(1);
    return ()=>cancelAnimation(progress);
  },[motion,progress]);
  const stroke=useAnimatedProps(()=>({strokeDashoffset:100*(1-progress.get())}));
  const fade=useAnimatedStyle(()=>({opacity:Math.min(1,(1-progress.get())*4)}));
  return <Animated.View pointerEvents="none" style={[styles.sweep,fade]}>
    <Svg width="100%" height="3" viewBox="0 0 100 3" preserveAspectRatio="none">
      <AnimatedPath d="M0 1.5 H100" stroke={color} strokeWidth={2} strokeLinecap="round" strokeDasharray={[100,100]} animatedProps={stroke}/>
    </Svg>
  </Animated.View>;
}

/** A drawn check with a soft circular pulse for the completed state. */
export function CompletionMark() {
  const motion=useTopoMotion(true);
  const color=useCSSVariable('--color-primary-text') as string;
  const progress=useSharedValue(1);
  React.useEffect(()=>{
    if(motion){progress.set(0);progress.set(withTiming(1,{duration:500,easing:Easing.out(Easing.cubic)}));}
    else progress.set(1);
    return ()=>cancelAnimation(progress);
  },[motion,progress]);
  const stroke=useAnimatedProps(()=>({strokeDashoffset:26*(1-progress.get())}));
  const ring=useAnimatedStyle(()=>({opacity:0.35*(1-progress.get()),transform:[{scale:0.75+0.5*progress.get()}]}));
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="h-8 w-8 items-center justify-center">
    <Animated.View style={[styles.ring,{borderColor:color},ring]}/>
    <Svg width={28} height={28} viewBox="0 0 28 28">
      <AnimatedPath d="M6 13 L11 18 L22 6" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[26,26]} animatedProps={stroke}/>
    </Svg>
  </View>;
}

const styles=StyleSheet.create({
  sweep:{position:'absolute',left:0,right:0,bottom:0,height:3},
  ring:{position:'absolute',width:28,height:28,borderRadius:14,borderWidth:1},
});
