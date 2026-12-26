import * as React from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { ProfileChoice, ProfileDisclosure, ProfileSection } from '@/features/profile/profile-section';
import { useVolumeUnit } from '@/features/water/use-volume-unit';
import type { WeightUnit } from '@/lib/units';
import type { VolumeUnit } from '@/lib/volume';

import { useWeightUnit } from './use-weight-unit';

const UNITS: { unit: WeightUnit; label: string }[] = [
  { unit: 'kg', label: 'Kilograms (kg)' },
  { unit: 'lb', label: 'Pounds (lb)' },
];

const VOLUMES: { unit: VolumeUnit; label: string }[] = [
  { unit: 'ml', label: 'Millilitres (ml)' },
  { unit: 'fl_oz', label: 'Fluid ounces (fl oz)' },
];

/** Profile → Units. Weights are stored in kg and water in ml; this only changes what's shown. */
export function UnitsCard() {
  const { unit, canChange, setUnit } = useWeightUnit();
  const volume = useVolumeUnit();
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function save(change: () => Promise<void>) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await change();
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
      description={canChange ? 'For body weight, lifts and water.' : 'Available once your profile has synced to this phone.'}>
        <View className="flex-row flex-wrap gap-2">
          {UNITS.map(({ unit: u, label }) => (
            <ProfileChoice
              key={u}
              testID={`unit-${u}`}
              label={label}
              selected={unit === u}
              disabled={!canChange || saving}
              onPress={() => { if (u !== unit) void save(() => setUnit(u)); }}
            />
          ))}
        </View>
        <View className="flex-row flex-wrap gap-2">
          {VOLUMES.map(({ unit: u, label }) => (
            <ProfileChoice
              key={u}
              testID={`unit-${u}`}
              label={label}
              selected={volume.unit === u}
              disabled={!volume.canChange || saving}
              onPress={() => { if (u !== volume.unit) void save(() => volume.setUnit(u)); }}
            />
          ))}
        </View>
        {saving ? <Text accessibilityLiveRegion="polite" className="text-sm text-muted-foreground">Saving unit…</Text> : null}
        {error ? <Text accessibilityLiveRegion="polite" className="text-sm text-destructive">{error}</Text> : null}
        <ProfileDisclosure label="About units">
          <Text className="text-sm text-muted-foreground">Weights are stored in kilograms and water in millilitres. Changing units only updates how they are displayed. Water follows your weight unit until you choose one here.</Text>
        </ProfileDisclosure>
    </ProfileSection>
  );
}
