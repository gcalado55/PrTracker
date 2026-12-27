import { LineChart } from '@/components/line-chart';
import { formatWeight, fromKg, type WeightUnit } from '@/lib/units';

import { axisMarks, type Grouping, middleOf, type Point, type Window } from './periods';

type Props = {
  points: Point[];
  window: Window;
  grouping: Grouping;
  unit: WeightUnit;
  /** The goal weight, drawn as a dashed line across the chart; null when there's no goal. */
  goalKg?: number | null;
  /** Index into `points` of the point being touched, or null. */
  selected: number | null;
  onSelect: (index: number | null) => void;
};

/** Body weight for one window: the shared line chart, with a point per day, week or month. */
export function WeightChart({ points, window, grouping, unit, goalKg = null, selected, onSelect }: Props) {
  return (
    <LineChart
      testID="weight-chart"
      points={points.map((p) => ({ at: middleOf(p.start, grouping, window), value: fromKg(p.avgKg, unit) }))}
      window={window}
      axis={axisMarks(window, grouping)}
      formatTick={(value) => (Number.isInteger(value) ? String(value) : value.toFixed(1))}
      goal={goalKg === null ? null : { value: fromKg(goalKg, unit), label: `Goal ${formatWeight(goalKg, unit)}` }}
      drawKey={`${grouping}:${window.start.getTime()}`}
      selected={selected}
      onSelect={onSelect}
    />
  );
}
