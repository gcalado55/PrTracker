import * as React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing, SensorType, type SharedValue, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';

import { Icon } from '@/components/icon';
import { usePageActive } from '@/components/progress-paged-screen';
import { useBackdropVisibility } from '@/components/topo/use-backdrop-visibility';
import { useTopoMotion } from '@/components/topo/use-topo-motion';

import { limitSwing, middleHeight, surfaceTilt } from './water-tilt';

const WIDTH = 120;
const HEIGHT = 168;
/** A full glass stops here, just under the rim, so there's room for the water to move. */
const FULL = HEIGHT - 10;
const WAVE = 8;
/** The water's drawing is larger than the glass, so its edges stay outside when it turns. */
const WATER_WIDTH = WIDTH * 4;
const WATER_HEIGHT = 260;

/** The surface, a gentle wave with one crest per glass width, and the water under it. */
const WATER = `M0 ${WAVE / 2} Q${WIDTH / 4} 0 ${WIDTH / 2} ${WAVE / 2} ${
  Array.from({ length: 7 }, (_, i) => `T${(WIDTH / 2) * (i + 2)} ${WAVE / 2}`).join(' ')
} V${WATER_HEIGHT} H0 Z`;

/**
 * A glass that fills from the bottom as the day's goal gets closer. On a phone
 * the surface stays level when you tilt it, with a light slosh. The water is a
 * still drawing that moves and turns as a whole: an animated clip path inside
 * an SVG isn't redrawn on Android. withTiming jumps to the end with Reduce
 * Motion on. Decorative: the numbers beside it say the same to screen readers.
 */
export function WaterVisual({ fill }: { /** 0 to 1; null without a goal. */ fill: number | null }) {
  const color = useResolveClassNames('text-primary').color as string | undefined;
  const level = useSharedValue(0);
  const tilt = useSharedValue(0);
  const target = fill ?? 0;
  React.useEffect(() => {
    level.set(withTiming(target, { duration: 500, easing: Easing.out(Easing.cubic) }));
  }, [level, target]);

  // The same rule as the moving background: off with Reduce Motion, Battery Saver, or when it can't be seen.
  const visible = useBackdropVisibility('water');
  const page = usePageActive();
  const moving = useTopoMotion(visible && page && target > 0) && Platform.OS !== 'web';

  const water = useAnimatedStyle(() => {
    const height = level.get() * FULL;
    const angle = limitSwing(tilt.get());
    // An empty glass hides the wave's crest too.
    const hidden = Math.max(0, WAVE - height);
    return {
      transform: [
        { translateY: HEIGHT - middleHeight(height, angle, WIDTH, HEIGHT) - WAVE / 2 + hidden },
        { rotate: `${angle}rad` },
      ],
    };
  });

  return (
    <View
      testID="water-visual"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="border-foreground/25 bg-foreground/5 overflow-hidden border-2"
      style={styles.glass}>
      {moving ? <TiltSensor tilt={tilt} /> : null}
      <Animated.View testID="water-level" style={[styles.water, water]}>
        <Svg width={WATER_WIDTH} height={WATER_HEIGHT}>
          <Path d={WATER} fill={color} />
        </Svg>
      </Animated.View>
      {/* Quarter marks. */}
      {[0.25, 0.5, 0.75].map((mark) => (
        <View key={mark} className="bg-foreground/25 absolute left-0 h-0.5 w-3" style={{ bottom: mark * FULL }} />
      ))}
      {fill === null ? (
        <View style={StyleSheet.absoluteFill} className="items-center justify-center">
          <Icon name="water" size={36} color="muted-foreground" />
        </View>
      ) : null}
    </View>
  );
}

/** Loose enough to swing past level once or twice before it settles. */
const SLOSH = { mass: 1, stiffness: 90, damping: 8 };
/** Smaller changes are the sensor's noise: about a third of a degree. */
const NOISE = 0.006;

/** Mounted only while the water may move, because the sensor runs for as long as this is. */
function TiltSensor({ tilt }: { tilt: SharedValue<number> }) {
  const { sensor } = useAnimatedSensor(SensorType.GRAVITY, { interval: 16 });
  const goal = useSharedValue(0);
  useAnimatedReaction(
    () => { const { x, y } = sensor.get(); return surfaceTilt(x, y); },
    (next) => {
      if (Math.abs(next - goal.get()) < NOISE) return;
      goal.set(next);
      tilt.set(withSpring(next, SLOSH));
    },
  );
  React.useEffect(() => () => { tilt.set(withSpring(0, SLOSH)); }, [tilt]);
  return null;
}

const styles = StyleSheet.create({
  glass: {
    width: WIDTH + 4, height: HEIGHT + 4,
    borderTopLeftRadius: 10, borderTopRightRadius: 10, borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
  },
  // Turns around the middle of the surface.
  water: {
    position: 'absolute', top: 0, left: (WIDTH - WATER_WIDTH) / 2, width: WATER_WIDTH, height: WATER_HEIGHT,
    transformOrigin: ['50%', WAVE / 2, 0],
  },
});
