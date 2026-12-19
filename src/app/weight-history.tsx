import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import * as React from 'react';
import { Platform, View } from 'react-native';

import { GlassCard } from '@/components/glass/glass-card';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { CardContent } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import {
  GROUPINGS,
  type Grouping,
  hasOlder,
  pointLabel,
  pointsIn,
  summarizeWindow,
  windowFor,
  windowLabel,
} from '@/features/weight/periods';
import { useWeighInHistory } from '@/features/weight/use-weigh-ins';
import { useWeightUnit } from '@/features/weight/use-weight-unit';
import { WeightChart } from '@/features/weight/weight-chart';
import { formatWeight, formatWeightChange, formatWeightValue } from '@/lib/units';

const AVERAGE_OF: Record<Grouping, string> = {
  day: 'Daily average',
  week: 'Weekly average',
  month: 'Monthly average',
  year: 'Yearly average',
};

/** Progress → Body weight → Trend: every weigh-in as a chart, by day, week, month or year. */
export default function WeightHistoryScreen() {
  const { weighIns, isLoading } = useWeighInHistory();
  const { unit } = useWeightUnit();
  const [grouping, setGrouping] = React.useState<Grouping>('day');
  const [page, setPage] = React.useState(0);
  const [selected, setSelected] = React.useState<number | null>(null);

  const window = React.useMemo(() => windowFor(grouping, page), [grouping, page]);
  const points = React.useMemo(() => pointsIn(weighIns, grouping, window), [weighIns, grouping, window]);
  const summary = summarizeWindow(weighIns, window, points);
  const older = hasOlder(weighIns, window);
  const point = selected !== null ? points[selected] : null;

  function choose(next: Grouping) {
    setGrouping(next);
    setPage(0);
    setSelected(null);
  }

  function select(index: number | null) {
    setSelected(index);
    if (index !== null && Platform.OS !== 'web') Haptics.selectionAsync();
  }

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/progress');
  }

  return (
    <Screen title="Body weight" subtitle="Your weigh-ins over time." backdrop="faded" onBack={back}>
      <View className="flex-row gap-2" accessibilityRole="tablist">
        {GROUPINGS.map((g) => (
          <Button
            key={g.key}
            testID={`grouping-${g.key}`}
            size="sm"
            className="flex-1"
            variant={grouping === g.key ? 'default' : 'secondary'}
            accessibilityRole="tab"
            accessibilityState={{ selected: grouping === g.key }}
            onPress={() => choose(g.key)}>
            <Text>{g.label}</Text>
          </Button>
        ))}
      </View>

      <GlassCard testID="weight-history-card">
        <CardContent className="gap-4">
          <View className="flex-row items-center justify-between gap-2">
            <Button
              testID="window-older"
              variant="ghost"
              size="icon"
              disabled={!older}
              onPress={() => {
                setPage((p) => p + 1);
                setSelected(null);
              }}
              accessibilityLabel="Older">
              <Icon name="back" size={18} color={older ? 'foreground' : 'muted-foreground'} />
            </Button>
            <Text testID="window-label" className="text-muted-foreground flex-1 text-center font-medium text-sm">
              {windowLabel(window, grouping)}
            </Text>
            <Button
              testID="window-newer"
              variant="ghost"
              size="icon"
              disabled={page === 0}
              onPress={() => {
                setPage((p) => Math.max(p - 1, 0));
                setSelected(null);
              }}
              accessibilityLabel="Newer">
              <Icon name="next" size={18} color={page === 0 ? 'muted-foreground' : 'foreground'} />
            </Button>
          </View>

          {/* The touched point, or the window's average when nothing is touched. */}
          <View>
            <Text className="text-muted-foreground text-xs">
              {point ? (point.count > 1 ? `${AVERAGE_OF[grouping]} · ${point.count} weigh-ins` : '1 weigh-in') : 'Average'}
            </Text>
            <View className="flex-row items-baseline gap-1.5">
              <Text testID="weight-history-value" className="font-bold text-[34px] leading-[40px]">
                {point ? formatWeightValue(point.avgKg, unit) : summary ? formatWeightValue(summary.averageKg, unit) : '–'}
              </Text>
              <Text className="text-muted-foreground font-medium text-base">{unit}</Text>
            </View>
            <Text className="text-muted-foreground text-sm">
              {point ? pointLabel(point.start, grouping) : `Touch the chart to see each ${grouping}.`}
            </Text>
          </View>

          {points.length ? (
            <WeightChart
              points={points}
              window={window}
              grouping={grouping}
              unit={unit}
              selected={selected}
              onSelect={select}
            />
          ) : (
            // Same height while loading, but no "no weigh-ins" message: it would
            // flash for a moment before the chart appears.
            <View className="h-[200px] items-center justify-center">
              {isLoading ? null : (
                <Text className="text-muted-foreground text-center">
                  No weigh-ins in this period.{older ? ' Go back to see older ones.' : ''}
                </Text>
              )}
            </View>
          )}
        </CardContent>
      </GlassCard>

      {summary ? (
        <GlassCard testID="weight-history-stats">
          <CardContent className="gap-3">
            <View className="flex-row gap-3">
              <Stat label="Change" value={summary.changeKg === null ? '–' : formatWeightChange(summary.changeKg, unit)} />
              <Stat label="Weigh-ins" value={String(summary.count)} />
            </View>
            <View className="flex-row gap-3">
              <Stat label="Lowest" value={formatWeight(summary.lowestKg, unit)} />
              <Stat label="Highest" value={formatWeight(summary.highestKg, unit)} />
            </View>
          </CardContent>
        </GlassCard>
      ) : null}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="bg-foreground/5 flex-1 rounded-lg px-3 py-2">
      <Text className="text-muted-foreground text-xs">{label}</Text>
      <Text className="font-semibold text-base">{value}</Text>
    </View>
  );
}
