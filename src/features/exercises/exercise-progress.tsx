import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { Platform, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { Icon } from '@/components/icon';
import { LineChart } from '@/components/line-chart';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { formatDate } from '@/features/weight/format';
import { axisMarks, daysIn, type Window } from '@/features/weight/periods';
import { Stat } from '@/features/weight/weight-trend';
import type { WeightUnit } from '@/lib/units';

import { bestOf, type Exercise, type Measure, MEASURES, pointsWithin, progressPoints, type Range, rangeDays, RANGES, type Session } from './exercise-model';
import { changeText, chartScaleFor, chartSummary, chartValue, MEASURE_LABELS, measureParts, tickText } from './progress-text';

const EMPTY: Record<Range, string> = {
  month: 'No sessions in the last month. Choose a longer range to see earlier ones.',
  year: 'No sessions in the last year. Choose “All time” to see earlier ones.',
  all: 'Only warm-up sets so far. They don’t count towards progress.',
};

const monthYear = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });

/** Days for a month, months for a year; months with their year once a month's name could mean two. */
function axisFor(window: Window) {
  const days = daysIn(window);
  if (days <= 62) return axisMarks(window, 'day');
  if (days <= 180) return axisMarks(window, 'week');
  return days <= 367 ? axisMarks(window, 'month') : axisMarks(window, 'month', 4, (date) => monthYear.format(date));
}

type Props = {
  exercise: Exercise;
  /** At least one. */
  sessions: Session[];
  unit: WeightUnit;
  /** Opens every session and set. */
  onHistory: () => void;
};

/** An exercise's best and its chart, one point per session. */
export function ExerciseProgress({ exercise, sessions, unit, onHistory }: Props) {
  const measures = MEASURES[exercise.kind];
  const [measure, setMeasure] = React.useState<Measure>(measures[0]);
  const [range, setRange] = React.useState<Range>('year');
  const [selected, setSelected] = React.useState<number | null>(null);

  const all = progressPoints(sessions, measure);
  const best = bestOf(all);
  const window = rangeDays(range, new Date(), all[0]?.date ?? null);
  const points = pointsWithin(all, window);
  const touched = selected === null ? null : points[selected] ?? null;
  const shown = touched ?? best;
  const parts = shown ? measureParts(measure, shown.value, unit) : null;
  const values = points.map((p) => chartValue(measure, p.value, unit));

  function select(index: number | null) {
    setSelected(index);
    if (index !== null && Platform.OS !== 'web') void Haptics.selectionAsync();
  }

  return (
    <View testID="exercise-progress" className="gap-4">
      {measures.length > 1 ? (
        <ChoiceChips
          testID="progress-measure"
          label="Measure"
          options={measures.map((id) => ({ id, label: id === 'one-rep-max' ? 'Est. one-rep max' : MEASURE_LABELS[id] }))}
          value={measure}
          onChange={(next) => {
            setMeasure(next);
            setSelected(null);
          }}
        />
      ) : null}

      <View className="flex-row items-start justify-between gap-3">
        {shown && parts ? (
          // The touched session, or the best of all time when nothing is touched.
          <View testID="progress-value" className="flex-1">
            <Text className="text-muted-foreground text-sm">{touched ? MEASURE_LABELS[measure] : `Best · ${MEASURE_LABELS[measure].toLowerCase()}`}</Text>
            <View className="flex-row items-baseline gap-1.5">
              <Text className="text-[34px] font-bold leading-[40px]">{parts.text}</Text>
              {parts.suffix ? <Text className="text-muted-foreground text-base font-medium">{parts.suffix}</Text> : null}
            </View>
            <Text className="text-muted-foreground text-sm">{formatDate(shown.date)}</Text>
          </View>
        ) : null}
        <Button testID="exercise-history-open" variant="outline" size="sm" className="min-h-10" onPress={onHistory} accessibilityLabel="History, every session">
          <Icon name="list" size={18} />
          <Text>History</Text>
        </Button>
      </View>

      <ChoiceChips
        testID="progress-range"
        label="Range"
        options={RANGES}
        value={range}
        onChange={(next) => {
          setRange(next);
          setSelected(null);
        }}
      />

      {points.length ? (
        <LineChart
          testID="exercise-chart"
          points={points.map((p, i) => ({ at: p.date.getTime(), value: values[i] }))}
          window={window}
          axis={axisFor(window)}
          formatTick={(value) => tickText(measure, value)}
          scale={chartScaleFor(measure, values)}
          drawKey={`${measure}:${range}`}
          selected={selected}
          onSelect={select}
          summary={chartSummary(measure, range, points, unit, formatDate)}
        />
      ) : (
        <Text testID="progress-empty" className="text-muted-foreground py-6">{all.length ? EMPTY[range] : EMPTY.all}</Text>
      )}

      {points.length ? (
        <View className="flex-row gap-3">
          <Stat testID="progress-sessions" label="Sessions" value={String(points.length)} />
          {points.length > 1 ? (
            <Stat testID="progress-change" label="Change" value={changeText(measure, points[0].value, points[points.length - 1].value, unit)} />
          ) : null}
        </View>
      ) : null}
      {measure === 'one-rep-max' ? (
        <Text testID="progress-estimate" className="text-muted-foreground text-sm">An estimate of the most you could lift once: weight × (1 + reps ÷ 30).</Text>
      ) : null}
    </View>
  );
}
