import * as React from 'react';
import { View, type ViewProps } from 'react-native';
import { useResolveClassNames } from 'uniwind';

import { Card } from '@/components/ui/card';
import { TextClassContext } from '@/components/ui/text';

import { Glass } from './glass';
import { useInScreenGlassTarget } from './glass-backdrop';
import { OnGlassProvider } from './on-glass';

/** Same corner radius as <Card> (rounded-xl). */
const RADIUS = 12;

/**
 * The app's card: a <Card> made of clear glass (Apple's Liquid Glass on
 * iOS 26+, the frosted fallback elsewhere). Same layout as <Card>, so
 * CardHeader / CardContent go inside unchanged. Every card on a screen uses it.
 *
 * Inside it, outline / secondary buttons and inputs switch to a translucent
 * fill by themselves (see on-glass.ts). Give your own tiles `bg-foreground/5`
 * instead of `bg-muted`.
 *
 * On Android it blurs the layer behind the screen's content (background and
 * topo lines), never the screen it sits in (see glass-backdrop.tsx). Outside a
 * <Screen> there is nothing safe to blur, so it falls back to a solid <Card>.
 */
export function GlassCard({
  variant = 'clear',
  className,
  style,
  children,
  ...props
}: ViewProps & {
  /** Layout classes for the card's content, as on <Card> (e.g. 'gap-3'). */
  className?: string;
  /**
   * See <Glass>. 'clear' (default) is see-through; 'regular' is heavily frosted.
   * 'none': no glass, outline or shadow at all; the content sits straight on
   * the backdrop, with the same translucent controls. For a screen's main
   * summary (Progress → Body weight). The card's side padding is cancelled, so
   * the content lines up with the screen title.
   */
  variant?: 'regular' | 'clear' | 'none';
}) {
  const target = useInScreenGlassTarget();
  // The native glass view ignores className, so resolve it to a style here.
  const contentStyle = useResolveClassNames(className ?? '');
  if (variant === 'none') {
    return (
      <TextClassContext.Provider value="text-card-foreground">
        <OnGlassProvider value>
          {/* CardHeader / CardContent pad 24 px on the sides; pull them back to the screen's edge. */}
          <View style={[{ paddingVertical: 24, gap: 24, marginHorizontal: -24 }, contentStyle, style]} {...props}>
            {children}
          </View>
        </OnGlassProvider>
      </TextClassContext.Provider>
    );
  }
  if (!target) {
    return (
      <Card className={className} style={style} {...props}>
        {children}
      </Card>
    );
  }
  return (
    <TextClassContext.Provider value="text-card-foreground">
      <OnGlassProvider value>
        {/*
          Light mode: glass over a white page has almost no edge of its own, so a
          hairline outline and the same soft shadow as <Card> keep its shape.
          Dark glass already shows its edge, so neither is drawn there.
        */}
        <View className="rounded-xl shadow-sm shadow-black/5 dark:shadow-none" style={style}>
          <Glass radius={RADIUS} variant={variant} blurTarget={target} style={[{ paddingVertical: 24, gap: 24 }, contentStyle]} {...props}>
            {children}
          </Glass>
          <View pointerEvents="none" className="absolute inset-0 rounded-xl border border-foreground/10 dark:border-transparent" />
        </View>
      </OnGlassProvider>
    </TextClassContext.Provider>
  );
}
