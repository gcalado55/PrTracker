import { area as d3Area, curveMonotoneX, line as d3Line } from 'd3-shape';
import * as React from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';

import { fromKg, type WeightUnit } from '@/lib/units';

import { addPeriods, axisLabel, type Grouping, periodsIn, type Point, startOf, type Window } from './periods';

const HEIGHT = 260;
const PAD = { top: 12, right: 40, bottom: 24, left: 4 };
/** Step between horizontal grid lines, in the user's unit: the first that gives at most 4 lines. */
const STEPS = [0.5, 1, 2, 5, 10, 20, 50];
/** At most this many date labels under the chart. */
const MAX_LABELS = 5;
/** How long the line takes to draw itself in, left to right. */
const REVEAL_MS = 700;
/** Grid lines: the foreground colour at this opacity. */
const GRID_OPACITY = 0.14;
/** Opacity the rest of the line dims to while a point is touched. */
const DIM = 0.3;

/**
 * Monotone, not BKLit's default natural curve: a natural curve overshoots
 * between points, which would draw weights nobody weighed.
 */
const linePath = d3Line<[number, number]>().curve(curveMonotoneX);

type Props = {
  points: Point[];
  window: Window;
  grouping: Grouping;
  unit: WeightUnit;
  /** Index into `points` of the point being touched, or null. */
  selected: number | null;
  onSelect: (index: number | null) => void;
};

/**
 * Line chart of body weight for one window, styled after BKLit UI's line
 * chart (bklit.com; its components are web-only, so this redraws the look
 * with react-native-svg and d3-shape):
 * - a smooth green line (chart-1: lime in dark mode, a deeper green on white,
 *   where lime is too pale) that fades in from the left edge, over a soft fill;
 * - dashed grid lines that fade out at both ends, values on the right, dates below;
 * - the line draws itself in, left to right, when the window changes;
 * - touch and drag to select a point: the rest of the line dims, the stretch
 *   around the point stays bright, with a dashed guide and a haloed dot. The
 *   screen shows its value. Letting go clears the selection.
 */
