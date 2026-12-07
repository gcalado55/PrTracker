import * as React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassScreen } from '@/components/glass/glass-backdrop';
import { TAB_BAR_HEIGHT } from '@/components/glass/glass-tab-bar';
import { Text } from '@/components/ui/text';

type ScreenProps = {
  title: string;
  subtitle?: string;
  /** Element shown on the right of the title row (e.g. an add button). */
  action?: React.ReactNode;
  children?: React.ReactNode;
};

/**
 * Standard tab screen: large title header (same on iOS and Android),
 * scrollable content, and bottom padding so nothing hides under the
 * floating glass tab bar.
 */
export function Screen({ title, subtitle, action, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <GlassScreen className="bg-background">
      <ScrollView
        // Taps on buttons work while the keyboard is open (e.g. "Log" right after typing a weight);
        // tapping empty space still closes the keyboard.
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 32,
          paddingHorizontal: 20,
          gap: 16,
        }}>
        <View className="flex-row items-end justify-between gap-3">
          <View className="flex-1">
            <Text className="font-bold text-[34px] leading-[40px] tracking-tight">{title}</Text>
            {subtitle ? <Text className="text-muted-foreground text-base">{subtitle}</Text> : null}
          </View>
          {action}
        </View>
        {children}
      </ScrollView>
    </GlassScreen>
  );
}
