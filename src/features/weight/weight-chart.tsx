import * as React from 'react';
import { type GestureResponderEvent, type LayoutChangeEvent, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';

import { fromKg, type WeightUnit } from '@/lib/units';

import { addPeriods, axisLabel, type Grouping, type Point, type Window } from './periods';

const HEIGHT = 200;
const PAD = { top: 12, right: 40, bottom: 24, left: 4 };
/** Step between horizontal grid lines, in the user's unit: the first that gives at most 4 lines. */
const STEPS = [0.5, 1, 2, 5, 10, 20, 50];
/** One axis label every N points of the grouping. */
const LABEL_EVERY: Record<Grouping, number> = { day: 7, week: 6, month: 3, year: 1 };

type Props = {
  points: Point[];
  window: Window;
  grouping: Grouping;
  unit: WeightUnit;
  /** Index into `points` of the point being touched, or null. */
  selected: number | null;
  onSelect: (index: number | null) => void;
  accent?: boolean;
  overviewSummary?: string;
};

/**
 * Line chart of body weight for one window. A still SVG: a foreground line
 * (no lime: the screen's one lime element is the chosen grouping) with a soft
 * fill under it, light grid lines with values on the right, and dates below.
 * Touch and drag to select a point; the screen shows its value. Letting go
 * clears the selection.
 */
export function WeightChart({ points, window, grouping, unit, selected, onSelect, accent = false, overviewSummary }: Props) {
  const [width, setWidth] = React.useState(0);
  const lineColor = useResolveClassNames(accent ? 'text-primary-text' : 'text-foreground').color as string | undefined;
  const labelColor = useResolveClassNames('text-muted-foreground').color as string | undefined;
  const gridColor = useResolveClassNames('text-foreground/10').color as string | undefined;
  const dotRing = useResolveClassNames('text-background').color as string | undefined;

  const plotW = Math.max(width - PAD.left - PAD.right, 1);
  const overview = !!overviewSummary && points.length > 1;
  const height = overview ? 168 : HEIGHT;
  const plotH = height - PAD.top - PAD.bottom;
  const startMs = overview ? points[0].start.getTime() : window.start.getTime();
  const endMs = overview ? points[points.length - 1].start.getTime() : window.end.getTime();
  const span = endMs - startMs;

  // Fit the overview to measured dates, leaving room for both endpoint labels.
  // Full trend retains its fixed calendar windows.
  const xOf = React.useCallback(
    (start: Date) => {
      const ms = start.getTime();
      if (overview) return PAD.left + 22 + ((ms - startMs) / span) * Math.max(1, plotW - 44);
      const mid = (ms + addPeriods(start, grouping, 1).getTime()) / 2;
      return PAD.left + ((mid - startMs) / span) * plotW;
    },
    [grouping, overview, startMs, span, plotW]
  );

  const values = points.map((p) => fromKg(p.avgKg, unit));
  const { lo, hi, ticks } = scale(values);
  const yOf = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * plotH;

  const xs = points.map((p) => xOf(p.start));
  const ys = values.map(yOf);
  const line = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join('');
  const area = xs.length > 1 ? `${line}L${xs[xs.length - 1].toFixed(1)} ${PAD.top + plotH}L${xs[0].toFixed(1)} ${PAD.top + plotH}Z` : '';

  // Axis labels: every Nth day / week / month / year, counted back from the newest so it's
  // always labelled; labels too close to the left edge to fit are left out.
  const axis: { x: number; label: string }[] = [];
  if (overview) {
    const end = xs[xs.length - 1];
    points.forEach((point, i) => {
      const x = xs[i];
      if (!i || x === end || (x - axis[axis.length - 1].x >= 64 && end - x >= 64)) {
        axis.push({ x, label: axisLabel(point.start, grouping) });
      }
    });
  } else {
    for (let d = addPeriods(window.end, grouping, -1); d >= window.start; d = addPeriods(d, grouping, -LABEL_EVERY[grouping])) {
      const x = xOf(d);
      if (x >= PAD.left + 22) axis.push({ x, label: axisLabel(d, grouping) });
    }
  }

  function pick(e: GestureResponderEvent) {
    if (!xs.length) return;
    const x = e.nativeEvent.locationX;
    let best = 0;
    for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i;
    if (best !== selected) onSelect(best);
  }

  const showDots = points.length <= 40;
  const sel = selected !== null && selected < points.length ? selected : null;

  return (
    <View
      testID="weight-chart"
      accessible={overview || undefined}
      accessibilityRole={overview ? 'image' : undefined}
      accessibilityLabel={overviewSummary}
      style={{ height }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      // Touch and drag to select a point; keep the touch while dragging sideways.
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={pick}
      onResponderMove={pick}
      onResponderTerminationRequest={() => overview}
      onResponderRelease={() => onSelect(null)}
      onResponderTerminate={() => onSelect(null)}>
      {width > 0 ? (
        <Svg width={width} height={height} pointerEvents="none">
          <Defs>
            <LinearGradient id="weight-fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={lineColor} stopOpacity={0.22} />
              <Stop offset="1" stopColor={lineColor} stopOpacity={0} />
            </LinearGradient>
          </Defs>

          {ticks.map((t) => (
            <React.Fragment key={t}>
              <Line x1={PAD.left} x2={PAD.left + plotW} y1={yOf(t)} y2={yOf(t)} stroke={gridColor} strokeWidth={1} />
              <SvgText x={width - 2} y={yOf(t) + 4} fontSize={overview ? 12 : 11} fontFamily="Switzer" fill={labelColor} textAnchor="end">
                {Number.isInteger(t) ? t : t.toFixed(1)}
              </SvgText>
            </React.Fragment>
          ))}
          {axis.map((a) => (
            <SvgText key={a.x} x={a.x} y={height - 6} fontSize={overview ? 12 : 11} fontFamily="Switzer" fill={labelColor} textAnchor="middle">
              {a.label}
            </SvgText>
          ))}

          {area ? <Path d={area} fill="url(#weight-fill)" /> : null}
          {line ? <Path d={line} stroke={lineColor} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" /> : null}
          {showDots || xs.length === 1
            ? xs.map((x, i) => <Circle key={i} cx={x} cy={ys[i]} r={3} fill={lineColor} stroke={dotRing} strokeWidth={1.5} />)
            : null}

          {sel !== null ? (
            <>
              <Line x1={xs[sel]} x2={xs[sel]} y1={PAD.top} y2={PAD.top + plotH} stroke={labelColor} strokeWidth={1} strokeDasharray="3 3" />
              <Circle cx={xs[sel]} cy={ys[sel]} r={6} fill={lineColor} stroke={dotRing} strokeWidth={2} />
            </>
          ) : null}
        </Svg>
      ) : null}
    </View>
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
