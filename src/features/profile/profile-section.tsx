import * as React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { Icon, type IconName } from '@/components/icon';
import { useRubberCardMotion } from '@/components/rubber-card-motion';
import { Text } from '@/components/ui/text';
import { useProfileReducedMotion } from './profile-motion';

/** Open settings section aligned with the screen title. */
export function ProfileSection({
  title,
  icon,
  description,
  children,
  testID,
  titleTestID,
}: {
  title: string;
  icon: IconName;
  description?: string;
  children?: React.ReactNode;
  testID?: string;
  titleTestID?: string;
}) {
  const motion = useRubberCardMotion();
  return (
    <Animated.View testID={testID} onLayout={motion.onLayout} style={motion.style} className="gap-3 py-2">
      <View className="gap-1">
        <View className="flex-row items-center gap-2">
          <Icon name={icon} size={20} color="muted-foreground" />
          <Text testID={titleTestID} role="heading" aria-level={3} className="text-base font-semibold">{title}</Text>
        </View>
        {description ? <Text className="text-muted-foreground text-sm">{description}</Text> : null}
      </View>
      {children}
    </Animated.View>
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
  const reduced = useProfileReducedMotion();
  const pulse = useSharedValue(0);
  const wasSelected = React.useRef(selected);
  const accent = useCSSVariable('--color-primary-text');

  React.useEffect(() => {
    if (selected && !wasSelected.current && !reduced) {
      pulse.set(withSequence(withTiming(1, { duration: 110 }), withTiming(0, { duration: 310 })));
    } else if (reduced || !selected) {
      pulse.set(0);
    }
    wasSelected.current = selected;
  }, [selected, reduced, pulse]);

  const ring = useAnimatedStyle(() => ({
    opacity: pulse.get() * 0.65,
    transform: [{ scale: 1 + pulse.get() * 0.025 }],
  }));

  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      aria-checked={selected}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 flex-1 items-center justify-center rounded-lg px-2 ${selected ? 'bg-accent' : 'bg-foreground/5'} ${disabled ? 'opacity-60' : 'active:bg-muted'}`}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 8, borderWidth: 1, borderColor: typeof accent === 'string' ? accent : undefined }, ring]} />
      <Text className={selected ? 'text-sm font-semibold text-accent-foreground' : 'text-sm text-muted-foreground'}>{label}</Text>
    </Pressable>
  );
}

/** Expand details within the section. */
export function ProfileDisclosure({ label, children }: { label: string; children: React.ReactNode }) {
  const [expanded, setExpanded] = React.useState(false);
  const reduced = useProfileReducedMotion();
  const progress = useSharedValue(0);
  const height = useSharedValue(0);

  React.useEffect(() => {
    progress.set(reduced ? Number(expanded) : withTiming(Number(expanded), { duration: 220 }));
  }, [expanded, reduced, progress]);

  const caret = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.get() * 90}deg` }] }));
  const reveal = useAnimatedStyle(() => ({ height: height.get() * progress.get(), overflow: 'hidden' }));
  const content = useAnimatedStyle(() => ({ opacity: progress.get(), transform: [{ translateY: (1 - progress.get()) * -4 }] }));

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(value => !value)}
        className="min-h-12 flex-row items-center gap-2 self-start active:opacity-70">
        <Text className="text-sm font-medium text-muted-foreground">{label}</Text>
        <Animated.View style={caret}><Icon name="next" size={14} color="muted-foreground" /></Animated.View>
      </Pressable>
      <Animated.View
        style={reveal}
        aria-hidden={!expanded}
        accessibilityElementsHidden={!expanded}
        importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}>
        <Animated.View
          onLayout={event => height.set(event.nativeEvent.layout.height)}
          style={[{ position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: 4 }, content]}>
          {children}
        </Animated.View>
      </Animated.View>
    </View>
  );
}
