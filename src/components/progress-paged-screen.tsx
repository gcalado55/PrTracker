import * as React from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { clamp, Easing, type SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';
import { scheduleOnRN } from 'react-native-worklets';

import { ElasticScrollPage } from '@/components/elastic-scroll-page';
import { GlassBackButton } from '@/components/glass/glass-back-button';
import { GlassScreen, GlassTarget, type GlassTargetElement, type GlassTargetRef, InScreenGlassTargetProvider } from '@/components/glass/glass-backdrop';
import { TAB_BAR_HEIGHT } from '@/components/glass/glass-tab-bar';
import { CompactTitle, TITLE_MAX_SCALE } from '@/components/screen';
import { TopoBackdrop } from '@/components/topo/topo-backdrop';
import { useBackdropVisibility } from '@/components/topo/use-backdrop-visibility';
import { Text } from '@/components/ui/text';

const PageActive = React.createContext(true);
/** Whether the page this is on is the one showing. */
export function usePageActive() { return React.useContext(PageActive); }

type ScreenProps = { title: string; subtitle?: string; action?: React.ReactNode; backdrop?: 'lines' | 'faded' | 'none'; onBack?: () => void };
type PagedScreenProps = Pick<ScreenProps, 'title' | 'subtitle' | 'action' | 'backdrop'> & {
  backdropRoute?: string;
  /** Enable the elastic edge feedback and surface motion for each page. */
  elastic?: boolean;
  /** Changing it starts the pages over: the first one, scrolled to the top, with nothing remembered. */
  resetKey?: string | number;
  /**
   * Two or more pages, side by side. Swipe between them, or tap their lines above the tab bar.
   * `label` isn't shown: it's what screen readers say for the page's line.
   */
  pages: { key: string; label: string; content: React.ReactNode }[];
};

/**
 * A tab screen split into pages: each page scrolls independently, with a compact
 * title on scroll. A row of thin lines (one per page, no text) sits just above
 * the tab bar. Swipe sideways or tap a line to change page; the lines turn
 * lime as the page slides in. The swipe is a
 * Gesture Handler pan, not a paging ScrollView, so a gesture inside a page (the
 * chart's touch) can win over it.
 */
export function PagedScreen({ title, subtitle, action, backdrop = 'lines', backdropRoute, pages, elastic = false, resetKey = 0 }: PagedScreenProps) {
  const backdropVisible = useBackdropVisibility(backdropRoute);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // The floating tab bar's top edge, from the bottom of the screen (see glass-tab-bar.tsx).
  const tabBarTop = Math.max(insets.bottom, 12) + TAB_BAR_HEIGHT;
  const behindContent = React.useRef<GlassTargetElement>(null);
  const headerOffset = useSharedValue(0);
  const background = useResolveClassNames('bg-background').backgroundColor as string;
  const header = <ScreenHeader title={title} subtitle={subtitle} action={action} blurTarget={behindContent} />;
  const [index, setIndex] = React.useState(0);
  // How far the row of pages has moved left: 0 on the first page, width on the second…
  const offset = useSharedValue(0);
  const startOffset = useSharedValue(0);
  // Reset during render: https://react.dev/learn/you-might-not-need-an-effect
  const [lastReset, setLastReset] = React.useState(resetKey);
  if (resetKey !== lastReset) {
    setLastReset(resetKey);
    setIndex(0);
  }
  React.useEffect(() => { offset.set(0); }, [resetKey, offset]);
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
        {backdrop !== 'none' ? <TopoBackdrop route={backdropRoute} fade={backdrop === 'faded'} visible={backdropVisible} /> : null}
      </GlassTarget>
      <InScreenGlassTargetProvider value={behindContent}>
        <GestureDetector gesture={swipe}>
          <View testID="pager" style={{ flex: 1, overflow: 'hidden' }}>
            <Animated.View style={[{ flex: 1, flexDirection: 'row', width: width * pages.length }, row]}>
              {pages.map((p, i) => (
                <ElasticScrollPage key={`${resetKey}:${p.key}`} width={width} active={i === index} elastic={elastic}
                  header={header} headerOffset={headerOffset} topPadding={insets.top + 12 - (Platform.OS === 'web' ? 8 : 0)}
                  bottomPadding={tabBarTop + PAGE_LINES_SPACE + 16}>
                  <PageActive.Provider value={i === index}>{p.content}</PageActive.Provider>
                </ElasticScrollPage>
              ))}
            </Animated.View>
          </View>
        </GestureDetector>
        {/* Content scrolling down fades out before it reaches the page lines and the tab bar. */}
        <BottomFade bottom={tabBarTop} height={PAGE_LINES_SPACE + 24} />
        {/* `box-none`: only the lines take touches; beside them, the page underneath does. */}
        <View
          testID="page-lines"
          pointerEvents="box-none"
          accessibilityRole="tablist"
          className="absolute right-0 left-0 flex-row justify-center"
          style={{ bottom: tabBarTop }}>
          {pages.map((p, i) => (
            <PageLine key={p.key} index={i} offset={offset} width={width} label={p.label} selected={i === index} onPress={() => go(i)} />
          ))}
        </View>
      </InScreenGlassTargetProvider>
      <StatusBarFade height={insets.top} />
      <CompactTitle title={title} offset={headerOffset} top={insets.top} />
      {Platform.OS === 'web' ? (
        <View pointerEvents="none" aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 8, backgroundColor: background, zIndex: 11 }} />
      ) : null}
    </GlassScreen>
  );
}

/** Height kept free above the tab bar for the page lines. */
const PAGE_LINES_SPACE = 24;

/**
 * One page's line: thin and grey, turning lime and longer as its page slides
 * in (`primary-text`: plain lime is too pale on white). The 40 pt area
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
      aria-selected={selected}
      className="h-10 min-w-10 items-center justify-center px-1.5">
      <Animated.View className="bg-foreground/20 h-[3px] overflow-hidden" style={[{ borderRadius: 2 }, line]}>
        <Animated.View className="bg-primary-text absolute inset-0" style={lime} />
      </Animated.View>
    </Pressable>
  );
}

function dismissKeyboard() { Keyboard.dismiss(); }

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
        <GlassBackButton onPress={onBack} blurTarget={blurTarget} />
      ) : null}
      <View className="flex-row items-end justify-between gap-3">
        <View className="flex-1">
          <Text role="heading" aria-level={1} maxFontSizeMultiplier={TITLE_MAX_SCALE} className="font-bold text-[34px] leading-[40px] tracking-tight">{title}</Text>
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
});
