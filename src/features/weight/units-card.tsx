import { View } from 'react-native';

import { ProfileChoice, ProfileSection } from '@/features/profile/profile-section';
import type { WeightUnit } from '@/lib/units';

import { useWeightUnit } from './use-weight-unit';

const UNITS: { unit: WeightUnit; label: string }[] = [
  { unit: 'kg', label: 'Kilograms (kg)' },
  { unit: 'lb', label: 'Pounds (lb)' },
];

/** Profile → Units. Weights are always stored in kg; this only changes what's shown. */
export function UnitsCard() {
  const { unit, canChange, setUnit } = useWeightUnit();

  return (
    <ProfileSection
      testID="units-card"
      title="Units"
      description={canChange ? 'For body weight and lifts.' : 'Available once your profile has synced to this phone.'}>
        <View className="flex-row flex-wrap gap-2">
          {UNITS.map(({ unit: u, label }) => (
            <ProfileChoice
              key={u}
              testID={`unit-${u}`}
              label={label}
              selected={unit === u}
              disabled={!canChange}
              onPress={() => { void setUnit(u); }}
            />
          ))}
        </View>
    </ProfileSection>
  );
}
