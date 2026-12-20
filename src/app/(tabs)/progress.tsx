import { PagedScreen } from '@/components/screen';
import { GoalSection, RecentSection, WeekSection } from '@/features/weight/log-sections';
import { useGoalWeight } from '@/features/weight/use-goal-weight';
import { useWeighInHistory, useWeighIns } from '@/features/weight/use-weigh-ins';
import { useWeightUnit } from '@/features/weight/use-weight-unit';
import { WeightCard } from '@/features/weight/weight-card';
import { WeightTrend } from '@/features/weight/weight-trend';

/**
 * Progress: two pages you swipe between. Log first (today's weight, the goal, this week's
 * weigh-ins, the recent ones), then Trend (the chart).
 */
export default function ProgressScreen() {
  const { weighIns, add } = useWeighIns();
  const history = useWeighInHistory();
  const { unit } = useWeightUnit();
  const { goal, canChange, setGoal } = useGoalWeight();

  return (
    <PagedScreen
      title="Progress"
      subtitle="Body weight and personal records."
      backdrop="faded"
      pages={[
        {
          key: 'log',
          label: 'Log',
          content: (
            <>
              <WeightCard weighIns={weighIns} unit={unit} onLog={add} />
              <GoalSection weighIns={weighIns} goal={goal} canChange={canChange} unit={unit} onSave={setGoal} />
              <WeekSection weighIns={weighIns} />
              <RecentSection weighIns={weighIns} unit={unit} />
            </>
          ),
        },
        {
          key: 'trend',
          label: 'Trend',
          content: <WeightTrend weighIns={history.weighIns} isLoading={history.isLoading} unit={unit} />,
        },
      ]}
    />
  );
}
