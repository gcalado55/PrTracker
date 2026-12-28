import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';

import type { ClockText } from './clock';
import { FIELD_MAX_SCALE } from '@/components/use-large-text';

/** Hours and minutes, with AM / PM on phones that use a 12-hour clock. */
export function TimeField({ label, value, onChange, testID }: {
  label: string;
  value: ClockText;
  onChange: (value: ClockText) => void;
  testID: string;
}) {
  const field = (part: 'hours' | 'minutes') => (
    <Input
      testID={`${testID}-${part}`}
      maxFontSizeMultiplier={FIELD_MAX_SCALE}
      className="h-11 w-14 text-center font-semibold text-lg"
      value={value[part]}
      onChangeText={(text) => onChange({ ...value, [part]: text.replace(/\D/g, '') })}
      keyboardType="number-pad"
      maxLength={2}
      selectTextOnFocus
      accessibilityLabel={`${label}, ${part}`}
    />
  );
  return (
    // Label and time share a line, so a form with two of these fits above the keyboard on a small phone.
    <View className="flex-row flex-wrap items-center justify-between gap-2">
      <Text className="text-muted-foreground text-sm">{label}</Text>
      <View className="flex-row items-center gap-2">
        {field('hours')}
        <Text maxFontSizeMultiplier={FIELD_MAX_SCALE} className="font-semibold text-lg">:</Text>
        {field('minutes')}
        {value.pm === null ? null : (
          <Button testID={`${testID}-period`} variant="outline" className="h-11 min-h-11" onPress={() => onChange({ ...value, pm: !value.pm })}
            accessibilityLabel={`${value.pm ? 'PM' : 'AM'}. Change`}>
            <Text maxFontSizeMultiplier={FIELD_MAX_SCALE}>{value.pm ? 'PM' : 'AM'}</Text>
          </Button>
        )}
      </View>
    </View>
  );
}
