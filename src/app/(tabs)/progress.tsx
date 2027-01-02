import { PagedScreen } from '@/components/progress-paged-screen';
import { GoalSection, WeekSection } from '@/features/weight/log-sections';
import { useGoalWeight } from '@/features/weight/use-goal-weight';
import { useWeighInHistory, useWeighIns } from '@/features/weight/use-weigh-ins';
import { useWeightUnit } from '@/features/weight/use-weight-unit';
import { WeightCard } from '@/features/weight/weight-card';
import { WeightTrend } from '@/features/weight/weight-trend';
import { MuscleProgress } from '@/features/exercises/muscle-progress';

/**
 * Progress: two pages you swipe between. Log first (today's weight, the goal, this week's
 * weigh-ins), then Trend (the chart).
 */
export default function ProgressScreen() {
  const { weighIns, add } = useWeighIns();
  const history = useWeighInHistory();
  const { unit } = useWeightUnit();
  const { goal, canChange, setGoal } = useGoalWeight();

  return (
    <PagedScreen
      title="Progress"
      subtitle="Body weight and training activity."
      backdrop="faded"
      backdropRoute="progress"
      elastic
      pages={[
        {
          key: 'log',
          label: 'Log',
          content: (
            <>
              <WeightCard weighIns={weighIns} unit={unit} onLog={add} />
              <GoalSection weighIns={weighIns} goal={goal} canChange={canChange} unit={unit} onSave={setGoal} />
              <WeekSection weighIns={weighIns} />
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
        {
          key: 'muscles',
          label: 'Muscles',
          content: <MuscleProgress />,
        },
      ]}
    />
  );
}
