import * as React from 'react';
import type { ViewProps } from 'react-native';
import { type SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';

export const RubberCardMotion = React.createContext<SharedValue<number> | null>(null);

/** Cards follow the page pull with a short, restrained spring delay. */
export function useRubberCardMotion(onLayout?: ViewProps['onLayout']) {
  const pull = React.useContext(RubberCardMotion);
  const follow = useDerivedValue(() => pull ? withSpring(pull.get(), { damping: 14, stiffness: 170, mass: 0.75 }) : 0);
  const height = useSharedValue(200);
  const style = useAnimatedStyle(() => {
    if (!pull) return {};
    const lag = follow.get() - pull.get();
    const amount = Math.max(-12, Math.min(12, lag * 0.3));
    if (Math.abs(amount) < 0.01) return {};
    return {
      transform: [
        { perspective: 900 },
        { translateY: amount },
        { rotateX: `${amount * 0.2}deg` as `${number}deg` },
        { scaleY: 1 - Math.min(0.035, Math.abs(amount) / Math.max(1, height.get())) },
      ],
    };
  });
  const handleLayout: ViewProps['onLayout'] = event => {
    height.set(event.nativeEvent.layout.height);
    onLayout?.(event);
  };
  return { style, onLayout: handleLayout };
}
