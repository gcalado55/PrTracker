import * as React from 'react';
import { useFocusEffect } from 'expo-router';
import { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTopoMotion } from '@/components/topo/use-topo-motion';

const tabs = ['index', 'plans', 'exercises', 'progress', 'profile'];
let lastTab: string | undefined;
const timing = { duration: 230, easing: Easing.out(Easing.cubic) };

/** Animate the focused screen without remounting its scroll view or losing drafts. */
export function usePageMotion(route?: string, workout = false) {
  const motion = useTopoMotion(!!route || workout);
  const x = useSharedValue(0), y = useSharedValue(0), scale = useSharedValue(1), opacity = useSharedValue(1);
  useFocusEffect(React.useCallback(() => {
    const index = route ? tabs.indexOf(route) : -1;
    const previous = lastTab ? tabs.indexOf(lastTab) : -1;
    if (route && index >= 0) lastTab = route;
    if (motion && workout) {
      const entry = { duration: 320, easing: Easing.out(Easing.cubic) };
      y.set(18); scale.set(0.97); opacity.set(0.72);
      y.set(withTiming(0, entry)); scale.set(withTiming(1, entry)); opacity.set(withTiming(1, entry));
    } else if (motion && index >= 0 && previous >= 0 && index !== previous) {
      x.set(index > previous ? 16 : -16); opacity.set(0.75);
      x.set(withTiming(0, timing)); opacity.set(withTiming(1, timing));
    }
    return () => {
      [x,y,scale,opacity].forEach(cancelAnimation);
      x.set(0); y.set(0); scale.set(1); opacity.set(1);
    };
  }, [route, workout, motion, x, y, scale, opacity]));
  return useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{translateX:x.get()}, {translateY:y.get()}, {scale:scale.get()}] }));
}
