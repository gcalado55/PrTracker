import * as React from 'react';
import { Keyboard, PanResponder, Platform, StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';
import Animated, {
  cancelAnimation,
  clamp,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useDerivedValue,
  useScrollOffset,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassBackButton } from '@/components/glass/glass-back-button';
import {
  GlassScreen,
  GlassTarget,
  type GlassTargetElement,
  type GlassTargetRef,
  InScreenGlassTargetProvider,
} from '@/components/glass/glass-backdrop';
import { TAB_BAR_HEIGHT } from '@/components/glass/glass-tab-bar';
import { TopoBackdrop } from '@/components/topo/topo-backdrop';
import { useBackdropVisibility } from '@/components/topo/use-backdrop-visibility';
import { Text } from '@/components/ui/text';
import { RubberCardMotion } from '@/components/rubber-card-motion';
import { useRubberBand } from '@/components/use-rubber-band';
import { usePageMotion } from '@/components/page-motion';

const TITLE_FADE_END = 48;
const WEB_TOP_CLIP = 8;

type ScreenProps = {
  /** Navigator route name used to pause the backdrop when covered. */
  backdropRoute?: string;
  title: string;
  collapsibleTitle?: boolean;
  subtitle?: string;
  /** Element shown on the right of the title row (e.g. an add button). */
  action?: React.ReactNode;
  /** An action anchored above the tab bar. */
  scrollKey?: string;
  floatingAction?: React.ReactNode;
  /** Persistent actions for a pushed task screen, above the safe-area inset. */
  bottomAction?: React.ReactNode;
  workoutEntryMotion?: boolean;
  /**
   * The topographic lines behind the screen. 'faded' fades them out from the
   * top third down; use it on data-heavy screens (logging sets, charts).
   */
  backdrop?: 'lines' | 'faded' | 'none';
  /** Optional readable column width for data screens on larger displays. */
  contentMaxWidth?: number;
  /** Keep short screens stationary while allowing overflow and keyboard scrolling. */
  scrollOnlyWhenNeeded?: boolean;
  /** Place the back control beside the title on compact task screens. */
  compactHeader?: boolean;
  /** Reduce the backdrop's visual weight on data-heavy screens. */
  backdropOpacity?: number;
  /**
   * For screens pushed on top of the tabs: shows a round glass back button
   * above the title, and drops the space kept for the tab bar.
   */
  onBack?: () => void;
  /**
   * Content that stays put under the title while `children` scroll below it
   * (e.g. Progress keeps the body weight summary in view while the history
   * scrolls). With it, the title stays put too. Dragging up or down on the
   * pinned part scrolls the children as well, with momentum.
   */
  pinned?: React.ReactNode;
  children?: React.ReactNode;
};

/**
 * Standard screen: large title header (same on iOS and Android), the
 * topographic backdrop, scrollable content, and bottom padding so nothing
 * hides under the floating glass tab bar.
 */
export function Screen({ scrollKey, title, subtitle, action, floatingAction, bottomAction, workoutEntryMotion = false, backdrop = 'lines', backdropRoute, contentMaxWidth, scrollOnlyWhenNeeded = false, compactHeader = false, backdropOpacity = 1, onBack, pinned, collapsibleTitle, children }: ScreenProps) {
  const backdropVisible = useBackdropVisibility(backdropRoute, backdropOpacity > 0);
  const insets = useSafeAreaInsets();
  const background = useResolveClassNames('bg-background').backgroundColor as string;
  const behindContent = React.useRef<GlassTargetElement>(null);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const drag = useDragToScroll(scrollRef);

  const previousKey = React.useRef(scrollKey);
  const libraryOffset = React.useRef(0);
  React.useLayoutEffect(() => {
    if (scrollKey === undefined || scrollKey === previousKey.current) return;
    if (previousKey.current === 'library') libraryOffset.current = drag.offset.get();
    previousKey.current = scrollKey;
    const y = scrollKey === 'library' ? libraryOffset.current : 0;
    const frame = requestAnimationFrame(() => scrollRef.current?.scrollTo({ y, animated: false }));
    return () => cancelAnimationFrame(frame);
  }, [scrollKey, scrollRef, drag.offset]);
  const [sizes, setSizes] = React.useState({ view: 0, content: 0 });
  const [keyboardOpen, setKeyboardOpen] = React.useState(false);
  React.useEffect(() => {
    if (!scrollOnlyWhenNeeded) return;
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, [scrollOnlyWhenNeeded]);
  const canScroll = !scrollOnlyWhenNeeded || keyboardOpen || !sizes.view || sizes.content > sizes.view + 1;
  const rubber = useRubberBand(scrollRef, drag.offset, canScroll);
  const pageMotion = usePageMotion(backdropRoute, workoutEntryMotion);
  React.useEffect(() => {
    if (!canScroll) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [canScroll, scrollRef]);
  const scrollOffset = drag.offset;
  const scrollingHeader = useAnimatedStyle(() => ({
    opacity: interpolate(scrollOffset.get(), [16, 36], [1, 0], 'clamp'),
  }));
  const [viewportHeight, setViewportHeight] = React.useState(0);
  const header = (
    <ScreenHeader title={title} subtitle={subtitle} action={action} onBack={onBack} compact={compactHeader} blurTarget={behindContent} />
  );
  return (
    <GlassScreen className="bg-background">
      {/*
        The layer behind the content: background plus topo lines. Inside the
        GlassScreen, so the Android tab bar blurs the lines too, and its own
        glass target, so glass cards in the content blur it on Android.
      */}
      <GlassTarget ref={behindContent} pointerEvents="none" className="bg-background" style={StyleSheet.absoluteFill}>
        {backdrop !== 'none' && backdropOpacity === 1 ? <TopoBackdrop fade={backdrop === 'faded'} visible={backdropVisible} /> : null}
        {backdrop !== 'none' && backdropOpacity !== 1 ? (
          <View className="flex-1" style={{ opacity: backdropOpacity }}>
            <TopoBackdrop fade={backdrop === 'faded'} visible={backdropVisible} />
          </View>
        ) : null}
      </GlassTarget>
      <InScreenGlassTargetProvider value={behindContent}>
        <RubberCardMotion.Provider value={rubber.cardPull}>
        {pinned ? (
          <View
            testID="screen-pinned"
            style={{
              paddingTop: insets.top + 12,
              paddingHorizontal: 20,
              paddingBottom: 16,
              gap: 16,
              ...(contentMaxWidth ? { width: '100%', maxWidth: contentMaxWidth, alignSelf: 'center' } : {}),
            }}
            {...drag.pinnedHandlers}>
            {header}
            {pinned}
          </View>
        ) : null}
        <RubberGesture gesture={rubber.gestures.pan} enabled={canScroll && Platform.OS === 'android' && !rubber.reduced}>
        <Animated.View collapsable={false} style={[{ flex: 1, overflow: 'hidden', marginTop: Platform.OS === 'web' && !pinned ? WEB_TOP_CLIP : 0 }, pageMotion]} {...rubber.touchProps}>
        <RubberGesture gesture={rubber.gestures.native} enabled={canScroll && Platform.OS === 'android' && !rubber.reduced}>
        <Animated.ScrollView
          ref={scrollRef}
          scrollEventThrottle={collapsibleTitle ? 16 : undefined}
          showsVerticalScrollIndicator={false}
          scrollEnabled={canScroll}
          bounces={canScroll && !rubber.reduced}
          overScrollMode="never"
          // Taps on buttons work while the keyboard is open (e.g. "Log" right after typing a weight);
          // tapping empty space still closes the keyboard.
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          {...drag.scrollProps}
          onContentSizeChange={(width, height) => {
            if (scrollOnlyWhenNeeded) setSizes(previous => previous.content === height ? previous : { ...previous, content: height });
            rubber.setContentHeight(height);
            drag.scrollProps.onContentSizeChange(width, height);
          }}
          onLayout={(event) => {
            if (scrollOnlyWhenNeeded) {
              const view = event.nativeEvent.layout.height;
              setSizes(previous => previous.view === view ? previous : { ...previous, view });
            }
            rubber.setViewHeight(event.nativeEvent.layout.height);
            drag.scrollProps.onLayout(event);
            if (collapsibleTitle && !pinned) setViewportHeight(event.nativeEvent.layout.height);
          }}
          contentContainerStyle={{ flexGrow: 1 }}>
          <Animated.View style={[{
            flexGrow: 1,
            // Short tabs still need enough travel to finish the header transition.
            minHeight: viewportHeight ? viewportHeight + TITLE_FADE_END : undefined,
            ...(contentMaxWidth ? { width: '100%', maxWidth: contentMaxWidth, alignSelf: 'center' } : {}),
            paddingTop: pinned ? 0 : insets.top + 12 - (Platform.OS === 'web' ? WEB_TOP_CLIP : 0),
            paddingBottom: bottomAction ? 12 : insets.bottom + (onBack ? 0 : TAB_BAR_HEIGHT) + (floatingAction && !onBack ? 104 : 32),
            paddingHorizontal: 20,
            gap: compactHeader ? 10 : 16,
          }, rubber.style]}>
          {pinned ? null : collapsibleTitle ? (
            <Animated.View style={scrollingHeader}>{header}</Animated.View>
          ) : header}
          {children}
          </Animated.View>
        </Animated.ScrollView>
        </RubberGesture>
        </Animated.View>
        </RubberGesture>
        {bottomAction ? <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 12) }}>{bottomAction}</View> : null}
        {collapsibleTitle && !pinned ? (
          <CompactTitle title={title} offset={drag.offset} top={insets.top} />
        ) : null}
        {floatingAction ? <View pointerEvents="box-none" style={{
          position: 'absolute', right: 20, bottom: insets.bottom + TAB_BAR_HEIGHT + 24, zIndex: 12,
        }}>{floatingAction}</View> : null}
        {/* Keep the web scroll compositor from painting clipped content along
            the top edge. This layer stays opaque throughout title transitions. */}
        {Platform.OS === 'web' ? (
          <View
            pointerEvents="none"
            aria-hidden
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: WEB_TOP_CLIP, backgroundColor: background, zIndex: 11 }}
          />
        ) : null}
        </RubberCardMotion.Provider>
      </InScreenGlassTargetProvider>
    </GlassScreen>
  );
}
function RubberGesture({ gesture, enabled, children }: {
  gesture: ReturnType<typeof useRubberBand>['gestures']['pan' | 'native'];
  enabled: boolean;
  children: React.ReactElement;
}) {
  return enabled ? <GestureDetector gesture={gesture}>{children}</GestureDetector> : children;
}

