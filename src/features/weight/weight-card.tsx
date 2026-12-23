import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, Keyboard, Platform, View } from 'react-native';

import { GlassCard } from '@/components/glass/glass-card';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import {
  BODY_WEIGHT_KG,
  formatWeight,
  formatWeightChange,
  formatWeightValue,
  parseWeightInput,
  toKg,
  type WeightUnit,
} from '@/lib/units';

import { formatAgo } from './format';
import { summarize, type WeighIn } from './use-weigh-ins';
import { Stat } from './weight-trend';

type Props = {
  weighIns: WeighIn[];
  unit: WeightUnit;
  onLog: (weightKg: number) => Promise<void>;
};

/** Progress → Log, at the top: the latest weigh-in (with a button to every weigh-in), this week's trend, and one-tap logging. */
export function WeightCard({ weighIns, unit, onLog }: Props) {
  const { latest, avg7, weekChange } = summarize(weighIns);
  const [text, setText] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  // An error message names the unit, so drop it when the unit changes
  // (reset during render: https://react.dev/learn/you-might-not-need-an-effect).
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
    // No glass: the summary sits straight on the background, like the chart on the Trend page.
    <GlassCard testID="weight-card" variant="none" style={{ paddingTop: 8, paddingBottom: 8 }}>
      <CardHeader>
        <View className="flex-row items-center gap-2">
          <Icon name="weight" size={20} color="muted-foreground" />
          <CardTitle>Body weight</CardTitle>
        </View>
      </CardHeader>
      <CardContent className="gap-4">
        {latest ? (
          <View className="flex-row items-center justify-between gap-3">
            <View>
              <View className="flex-row items-baseline gap-1.5">
                <Text testID="weight-latest" className="text-primary-text font-bold text-[44px] leading-[52px]">
                  {formatWeightValue(latest.weightKg, unit)}
                </Text>
                <Text className="text-muted-foreground font-medium text-lg">{unit}</Text>
              </View>
              <Text className="text-muted-foreground text-sm">{formatAgo(latest.measuredAt)}</Text>
            </View>
            <Button
              testID="weight-history"
              variant="outline"
              size="sm"
              onPress={() => router.push('/weigh-ins')}
              accessibilityLabel="See every weigh-in">
              <Icon name="list" size={16} color="foreground" />
              <Text>Weigh-ins</Text>
            </Button>
          </View>
        ) : (
          <Text className="text-muted-foreground">
            No weigh-ins yet. Log one below; it’s saved on your phone right away, even offline.
          </Text>
        )}

        {latest ? (
          <View className="flex-row gap-3">
            <Stat label="7-day average" value={avg7 === null ? '–' : formatWeight(avg7, unit)} testID="weight-avg7" />
            <Stat
              label="vs last week"
              value={weekChange === null ? '–' : formatWeightChange(weekChange, unit)}
              testID="weight-week-change"
            />
          </View>
        ) : null}

        <View className="gap-1.5">
          <View className="flex-row items-center gap-2">
            <View className="flex-1 flex-row items-center">
              <Input
                testID="weight-input"
                className="h-11 pr-10 font-semibold text-lg"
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
            <Button testID="weight-log" size="icon" className="h-11 w-11" onPress={log} disabled={saving || !text.trim()}
              accessibilityLabel="Save weigh-in" accessibilityState={{ busy: saving }}>
              {saving ? <ActivityIndicator size="small" /> : <Icon name="done" size={22} weight="bold" color="primary-foreground" />}
            </Button>
          </View>
          {error ? (
            <Text testID="weight-error" className="text-destructive text-sm">
              {error}
            </Text>
          ) : null}
        </View>
      </CardContent>
    </GlassCard>
  );
}
