import * as React from 'react';
import type { ViewProps } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRubberCardMotion } from './rubber-card-motion';

/** Open content follows the shared page pull without adding a card surface. */
export function RubberSection({children,onLayout,style,...props}:ViewProps) {
  const motion=useRubberCardMotion(onLayout);
  return <Animated.View {...props} onLayout={motion.onLayout} style={[style,motion.style]}>{children}</Animated.View>;
}
