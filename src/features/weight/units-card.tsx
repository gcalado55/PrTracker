import * as React from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { ProfileChoice, ProfileDisclosure, ProfileSection } from '@/features/profile/profile-section';
import type { WeightUnit } from '@/lib/units';

import { useWeightUnit } from './use-weight-unit';

const UNITS: { unit: WeightUnit; label: string }[] = [
  { unit: 'kg', label: 'Kilograms (kg)' },
  { unit: 'lb', label: 'Pounds (lb)' },
];

/** Profile → Units. Weights are always stored in kg; this only changes what's shown. */
export function UnitsCard() {
  const { unit, canChange, setUnit } = useWeightUnit();
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function chooseUnit(next: WeightUnit) {
    if (next === unit || saving) return;
    setSaving(true);
    setError(null);
    try {
      await setUnit(next);
    } catch {
      setError('Couldn’t save your unit. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ProfileSection
      testID="units-card"
      icon="weight"
      title="Units"
      description={canChange ? 'For body weight and lifts.' : 'Available once your profile has synced to this phone.'}>
        <View className="flex-row flex-wrap gap-2">
          {UNITS.map(({ unit: u, label }) => (
            <ProfileChoice
              key={u}
              testID={`unit-${u}`}
              label={label}
              selected={unit === u}
              disabled={!canChange || saving}
              onPress={() => { void chooseUnit(u); }}
            />
          ))}
        </View>
        {saving ? <Text accessibilityLiveRegion="polite" className="text-sm text-muted-foreground">Saving unit…</Text> : null}
        {error ? <Text accessibilityLiveRegion="polite" className="text-sm text-destructive">{error}</Text> : null}
        <ProfileDisclosure label="About units">
          <Text className="text-sm text-muted-foreground">Weights are stored in kilograms. Changing units updates how body weight and lifts are displayed.</Text>
        </ProfileDisclosure>
    </ProfileSection>
  );
}