export function CompactTitle({ title, offset, top }: { title: string; offset: SharedValue<number>; top: number }) {
  const fadeId = 'title-fade-' + React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const background = useResolveClassNames('bg-background').backgroundColor as string;
  const reduced = useReducedMotion();
  // A single wheel event or fast fling can cross the entire header in one frame.
  const collapsed = useDerivedValue(() => offset.get() >= 34);
  const reveal = useDerivedValue(() =>
    withTiming(collapsed.get() ? 1 : 0, { duration: collapsed.get() ? 420 : 200 })
  );
  // Cover the scrolling heading before the compact caption starts to appear.
  // Keeping the mask separate avoids showing the old subtitle through it.
  const veil = useAnimatedStyle(() => ({
    opacity: interpolate(offset.get(), [0, 24], [0, 1], 'clamp'),
  }));
  const caption = useAnimatedStyle(() => {
    const progress = reveal.get();
    const remaining = reduced ? 0 : 1 - progress;
    const blur = remaining * 5;
    return {
      opacity: Math.min(progress, interpolate(offset.get(), [24, 34], [0, 1], 'clamp')),
      transform: [{ translateY: remaining * 12 }, { scale: 1 + remaining * 0.1 }],
      ...(Platform.OS === 'web' ? { filter: `blur(${blur}px)` } :
        Platform.OS === 'android' && Platform.Version >= 31 ? { filter: blur > 0 ? [{ blur }] : [] } : {}),
    };
  });

  return (
    <View
      pointerEvents="none"
      aria-hidden
      style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top + 96, zIndex: 10 }}>
      <Animated.View style={[StyleSheet.absoluteFill, veil]}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={fadeId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={background} />
              <Stop offset={(top + 44) / (top + 96)} stopColor={background} />
              <Stop offset={(top + 70) / (top + 96)} stopColor={background} stopOpacity={0.72} />
              <Stop offset="1" stopColor={background} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${fadeId})`} />
        </Svg>
        {/* A solid view also covers the scroll compositor's clipped text pixels on web. */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top + 44, backgroundColor: background }} />
      </Animated.View>
      <Animated.View style={[{ paddingTop: top + 12 }, caption]}>
        <Text className="text-center text-base font-semibold">{title}</Text>
      </Animated.View>
    </View>
  );
}

/**
 * Lets a vertical drag on the pinned part scroll the list below it: the drag
 * moves the list 1:1, and letting go keeps the flick's momentum (a decay on
 * the UI thread). Taps on the pinned part's buttons and input still work: the
 * drag only takes over once the finger has clearly moved up or down.
 */
function useDragToScroll(scrollRef: ReturnType<typeof useAnimatedRef<Animated.ScrollView>>) {
  const offset = useScrollOffset(scrollRef);
  const target = useSharedValue(0);
  const driving = useSharedValue(false);
  const maxOffset = useSharedValue(0);
  const sizes = React.useRef({ content: 0, view: 0 });

  useAnimatedReaction(
    () => target.get(),
    (y, previous) => {
      if (driving.get() && y !== previous) scrollTo(scrollRef, 0, y, false);
    }
  );

  const [pan] = React.useState(() => {
    let start = 0;
    // PanResponder keeps the last move's speed even after the finger stops, so a
    // pause before letting go has to count as zero speed by hand.
    let lastMoveAt = 0;
    const stop = () => {
      cancelAnimation(target);
      driving.set(false);
    };
    return PanResponder.create({
      // Capture phase, so a drag that starts on a button or the input still scrolls.
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
      onPanResponderGrant: () => {
        Keyboard.dismiss();
        cancelAnimation(target);
        start = offset.get();
        target.set(start);
        driving.set(true);
      },
      onPanResponderMove: (_, g) => {
        lastMoveAt = Date.now();
        target.set(clamp(start - g.dy, 0, maxOffset.get()));
      },
      onPanResponderRelease: (_, g) => {
        // vy is in px/ms; withDecay wants px/s.
        const velocity = Date.now() - lastMoveAt > 80 ? 0 : -g.vy * 1000;
        if (velocity === 0) {
          driving.set(false);
          return;
        }
        target.set(
          withDecay({ velocity, clamp: [0, maxOffset.get()] }, () => {
            driving.set(false);
          })
        );
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: stop,
    });
  });

  function updateMax() {
    maxOffset.set(Math.max(sizes.current.content - sizes.current.view, 0));
  }

  return {
    offset,
    pinnedHandlers: pan.panHandlers,
    scrollProps: {
      // Touching the list itself stops a flick that started on the pinned part.
      onScrollBeginDrag: () => {
        cancelAnimation(target);
        driving.set(false);
      },
      onContentSizeChange: (_: number, height: number) => {
        sizes.current.content = height;
        updateMax();
      },
      onLayout: (e: { nativeEvent: { layout: { height: number } } }) => {
        sizes.current.view = e.nativeEvent.layout.height;
        updateMax();
      },
    },
  };
}

function ScreenHeader({
  title,
  subtitle,
  action,
  onBack,
  compact,
  blurTarget,
}: Pick<ScreenProps, 'title' | 'subtitle' | 'action' | 'onBack'> & { blurTarget: GlassTargetRef; compact?: boolean }) {
  if (compact && onBack) return <View className="min-h-12 flex-row items-center gap-3">
    <GlassBackButton onPress={onBack} blurTarget={blurTarget} />
    <View className="flex-1"><Text className="font-bold text-[28px] leading-[34px] tracking-tight">{title}</Text>
      {subtitle ? <Text className="text-muted-foreground text-sm">{subtitle}</Text> : null}</View>{action}
  </View>;
  return (
    <>
      {onBack ? <GlassBackButton onPress={onBack} blurTarget={blurTarget} /> : null}
      <View className="flex-row items-end justify-between gap-3">
        <View className="flex-1">
          <Text className="font-bold text-[34px] leading-[40px] tracking-tight">{title}</Text>
          {subtitle ? <Text className="text-muted-foreground text-base">{subtitle}</Text> : null}
        </View>
        {action}
      </View>
    </>
  );
}
