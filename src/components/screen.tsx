import * as React from 'react';
import { useRootNavigationState } from 'expo-router';
import { Keyboard, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  clamp,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useScrollOffset,
  useSharedValue,
  withDecay,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  backdropRoute?: string;
  backdropOpacity?: number;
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
export function Screen({ title, subtitle, action, backdrop = 'lines', backdropRoute, backdropOpacity = 1, onBack, pinned, children }: ScreenProps) {
  const navigation = useRootNavigationState();
  const stack = navigation?.routes.find(route => route.name === '__root')?.state ?? navigation;
  const tabs = stack?.routes.find(route => route.name === '(tabs)');
  const tabState = tabs?.state;
  const selectedTab = tabState?.routes[tabState.index ?? 0]?.name;
  const topRoute = stack?.routes[stack.index ?? 0]?.name;
  const tabsExposed = topRoute === '(tabs)' || (topRoute === 'lab' && Platform.OS === 'ios');
  const routeName = backdropRoute?.replace(/^\//, '');
  const backdropVisible = backdropOpacity > 0 && (!routeName ||
    (tabsExposed && selectedTab === routeName) || topRoute === routeName);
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
        {backdrop !== 'none' && backdropOpacity === 1 ? <TopoBackdrop fade={backdrop === 'faded'} visible={backdropVisible} /> : null}
        {backdrop !== 'none' && backdropOpacity !== 1 ? (
          <View className="flex-1" style={{ opacity: backdropOpacity }}>
            <TopoBackdrop fade={backdrop === 'faded'} visible={backdropVisible} />
          </View>
        ) : null}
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
    </GlassScreen>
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

const styles = StyleSheet.create({
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
