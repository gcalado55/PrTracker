import * as React from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';

import { formatVolume, fromMl, toMl, type VolumeUnit } from '@/lib/volume';

import { axisLabel, barLabel } from './format';
import type { Bar, PeriodKind } from './water-model';

const HEIGHT = 240;
/** Top: room for the check above a bar that reaches the top. */
const PAD = { top: 20, right: 44, bottom: 24, left: 4 };
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;
const GRID_OPACITY = 0.14;
/** Opacity of the other bars while one is touched. */
const DIM = 0.35;
/** Today's bar, while it can still grow. */
const OUTLINE = 1.5;
const UNFINISHED_FILL = 0.25;
/** Steps between grid lines, in the user's unit: the first that gives at most 4 lines. */
const STEPS: Record<VolumeUnit, number[]> = { ml: [250, 500, 1000, 2000, 5000, 10000], fl_oz: [8, 16, 32, 64, 128, 256] };

type Props = {
  bars: Bar[];
  kind: PeriodKind;
  unit: VolumeUnit;
  /** Index of the touched bar, or null. */
  selected: number | null;
  onSelect: (index: number | null) => void;
};

/** A month whose only drinks are from today, which isn't over yet. */
export const TODAY_ONLY = 'average starts tomorrow';

/** What a bar says to screen readers, and the words the page shows for a touched bar. */
export function describeBar(bar: Bar, kind: PeriodKind, unit: VolumeUnit): string {
  if (bar.future) return `${barLabel(bar.start, kind)}: still to come`;
  if (bar.ml === null) return `${barLabel(bar.start, kind)}: ${bar.todayOnly ? TODAY_ONLY : 'nothing logged'}`;
  const amount = `${formatVolume(bar.ml, unit)}${kind === 'year' ? ' a day on average' : ''}`;
  return `${barLabel(bar.start, kind)}: ${amount}${bar.unfinished ? ' so far' : ''}${bar.reached ? ', goal reached' : ''}`;
}

/**
 * Bars from zero, with the goal as a dashed line that steps where the goal
 * changed. A bar at its goal has a check above it, so the result doesn't
 * depend on colour. Today is an outline until its goal is reached, because it
 * isn't over. Touch and drag to read one bar.
 */
