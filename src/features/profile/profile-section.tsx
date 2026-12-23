import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { GlassCard } from '@/components/glass/glass-card';
import { Text } from '@/components/ui/text';

/** Shared, quiet surface for the settings on Profile. */
export function ProfileSection({
  title,
  description,
  icon,
  children,
  testID,
  titleTestID,
}: {
  title: string;
  description?: string;
  icon?: IconName;
  children?: React.ReactNode;
  testID?: string;
  titleTestID?: string;
}) {
  return (
    <GlassCard testID={testID} className="gap-3 px-4 py-4">
      <View className="flex-row items-start gap-3">
        {icon ? <Icon name={icon} size={24} color="muted-foreground" /> : null}
        <View className="flex-1 gap-1">
          <Text testID={titleTestID} role="heading" aria-level={3} className="text-base font-semibold">{title}</Text>
          {description ? <Text className="text-muted-foreground text-sm">{description}</Text> : null}
        </View>
      </View>
      {children}
    </GlassCard>
  );
}

/** A compact setting choice with a visible selection indicator. */
export function ProfileChoice({
  label,
  selected,
  disabled = false,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-lg border px-2 ${selected ? 'border-primary-text bg-accent' : 'border-border bg-background'} ${disabled ? 'opacity-60' : 'active:bg-muted'}`}>
      {selected ? <Icon name="done" size={16} color="primary-text" /> : null}
      <Text className={selected ? 'text-sm font-semibold text-foreground' : 'text-sm text-muted-foreground'}>{label}</Text>
    </Pressable>
  );
}
