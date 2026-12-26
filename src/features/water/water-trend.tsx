import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { Platform, Pressable, View } from 'react-native';

import { GlassCard } from '@/components/glass/glass-card';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { CardContent } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { formatVolumeValue, type VolumeUnit, volumeLabel } from '@/lib/volume';

import { barLabel, periodLabel } from './format';
import { WaterReadError } from './read-status';
import { type Read, useWaterEntries } from './use-water';
import { WaterChart } from './water-chart';
import {
  barsIn, dayKey, type GoalChange, hasNewer, hasOlder, type PeriodKind, periodOf, shiftPeriod, startOfDay, summarizePeriod, totalsByDay,
} from './water-model';

const KINDS: { kind: PeriodKind; label: string }[] = [
  { kind: 'week', label: 'Week' },
  { kind: 'month', label: 'Month' },
  { kind: 'year', label: 'Year' },
];

type Props = { now: Date; unit: VolumeUnit; goalRead: Read; goals: GoalChange[]; firstRead: Read; first: Date | null };

/** Water → Trend: a bar per day (or per month of a year), the average and the days the goal was reached. */
export function WaterTrend({ now, unit, goalRead, goals, firstRead, first }: Props) {
  const [kind, setKind] = React.useState<PeriodKind>('week');
  // A day inside the shown period; null = the current period, which moves on by itself.
  const [anchor, setAnchor] = React.useState<Date | null>(null);
  const [selected, setSelected] = React.useState<number | null>(null);

  // The minute clock shouldn't recalculate the graph; the day does.
  const today = dayKey(now);
  const at = React.useMemo(() => {
    const [y, m, d] = today.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [today]);
  const period = React.useMemo(() => periodOf(kind, anchor ?? at), [kind, anchor, at]);
  const read = useWaterEntries(period.start, period.end);
  const totals = React.useMemo(() => totalsByDay(read.entries), [read.entries]);
  const bars = React.useMemo(() => barsIn(period, totals, goals, at), [period, totals, goals, at]);
  const summary = summarizePeriod(period, totals, goals, first, at);

  const older = hasOlder(period, first);
  const newer = hasNewer(period, now);
  const ready = read.ready && goalRead.ready && firstRead.ready;
  const failed = read.error || goalRead.error || firstRead.error;
  const bar = selected !== null ? bars[selected] : null;

  function move(by: -1 | 1) {
    const next = shiftPeriod(period, by);
    setAnchor(next.end > startOfDay(now) ? null : next.start);
    setSelected(null);
  }

  function choose(next: PeriodKind) {
    setKind(next);
    setAnchor(null);
    setSelected(null);
  }

  function select(index: number | null) {
    setSelected(index);
    if (index !== null && Platform.OS !== 'web') Haptics.selectionAsync();
  }

  if (failed) return <WaterReadError reads={[read, goalRead, firstRead]} />;

  if (firstRead.ready && !first) {
    return (
      <View testID="water-trend-empty" className="gap-2 py-2">
        <Text className="font-semibold text-base">No graph yet</Text>
        <Text className="text-muted-foreground">Log your first drink, and your days show up here as bars.</Text>
      </View>
    );
  }

  const value = bar ? bar.ml : summary.averageMl;
  return (
    <GlassCard testID="water-trend" variant="none" style={{ paddingTop: 0, paddingBottom: 8 }}>
      <CardContent className="gap-4">
        <View className="flex-row gap-2" accessibilityRole="radiogroup">
          {KINDS.map(({ kind: k, label }) => (
            <Pressable key={k} testID={`water-period-${k}`} accessibilityRole="radio" accessibilityState={{ checked: kind === k }} onPress={() => choose(k)}
              className={`min-h-10 flex-1 items-center justify-center rounded-lg px-2 ${kind === k ? 'bg-accent' : 'bg-foreground/5'}`}>
              <Text className={kind === k ? 'text-accent-foreground font-semibold text-sm' : 'text-muted-foreground text-sm'}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <View className="flex-row items-center justify-between gap-1">
          <Button testID="water-older" variant="ghost" size="icon" disabled={!older} onPress={() => move(-1)} accessibilityLabel={`Previous ${kind}`}>
            <Icon name="back" size={18} color={older ? 'foreground' : 'muted-foreground'} />
          </Button>
          <Text testID="water-period" accessibilityLiveRegion="polite" className="font-medium text-sm">{periodLabel(period)}</Text>
          <Button testID="water-newer" variant="ghost" size="icon" disabled={!newer} onPress={() => move(1)} accessibilityLabel={`Next ${kind}`}>
            <Icon name="next" size={18} color={newer ? 'foreground' : 'muted-foreground'} />
          </Button>
        </View>

        {/* The touched bar, or the period's average when nothing is touched. */}
        <View>
          <Text className="text-muted-foreground text-xs">
            {bar ? (kind === 'year' ? 'Average on logged days' : 'Total') : 'Average on logged days'}
          </Text>
          <View className="flex-row items-baseline gap-1.5">
            <Text testID="water-trend-value" className="text-primary-text font-bold text-[34px] leading-[40px]">
              {!ready || value === null ? '–' : formatVolumeValue(value, unit)}
            </Text>
            <Text className="text-muted-foreground font-medium text-base">{volumeLabel(unit)}</Text>
          </View>
          <Text testID="water-trend-detail" className="text-muted-foreground text-sm">
            {bar
              ? `${barLabel(bar.start, kind)}${bar.ml === null ? ' · nothing logged' : bar.reached ? ' · goal reached' : ''}`
              : ready && value === null
                ? 'Counts full days, so today shows up tomorrow.'
                : `Touch the graph to see each ${kind === 'year' ? 'month' : 'day'}.`}
          </Text>
        </View>

        {ready ? <WaterChart bars={bars} kind={kind} unit={unit} selected={selected} onSelect={select} /> : <View className="h-[240px]" />}

        {ready ? (
          <View testID="water-goal-days" className="bg-foreground/5 gap-2 rounded-xl px-4 py-3">
            <Text className="text-muted-foreground text-sm">Goal days</Text>
            {summary.goalDaysOf ? (
              <>
                <Text className="font-bold text-2xl">{`${summary.goalDays} of ${summary.goalDaysOf}`}</Text>
                <View className="bg-foreground/10 h-2 overflow-hidden" style={{ borderRadius: 4 }} aria-hidden>
                  <View className="bg-primary-text h-full" style={{ width: `${(summary.goalDays / summary.goalDaysOf) * 100}%`, borderRadius: 4 }} />
                </View>
              </>
            ) : (
              <Text className="text-sm">
                {bars.some((b) => b.goalMl !== null) ? 'No finished days with a goal in this period yet.' : 'Set a daily goal on the Log page to count the days you reach it.'}
              </Text>
            )}
          </View>
        ) : null}
      </CardContent>
    </GlassCard>
  );
}
