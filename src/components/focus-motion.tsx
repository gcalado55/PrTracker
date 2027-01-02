import * as React from 'react';
import type { ViewProps } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useTopoMotion } from '@/components/topo/use-topo-motion';

/** A short entrance for a newly focused set or sheet. Content stays mounted and usable. */
export function FocusMotion({children,kind='set',style,...props}:ViewProps & {kind?:'set'|'sheet'}) {
  const motion=useTopoMotion(true);
  const progress=useSharedValue(1);
  React.useEffect(()=>{
    cancelAnimation(progress);
    if(motion){progress.set(0);progress.set(kind==='sheet'?withTiming(1,{duration:250,easing:Easing.out(Easing.cubic)}):withSpring(1,{damping:20,stiffness:210,mass:0.8}));}
    else progress.set(1);
    return ()=>cancelAnimation(progress);
  },[motion,kind,progress]);
  const animated=useAnimatedStyle(()=>({opacity:Math.min(1,0.75+0.25*progress.get()),transform:[{translateY:(kind==='sheet'?24:8)*(1-progress.get())},{scale:kind==='set'?0.985+0.015*progress.get():1}]}));
  return <Animated.View {...props} style={[style,animated]}>{children}</Animated.View>;
}
