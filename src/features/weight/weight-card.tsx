import { router } from 'expo-router';
import * as React from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { GlassCard } from '@/components/glass/glass-card';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { formatWeight, formatWeightChange, formatWeightValue, type WeightUnit } from '@/lib/units';

import { formatAgo } from './format';
import { addPeriods, axisLabel, pointLabel, pointsIn, startOf, windowFor } from './periods';
import { WeightChart } from './weight-chart';
import { summarize, type WeighIn } from './use-weigh-ins';

type Props = {
  weighIns: WeighIn[];
  unit: WeightUnit;
};

/** Progress shows the recent trend alongside the latest measured weight. */
export function WeightCard({ weighIns, unit }: Props) {
  const { latest } = summarize(weighIns);
  const today = startOf(new Date(), 'day');
  const recentWindow = { start: addPeriods(today, 'day', -6), end: addPeriods(today, 'day', 1) };
  const recentPoints = pointsIn(weighIns, 'day', recentWindow);
  const useRecent = recentPoints.length >= 2;
  const window = useRecent ? recentWindow : windowFor('day', 0);
  const points = useRecent ? recentPoints : pointsIn(weighIns, 'day', window);
  const first = points[0];
  const last = points[points.length - 1];
  const change = points.length > 1 ? formatWeightChange(last.avgKg - first.avgKg, unit) : null;
  const chartSummary = change
    ? `Daily averages from ${axisLabel(first.start, 'day')} to ${axisLabel(last.start, 'day')}, change ${change}. ` +
      points.map(p => `${axisLabel(p.start, 'day')}, ${formatWeight(p.avgKg, unit)}`).join('. ')
    : undefined;
  const [selected, setSelected] = React.useState<number | null>(null);
  const point = selected === null ? undefined : points[selected];

  return (
    <GlassCard testID="weight-card" className="gap-3 px-4 py-4">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-base font-semibold">Body weight</Text>
        {latest ? (
          <Button
            testID="weight-trend"
            variant="ghost"
            className="h-11 -mr-2 gap-2 px-2"
            size="sm"
            onPress={() => router.push('/weight-history')}
            accessibilityLabel="See full weight trend">
            <Icon name="progress" size={16} color="foreground" />
            <Text>Full trend</Text>
          </Button>
        ) : null}
      </View>

      {latest ? (
        <>
          <View className="gap-1">
            <View className="flex-row items-baseline gap-2">
              <Text testID="weight-latest" className="font-semibold text-[44px] leading-[52px] tabular-nums">
                {formatWeightValue(point?.avgKg ?? latest.weightKg, unit)}
              </Text>
              <Text className="text-muted-foreground font-medium text-lg">{unit}</Text>
            </View>
            <Text className="text-muted-foreground text-sm">
              {point ? `Daily average · ${pointLabel(point.start, 'day')}` : `Latest · ${formatAgo(latest.measuredAt)}`}
            </Text>
          </View>
          {points.length >= 2 ? (
            <View className="gap-2">
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Text className="text-muted-foreground text-sm">Daily averages</Text>
                <Text className="text-sm font-medium tabular-nums">{change}</Text>
              </View>
              <WeightChart
                points={points}
                window={window}
                grouping="day"
                unit={unit}
                selected={point ? selected : null}
                onSelect={setSelected}
                accent
                overviewSummary={chartSummary}
              />
            </View>
          ) : (
            <Text className="text-muted-foreground text-sm">
              Weigh in another day for a 30-day trend
            </Text>
          )}
        </>
      ) : (
        <Text className="text-muted-foreground text-sm">Enter your first weight below</Text>
      )}
    </GlassCard>
  );
}
