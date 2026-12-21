import * as React from 'react';
import { Keyboard, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  type SharedValue,
  cancelAnimation,
  clamp,
  Easing,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useScrollOffset,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';
import { scheduleOnRN } from 'react-native-worklets';

import { Glass } from '@/components/glass/glass';
import {
  GlassScreen,
  GlassTarget,
  type GlassTargetElement,
  type GlassTargetRef,
  InScreenGlassTargetProvider,
} from '@/components/glass/glass-backdrop';
import { TAB_BAR_HEIGHT } from '@/components/glass/glass-tab-bar';
import { Icon } from '@/components/icon';
import { TopoBackdrop } from '@/components/topo/topo-backdrop';
import { Text } from '@/components/ui/text';

type ScreenProps = {
  title: string;
  subtitle?: string;
  /** Element shown on the right of the title row (e.g. an add button). */
  action?: React.ReactNode;
  /**
   * The topographic lines behind the screen. 'faded' fades them out from the
   * top third down; use it on data-heavy screens (logging sets, charts).
   */
  backdrop?: 'lines' | 'faded' | 'none';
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
export function Screen({ title, subtitle, action, backdrop = 'lines', onBack, pinned, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const behindContent = React.useRef<GlassTargetElement>(null);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const drag = useDragToScroll(scrollRef);
  const header = (
    <ScreenHeader title={title} subtitle={subtitle} action={action} onBack={onBack} blurTarget={behindContent} />
  );
  return (
    <GlassScreen className="bg-background">
      {/*
        The layer behind the content: background plus topo lines. Inside the
        GlassScreen, so the Android tab bar blurs the lines too, and its own
        glass target, so glass cards in the content blur it on Android.
      */}
      <GlassTarget ref={behindContent} pointerEvents="none" className="bg-background" style={StyleSheet.absoluteFill}>
        {backdrop !== 'none' ? <TopoBackdrop fade={backdrop === 'faded'} /> : null}
      </GlassTarget>
      <InScreenGlassTargetProvider value={behindContent}>
        {pinned ? (
          <View
            testID="screen-pinned"
            style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 16, gap: 16 }}
            {...drag.pinnedHandlers}>
            {header}
            {pinned}
          </View>
        ) : null}
        <Animated.ScrollView
          ref={scrollRef}
          // Taps on buttons work while the keyboard is open (e.g. "Log" right after typing a weight);
          // tapping empty space still closes the keyboard.
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          {...drag.scrollProps}
          contentContainerStyle={{
            paddingTop: pinned ? 0 : insets.top + 12,
            paddingBottom: insets.bottom + (onBack ? 0 : TAB_BAR_HEIGHT) + 32,
            paddingHorizontal: 20,
            gap: 16,
          }}>
          {pinned ? null : header}
          {children}
        </Animated.ScrollView>
      </InScreenGlassTargetProvider>
      <StatusBarFade height={insets.top} />
    </GlassScreen>
  );
}

type PagedScreenProps = Pick<ScreenProps, 'title' | 'subtitle' | 'action' | 'backdrop'> & {
  /**
   * Two or more pages, side by side. Swipe between them, or tap their lines above the tab bar.
   * `label` isn't shown: it's what screen readers say for the page's line.
   */
  pages: { key: string; label: string; content: React.ReactNode }[];
};

/**
 * A tab screen split into pages: the title stays put, each page scrolls on its
 * own below it, and a row of thin lines (one per page, no text) sits just above
 * the tab bar. Swipe sideways or tap a line to change page; the lines turn
 * lime as the page slides in. The swipe is a
 * Gesture Handler pan, not a paging ScrollView, so a gesture inside a page (the
 * chart's touch) can win over it.
 */
export function PagedScreen({ title, subtitle, action, backdrop = 'lines', pages }: PagedScreenProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // The floating tab bar's top edge, from the bottom of the screen (see glass-tab-bar.tsx).
  const tabBarTop = Math.max(insets.bottom, 12) + TAB_BAR_HEIGHT;
  const behindContent = React.useRef<GlassTargetElement>(null);
  const [index, setIndex] = React.useState(0);
  // How far the row of pages has moved left: 0 on the first page, width on the second…
  const offset = useSharedValue(0);
  const startOffset = useSharedValue(0);
  // Plain numbers for the gesture's UI-thread code: capturing `pages` would copy every page's props there.
  const count = pages.length;
  const last = (count - 1) * width;

  // A sideways drag of 15 pt changes page; an up-or-down drag fails it, so the page scrolls instead.
  // A gesture inside a page that starts first (the chart's touch) wins over it.
  const swipe = usePanGesture({
    activeOffsetX: [-15, 15],
    failOffsetY: [-15, 15],
    onActivate: () => {
      'worklet';
      startOffset.set(offset.get());
      scheduleOnRN(dismissKeyboard);
    },
    onUpdate: (e) => {
      'worklet';
      offset.set(clamp(startOffset.get() - e.translationX, 0, last));
    },
    onDeactivate: (e) => {
      'worklet';
      // A flick counts: carry on in its direction by a fifth of a second's travel.
      const page = clamp(Math.round((offset.get() - e.velocityX * 0.2) / width), 0, count - 1);
      offset.set(withTiming(page * width, { duration: 250, easing: Easing.out(Easing.cubic) }));
      scheduleOnRN(setIndex, page);
    },
  });

  const row = useAnimatedStyle(() => ({ transform: [{ translateX: -offset.get() }] }));

  function go(page: number) {
    offset.set(withTiming(page * width, { duration: 250, easing: Easing.out(Easing.cubic) }));
    setIndex(page);
  }

  return (
    <GlassScreen className="bg-background">
      <GlassTarget ref={behindContent} pointerEvents="none" className="bg-background" style={StyleSheet.absoluteFill}>
        {backdrop !== 'none' ? <TopoBackdrop fade={backdrop === 'faded'} /> : null}
      </GlassTarget>
      <InScreenGlassTargetProvider value={behindContent}>
        <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 16 }}>
          <ScreenHeader title={title} subtitle={subtitle} action={action} blurTarget={behindContent} />
        </View>
        <GestureDetector gesture={swipe}>
          <View testID="pager" style={{ flex: 1, overflow: 'hidden' }}>
            <Animated.View style={[{ flex: 1, flexDirection: 'row', width: width * pages.length }, row]}>
              {pages.map((p, i) => (
                <ScrollView
                  key={p.key}
                  style={{ width }}
                  // Off-screen pages are hidden from screen readers.
                  importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
                  accessibilityElementsHidden={i !== index}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  contentContainerStyle={{
                    paddingTop: 4,
                    // Room for the tab bar and the page lines above it.
                    paddingBottom: tabBarTop + PAGE_LINES_SPACE + 16,
                    paddingHorizontal: 20,
                    gap: 16,
                  }}>
                  {p.content}
                </ScrollView>
              ))}
            </Animated.View>
          </View>
        </GestureDetector>
        {/* Content scrolling down fades out before it reaches the page lines and the tab bar. */}
        <BottomFade bottom={tabBarTop} height={PAGE_LINES_SPACE + 24} />
        <View
          testID="page-lines"
          accessibilityRole="tablist"
          className="absolute right-0 left-0 flex-row justify-center"
          style={{ bottom: tabBarTop + 10 }}>
          {pages.map((p, i) => (
            <PageLine key={p.key} index={i} offset={offset} width={width} label={p.label} selected={i === index} onPress={() => go(i)} />
          ))}
        </View>
      </InScreenGlassTargetProvider>
      <StatusBarFade height={insets.top} />
    </GlassScreen>
  );
}

