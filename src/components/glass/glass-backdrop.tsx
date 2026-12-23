import { BlurTargetView } from 'expo-blur';
import { useFocusEffect } from 'expo-router';
import * as React from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { useResolveClassNames } from 'uniwind';

/**
 * Android can only blur content that sits inside a <BlurTargetView>, and the
 * blur must point at that view. Each screen wraps its content in
 * <GlassScreen>, which registers itself as the current backdrop while focused.
 * Floating glass (tab bar, headers) then blurs whatever screen is visible.
 * iOS and web blur whatever is behind them, so this is a no-op there.
 *
 * RULE: a <Glass> must never be INSIDE the target it blurs. Android would draw
 * the blur into itself recursively and crash the renderer (stack overflow).
 * The tab bar is safe because it is a sibling of the screens, not a child.
 * Glass that lives inside a screen needs its own <GlassTarget> sibling and
 * passes it via the `blurTarget` prop (see the Design Lab's glass samples).
 */
export type GlassTargetElement = React.ComponentRef<typeof View>;
export type GlassTargetRef = React.RefObject<GlassTargetElement | null>;

const GlassBackdropContext = React.createContext<{
  target: GlassTargetRef | null;
  setTarget: (ref: GlassTargetRef | null) => void;
}>({ target: null, setTarget: () => {} });

export function GlassBackdropProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = React.useState<GlassTargetRef | null>(null);
  const value = React.useMemo(() => ({ target, setTarget }), [target]);
  return <GlassBackdropContext.Provider value={value}>{children}</GlassBackdropContext.Provider>;
}

export function useGlassBackdrop() {
  return React.useContext(GlassBackdropContext).target;
}

/**
 * Glass that sits INSIDE a screen (e.g. a glass card) can't blur the screen
 * itself (see RULE above). <Screen> gives it the layer behind the content
 * instead: the background and topo lines, a sibling of the scroll view.
 * Null outside a <Screen>.
 */
const InScreenGlassTargetContext = React.createContext<GlassTargetRef | null>(null);
export const InScreenGlassTargetProvider = InScreenGlassTargetContext.Provider;
export function useInScreenGlassTarget() {
  return React.useContext(InScreenGlassTargetContext);
}

/** A view that glass can blur on Android (a plain View elsewhere). */
export function GlassTarget({
  ref,
  className,
  style,
  children,
  ...props
}: ViewProps & { ref?: React.Ref<GlassTargetElement>; className?: string }) {
  // BlurTargetView is a native Expo view that ignores `className`, so resolve
  // the Tailwind classes to a style here (otherwise e.g. bg-background is lost).
  const classStyle = useResolveClassNames(className ?? '');
  if (Platform.OS !== 'android') {
    return (
      <View ref={ref} className={className} style={style} {...props}>
        {children}
      </View>
    );
  }
  // The blur only captures what is drawn INSIDE the target, never the target's
  // own background; the gaps are filled with the window colour (white). So the
  // background colour is drawn again as the first layer inside, or glass would
  // blur white (a pale grey slab in dark mode).
  const { backgroundColor, ...rest } = StyleSheet.flatten([classStyle, style]) ?? {};
  return (
    <BlurTargetView ref={ref} style={rest} {...props}>
      {backgroundColor != null ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor }]} />
      ) : null}
      {children}
    </BlurTargetView>
  );
}

/** Wrap each tab screen's content so the floating tab bar can blur it on Android. */
export function GlassScreen({ children, style, ...props }: ViewProps) {
  const ref = React.useRef<GlassTargetElement>(null);
  const { setTarget } = React.useContext(GlassBackdropContext);

  useFocusEffect(
    React.useCallback(() => {
      setTarget(ref);
    }, [setTarget])
  );

  return (
    <GlassTarget ref={ref} style={[{ flex: 1 }, style]} {...props}>
      {children}
    </GlassTarget>
  );
}