export function WeightChart({ points, window, grouping, unit, selected, onSelect }: Props) {
  const [width, setWidth] = React.useState(0);
  const lineColor = useResolveClassNames('text-chart-1').color as string | undefined;
  const gridColor = useResolveClassNames('text-foreground').color as string | undefined;
  const labelColor = useResolveClassNames('text-muted-foreground').color as string | undefined;
  const dotRing = useResolveClassNames('text-background').color as string | undefined;

  const plotW = Math.max(width - PAD.left - PAD.right, 1);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const span = window.end.getTime() - window.start.getTime();

  // Each point sits in the middle of its day / week / month (the part inside the window), so gaps
  // in the data show as gaps.
  const xOf = React.useCallback(
    (start: Date) => {
      const from = Math.max(start.getTime(), window.start.getTime());
      const to = Math.min(addPeriods(start, grouping, 1).getTime(), window.end.getTime());
      const mid = (from + to) / 2;
      return PAD.left + ((mid - window.start.getTime()) / span) * plotW;
    },
    [grouping, window, span, plotW]
  );

  const values = points.map((p) => fromKg(p.avgKg, unit));
  const { lo, hi, ticks } = scale(values);
  const yOf = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * plotH;

  const xs = points.map((p) => xOf(p.start));
  const ys = values.map(yOf);
  const coords = xs.map((x, i) => [x, ys[i]] as [number, number]);
  const baseline = PAD.top + plotH;
  const line = xs.length > 1 ? (linePath(coords) ?? '') : '';
  const area =
    xs.length > 1 ? (d3Area<[number, number]>().curve(curveMonotoneX).y0(baseline)(coords) ?? '') : '';

  // Unique SVG ids (useId's colons don't work inside url(#…)).
  const id = React.useId().replace(/:/g, '');

  // Draw the line in from the left whenever the window or grouping changes
  // (not when a weigh-in is added). Reanimated's withTiming skips the
  // animation when the phone's Reduce Motion is on. It's a plain view that
  // widens over the line's SVG: an animated clip path inside the SVG isn't
  // redrawn on Android, which left the line invisible there.
  const reveal = useSharedValue(0);
  const windowKey = `${grouping}:${window.start.getTime()}`;
  React.useEffect(() => {
    reveal.set(0);
    reveal.set(withTiming(1, { duration: REVEAL_MS, easing: Easing.out(Easing.cubic) }));
  }, [windowKey, reveal]);
  const revealStyle = useAnimatedStyle(() => ({ width: width * reveal.get() }));

  // Axis labels: every Nth day / week / month, counted back from the newest so it's always
  // labelled; labels too close to the left edge to fit are left out.
  const every = Math.max(1, Math.ceil(periodsIn(window, grouping) / MAX_LABELS));
  const axis: { x: number; label: string }[] = [];
  for (
    let d = startOf(addPeriods(window.end, 'day', -1), grouping);
    d >= startOf(window.start, grouping);
    d = addPeriods(d, grouping, -every)
  ) {
    const x = xOf(d);
    if (x >= PAD.left + 22) axis.push({ x, label: axisLabel(d, grouping) });
  }

  function pick(x: number) {
    if (!xs.length) return;
    let best = 0;
    for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i;
    if (best !== selected) onSelect(best);
  }

  const showDots = points.length <= 40;
  const sel = selected !== null && selected < points.length ? selected : null;
  // The bright stretch around the touched point: halfway to each neighbour.
  const hiFrom = sel === null ? 0 : sel > 0 ? (xs[sel - 1] + xs[sel]) / 2 : PAD.left;
  const hiTo = sel === null ? 0 : sel < xs.length - 1 ? (xs[sel] + xs[sel + 1]) / 2 : PAD.left + plotW;
  const left = PAD.left;
  const right = PAD.left + plotW;

  // Touch shows the nearest point at once; dragging sideways moves along the line. It starts
  // before the Progress page swipe (4 pt against 15), so dragging on the chart never changes
  // page. Dragging up or down lets go of the chart, so the page still scrolls.
  const touch = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-4, 4],
    failOffsetY: [-12, 12],
    onBegin: (e) => pick(e.x),
    onUpdate: (e) => pick(e.x),
    onFinalize: () => onSelect(null),
  });

  return (
    <GestureDetector gesture={touch}>
    <View
      testID="weight-chart"
      style={{ height: HEIGHT }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <>
          {/* Grid and values: still. */}
          <Svg width={width} height={HEIGHT} pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Defs>
              {/* Grid lines fade out at both ends. Opacity on the stops: SVG
                  gradients drop the alpha of an rgba stop colour. */}
              <LinearGradient id={`${id}-grid`} gradientUnits="userSpaceOnUse" x1={left} y1="0" x2={right} y2="0">
                <Stop offset="0" stopColor={gridColor} stopOpacity={0} />
                <Stop offset="0.15" stopColor={gridColor} stopOpacity={GRID_OPACITY} />
                <Stop offset="0.85" stopColor={gridColor} stopOpacity={GRID_OPACITY} />
                <Stop offset="1" stopColor={gridColor} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {ticks.map((t) => (
              <React.Fragment key={t}>
                <Line
                  x1={left}
                  x2={right}
                  y1={yOf(t)}
                  y2={yOf(t)}
                  stroke={`url(#${id}-grid)`}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <SvgText x={width - 2} y={yOf(t) + 4} fontSize={11} fontFamily="Switzer" fill={labelColor} textAnchor="end">
                  {Number.isInteger(t) ? t : t.toFixed(1)}
                </SvgText>
              </React.Fragment>
            ))}
            {axis.map((a) => (
              <SvgText key={a.x} x={a.x} y={HEIGHT - 6} fontSize={11} fontFamily="Switzer" fill={labelColor} textAnchor="middle">
                {a.label}
              </SvgText>
            ))}
          </Svg>

          {/* The line: drawn in from the left by the widening view around it. */}
          <Animated.View pointerEvents="none" style={[styles.reveal, revealStyle]}>
            <Svg width={width} height={HEIGHT}>
              <Defs>
                {/* Soft fill under the line, fading to nothing at the baseline. */}
                <LinearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={lineColor} stopOpacity={0.16} />
                  <Stop offset="1" stopColor={lineColor} stopOpacity={0} />
                </LinearGradient>
                {/* The line fades in from the left edge; the right end (the newest weigh-in) stays solid. */}
                <LinearGradient id={`${id}-stroke`} gradientUnits="userSpaceOnUse" x1={left} y1="0" x2={right} y2="0">
                  <Stop offset="0" stopColor={lineColor} stopOpacity={0} />
                  <Stop offset="0.12" stopColor={lineColor} stopOpacity={1} />
                  <Stop offset="1" stopColor={lineColor} stopOpacity={1} />
                </LinearGradient>
                {/* A new id per touched point, so Android redraws the clip as the finger moves. */}
                {sel !== null ? (
                  <ClipPath id={`${id}-highlight-${sel}`}>
                    <Rect x={hiFrom} y={0} width={Math.max(hiTo - hiFrom, 1)} height={HEIGHT} />
                  </ClipPath>
                ) : null}
              </Defs>

              <G opacity={sel !== null ? DIM : 1}>
                {area ? <Path d={area} fill={`url(#${id}-fill)`} /> : null}
                {line ? (
                  <Path d={line} stroke={`url(#${id}-stroke)`} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
                ) : null}
                {showDots || xs.length === 1
                  ? xs.map((x, i) => <Circle key={i} cx={x} cy={ys[i]} r={2.5} fill={lineColor} stroke={dotRing} strokeWidth={1.5} />)
                  : null}
              </G>
              {/* The stretch around the touched point, at full strength. */}
              {sel !== null && line ? (
                <G clipPath={`url(#${id}-highlight-${sel})`}>
                  {area ? <Path d={area} fill={`url(#${id}-fill)`} /> : null}
                  <Path d={line} stroke={lineColor} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
                </G>
              ) : null}

              {sel !== null ? (
                <>
                  <Line x1={xs[sel]} x2={xs[sel]} y1={PAD.top} y2={baseline} stroke={labelColor} strokeWidth={1} strokeDasharray="3 3" />
                  <Circle cx={xs[sel]} cy={ys[sel]} r={11} fill={lineColor} opacity={0.12} />
                  <Circle cx={xs[sel]} cy={ys[sel]} r={5.5} fill={lineColor} stroke={dotRing} strokeWidth={2} />
                </>
              ) : null}
            </Svg>
          </Animated.View>
        </>
      ) : null}
    </View>
    </GestureDetector>
  );
}

/** Y range with some air above and below, and round grid values inside it. */
function scale(values: number[]) {
  if (!values.length) return { lo: 0, hi: 1, ticks: [] as number[] };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max((max - min) * 0.15, 0.5);
  const lo = min - pad;
  const hi = max + pad;
  const step = STEPS.find((s) => (hi - lo) / s <= 4) ?? STEPS[STEPS.length - 1];
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(Math.round(t * 10) / 10);
  return { lo, hi, ticks };
}

const styles = StyleSheet.create({
  reveal: { position: 'absolute', top: 0, left: 0, height: HEIGHT, overflow: 'hidden' },
});
