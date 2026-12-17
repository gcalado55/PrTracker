import * as React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '@/components/glass/glass';
import {
  GlassScreen,
  GlassTarget,
  type GlassTargetElement,
  type GlassTargetRef,
  InScreenGlassTargetProvider,
} from '@/components/glass/glass-backdrop';
import { TAB_BAR_HEIGHT } from '@/components/glass/glass-tab-bar';
import { Icon } from '@/components/icon';
import { TopoBackdrop } from '@/components/topo/topo-backdrop';
import { Text } from '@/components/ui/text';

type ScreenProps = {
  title: string;
  subtitle?: string;
  /** Element shown on the right of the title row (e.g. an add button). */
  action?: React.ReactNode;
  /**
   * The topographic lines behind the screen. 'faded' fades them out from the
   * top third down; use it on data-heavy screens (logging sets, charts).
   */
  backdrop?: 'lines' | 'faded' | 'none';
  /**
   * For screens pushed on top of the tabs: shows a round glass back button
   * above the title, and drops the space kept for the tab bar.
   */
  onBack?: () => void;
  /**
   * Content that stays put under the title while `children` scroll below it
   * (e.g. Progress keeps the body weight card in view while the history list
   * scrolls). With it, the title stays put too.
   */
  pinned?: React.ReactNode;
  children?: React.ReactNode;
};

/**
 * Standard screen: large title header (same on iOS and Android), the
 * topographic backdrop, scrollable content, and bottom padding so nothing
 * hides under the floating glass tab bar.
 */
export function Screen({ title, subtitle, action, backdrop = 'lines', onBack, pinned, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const behindContent = React.useRef<GlassTargetElement>(null);
  const header = (
    <ScreenHeader title={title} subtitle={subtitle} action={action} onBack={onBack} blurTarget={behindContent} />
  );
  return (
    <GlassScreen className="bg-background">
      {/*
        The layer behind the content: background plus topo lines. Inside the
        GlassScreen, so the Android tab bar blurs the lines too, and its own
        glass target, so glass cards in the content blur it on Android.
      */}
      <GlassTarget ref={behindContent} pointerEvents="none" className="bg-background" style={StyleSheet.absoluteFill}>
        {backdrop !== 'none' ? <TopoBackdrop fade={backdrop === 'faded'} /> : null}
      </GlassTarget>
      <InScreenGlassTargetProvider value={behindContent}>
        {pinned ? (
          <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 16, gap: 16 }}>
            {header}
            {pinned}
          </View>
        ) : null}
        <ScrollView
          // Taps on buttons work while the keyboard is open (e.g. "Log" right after typing a weight);
          // tapping empty space still closes the keyboard.
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingTop: pinned ? 0 : insets.top + 12,
            paddingBottom: insets.bottom + (onBack ? 0 : TAB_BAR_HEIGHT) + 32,
            paddingHorizontal: 20,
            gap: 16,
          }}>
          {pinned ? null : header}
          {children}
        </ScrollView>
      </InScreenGlassTargetProvider>
    </GlassScreen>
  );
}

function ScreenHeader({
  title,
  subtitle,
  action,
  onBack,
  blurTarget,
}: Pick<ScreenProps, 'title' | 'subtitle' | 'action' | 'onBack'> & { blurTarget: GlassTargetRef }) {
  return (
    <>
      {onBack ? (
            <Pressable
              testID="screen-back"
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={8}
              className="self-start">
              <Glass radius={20} interactive blurTarget={blurTarget} style={styles.back}>
                <Icon name="back" size={20} color="foreground" />
              </Glass>
            </Pressable>
          ) : null}
          <View className="flex-row items-end justify-between gap-3">
            <View className="flex-1">
              <Text className="font-bold text-[34px] leading-[40px] tracking-tight">{title}</Text>
              {subtitle ? <Text className="text-muted-foreground text-base">{subtitle}</Text> : null}
            </View>
            {action}
          </View>
    </>
  );
}

const styles = StyleSheet.create({
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
