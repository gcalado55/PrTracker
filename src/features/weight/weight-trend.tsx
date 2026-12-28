import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { Platform, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { GlassCard } from '@/components/glass/glass-card';
import { useRubberCardMotion } from '@/components/rubber-card-motion';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { CardContent } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { formatWeight, formatWeightChange, formatWeightValue, type WeightUnit } from '@/lib/units';

import {
  DEFAULT_DAYS,
  type Grouping,
  groupingFor,
  hasOlder,
  isLatest,
  lastDays,
  pointLabel,
  pointsIn,
  shiftWindow,
  summarizeWindow,
  type Window,
  windowLabel,
} from './periods';
import { RangePicker } from './range-picker';
import type { WeighIn } from './use-weigh-ins';
import { WeightChart } from './weight-chart';

const AVERAGE_OF: Record<Grouping, string> = {
  day: 'Daily average',
  week: 'Weekly average',
  month: 'Monthly average',
};

type Props = {
  /** Every weigh-in, oldest first (`useWeighInHistory`). */
  weighIns: WeighIn[];
  isLoading: boolean;
  unit: WeightUnit;
  /** The goal weight, shown as a line on the chart; null when there's no goal. */
  goalKg?: number | null;
};

/**
 * Progress → the body weight chart, one date range at a time. The arrows move
 * the range one length back or forward; tapping the dates opens a calendar to
 * pick any range up to two years. Its length decides whether a point is a day,
 * a week or a month.
 */
export function WeightTrend({ weighIns, isLoading, unit, goalKg = null }: Props) {
  const [window, setWindow] = React.useState<Window>(() => lastDays(DEFAULT_DAYS));
  const [picking, setPicking] = React.useState(false);
  const [selected, setSelected] = React.useState<number | null>(null);

  const grouping = groupingFor(window);
  const points = React.useMemo(() => pointsIn(weighIns, grouping, window), [weighIns, grouping, window]);
  const summary = summarizeWindow(weighIns, window, points);
  const older = hasOlder(weighIns, window);
  const latest = isLatest(window);
  const point = selected !== null ? points[selected] : null;

  function show(next: Window) {
    setWindow(next);
    setSelected(null);
  }

  function select(index: number | null) {
    setSelected(index);
    if (index !== null && Platform.OS !== 'web') Haptics.selectionAsync();
  }

  return (
    // No glass: the chart sits straight on the background.
    <GlassCard testID="weight-trend" variant="none" style={{ paddingTop: 0, paddingBottom: 8 }}>
      <CardContent className="gap-4">
        <View className="flex-row items-center justify-between gap-1">
          <Button
            testID="window-older"
            variant="ghost"
            size="icon"
            disabled={!older}
            onPress={() => show(shiftWindow(window, -1))}
            accessibilityLabel="Older">
            <Icon name="back" size={18} color={older ? 'foreground' : 'muted-foreground'} />
          </Button>
          <Button
            testID="window-label"
            variant="ghost"
            size="sm"
            className="flex-1"
            onPress={() => setPicking(true)}
            accessibilityLabel={`Dates: ${windowLabel(window)}. Change`}>
            <Icon name="calendar" size={18} color="muted-foreground" />
            <Text className="text-muted-foreground font-medium text-sm">{windowLabel(window)}</Text>
          </Button>
          <Button
            testID="window-newer"
            variant="ghost"
            size="icon"
            disabled={latest}
            onPress={() => show(shiftWindow(window, 1))}
            accessibilityLabel="Newer">
            <Icon name="next" size={18} color={latest ? 'muted-foreground' : 'foreground'} />
          </Button>
        </View>

        {/* The touched point, or the window's average when nothing is touched. */}
        <View>
          <Text className="text-muted-foreground text-xs">
            {point ? (point.count > 1 ? `${AVERAGE_OF[grouping]} · ${point.count} weigh-ins` : '1 weigh-in') : 'Average'}
          </Text>
          <View className="flex-row items-baseline gap-1.5">
            <Text testID="weight-trend-value" className="text-primary-text font-bold text-[34px] leading-[40px]">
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
            goalKg={goalKg}
            selected={selected}
            onSelect={select}
          />
        ) : (
          // Same height while loading, but no "no weigh-ins" message: it would
          // flash for a moment before the chart appears.
          <View className="h-[260px] items-center justify-center">
            {isLoading ? null : (
              <Text className="text-muted-foreground text-center">
                {weighIns.length
                  ? `No weigh-ins in this period.${older ? ' Go back to see older ones.' : ''}`
                  : 'Your weigh-ins show up here.'}
              </Text>
            )}
          </View>
        )}

        {summary ? (
          <View testID="weight-trend-stats" className="gap-3">
            <View className="flex-row gap-3">
              <Stat label="Change" value={summary.changeKg === null ? '–' : formatWeightChange(summary.changeKg, unit)} />
              <Stat
                testID="weight-per-week"
                label="Per week"
                value={summary.perWeekKg === null ? '–' : formatWeightChange(summary.perWeekKg, unit)}
              />
            </View>
            <View className="flex-row gap-3">
              <Stat label="Lowest" value={formatWeight(summary.lowestKg, unit)} />
              <Stat label="Highest" value={formatWeight(summary.highestKg, unit)} />
            </View>
          </View>
        ) : null}
      </CardContent>
      <RangePicker open={picking} onOpenChange={setPicking} value={window} onConfirm={show} />
    </GlassCard>
  );
}

export function Stat({ label, value, empty, testID }: {
  label: string;
  value: string | null;
  /** Instead of the value while there's none: what it needs. */
  empty?: string;
  testID?: string;
}) {
  const motion = useRubberCardMotion();
  return (
    <Animated.View onLayout={motion.onLayout} style={motion.style} className="bg-foreground/5 flex-1 rounded-xl px-4 py-3">
      <Text className="text-muted-foreground text-sm" numberOfLines={1}>
        {label}
      </Text>
      {value === null ? (
        // As tall as a value, so the tile doesn't jump when there is one.
        <View className="min-h-8 justify-center"><Text testID={testID} className="text-sm">{empty}</Text></View>
      ) : (
        <Text testID={testID} className="font-bold text-2xl" numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      )}
    </Animated.View>
  );
}
