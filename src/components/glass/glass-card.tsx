import * as React from 'react';
import { View, type ViewProps } from 'react-native';

import { Card } from '@/components/ui/card';
import { TextClassContext } from '@/components/ui/text';

import { Glass } from './glass';
import { useInScreenGlassTarget } from './glass-backdrop';

/** Same corner radius as <Card> (rounded-xl). */
const RADIUS = 12;

/**
 * A <Card> made of glass: Apple's Liquid Glass on iOS 26+, the frosted
 * fallback elsewhere. Same layout as <Card>, so CardHeader / CardContent go
 * inside unchanged.
 *
 * On Android it blurs the layer behind the screen's content (background and
 * topo lines), never the screen it sits in (see glass-backdrop.tsx). Outside a
 * <Screen> there is nothing safe to blur, so it falls back to a solid <Card>.
 */
export function GlassCard({
  variant = 'regular',
  style,
  children,
  ...props
}: ViewProps & {
  /** See <Glass>. With 'clear', give inner tiles and inputs translucent fills (see the style guide). */
  variant?: 'regular' | 'clear';
}) {
  const target = useInScreenGlassTarget();
  if (!target) {
    return (
      <Card style={style} {...props}>
        {children}
      </Card>
    );
  }
  return (
    <TextClassContext.Provider value="text-card-foreground">
      {/*
        Light mode: glass over a white page has almost no edge of its own, so a
        hairline outline and the same soft shadow as <Card> keep its shape.
        Dark glass already shows its edge, so neither is drawn there.
      */}
      <View className="rounded-xl shadow-sm shadow-black/5 dark:shadow-none" style={style}>
        <Glass radius={RADIUS} variant={variant} blurTarget={target} style={{ paddingVertical: 24, gap: 24 }} {...props}>
          {children}
        </Glass>
        <View pointerEvents="none" className="absolute inset-0 rounded-xl border border-foreground/10 dark:border-transparent" />
      </View>
    </TextClassContext.Provider>
  );
}
