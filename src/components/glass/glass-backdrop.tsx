import { BlurTargetView } from 'expo-blur';
import { useFocusEffect } from 'expo-router';
import * as React from 'react';
import { Platform, View, type ViewProps } from 'react-native';

/**
 * Android can only blur content that sits inside a <BlurTargetView>, and the
 * blur must point at that view. Each screen wraps its content in
 * <GlassScreen>, which registers itself as the current backdrop while focused.
 * Floating glass (tab bar, headers) then blurs whatever screen is visible.
 * iOS and web blur whatever is behind them, so this is a no-op there.
 */
type TargetRef = React.RefObject<React.ComponentRef<typeof View> | null>;

const GlassBackdropContext = React.createContext<{
  target: TargetRef | null;
  setTarget: (ref: TargetRef | null) => void;
}>({ target: null, setTarget: () => {} });

export function GlassBackdropProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = React.useState<TargetRef | null>(null);
  const value = React.useMemo(() => ({ target, setTarget }), [target]);
  return <GlassBackdropContext.Provider value={value}>{children}</GlassBackdropContext.Provider>;
}

export function useGlassBackdrop() {
  return React.useContext(GlassBackdropContext).target;
}

/** Wrap each screen's content so floating glass can blur it on Android. */
export function GlassScreen({ children, ...props }: ViewProps) {
  const ref = React.useRef<React.ComponentRef<typeof View>>(null);
  const { setTarget } = React.useContext(GlassBackdropContext);

  useFocusEffect(
    React.useCallback(() => {
      setTarget(ref);
    }, [setTarget])
  );

  if (Platform.OS !== 'android') {
    return (
      <View style={{ flex: 1 }} {...props}>
        {children}
      </View>
    );
  }
  return (
    <BlurTargetView ref={ref} style={{ flex: 1 }} {...props}>
      {children}
    </BlurTargetView>
  );
}
