import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as React from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { useCSSVariable, useUniwind } from 'uniwind';

import { type GlassTargetRef, useGlassBackdrop } from './glass-backdrop';

export type GlassProps = ViewProps & {
  /** Corner radius; glass needs it on the view itself to clip the effect. */
  radius?: number;
  /** Draw the bright outline on fallback glass. */
  showEdge?: boolean;
  /** iOS 26: makes the glass react to touches (press highlight). */
  interactive?: boolean;
  /** Force the fallback, e.g. to compare both looks side by side in the Design Lab. */
  forceFallback?: boolean;
  /**
   * 'regular' (default): heavily frosted, readable over anything.
   * 'clear': far more see-through, for content over a calm background with
   * bold content on top. Apple offers only these two; there is no opacity value.
   */
  variant?: 'regular' | 'clear';
  /**
   * Android only: the <GlassTarget> to blur. Defaults to the focused screen
   * (right for floating glass like the tab bar). Glass inside a screen must
   * pass a sibling target: never one it sits inside (see glass-backdrop.tsx).
   */
  blurTarget?: GlassTargetRef;
};

const LIQUID_GLASS = isLiquidGlassAvailable();

/**
 * The one glass surface used across PrTracker.
 * - iOS 26+: Apple's real Liquid Glass (expo-glass-effect).
 * - Android, iOS < 26, web: frosted blur + theme tint + bright hairline edge,
 *   tuned to look as close as possible to Liquid Glass.
 */
export function Glass({
  radius = 24,
  showEdge = true,
  interactive,
  forceFallback,
  variant = 'regular',
  blurTarget,
  style,
  children,
  ...props
}: GlassProps) {
  const { theme } = useUniwind();
  const screenBackdrop = useGlassBackdrop();
  const backdrop = blurTarget ?? screenBackdrop;
  const tint = useCSSVariable('--color-glass-tint');
  const clearTint = useCSSVariable('--color-glass-clear-tint');
  const edge = useCSSVariable('--color-glass-edge');
  const isDark = theme === 'dark';
  const clear = variant === 'clear';
  // Clear glass on Android: hardly any blur and its own tint, so the lines stay
  // as visible as through Liquid Glass. In dark mode that also has a thin edge.
  const androidClear = clear && Platform.OS === 'android';
  const outlined = showEdge || (androidClear && isDark);

  if (LIQUID_GLASS && !forceFallback) {
    return (
      <GlassView
        glassEffectStyle={variant}
        isInteractive={interactive}
        colorScheme={isDark ? 'dark' : 'light'}
        style={[{ borderRadius: radius, overflow: 'hidden' }, style]}
        {...props}>
        {children}
      </GlassView>
    );
  }

  // Web can composite the backdrop filter outside the parent's rounded clip.
  const surfaceFill = Platform.OS === 'web'
    ? [StyleSheet.absoluteFill, { borderRadius: radius }]
    : StyleSheet.absoluteFill;

  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }, style]} {...props}>
      <BlurView
        style={surfaceFill}
        // 'clear' blurs much less, so the background stays recognisable.
        intensity={androidClear ? 5 : (Platform.OS === 'android' ? 60 : 40) * (clear ? 0.35 : 1)}
        // Android draws the thin light material as mid grey; the chrome one is white, like Liquid Glass.
        tint={isDark ? 'systemThinMaterialDark' : Platform.OS === 'android' ? 'systemChromeMaterialLight' : 'systemThinMaterialLight'}
        // Android blurs only a <GlassTarget>; until one is known (first
        // render), use the plain tint so the real blur isn't disabled.
        blurMethod={backdrop ? 'dimezisBlurViewSdk31Plus' : 'none'}
        blurTarget={backdrop ?? undefined}
      />
      {/* Theme tint, much lighter for 'clear'. */}
      <View
        pointerEvents="none"
        style={[
          surfaceFill,
          androidClear
            ? { backgroundColor: typeof clearTint === 'string' ? clearTint : undefined }
            : { backgroundColor: typeof tint === 'string' ? tint : undefined, opacity: clear ? 0.35 : 1 },
        ]}
      />
      {outlined && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: radius,
              borderWidth: StyleSheet.hairlineWidth * 2,
              borderColor: typeof edge === 'string' ? edge : undefined,
            },
          ]}
        />
      )}
      {children}
    </View>
  );
}