/** Height kept free above the tab bar for the page lines. */
const PAGE_LINES_SPACE = 24;

/**
 * One page's line: thin and grey, turning lime and longer as its page slides
 * in (`primary-text`: plain lime is too pale on white). A taller invisible area
 * around it takes the tap.
 */
function PageLine({
  index,
  offset,
  width,
  label,
  selected,
  onPress,
}: {
  index: number;
  offset: SharedValue<number>;
  width: number;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  // 1 when this page fills the screen, 0 once it's a whole page away.
  const shown = useDerivedValue(() => clamp(1 - Math.abs(offset.get() / width - index), 0, 1));
  const line = useAnimatedStyle(() => ({ width: 16 + 16 * shown.get() }));
  const lime = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <Pressable
      testID={`page-line-${index}`}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={{ top: 12, bottom: 12 }}
      className="items-center justify-center px-1.5 py-2">
      <Animated.View className="bg-foreground/20 h-[3px] overflow-hidden" style={[{ borderRadius: 2 }, line]}>
        <Animated.View className="bg-primary-text absolute inset-0" style={lime} />
      </Animated.View>
    </Pressable>
  );
}

// A plain function for the page swipe to call back on the JS thread (Keyboard can't be read
// from the gesture's UI-thread code).
function dismissKeyboard() {
  Keyboard.dismiss();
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
  blurTarget,
}: Pick<ScreenProps, 'title' | 'subtitle' | 'action' | 'onBack'> & { blurTarget: GlassTargetRef }) {
  return (
    <>
      {onBack ? (
        <Pressable
          testID="screen-back"
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          className="self-start">
          <Glass radius={20} interactive blurTarget={blurTarget} style={styles.back}>
            <Icon name="back" size={20} color="foreground" />
          </Glass>
        </Pressable>
      ) : null}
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

/**
 * Content scrolling up fades out under the status bar instead of running into
 * the clock and battery icons. A gradient in the background colour: solid at
 * the top, clear a little below the status bar.
 */
function StatusBarFade({ height }: { height: number }) {
  const background = useResolveClassNames('bg-background').backgroundColor;
  const color = typeof background === 'string' ? background : 'transparent';
  const total = height + FADE_BELOW_STATUS_BAR;
  if (!height) return null;
  return (
    <Svg pointerEvents="none" width="100%" height={total} style={styles.statusBarFade}>
      <Defs>
        <LinearGradient id="status-bar-fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={1} />
          <Stop offset={height / total} stopColor={color} stopOpacity={0.85} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#status-bar-fade)" />
    </Svg>
  );
}

const FADE_BELOW_STATUS_BAR = 20;

/** A band in the background colour, clear at the top and nearly solid at the bottom. */
function BottomFade({ bottom, height }: { bottom: number; height: number }) {
  const background = useResolveClassNames('bg-background').backgroundColor;
  const color = typeof background === 'string' ? background : 'transparent';
  return (
    <Svg pointerEvents="none" width="100%" height={height} style={{ position: 'absolute', left: 0, right: 0, bottom }}>
      <Defs>
        <LinearGradient id="bottom-fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0} />
          <Stop offset="0.6" stopColor={color} stopOpacity={0.85} />
          <Stop offset="1" stopColor={color} stopOpacity={0.95} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#bottom-fade)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  statusBarFade: { position: 'absolute', top: 0, left: 0, right: 0 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
