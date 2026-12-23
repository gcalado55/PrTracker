import * as React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { makeMutable, useAnimatedProps, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { advanceTopoClock, type TopoClock } from './topo-clock';
import { TOPO_HEIGHT, TOPO_WIDTH } from './topo-paths';
import { MAJOR_META, MAJOR_WAVE, MINOR_META, MINOR_WAVE } from './topo-wave-data';
import { visibleRuns, wavePath } from './wave-geometry';
import { useTopoMotion } from './use-topo-motion';

const AnimatedPath = Animated.createAnimatedComponent(Path);
// All visible backdrops share one clock, even during navigation transitions.
const clock = makeMutable<TopoClock>({ phase: 0, timestamp: -1 });
let activeBackdrops = 0;

export function TopoWave({ minor, major, fade, visible }: {
  minor: string; major: string; fade?: boolean; visible: boolean;
}) {
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const moving = useTopoMotion(visible);
  const renderedPhase = useSharedValue(-1);
  const minorRuns = React.useMemo(() => visibleRuns(MINOR_WAVE, MINOR_META, size.width, size.height, !!fade), [size, fade]);
  const majorRuns = React.useMemo(() => visibleRuns(MAJOR_WAVE, MAJOR_META, size.width, size.height, !!fade), [size, fade]);
  const paths = useSharedValue({ minor: '', major: '' });
  React.useEffect(() => {
    const t = clock.get().phase * Math.PI * 2;
    const sin = Math.sin(t);
    const cos = Math.cos(t) - 1;
    const sin2 = Math.sin(2 * t);
    const cos2 = Math.cos(2 * t) - 1;
    paths.set({ minor: wavePath(minorRuns, sin, cos, sin2, cos2), major: wavePath(majorRuns, sin, cos, sin2, cos2) });
  }, [minorRuns, majorRuns, moving, paths]);
  const frame = useFrameCallback(info => {
    'worklet';
    const current = clock.value;
    const next = advanceTopoClock(current, info.timestamp);
    if (next !== current) clock.value = next;
    const currentPhase = next.phase;
    if (renderedPhase.value === currentPhase) return;
    renderedPhase.value = currentPhase;
    const t = currentPhase * Math.PI * 2;
    const sin = Math.sin(t);
    const cos = Math.cos(t) - 1;
    const sin2 = Math.sin(2 * t);
    const cos2 = Math.cos(2 * t) - 1;
    const minor = wavePath(minorRuns, sin, cos, sin2, cos2);
    const major = wavePath(majorRuns, sin, cos, sin2, cos2);
    if (minor !== paths.value.minor || major !== paths.value.major) {
      paths.set({ minor, major });
    }
  }, false);
  React.useEffect(() => {
    frame.setActive(moving);
    if (!moving) return () => frame.setActive(false);
    activeBackdrops++;
    return () => {
      frame.setActive(false);
      activeBackdrops--;
      // Do not advance through time spent with every backdrop paused.
      if (activeBackdrops === 0) clock.set({ phase: clock.get().phase, timestamp: -1 });
    };
  }, [moving, frame]);
  const minorProps = useAnimatedProps(() => ({ d: paths.value.minor }));
  const majorProps = useAnimatedProps(() => ({ d: paths.value.major }));
  return (
    <View style={styles.fill} onLayout={e => setSize(e.nativeEvent.layout)}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${TOPO_WIDTH} ${TOPO_HEIGHT}`} preserveAspectRatio="xMidYMid slice">
        <AnimatedPath animatedProps={minorProps} stroke={minor} strokeWidth={1.1} fill="none" />
        <AnimatedPath animatedProps={majorProps} stroke={major} strokeWidth={1.6} fill="none" />
      </Svg>
    </View>
  );
}
const styles = StyleSheet.create({ fill: { position: 'absolute', top: -28, left: -28, right: -28, bottom: -28 } });
