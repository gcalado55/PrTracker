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
import { cn } from '@/lib/utils';

const PageActive = React.createContext(true);
/** Whether the page this is on is the one showing. */
export function usePageActive() { return React.useContext(PageActive); }

type ScreenProps = { title: string; subtitle?: string; action?: React.ReactNode; backdrop?: 'lines' | 'faded' | 'none'; onBack?: () => void };
type PagedScreenProps = Pick<ScreenProps, 'title' | 'subtitle' | 'action' | 'backdrop'> & {
  /** For screens pushed on top of the tabs: shows the back button, and drops the space kept for the tab bar. */
  onBack?: () => void;
  /** For pages with fields: keeps them above the keyboard. */
  keyboardInsets?: boolean;
  backdropRoute?: string;
  /** Enable the elastic edge feedback and surface motion for each page. */
  elastic?: boolean;
  /** Changing it starts the pages over: the first one (unless `activePage` says which), scrolled to the top, with nothing remembered. */
  resetKey?: string | number;
  /** Show each page's name above its line, for pages that are places of their own (Plans, Exercises). */
  showLabels?: boolean;
  /** Key of the page to show, e.g. from the route. Changing it goes there. Needs `onPageChange`, or swiping can't change page. */
  activePage?: string;
  /** Someone swiped or tapped to another page. Keep `activePage` in step with it. */
  onPageChange?: (key: string) => void;
  /**
   * Pages side by side. A single page shows no line. Swipe between them, or tap their lines above the tab bar.
   * Without `showLabels`, `label` is only what screen readers say for the page's line.
   */
  pages: { key: string; label: string; content: React.ReactNode }[];
};

/**
 * A screen split into pages: each page scrolls independently, with a compact
 * title on scroll. A row of thin lines (one per page, with its name if `showLabels`)
 * sits just above the tab bar, or at the bottom of a pushed screen. Swipe sideways or tap a line to change page; the lines turn
 * lime as the page slides in. The swipe is a
 * Gesture Handler pan, not a paging ScrollView, so a gesture inside a page (the
 * chart's touch) can win over it.
 */
