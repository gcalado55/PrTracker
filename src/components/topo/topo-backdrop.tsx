import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';

import { TopoWave } from './topo-wave';

type Props = {
  /** Route these lines sit behind, so `prepareBackdrop` can find them. */
  route?: string;
  visible?: boolean;
  /** Fade the lines out from the top third down, so dense data (set grid, charts) sits on a plain background. */
  fade?: boolean;
};

/** Topographic waves with an optional stationary fade. */
export function TopoBackdrop({ route, fade, visible = true }: Props) {
  // Read through class names, not useCSSVariable: Uniwind only ships a theme
  // variable that some className uses, and nothing else uses these tokens.
  const minor = useResolveClassNames('text-topo-minor').color;
  const major = useResolveClassNames('text-topo-major').color;
  const background = useResolveClassNames('bg-background').backgroundColor;

  const color = (value: unknown) => (typeof value === 'string' ? value : 'transparent');

  return (
    <View pointerEvents="none" style={styles.fill} testID="topo-backdrop">
      <TopoWave route={route} minor={color(minor)} major={color(major)} fade={fade} visible={visible} />
      {fade ? (
        <Svg style={styles.fill} width="100%" height="100%">
          <Defs>
            <LinearGradient id="topo-fade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.2" stopColor={color(background)} stopOpacity={0} />
              <Stop offset="0.5" stopColor={color(background)} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#topo-fade)" />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
});
