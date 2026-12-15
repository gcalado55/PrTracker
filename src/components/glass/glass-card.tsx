import * as React from 'react';
import { type ViewProps } from 'react-native';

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
export function GlassCard({ style, children, ...props }: ViewProps) {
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
      <Glass radius={RADIUS} blurTarget={target} style={[{ paddingVertical: 24, gap: 24 }, style]} {...props}>
        {children}
      </Glass>
    </TextClassContext.Provider>
  );
}
