import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Props<T extends string> = {
  /** What is being switched, for screen readers. */
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  /** Each half's testID is `<testID>-<option id>`. */
  testID: string;
  /** Fill the row, with equal parts. Otherwise it's as wide as its labels. */
  fill?: boolean;
};

/** Switches between a few views of the same thing, as one joined control. To filter or pick a value, use `ChoiceChips`. */
export function SegmentedSwitch<T extends string>({ label, options, value, onChange, testID, fill = false }: Props<T>) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} className="bg-foreground/5 min-h-12 flex-row rounded-lg p-1">
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            testID={`${testID}-${option.id}`}
            onPress={() => onChange(option.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            // The touch area is the control's full height, not just the tinted part.
            hitSlop={{ top: 4, bottom: 4 }}
            className={cn('min-h-10 items-center justify-center rounded-md', fill ? 'flex-1 px-1' : 'grow px-3', selected ? 'bg-accent' : 'active:bg-muted')}>
            <Text className={cn('text-sm', selected ? 'text-accent-foreground font-semibold' : 'text-muted-foreground')}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
