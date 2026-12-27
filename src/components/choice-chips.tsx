import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Props<T extends string> = {
  /** What is being chosen, for screen readers. */
  label: string;
  options: readonly { id: T; label: string }[];
  value: T | null;
  onChange: (id: T) => void;
  disabled?: boolean;
  /** Each chip's testID is `<testID>-<option id>`. */
  testID: string;
};

/** Pick one of a few options. Wraps instead of scrolling sideways, which would compete with page swipes. */
export function ChoiceChips<T extends string>({ label, options, value, onChange, disabled = false, testID }: Props<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} className={cn('flex-row flex-wrap gap-2', disabled && 'opacity-50')}>
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            testID={`${testID}-${option.id}`}
            onPress={() => onChange(option.id)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            aria-checked={selected}
            hitSlop={4}
            className={cn('min-h-10 items-center justify-center rounded-lg px-3.5', selected ? 'bg-accent' : 'bg-foreground/5 active:bg-muted')}>
            <Text className={cn('text-sm', selected ? 'text-accent-foreground font-semibold' : 'text-muted-foreground')}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
