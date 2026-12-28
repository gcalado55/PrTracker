import * as React from 'react';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useRubberCardMotion } from '@/components/rubber-card-motion';
import { TAB_BAR_HEIGHT } from '@/components/glass/glass-tab-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function MotionSection({ children }: React.PropsWithChildren) {
  const motion = useRubberCardMotion();
  return <Animated.View {...motion}><Animated.View style={{gap: 6}}>{children}</Animated.View></Animated.View>;
}

export function EditorSurface({ creating, children }: React.PropsWithChildren<{creating: boolean}>) {
  const reduced = useReducedMotion();
  const bottom = useSafeAreaInsets().bottom + TAB_BAR_HEIGHT + 52;
  const progress = useSharedValue(reduced ? 1 : 0);
  const width = useSharedValue(360);
  const height = useSharedValue(540);
  const style = useAnimatedStyle(() => {
    const t = 1 - progress.get();
    return {opacity: Math.min(1, progress.get()*3), transform: [
      {translateX: creating ? t*(width.get()/2 - 48) : 0},
      {translateY: t*(creating ? height.get()/2 - bottom : 24)},
      {scale: 1 - t*(creating ? 0.88 : 0.03)},
    ]};
  });
  const started = React.useRef(false);
  return <Animated.View className="bg-background border-border/70 overflow-hidden rounded-t-3xl border"
    style={[{flexShrink: 1}, style]} onLayout={({nativeEvent: {layout}}) => {
      width.set(layout.width);
      height.set(layout.height);
      if (started.current || reduced) return;
      started.current = true;
      progress.set(withTiming(1, {duration: creating ? 310 : 180, easing: Easing.out(Easing.cubic)}));
    }}>{children}</Animated.View>;
}