export function PagedScreen({ title, subtitle, action, backdrop = 'lines', backdropRoute, pages, elastic = false, resetKey = 0, showLabels = false, activePage, onPageChange, onBack, keyboardInsets }: PagedScreenProps) {
  const backdropVisible = useBackdropVisibility(backdropRoute);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Where the page lines start, from the bottom of the screen: above the floating tab bar (see glass-tab-bar.tsx) if there is one.
  const linesBottom = Math.max(insets.bottom, 12) + (onBack ? 0 : TAB_BAR_HEIGHT);
  const behindContent = React.useRef<GlassTargetElement>(null);
  const headerOffset = useSharedValue(0);
  const background = useResolveClassNames('bg-background').backgroundColor as string;
  const header = <ScreenHeader title={title} subtitle={subtitle} action={action} onBack={onBack} blurTarget={behindContent} />;
  const linesSpace = pages.length < 2 ? 0 : showLabels ? PAGE_LABELS_SPACE : PAGE_LINES_SPACE;
  // Without a tab bar below, the fade runs to the bottom edge.
  const fadeBottom = onBack ? 0 : linesBottom;
  const fadeHeight = linesSpace + 24 + (onBack ? linesBottom : 0);
  // On a tab, pages end where the tab bar starts. Otherwise what fades out above it would show again behind and below it.
  const pagesBottom = onBack || pages.length < 2 ? 0 : linesBottom;
  const requested = Math.max(0, pages.findIndex((p) => p.key === activePage));
  const [ownIndex, setOwnIndex] = React.useState(0);
  // One owner for the current page: the caller if it passes `activePage`, otherwise this screen.
  // A copy here of the caller's page could disagree with it.
  const index = activePage === undefined ? ownIndex : requested;
  // How far the row of pages has moved left: 0 on the first page, width on the second…
  const offset = useSharedValue(index * width);
  // The page the row shows or is sliding to. When the caller asks for another one, jump there.
  const heading = React.useRef(index);
  React.useEffect(() => {
    if (heading.current === index) return;
    heading.current = index;
    offset.set(index * width);
  }, [index, width, offset]);
  const startOffset = useSharedValue(0);
  // Reset during render: https://react.dev/learn/you-might-not-need-an-effect
  const [lastReset, setLastReset] = React.useState(resetKey);
  if (resetKey !== lastReset) {
    setLastReset(resetKey);
    setOwnIndex(0);
  }
  // Plain numbers for the gesture's UI-thread code: capturing `pages` would copy every page's props there.
  const count = pages.length;
  const last = (count - 1) * width;

  function show(page: number) {
    if (heading.current === page) return;
    heading.current = page;
    if (activePage === undefined) setOwnIndex(page);
    onPageChange?.(pages[page].key);
  }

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
      scheduleOnRN(show, page);
    },
  });

  const row = useAnimatedStyle(() => ({ transform: [{ translateX: -offset.get() }] }));

  function go(page: number) {
    offset.set(withTiming(page * width, { duration: 250, easing: Easing.out(Easing.cubic) }));
    show(page);
  }

  return (
    <GlassScreen className="bg-background">
      <GlassTarget ref={behindContent} pointerEvents="none" className="bg-background" style={StyleSheet.absoluteFill}>
        {backdrop !== 'none' ? <TopoBackdrop route={backdropRoute} fade={backdrop === 'faded'} visible={backdropVisible} /> : null}
      </GlassTarget>
      <InScreenGlassTargetProvider value={behindContent}>
        <GestureDetector gesture={swipe}>
          <View testID="pager" style={{ flex: 1, overflow: 'hidden', marginBottom: pagesBottom }}>
            <Animated.View style={[{ flex: 1, flexDirection: 'row', width: width * pages.length }, row]}>
              {pages.map((p, i) => (
                <ElasticScrollPage key={`${resetKey}:${p.key}`} width={width} active={i === index} elastic={elastic}
                  header={header} headerOffset={headerOffset} topPadding={insets.top + 12 - (Platform.OS === 'web' ? 8 : 0)}
                  bottomPadding={linesBottom - pagesBottom + linesSpace + 16} keyboardInsets={keyboardInsets}>
                  <PageActive.Provider value={i === index}>{p.content}</PageActive.Provider>
                </ElasticScrollPage>
              ))}
            </Animated.View>
          </View>
        </GestureDetector>
        {/* Content scrolling down fades out before it reaches the page lines and the tab bar. */}
        {pages.length > 1 ? (
          <>
            <BottomFade bottom={fadeBottom} height={fadeHeight} solidFrom={(0.35 * (linesSpace + 24)) / fadeHeight} />
            {/* `box-none`: only the lines take touches; beside them, the page underneath does. */}
            <View
              testID="page-lines"
              pointerEvents="box-none"
              accessibilityRole="tablist"
              className="absolute right-0 left-0 flex-row justify-center"
              style={{ bottom: linesBottom + (showLabels ? 4 : 0) }}>
              {pages.map((p, i) => (
                <PageLine key={p.key} index={i} offset={offset} width={width} label={p.label} showLabel={showLabels} selected={i === index} onPress={() => go(i)} />
              ))}
            </View>
          </>
        ) : null}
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
/** The same when the lines carry their pages' names. */
const PAGE_LABELS_SPACE = 48;
/** The names share a fixed-height row, so they grow only a little with the phone's text size. */
const PAGE_LABEL_MAX_SCALE = 1.3;

/**
 * One page's line: thin and grey, turning lime and longer as its page slides
 * in (`primary-text`: plain lime is too pale on white). An invisible area of at
 * least 40 × 40 around it takes the tap.
 */
function PageLine({
  index,
  offset,
  width,
  label,
  showLabel,
  selected,
  onPress,
}: {
  index: number;
  offset: SharedValue<number>;
  width: number;
  label: string;
  showLabel: boolean;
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
      className={showLabel ? 'min-h-11 items-center justify-center gap-1.5 px-4' : 'min-h-10 min-w-10 items-center justify-center px-1'}>
      {showLabel ? (
        <Text maxFontSizeMultiplier={PAGE_LABEL_MAX_SCALE} className={cn('text-sm', selected ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground')}>
          {label}
        </Text>
      ) : null}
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
  const subtitleText = subtitle ? <Text className="text-muted-foreground text-base">{subtitle}</Text> : null;
  return (
    <>
      {onBack ? (
        <GlassBackButton onPress={onBack} blurTarget={blurTarget} />
      ) : null}
      {/* On a tab the action is on the title's line, as on Today, or under it when large text leaves no room. The subtitle has the full width. A pushed screen's title can take two lines. */}
      <View>
        <View className={cn('flex-row justify-between gap-x-3', onBack ? 'items-end' : 'flex-wrap items-center')}>
          <View className={onBack ? 'flex-1' : 'max-w-full'}>
            <Text role="heading" aria-level={1} maxFontSizeMultiplier={TITLE_MAX_SCALE} className="font-bold text-[34px] leading-[40px] tracking-tight">{title}</Text>
            {onBack ? subtitleText : null}
          </View>
          {action}
        </View>
        {onBack ? null : subtitleText}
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

/** A band in the background colour, clear at the top and solid from a little above the page lines down, so nothing shows beside or behind them. */
function BottomFade({ bottom, height, solidFrom }: { bottom: number; height: number; solidFrom: number }) {
  const background = useResolveClassNames('bg-background').backgroundColor;
  const color = typeof background === 'string' ? background : 'transparent';
  return (
    <Svg pointerEvents="none" width="100%" height={height} style={{ position: 'absolute', left: 0, right: 0, bottom }}>
      <Defs>
        <LinearGradient id="bottom-fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0} />
          <Stop offset={solidFrom} stopColor={color} stopOpacity={1} />
          <Stop offset="1" stopColor={color} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#bottom-fade)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  statusBarFade: { position: 'absolute', top: 0, left: 0, right: 0 },
});
