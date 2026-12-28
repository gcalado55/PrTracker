import * as React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/icon';
import { RubberCardMotion, useRubberCardMotion } from '@/components/rubber-card-motion';
import { Text } from '@/components/ui/text';

/** An open section, aligned with the screen title and responsive to the shared page pull. Without a title, its content brings its own heading. */
export function TodaySection({ title, icon, detail, children }: {
  title?: string;
  icon?: IconName;
  detail?: string;
  children: React.ReactNode;
}) {
  const motion = useRubberCardMotion();
  return <Animated.View onLayout={motion.onLayout} style={motion.style} className="gap-3 py-2">
    {title ? <View className="flex-row flex-wrap items-center justify-between gap-x-2">
      <View className="shrink flex-row items-center gap-2">
        {icon ? <Icon name={icon} size={20} color="muted-foreground" /> : null}
        <Text role="heading" aria-level={2} className="shrink text-base font-semibold">{title}</Text>
      </View>
      {detail ? <Text className="text-xs text-muted-foreground">{detail}</Text> : null}
    </View> : null}
    {/* The section moves as one. A card adding its own tilt inside it would turn its glass into a solid dark block on iOS. */}
    <RubberCardMotion.Provider value={null}>{children}</RubberCardMotion.Provider>
  </Animated.View>;
}
