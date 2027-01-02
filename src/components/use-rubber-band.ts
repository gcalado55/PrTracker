import * as React from 'react';
import { Platform, type GestureResponderEvent } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, type SharedValue, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

/** Diminishing resistance keeps the edge movement short even on a long pull. */
export function rubberDistance(distance: number) {
  'worklet';
  const magnitude = Math.abs(distance);
  return Math.sign(distance) * 48 * (1 - 1 / (1 + magnitude / 72));
}
/** Web and Android edge feedback. iOS supplies its own scroll bounce. */
export function useRubberBand(
  scrollRef: ReturnType<typeof import('react-native-reanimated').useAnimatedRef<Animated.ScrollView>>,
  offset: SharedValue<number>,
  active = true,
) {
  const reduced = useReducedMotion();
  const enabled = active && Platform.OS !== 'ios' && !reduced;
  const displacement = useSharedValue(0);
  const dimensions = React.useRef({ content: 0, view: 0 });
  const maxOffset = useSharedValue(0);
  const initialOffset = useSharedValue(0);
  const cardPull = useDerivedValue(() => {
    if (reduced) return 0;
    if (Platform.OS === 'ios') {
      const y = offset.get();
      return y < 0 ? -y : Math.min(0, maxOffset.get() - y);
    }
    return displacement.get();
  });
  const touch = React.useRef<{ y: number; offset: number; max: number } | null>(null);
  const wheel = React.useRef({ distance: 0, timer: undefined as ReturnType<typeof setTimeout> | undefined });

  React.useEffect(() => {
    if (!active) {
      cancelAnimation(displacement);
      displacement.set(0);
    }
  }, [active, displacement]);

  const release = React.useCallback(() => {
    touch.current = null;
    wheel.current.distance = 0;
    displacement.set(withSpring(0, { damping: 19, stiffness: 240, mass: 0.7 }));
  }, [displacement]);

  React.useEffect(() => {
    if (!enabled || Platform.OS !== 'web') return;
    const node = scrollRef.current?.getScrollableNode() as HTMLElement | undefined;
    if (!node) return;
    const previous = node.style.overscrollBehavior;
    const state = wheel.current;
    node.style.overscrollBehavior = 'contain';
    const onWheel = (event: WheelEvent) => {
      const atTop = node.scrollTop <= 1 && event.deltaY < 0;
      const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1 && event.deltaY > 0;
      if (!atTop && !atBottom) return;
      if (state.timer) clearTimeout(state.timer);
      cancelAnimation(displacement);
      state.distance = Math.max(-180, Math.min(180, state.distance - event.deltaY));
      displacement.set(rubberDistance(state.distance));
      state.timer = setTimeout(release, 100);
    };
    node.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      node.removeEventListener('wheel', onWheel);
      node.style.overscrollBehavior = previous;
      if (state.timer) clearTimeout(state.timer);
    };
  }, [enabled, scrollRef, displacement, release]);

  const start = (event: GestureResponderEvent) => {
    if (!enabled) return;
    if (wheel.current.timer) clearTimeout(wheel.current.timer);
    cancelAnimation(displacement);
    displacement.set(0);
    touch.current = {
      y: event.nativeEvent.pageY,
      offset: Math.max(0, offset.get()),
      max: Math.max(0, dimensions.current.content - dimensions.current.view),
    };
  };
  const move = (event: GestureResponderEvent) => {
    const initial = touch.current;
    if (!enabled || !initial) return;
    const delta = event.nativeEvent.pageY - initial.y;
    const beyondTop = Math.max(0, delta - initial.offset);
    const beyondBottom = Math.min(0, delta + initial.max - initial.offset);
    displacement.set(rubberDistance(beyondTop || beyondBottom));
  };

  const gestures = React.useMemo(() => {
    const pan = Gesture.Pan().enabled(active && Platform.OS === 'android' && !reduced)
      .activeOffsetY([-8, 8])
      .onBegin(() => {
        initialOffset.set(Math.max(0, offset.get()));
        cancelAnimation(displacement);
      })
      .onUpdate(event => {
        const delta = event.translationY;
        const top = Math.max(0, delta - initialOffset.get());
        const bottom = Math.min(0, delta + maxOffset.get() - initialOffset.get());
        displacement.set(rubberDistance(top || bottom));
      })
      .onFinalize(() => {
        displacement.set(withSpring(0, { damping: 19, stiffness: 240, mass: 0.7 }));
      });
    const native = Gesture.Native();
    pan.simultaneousWithExternalGesture(native);
    native.simultaneousWithExternalGesture(pan);
    return { pan, native };
  }, [active, reduced, offset, initialOffset, maxOffset, displacement]);

  const setContentHeight = (height: number) => {
    dimensions.current.content = height;
    maxOffset.set(Math.max(0, height - dimensions.current.view));
  };
  const setViewHeight = (height: number) => {
    dimensions.current.view = height;
    maxOffset.set(Math.max(0, dimensions.current.content - height));
  };

  return {
    reduced,
    cardPull,
    style: useAnimatedStyle(() => ({ transform: [{ translateY: displacement.get() }] })),
    touchProps: enabled && Platform.OS === 'web' ? { onTouchStart: start, onTouchMove: move, onTouchEnd: release, onTouchCancel: release } : {},
    gestures,
    setContentHeight,
    setViewHeight,
  };
}
