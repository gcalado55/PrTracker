import * as React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';

import { VISUAL_HEIGHT } from '@/components/goal-summary';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import type { WeightUnit } from '@/lib/units';

import { type Dial, MAX_ANGLE as END, weightDial } from './log-insights';
import type { Goal } from './use-goal-weight';

/** The dial is drawn on this size, then grows with the scale's width. */
const WIDTH = 140;
const HEIGHT = 148;
const BORDER = 2;
/** The middle of the dial, where the needle turns. */
const X = WIDTH / 2;
const Y = 96;
const ARC = 52;
const ARC_WIDTH = 8;
const NEEDLE = 34;

/** The point `radius` from the middle, at `angle` degrees from straight up. */
function point(angle: number, radius: number): string {
  const radians = ((angle - 90) * Math.PI) / 180;
  return `${(X + radius * Math.cos(radians)).toFixed(2)} ${(Y + radius * Math.sin(radians)).toFixed(2)}`;
}

function arc(from: number, to: number): string {
  return `M${point(from, ARC)} A${ARC} ${ARC} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${point(to, ARC)}`;
}

const VIEW_BOX = `0 0 ${WIDTH} ${HEIGHT}`;
const TRACK = arc(-END, END);
/** Ten steps on each side of the goal. */
const TICKS = Array.from({ length: 21 }, (_, i) => -END + i * 12)
  .map((angle) => `M${point(angle, 42.5)} L${point(angle, angle % 60 === 0 ? 36 : 39)}`).join(' ');
const GOAL_MARK = `M${X} ${Y - ARC - 10} V${Y - ARC + 9}`;
/** From an end of the dial to the goal. */
const LENGTH = (END * Math.PI * ARC) / 180;

/** One small overshoot, settled within a second. Jumps to the end with Reduce Motion on. */
const SWING = { mass: 1, stiffness: 90, damping: 12 };

/**
 * A bathroom scale with the goal weight in the middle: lighter weights to the left, heavier
 * to the right, so losing comes from the right and gaining from the left. The needle shows
 * how far the last weigh-in is from the goal, whichever day that was. The lime arc runs from
 * the end of the dial to the needle, and is full at the goal. Decorative: the numbers beside
 * it say the same to screen readers.
 */
export function WeightScale({ width, goal, kg, unit, reached }: { width: number; goal: Goal | null; kg: number | null; unit: WeightUnit; reached: boolean }) {
  const ink = useResolveClassNames('text-foreground').color as string | undefined;
  const size = Math.min((width - BORDER * 2) / WIDTH, (VISUAL_HEIGHT - BORDER * 2) / HEIGHT);
  const styles = stylesFor(size);
  const dial = goal && kg !== null ? weightDial(goal, kg, unit) : null;
  return (
    <View
      testID="weight-scale"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="border-foreground/25 bg-foreground/5 items-center justify-center"
      style={{ width, height: VISUAL_HEIGHT, borderWidth: BORDER, borderRadius: 26 }}>
      <View style={styles.drawing}>
        <Svg viewBox={VIEW_BOX} style={StyleSheet.absoluteFill}>
          <Path d={TRACK} stroke={ink} strokeOpacity={0.12} strokeWidth={ARC_WIDTH} strokeLinecap="round" fill="none" />
          <Path d={TICKS} stroke={ink} strokeOpacity={0.25} strokeWidth={1.5} strokeLinecap="round" fill="none" />
        </Svg>
        {dial ? (
          // A goal in the other direction fills from the other end, so it starts again.
          <Pointer key={dial.side} dial={dial} reached={reached} styles={styles} />
        ) : (
          <View style={styles.dial} className="items-center justify-center">
            <Icon name="weight" size={36} color="muted-foreground" />
          </View>
        )}
      </View>
    </View>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

function Pointer({ dial: { angle, side, goal }, reached, styles }: { dial: Dial; reached: boolean; styles: ReturnType<typeof stylesFor> }) {
  const lime = useResolveClassNames('text-primary').color as string | undefined;
  // Lime is too pale for a thin line on a light scale.
  const green = useResolveClassNames('text-primary-text').color as string | undefined;
  const turn = useSharedValue(END * side);
  React.useEffect(() => { turn.set(withSpring(angle, SWING)); }, [turn, angle]);

  // Up to the needle, but never past the goal at the top.
  const done = useAnimatedProps(() => {
    const share = Math.min(Math.max(1 - turn.get() / (END * side), 0), 1);
    // A round line with no length still draws a dot.
    return { strokeDashoffset: LENGTH * (1 - share), strokeOpacity: share > 0.005 ? 1 : 0 };
  });
  const needle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));

  return (
    <>
      <Svg viewBox={VIEW_BOX} style={StyleSheet.absoluteFill}>
        <AnimatedPath animatedProps={done} d={arc(END * side, 0)} stroke={lime} strokeWidth={ARC_WIDTH} strokeLinecap="round" strokeDasharray={[LENGTH, LENGTH * 2]} fill="none" />
        <Path d={GOAL_MARK} stroke={green} strokeWidth={5} strokeLinecap="round" fill="none" />
      </Svg>
      {/* Part of the drawing, so it doesn't grow with the text size. */}
      <Text testID="weight-scale-goal" allowFontScaling={false} numberOfLines={1} className="text-primary-text text-center text-xs font-bold" style={styles.goal}>{goal}</Text>
      {/* The needle is a view that turns around the dial's middle: cheaper than redrawing the picture. */}
      <Animated.View testID="weight-needle" style={[styles.dial, needle]}>
        <View className="bg-foreground" style={styles.needle} />
      </Animated.View>
      <View className={reached ? 'bg-primary' : 'bg-foreground'} style={styles.hub} />
    </>
  );
}

const HUB = 16;

/** The parts that are views, over a drawing `size` times its own size. */
function stylesFor(size: number) {
  const circle = (radius: number) => ({
    position: 'absolute', left: (X - radius) * size, top: (Y - radius) * size, width: radius * 2 * size, height: radius * 2 * size,
  }) as const;
  return {
    drawing: { width: WIDTH * size, height: HEIGHT * size },
    dial: circle(ARC),
    needle: { position: 'absolute', left: (ARC - 2) * size, top: (ARC - NEEDLE) * size, width: 4 * size, height: NEEDLE * size, borderRadius: 2 * size },
    // Radius as a number: `rounded-full` draws a square on Android.
    hub: { ...circle(HUB / 2), borderRadius: (HUB / 2) * size },
    // Stands on the goal's line.
    goal: { position: 'absolute', left: 0, right: 0, bottom: (HEIGHT - (Y - ARC - 14)) * size },
  } as const;
}
