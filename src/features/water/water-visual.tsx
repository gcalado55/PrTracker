import * as React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';

import { Icon } from '@/components/icon';

const WIDTH = 120;
const HEIGHT = 168;
const WAVE = 8;

/**
 * A glass that fills from the bottom as the day's goal gets closer. The water
 * is a plain view that changes height: an animated clip path inside an SVG
 * isn't redrawn on Android. withTiming jumps to the end with Reduce Motion on.
 * Decorative: the numbers beside it say the same to screen readers.
 */
export function WaterVisual({ fill }: { /** 0 to 1; null without a goal. */ fill: number | null }) {
  const color = useResolveClassNames('text-primary').color as string | undefined;
  const level = useSharedValue(0);
  const target = fill ?? 0;
  React.useEffect(() => {
    level.set(withTiming(target, { duration: 500, easing: Easing.out(Easing.cubic) }));
  }, [level, target]);
  const water = useAnimatedStyle(() => ({ height: level.get() * HEIGHT }));

  return (
    <View
      testID="water-visual"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="border-foreground/25 bg-foreground/5 overflow-hidden border-2"
      style={styles.glass}>
      <Animated.View testID="water-level" style={[styles.water, water]}>
        {/* The surface: a gentle wave, flat once the glass is full. */}
        {target < 1 ? (
          <Svg width={WIDTH} height={WAVE} style={styles.surface}>
            <Path d={`M0 ${WAVE / 2} Q${WIDTH / 4} 0 ${WIDTH / 2} ${WAVE / 2} T${WIDTH} ${WAVE / 2} V${WAVE} H0 Z`} fill={color} />
          </Svg>
        ) : null}
        <View className="bg-primary flex-1" style={target < 1 ? { marginTop: WAVE - 0.5 } : undefined} />
      </Animated.View>
      {/* Quarter marks. */}
      {[0.25, 0.5, 0.75].map((mark) => (
        <View key={mark} className="bg-foreground/25 absolute left-0 h-0.5 w-3" style={{ bottom: mark * HEIGHT }} />
      ))}
      {fill === null ? (
        <View style={StyleSheet.absoluteFill} className="items-center justify-center">
          <Icon name="water" size={36} color="muted-foreground" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  glass: {
    width: WIDTH + 4, height: HEIGHT + 4,
    borderTopLeftRadius: 10, borderTopRightRadius: 10, borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
  },
  water: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  surface: { position: 'absolute', top: 0, left: 0 },
});
