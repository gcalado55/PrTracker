import * as React from 'react';
import { Keyboard, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { ENTRY_ML, formatVolume, limitsLabel, parseVolume, QUICK_AMOUNTS, toMl, type VolumeUnit, volumeLabel } from '@/lib/volume';

import { FIELD_MAX_SCALE, useLargeText } from '@/components/use-large-text';

export const SAVE_FAILED = 'Couldn’t save this drink. Please try again.';

/** Two one-tap amounts and any other amount, added at the current time. Quick taps in a row all count. */
export function QuickAdd({ unit, onAdd }: { unit: VolumeUnit; onAdd: (ml: number) => Promise<void> }) {
  const large = useLargeText();
  const [text, setText] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  // One typed amount is one drink, however fast the button is tapped.
  const savingTyped = React.useRef(false);

  async function add(ml: number, typed = false) {
    if (typed && savingTyped.current) return;
    if (typed) savingTyped.current = true;
    try {
      await onAdd(ml);
      setError(null);
      if (typed) {
        setText('');
        Keyboard.dismiss();
      }
    } catch {
      setError(SAVE_FAILED);
    } finally {
      if (typed) savingTyped.current = false;
    }
  }

  function addTyped() {
    const ml = parseVolume(text, unit, ENTRY_ML);
    if (ml === null) setError(`Enter an amount ${limitsLabel(ENTRY_ML, unit)}.`);
    else void add(ml, true);
  }

  return (
    <View className="gap-3">
      <View className={large ? 'gap-3' : 'flex-row gap-3'}>
        {QUICK_AMOUNTS[unit].map((amount, index) => {
          const label = formatVolume(toMl(amount, unit), unit);
          return (
            <Button
              key={amount}
              testID={`water-quick-${index}`}
              variant={index === 0 ? 'default' : 'secondary'}
              className={large ? undefined : 'flex-1'}
              accessibilityLabel={`Add ${label}`}
              onPress={() => { void add(toMl(amount, unit)); }}>
              <Icon name="add" size={18} />
              <Text>{label}</Text>
            </Button>
          );
        })}
      </View>
      <View className="gap-1.5">
        <View className="flex-row items-center gap-2">
          <View className="flex-1 flex-row items-center">
            <Input
              testID="water-input"
              maxFontSizeMultiplier={FIELD_MAX_SCALE}
              // A typed amount is bold; the hint isn't, or it reads as one.
              className={cn('h-12 pr-14', text ? 'font-semibold text-lg' : 'text-base')}
              value={text}
              onChangeText={(next) => {
                setText(next);
                if (error) setError(null);
              }}
              placeholder="Other amount"
              keyboardType="decimal-pad"
              returnKeyType="done"
              onSubmitEditing={addTyped}
              accessibilityLabel={`Other amount in ${volumeLabel(unit)}`}
            />
            <Text maxFontSizeMultiplier={FIELD_MAX_SCALE} className="text-muted-foreground absolute right-3 font-medium">{volumeLabel(unit)}</Text>
          </View>
          <Button testID="water-add" variant="secondary" size="icon" className="h-12 w-12" onPress={addTyped} accessibilityLabel="Add this amount">
            <Icon name="add" size={20} />
          </Button>
        </View>
        {error ? <Text testID="water-error" accessibilityLiveRegion="polite" className="text-destructive text-sm">{error}</Text> : null}
      </View>
    </View>
  );
}
