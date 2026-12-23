import * as React from 'react';
import { Platform } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedRef, useScrollOffset } from 'react-native-reanimated';

import { RubberCardMotion } from '@/components/rubber-card-motion';
import { useRubberBand } from '@/components/use-rubber-band';

/** A single pager page with the design branch's edge pull and delayed surface motion. */
export function ElasticScrollPage({ children, width, active, bottomPadding }: {
  children: React.ReactNode;
  width: number;
  active: boolean;
  bottomPadding: number;
}) {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(ref);
  const rubber = useRubberBand(ref, offset);
  const scroll = (
    <Animated.ScrollView
      ref={ref}
      style={{ width }}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!active}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      bounces={!rubber.reduced}
      overScrollMode="never"
      onContentSizeChange={(_, height) => rubber.setContentHeight(height)}
      onLayout={event => rubber.setViewHeight(event.nativeEvent.layout.height)}>
      <RubberCardMotion.Provider value={rubber.cardPull}>
        <Animated.View
          {...rubber.touchProps}
          style={[{ paddingTop: 4, paddingBottom: bottomPadding, paddingHorizontal: 20, gap: 16 }, rubber.style]}>
          {children}
        </Animated.View>
      </RubberCardMotion.Provider>
    </Animated.ScrollView>
  );
  if (Platform.OS !== 'android' || rubber.reduced) return scroll;
  return (
    <GestureDetector gesture={rubber.gestures.pan}>
      <GestureDetector gesture={rubber.gestures.native}>{scroll}</GestureDetector>
    </GestureDetector>
  );
}
