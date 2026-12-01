import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as React from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { useCSSVariable, useUniwind } from 'uniwind';

import { useGlassBackdrop } from './glass-backdrop';

export type GlassProps = ViewProps & {
  /** Corner radius; glass needs it on the view itself to clip the effect. */
  radius?: number;
  /** iOS 26: makes the glass react to touches (press highlight). */
  interactive?: boolean;
  /** Force the fallback, e.g. to compare both looks side by side in the Design Lab. */
  forceFallback?: boolean;
};

const LIQUID_GLASS = isLiquidGlassAvailable();

/**
 * The one glass surface used across PrTracker.
 * - iOS 26+: Apple's real Liquid Glass (expo-glass-effect).
 * - Android, iOS < 26, web: frosted blur + theme tint + bright hairline edge,
 *   tuned to look as close as possible to Liquid Glass.
 */
export function Glass({ radius = 24, interactive, forceFallback, style, children, ...props }: GlassProps) {
  const { theme } = useUniwind();
  const backdrop = useGlassBackdrop();
  const tint = useCSSVariable('--color-glass-tint');
  const edge = useCSSVariable('--color-glass-edge');
  const isDark = theme === 'dark';

  if (LIQUID_GLASS && !forceFallback) {
    return (
      <GlassView
        isInteractive={interactive}
        colorScheme={isDark ? 'dark' : 'light'}
        style={[{ borderRadius: radius, overflow: 'hidden' }, style]}
        {...props}>
        {children}
      </GlassView>
    );
  }

  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }, style]} {...props}>
      <BlurView
        style={StyleSheet.absoluteFill}
        intensity={Platform.OS === 'android' ? 60 : 40}
        tint={isDark ? 'systemThinMaterialDark' : 'systemThinMaterialLight'}
        blurMethod="dimezisBlurViewSdk31Plus"
        blurTarget={backdrop ?? undefined}
      />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            backgroundColor: typeof tint === 'string' ? tint : undefined,
            borderWidth: StyleSheet.hairlineWidth * 2,
            borderColor: typeof edge === 'string' ? edge : undefined,
          },
        ]}
      />
      {children}
    </View>
  );
}
