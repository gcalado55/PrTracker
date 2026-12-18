import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/glass/glass-card';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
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
    <GlassCard testID="units-card">
      <CardHeader>
        <CardTitle>Units</CardTitle>
        <CardDescription>
          {canChange ? 'For body weight and lifts.' : 'Available once your profile has synced to this phone.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <View className="flex-row gap-2">
          {UNITS.map(({ unit: u, label }) => (
            <Button
              key={u}
              testID={`unit-${u}`}
              size="sm"
              variant={unit === u ? 'default' : 'secondary'}
              disabled={!canChange}
              onPress={() => setUnit(u)}>
              <Text>{label}</Text>
            </Button>
          ))}
        </View>
      </CardContent>
    </GlassCard>
  );
}
