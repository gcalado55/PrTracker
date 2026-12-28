import * as React from 'react';
import { Platform } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { type SharedValue, useAnimatedReaction, useAnimatedRef, useScrollOffset } from 'react-native-reanimated';

import { RubberCardMotion } from '@/components/rubber-card-motion';
import { useKeyboardRoom } from '@/components/use-keyboard-room';
import { useRubberBand } from '@/components/use-rubber-band';

/** A single pager page with the design branch's edge pull and delayed surface motion. */
export function ElasticScrollPage({ children, header, topPadding, headerOffset, width, active, bottomPadding, elastic = true, keyboardInsets = false }: {
  children: React.ReactNode;
  header: React.ReactNode;
  topPadding: number;
  headerOffset: SharedValue<number>;
  width: number;
  active: boolean;
  bottomPadding: number;
  elastic?: boolean;
  /** Keeps this page's fields above the keyboard. */
  keyboardInsets?: boolean;
}) {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(ref);
  const rubber = useRubberBand(ref, offset);
  const keyboardRoom = useKeyboardRoom(ref, offset, keyboardInsets);
  const [viewportHeight, setViewportHeight] = React.useState(0);
  // Each page keeps its own scroll position. Only the visible page drives the title.
  useAnimatedReaction(
    () => active ? offset.get() : null,
    value => { if (value !== null) headerOffset.set(Math.max(0, value)); },
  );
  const scroll = (
    <Animated.ScrollView
      ref={ref}
      style={{ width }}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!active}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets={keyboardInsets && active}
      showsVerticalScrollIndicator={false}
      bounces={elastic && !rubber.reduced}
      overScrollMode="never"
      onContentSizeChange={(_, height) => rubber.setContentHeight(height)}
      onLayout={event => {
        const height = event.nativeEvent.layout.height;
        rubber.setViewHeight(height);
        setViewportHeight(height);
      }}>
      <RubberCardMotion.Provider value={elastic ? rubber.cardPull : null}>
        <Animated.View
          {...(elastic ? rubber.touchProps : {})}
          style={[{
            minHeight: viewportHeight ? viewportHeight + 48 : undefined,
            paddingTop: topPadding, paddingBottom: bottomPadding + keyboardRoom, paddingHorizontal: 20, gap: 16,
          }, elastic ? rubber.style : undefined]}>
          {header}
          {children}
        </Animated.View>
      </RubberCardMotion.Provider>
    </Animated.ScrollView>
  );
  if (!elastic || Platform.OS !== 'android' || rubber.reduced) return scroll;
  return (
    <GestureDetector gesture={rubber.gestures.pan}>
      <GestureDetector gesture={rubber.gestures.native}>{scroll}</GestureDetector>
    </GestureDetector>
  );
}
