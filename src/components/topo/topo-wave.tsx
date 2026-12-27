import * as React from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { makeMutable, useAnimatedProps, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnUI } from 'react-native-worklets';
import { advanceTopoClock, ANDROID_UPDATE_MS, type TopoClock, UPDATE_MS } from './topo-clock';
import { TOPO_HEIGHT, TOPO_WIDTH } from './topo-paths';
import { MAJOR_META, MAJOR_WAVE, MINOR_META, MINOR_WAVE } from './topo-wave-data';
import { type Command, visibleRuns, wavePath } from './wave-geometry';
import { useTopoMotion } from './use-topo-motion';

const AnimatedPath = Animated.createAnimatedComponent(Path);
// All visible backdrops share one clock, even during navigation transitions.
const clock = makeMutable<TopoClock>({ phase: 0, timestamp: -1 });
let activeBackdrops = 0;
const CLOCK_UPDATE_MS = Platform.OS === 'android' ? ANDROID_UPDATE_MS : UPDATE_MS;
/** How far the drawing extends past each screen edge, so bending lines never show their ends. */
const BLEED = 28;

const catchUps = new Map<string, () => void>();
/**
 * Bring a hidden route's lines up to date before it is shown. Call it on
 * press-in: hidden backdrops don't draw, and a refresh that starts with the
 * navigation itself lands a frame late, so the old shape flashes and snaps.
 */
export function prepareBackdrop(route: string) {
  catchUps.get(route)?.();
}

function pathsAt(phase: number, minorRuns: Command[], majorRuns: Command[]) {
  'worklet';
  const t = phase * Math.PI * 2;
  const sin = Math.sin(t);
  const cos = Math.cos(t) - 1;
  const sin2 = Math.sin(2 * t);
  const cos2 = Math.cos(2 * t) - 1;
  return { minor: wavePath(minorRuns, sin, cos, sin2, cos2), major: wavePath(majorRuns, sin, cos, sin2, cos2) };
}

export function TopoWave({ route, minor, major, fade, visible }: {
  route?: string; minor: string; major: string; fade?: boolean; visible: boolean;
}) {
  const screen = useWindowDimensions();
  // Start from the screen size, so the first frame already has its lines instead of waiting for layout.
  const [size, setSize] = React.useState({ width: screen.width + BLEED * 2, height: screen.height + BLEED * 2 });
  const moving = useTopoMotion(visible);
  const renderedPhase = useSharedValue(-1);
  const minorRuns = React.useMemo(() => visibleRuns(MINOR_WAVE, MINOR_META, size.width, size.height, !!fade), [size, fade]);
  const majorRuns = React.useMemo(() => visibleRuns(MAJOR_WAVE, MAJOR_META, size.width, size.height, !!fade), [size, fade]);
  const [firstPaths] = React.useState(() => pathsAt(clock.get().phase, minorRuns, majorRuns));
  const paths = useSharedValue(firstPaths);
  React.useEffect(() => {
    const catchUp = () => {
      scheduleOnUI(() => {
        'worklet';
        paths.set(pathsAt(clock.get().phase, minorRuns, majorRuns));
      });
    };
    // Also covers a resize, and routes opened without prepareBackdrop.
    if (visible) catchUp();
    if (!route) return;
    catchUps.set(route, catchUp);
    return () => {
      if (catchUps.get(route) === catchUp) catchUps.delete(route);
    };
  }, [route, minorRuns, majorRuns, visible, paths]);
  const frame = useFrameCallback(info => {
    'worklet';
    const current = clock.value;
    const next = advanceTopoClock(current, info.timestamp, CLOCK_UPDATE_MS);
    if (next !== current) clock.value = next;
    const currentPhase = next.phase;
    if (renderedPhase.value === currentPhase) return;
    renderedPhase.value = currentPhase;
    const drawn = pathsAt(currentPhase, minorRuns, majorRuns);
    if (drawn.minor !== paths.value.minor || drawn.major !== paths.value.major) {
      paths.set(drawn);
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
    <View style={styles.fill} onLayout={e => {
      const { width, height } = e.nativeEvent.layout;
      setSize(now => (Math.abs(now.width - width) < 1 && Math.abs(now.height - height) < 1 ? now : { width, height }));
    }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${TOPO_WIDTH} ${TOPO_HEIGHT}`} preserveAspectRatio="xMidYMid slice">
        <AnimatedPath animatedProps={minorProps} stroke={minor} strokeWidth={1.1} fill="none" />
        <AnimatedPath animatedProps={majorProps} stroke={major} strokeWidth={1.6} fill="none" />
      </Svg>
    </View>
  );
}
const styles = StyleSheet.create({ fill: { position: 'absolute', top: -BLEED, left: -BLEED, right: -BLEED, bottom: -BLEED } });
