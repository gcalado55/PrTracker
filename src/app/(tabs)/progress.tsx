import { PagedScreen } from '@/components/progress-paged-screen';
import { GoalSection, WeightWeek } from '@/features/weight/log-sections';
import { useGoalWeight } from '@/features/weight/use-goal-weight';
import { useWeighInHistory, useWeighIns } from '@/features/weight/use-weigh-ins';
import { useWeightUnit } from '@/features/weight/use-weight-unit';
import { WeightCard } from '@/features/weight/weight-card';
import { WeightTrend } from '@/features/weight/weight-trend';

/**
 * Progress: two pages you swipe between. Log first (with a goal, this week's weigh-ins;
 * then today's weight and the goal), then Trend (the chart).
 */
export default function ProgressScreen() {
  const { weighIns, isLoading, add } = useWeighIns();
  const history = useWeighInHistory();
  const { unit } = useWeightUnit();
  const { goal, ready, canChange, setGoal } = useGoalWeight();

  return (
    <PagedScreen
      title="Progress"
      subtitle="Body weight and personal records."
      backdropRoute="progress"
      elastic
      pages={[
        {
          key: 'log',
          label: 'Log',
          // Waits for the goal, because it decides whether the week is at the top.
          content: !ready || isLoading ? null : (
            <>
              {/* As on Water: without a goal there's nothing to track. */}
              {goal && weighIns.length ? <WeightWeek weighIns={weighIns} /> : null}
              <WeightCard weighIns={weighIns} unit={unit} onLog={add} />
              <GoalSection weighIns={weighIns} goal={goal} canChange={canChange} unit={unit} onSave={setGoal} />
            </>
          ),
        },
        {
          key: 'trend',
          label: 'Trend',
          content: (
            <WeightTrend weighIns={history.weighIns} isLoading={history.isLoading} unit={unit} goalKg={goal?.goalKg ?? null} />
          ),
        },
      ]}
    />
  );
}
