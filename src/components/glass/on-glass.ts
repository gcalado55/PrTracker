import * as React from 'react';

/**
 * True inside a <GlassCard>. Controls that normally have a solid fill
 * (outline and secondary buttons, inputs) read it and switch to a
 * translucent fill, so the glass shows through them too.
 */
const OnGlassContext = React.createContext(false);
export const OnGlassProvider = OnGlassContext.Provider;
export function useOnGlass() {
  return React.useContext(OnGlassContext);
}

/** The translucent fill controls use on glass (instead of bg-muted / bg-background / bg-secondary). */
export const ON_GLASS_FILL = 'bg-foreground/5 dark:bg-foreground/5 active:bg-foreground/10 dark:active:bg-foreground/10 shadow-none';
/** The border controls use on glass (instead of border-border / border-input). */
export const ON_GLASS_BORDER = 'border-foreground/10 dark:border-foreground/10';
