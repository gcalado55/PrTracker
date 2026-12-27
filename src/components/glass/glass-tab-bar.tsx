import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { prepareBackdrop } from '@/components/topo/topo-wave';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

import { Glass } from './glass';

/** Route name -> icon. Routes not listed here are hidden from the bar. */
const TAB_ICONS: Record<string, IconName> = {
  index: 'today',
  plans: 'plans',
  exercises: 'exercises',
  water: 'water',
  progress: 'progress',
  profile: 'profile',
};

export const TAB_BAR_HEIGHT = 64;
/** Five labels share a fixed-height bar, so they grow only a little with the phone's text size. */
const LABEL_MAX_SCALE = 1.2;
/** With six tabs the longest labels only fit at their normal size on a small phone. */
const CROWDED_LABEL_MAX_SCALE = 1;

/**
 * Floating glass tab bar, identical on iOS and Android.
 * Idle tabs use bold outlines, the active tab uses Fill.
 */
export function GlassTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const crowded = state.routes.filter((route) => TAB_ICONS[route.name]).length > 5;

  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 items-center px-4"
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
      <Glass radius={TAB_BAR_HEIGHT / 2} interactive style={{ height: TAB_BAR_HEIGHT, width: '100%', maxWidth: 440 }}>
        <View className="flex-1 flex-row items-center px-2">
          {state.routes.map((route, index) => {
            const icon = TAB_ICONS[route.name];
            if (!icon) return null;
            const focused = state.index === index;
            const { options } = descriptors[route.key];
            const label = typeof options.title === 'string' ? options.title : route.name;

            const onPress = () => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                if (Platform.OS !== 'web') Haptics.selectionAsync();
                navigateToTab(route.key);
              }
            };

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                aria-selected={focused}
                accessibilityLabel={label}
                onPressIn={focused ? undefined : () => prepareBackdrop(route.name)}
                onPress={onPress}
                className="flex-1 items-center justify-center gap-0.5 py-2">
                <Icon name={icon} size={20} weight={focused ? 'fill' : 'bold'} color={focused ? 'foreground' : 'muted-foreground'} />
                <Text numberOfLines={1} maxFontSizeMultiplier={crowded ? CROWDED_LABEL_MAX_SCALE : LABEL_MAX_SCALE} className={cn('text-[11px]', focused ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground')}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Glass>
    </View>
  );
}
