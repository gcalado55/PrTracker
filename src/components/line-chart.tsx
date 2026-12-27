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

import { chartScale, type ScaleOptions } from './chart-scale';

const HEIGHT = 260;
const PAD = { top: 12, right: 40, bottom: 24, left: 4 };
/** How long the line takes to draw itself in, left to right. */
const REVEAL_MS = 700;
/** Grid lines: the foreground colour at this opacity. */
const GRID_OPACITY = 0.14;
/** Opacity the rest of the line dims to while a point is touched. */
const DIM = 0.3;
/**
 * How far past the values' range (as a share of it) the goal can be and still be drawn
 * at its value. Further away, it's pinned to the chart's edge.
 */
const GOAL_REACH = 0.4;

/**
 * Monotone, not BKLit's default natural curve: a natural curve overshoots
 * between points, which would draw values nobody recorded.
 */
const linePath = d3Line<[number, number]>().curve(curveMonotoneX);

/** `at` is a time in milliseconds, `value` is in the unit shown. */
export type ChartPoint = { at: number; value: number };
type Props = {
  /** Oldest first. */
  points: ChartPoint[];
  /** The dates the chart covers, edge to edge. */
  window: { start: Date; end: Date };
  /** Date labels under the chart. Ones too close to the left edge to fit are left out. */
  axis: { at: number; label: string }[];
  formatTick: (value: number) => string;
  scale?: ScaleOptions;
  /** Drawn as a dashed line across the chart. */
  goal?: { value: number; label: string } | null;
  /** The line draws itself in again when this changes (another range), but not for a new point. */
  drawKey: string;
  /** Index into `points` of the point being touched, or null. */
  selected: number | null;
  onSelect: (index: number | null) => void;
  /** The chart in words, for screen readers. */
  summary?: string;
  testID: string;
};

/**
 * Line chart of dated values, styled after BKLit UI's line
 * chart (bklit.com; its components are web-only, so this redraws the look
 * with react-native-svg and d3-shape):
 * - a smooth green line (chart-1: lime in dark mode, a deeper green on white,
 *   where lime is too pale) that fades in from the left edge, over a soft fill;
 * - dashed grid lines that fade out at both ends, values on the right, dates below;
 * - the line draws itself in, left to right, when `drawKey` changes;
 * - touch and drag to select a point: the rest of the line dims, the stretch
 *   around the point stays bright, with a dashed guide and a haloed dot. The
 *   screen shows its value. Letting go clears the selection.
 * - a goal, if set, as a dashed lime line with its label: at its place
 *   when it's near the values, otherwise pinned to the top or bottom edge with
 *   an arrow, so a far goal doesn't squeeze the line.
 */
export function LineChart({ points, window, axis, formatTick, scale, goal = null, drawKey, selected, onSelect, summary, testID }: Props) {
  const [width, setWidth] = React.useState(0);
  const lineColor = useResolveClassNames('text-chart-1').color as string | undefined;
  const gridColor = useResolveClassNames('text-foreground').color as string | undefined;
  const labelColor = useResolveClassNames('text-muted-foreground').color as string | undefined;
  const dotRing = useResolveClassNames('text-background').color as string | undefined;

  const plotW = Math.max(width - PAD.left - PAD.right, 1);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const span = window.end.getTime() - window.start.getTime();

  const xOf = (at: number) => PAD.left + ((at - window.start.getTime()) / span) * plotW;

  const values = points.map((p) => p.value);
  // The range follows the values, so the line keeps the chart's height. A goal close to
  // them widens the range to sit at its value; a goal further away is pinned to the top or
  // bottom edge with an arrow pointing its way, instead of squeezing the line into a strip.
  const data = chartScale(values, scale);
  const reach = (data.hi - data.lo) * GOAL_REACH;
  const near = goal !== null && goal.value >= data.lo - reach && goal.value <= data.hi + reach;
  const { lo, hi, ticks } = near ? chartScale([...values, goal.value], scale) : data;
  const yOf = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * plotH;
  const goalOff = goal === null || near ? null : goal.value > hi ? 'above' : 'below';
  const goalY =
    goal === null ? null : goalOff === 'above' ? PAD.top + 6 : goalOff === 'below' ? PAD.top + plotH : yOf(goal.value);
  // The label sits above the line, or below it when the line is at the very top.
  const goalLabelY = goalY === null ? 0 : goalY - 6 < 11 ? goalY + 15 : goalY - 6;
  // Room for the arrow before the label when the goal is pinned.
  const goalLabelX = PAD.left + (goalOff ? 13 : 2);

  const xs = points.map((p) => xOf(p.at));
  const ys = values.map(yOf);
  const coords = xs.map((x, i) => [x, ys[i]] as [number, number]);
  const baseline = PAD.top + plotH;
  const line = xs.length > 1 ? (linePath(coords) ?? '') : '';
  const area =
    xs.length > 1 ? (d3Area<[number, number]>().curve(curveMonotoneX).y0(baseline)(coords) ?? '') : '';

  // Unique SVG ids (useId's colons don't work inside url(#…)).
  const id = React.useId().replace(/:/g, '');

  // Draw the line in from the left whenever `drawKey` changes
  // (not when a point is added). Reanimated's withTiming skips the
  // animation when the phone's Reduce Motion is on. It's a plain view that
  // widens over the line's SVG: an animated clip path inside the SVG isn't
  // redrawn on Android, which left the line invisible there.
  const reveal = useSharedValue(0);
  React.useEffect(() => {
    reveal.set(0);
    reveal.set(withTiming(1, { duration: REVEAL_MS, easing: Easing.out(Easing.cubic) }));
  }, [drawKey, reveal]);
  const revealStyle = useAnimatedStyle(() => ({ width: width * reveal.get() }));

  const labels = axis.map(({ at, label }) => ({ x: xOf(at), label })).filter(({ x }) => x >= PAD.left + 22);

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
  // before a tab's page swipe (4 pt against 15), so dragging on the chart never changes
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
      testID={testID}
      accessible={summary ? true : undefined}
      accessibilityRole={summary ? 'image' : undefined}
      accessibilityLabel={summary}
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
                  {formatTick(t)}
                </SvgText>
              </React.Fragment>
            ))}
            {goalY !== null && goal ? (
              <>
                <Line x1={left} x2={right} y1={goalY} y2={goalY} stroke={lineColor} strokeOpacity={0.8} strokeWidth={1.5} strokeDasharray="6 4" />
                {goalOff ? (
                  // A small triangle pointing to where the goal really is.
                  <Path
                    d={
                      goalOff === 'above'
                        ? `M${left + 2} ${goalLabelY - 1} L${left + 6} ${goalLabelY - 7} L${left + 10} ${goalLabelY - 1} Z`
                        : `M${left + 2} ${goalLabelY - 7} L${left + 6} ${goalLabelY - 1} L${left + 10} ${goalLabelY - 7} Z`
                    }
                    fill={lineColor}
                  />
                ) : null}
                <SvgText x={goalLabelX} y={goalLabelY} fontSize={11} fontFamily="Switzer" fontWeight="600" fill={lineColor}>
                  {goal.label}
                </SvgText>
              </>
            ) : null}
            {labels.map((a) => (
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
                {/* The line fades in from the left edge; the right end (the newest point) stays solid. */}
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

const styles = StyleSheet.create({
  reveal: { position: 'absolute', top: 0, left: 0, height: HEIGHT, overflow: 'hidden' },
});
