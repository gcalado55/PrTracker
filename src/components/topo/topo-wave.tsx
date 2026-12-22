import * as React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { makeMutable, useAnimatedProps, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { TOPO_HEIGHT, TOPO_WIDTH } from './topo-paths';
import { MAJOR_META, MAJOR_WAVE, MINOR_META, MINOR_WAVE } from './topo-wave-data';
import { visibleRuns, wavePath } from './wave-geometry';
import { useTopoMotion } from './use-topo-motion';

const AnimatedPath = Animated.createAnimatedComponent(Path);
// The slower wave completes in 12 seconds. The detail wave completes twice
// during that period, with both returning smoothly to their starting positions.
const CYCLE_MS = 12_000;
const UPDATE_MS = 1000 / 24;
// Visible screens share their position in the wave cycle when navigating.
const phase = makeMutable(0);

export function TopoWave({ minor, major, fade, visible }: {
  minor: string; major: string; fade?: boolean; visible: boolean;
}) {
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const moving = useTopoMotion(visible);
  const last = useSharedValue(-1);
  const pending = useSharedValue(0);
  const minorRuns = React.useMemo(() => visibleRuns(MINOR_WAVE, MINOR_META, size.width, size.height, !!fade), [size, fade]);
  const majorRuns = React.useMemo(() => visibleRuns(MAJOR_WAVE, MAJOR_META, size.width, size.height, !!fade), [size, fade]);
  const paths = useSharedValue({ minor: '', major: '' });
  React.useEffect(() => {
    const t = phase.get() * Math.PI * 2;
    const sin = Math.sin(t);
    const cos = Math.cos(t) - 1;
    const sin2 = Math.sin(2 * t);
    const cos2 = Math.cos(2 * t) - 1;
    paths.set({ minor: wavePath(minorRuns, sin, cos, sin2, cos2), major: wavePath(majorRuns, sin, cos, sin2, cos2) });
  }, [minorRuns, majorRuns, moving, paths]);
  const frame = useFrameCallback(info => {
    'worklet';
    if (last.value < 0) { last.value = info.timestamp; return; }
    const elapsed = info.timestamp - last.value;
    if (elapsed < UPDATE_MS) return;
    pending.value += elapsed;
    last.value = info.timestamp;
    const nextPhase = (phase.value + pending.value / CYCLE_MS) % 1;
    const t = nextPhase * Math.PI * 2;
    const sin = Math.sin(t);
    const cos = Math.cos(t) - 1;
    const sin2 = Math.sin(2 * t);
    const cos2 = Math.cos(2 * t) - 1;
    const minor = wavePath(minorRuns, sin, cos, sin2, cos2);
    const major = wavePath(majorRuns, sin, cos, sin2, cos2);
    if (minor !== paths.value.minor || major !== paths.value.major) {
      phase.set(nextPhase);
      pending.value = 0;
      paths.set({ minor, major });
    }
  }, false);
  React.useEffect(() => {
    last.set(-1);
    pending.set(0);
    frame.setActive(moving);
    return () => frame.setActive(false);
  }, [moving, frame, last, pending]);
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
