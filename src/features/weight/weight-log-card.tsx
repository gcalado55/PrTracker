import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { ActivityIndicator, Keyboard, Platform, View } from 'react-native';

import { GlassCard } from '@/components/glass/glass-card';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import {
  BODY_WEIGHT_KG,
  formatWeightValue,
  parseWeightInput,
  toKg,
  type WeightUnit,
} from '@/lib/units';

type Props = {
  unit: WeightUnit;
  onLog: (weightKg: number) => Promise<void>;
};

/** The logging form stays separate from the trend so it is easy to find and use. */
export function WeightLogCard({ unit, onLog }: Props) {
  const [text, setText] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [errorUnit, setErrorUnit] = React.useState(unit);
  if (unit !== errorUnit) {
    setErrorUnit(unit);
    setError(null);
  }

  const limits = `${formatWeightValue(BODY_WEIGHT_KG.min, unit, 0)} and ${formatWeightValue(BODY_WEIGHT_KG.max, unit, 0)} ${unit}`;

  async function log() {
    if (saving || !text.trim()) return;
    const value = parseWeightInput(text);
    const kg = value === null ? null : toKg(value, unit);
    if (kg === null || kg < BODY_WEIGHT_KG.min || kg > BODY_WEIGHT_KG.max) {
      setError(`Enter a weight between ${limits}.`);
      return;
    }
    setSaving(true);
    try {
      await onLog(kg);
      setText('');
      setError(null);
      Keyboard.dismiss();
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setError("Couldn't save this weigh-in. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <GlassCard testID="weight-log-card" className="gap-3 px-4 py-4">
      <View className="flex-row items-center gap-2">
        <View className="flex-1 flex-row items-center">
          <Input
            testID="weight-input"
            className="h-11 pr-10 font-medium text-base tabular-nums"
            value={text}
            editable={!saving}
            onChangeText={(t) => {
              setText(t);
              if (error) setError(null);
            }}
            placeholder="Today’s weight"
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={log}
            accessibilityLabel={`Weight in ${unit}`}
          />
          <Text className="text-muted-foreground absolute right-3 font-medium">{unit}</Text>
        </View>
        <Button testID="weight-log" size="icon" className="h-11 w-11" onPress={log} disabled={saving || !text.trim()} accessibilityLabel="Save weigh-in" accessibilityState={{ busy: saving }}>
          {saving ? <ActivityIndicator size="small" /> : <Icon name="done" size={22} weight="bold" color="primary-foreground" />}
        </Button>
      </View>
      {error ? <Text testID="weight-error" className="text-destructive text-sm">{error}</Text> : null}
    </GlassCard>
  );
}