export function WaterChart({ bars, kind, unit, selected, onSelect }: Props) {
  const [width, setWidth] = React.useState(0);
  const barColor = useResolveClassNames('text-chart-1').color as string | undefined;
  const gridColor = useResolveClassNames('text-foreground').color as string | undefined;
  const backgroundColor = useResolveClassNames('text-background').color as string | undefined;
  const labelColor = useResolveClassNames('text-muted-foreground').color as string | undefined;

  const plotW = Math.max(width - PAD.left - PAD.right, 1);
  const slot = plotW / bars.length;
  const barW = Math.min(slot * 0.62, 28);
  const baseline = PAD.top + PLOT_H;

  const highest = Math.max(...bars.map((bar) => Math.max(bar.ml ?? 0, bar.goalMl ?? 0)), toMl(STEPS[unit][0], unit));
  const step = STEPS[unit].find((s) => fromMl(highest, unit) / s <= 4) ?? STEPS[unit][STEPS[unit].length - 1];
  const top = highest * 1.05;
  const yOf = (ml: number) => PAD.top + (1 - ml / top) * PLOT_H;
  const ticks: number[] = [];
  for (let tick = step; toMl(tick, unit) <= top; tick += step) ticks.push(tick);

  // The goal line, a step per change, with a gap where there was no goal.
  let goalPath = '';
  let previous: number | null = null;
  bars.forEach((bar, i) => {
    if (bar.goalMl !== null) {
      const y = yOf(bar.goalMl);
      const x = PAD.left + i * slot;
      goalPath += previous === null ? `M${x} ${y}` : previous === bar.goalMl ? '' : `V${y}`;
      goalPath += `H${x + slot}`;
    }
    previous = bar.goalMl;
  });
  // "Goal" sits in the right margin with the numbers, clear of the bars; a number too close to it is left out.
  const lastGoal = bars.findLast((bar) => bar.goalMl !== null)?.goalMl ?? null;
  const goalLabelY = lastGoal === null ? null : yOf(lastGoal);

  // Bars rise from the baseline when the period changes, not when a drink is added.
  const rise = useSharedValue(0);
  const periodKey = `${kind}:${bars[0]?.start.getTime()}`;
  React.useEffect(() => {
    rise.set(0);
    rise.set(withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) }));
  }, [periodKey, rise]);
  const riseStyle = useAnimatedStyle(() => ({ height: PLOT_H * rise.get() }));

  function pick(x: number) {
    const index = Math.max(0, Math.min(bars.length - 1, Math.floor((x - PAD.left) / slot)));
    if (bars[index].future) return;
    if (index !== selected) onSelect(index);
  }

  // Starts before the page swipe (4 pt against 15), like the weight chart, so a sideways
  // drag here never changes page; dragging up or down still scrolls.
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
      <View testID="water-chart" style={{ height: HEIGHT }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <>
            <Svg width={width} height={HEIGHT} pointerEvents="none" style={StyleSheet.absoluteFill}>
              {ticks.map((tick) => (
                <React.Fragment key={tick}>
                  <Line x1={PAD.left} x2={PAD.left + plotW} y1={yOf(toMl(tick, unit))} y2={yOf(toMl(tick, unit))}
                    stroke={gridColor} strokeOpacity={GRID_OPACITY} strokeWidth={1} strokeDasharray="4 4" />
                  {goalLabelY !== null && Math.abs(goalLabelY - yOf(toMl(tick, unit))) < 13 ? null : (
                    <SvgText x={width - 2} y={yOf(toMl(tick, unit)) + 4} fontSize={11} fontFamily="Switzer" fill={labelColor} textAnchor="end">
                      {tick.toLocaleString()}
                    </SvgText>
                  )}
                </React.Fragment>
              ))}
              <Line x1={PAD.left} x2={PAD.left + plotW} y1={baseline} y2={baseline} stroke={gridColor} strokeOpacity={GRID_OPACITY * 1.5} strokeWidth={1} />
              {bars.map((bar, i) => {
                const label = axisLabel(bar.start, kind);
                return label === null ? null : (
                  <SvgText key={bar.start.getTime()} x={PAD.left + (i + 0.5) * slot} y={HEIGHT - 6} fontSize={11} fontFamily="Switzer" fill={labelColor} textAnchor="middle">
                    {label}
                  </SvgText>
                );
              })}
            </Svg>

            {/* The bars, uncovered from the baseline up. The SVG inside stays put while the view around it grows. */}
            <Animated.View pointerEvents="none" style={[styles.bars, riseStyle]}>
              <Svg width={width} height={PLOT_H} style={styles.barsInner}>
                {bars.map((bar, i) => {
                  if (!bar.ml) return null;
                  const h = Math.max((bar.ml / top) * PLOT_H, 2);
                  // The outline is drawn inside the bar's own size.
                  const line = bar.unfinished ? OUTLINE : 0;
                  const barH = Math.max(h - line, 0.5);
                  return (
                    <Rect key={bar.start.getTime()} x={PAD.left + (i + 0.5) * slot - barW / 2 + line / 2} y={PLOT_H - h + line / 2} width={barW - line} height={barH}
                      rx={Math.min(4, barW / 3, barH / 2)} fill={barColor} fillOpacity={bar.unfinished ? UNFINISHED_FILL : 1}
                      stroke={barColor} strokeWidth={line} opacity={selected === null || selected === i ? 1 : DIM} />
                  );
                })}
              </Svg>
            </Animated.View>

            <Svg width={width} height={HEIGHT} pointerEvents="none" style={StyleSheet.absoluteFill}>
              {/* An outline in the background colour keeps the line readable on top of the bars. */}
              {goalPath ? <Path d={goalPath} stroke={backgroundColor} strokeWidth={5} fill="none" /> : null}
              {goalPath ? <Path d={goalPath} stroke={gridColor} strokeWidth={1.5} strokeDasharray="6 4" fill="none" /> : null}
              {goalLabelY !== null ? (
                <SvgText x={width - 2} y={goalLabelY + 4} fontSize={11} fontFamily="Switzer" fontWeight="600" fill={gridColor} textAnchor="end">
                  Goal
                </SvgText>
              ) : null}
              {bars.map((bar, i) => {
                if (!bar.reached || bar.ml === null) return null;
                const s = Math.min(slot * 0.32, 5);
                const x = PAD.left + (i + 0.5) * slot;
                const y = yOf(bar.ml) - 5 - s;
                return (
                  <G key={bar.start.getTime()} opacity={selected === null || selected === i ? 1 : DIM}>
                    <Path d={`M${x - s} ${y} L${x - s * 0.25} ${y + s * 0.8} L${x + s} ${y - s * 0.8}`} stroke={gridColor} strokeWidth={1.75}
                      strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </G>
                );
              })}
            </Svg>

            {/* One element per bar, so screen readers get every value without dragging. */}
            {bars.map((bar, i) => (
              <View key={bar.start.getTime()} testID="water-bar" pointerEvents="none" accessible accessibilityRole="image"
                accessibilityLabel={describeBar(bar, kind, unit)}
                style={{ position: 'absolute', top: PAD.top, height: PLOT_H, left: PAD.left + i * slot, width: slot }} />
            ))}
          </>
        ) : null}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  bars: { position: 'absolute', left: 0, right: 0, bottom: PAD.bottom, overflow: 'hidden' },
  barsInner: { position: 'absolute', left: 0, bottom: 0 },
});
