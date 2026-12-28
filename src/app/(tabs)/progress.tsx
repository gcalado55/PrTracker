import { router } from 'expo-router';

import { Icon } from '@/components/icon';
import { PagedScreen } from '@/components/progress-paged-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useGoalWeight } from '@/features/weight/use-goal-weight';
import { useWeighInHistory, useWeighIns } from '@/features/weight/use-weigh-ins';
import { useWeightUnit } from '@/features/weight/use-weight-unit';
import { WeightLog } from '@/features/weight/weight-log';
import { WeightTrend } from '@/features/weight/weight-trend';

/**
 * Progress: two pages you swipe between. Log first (this week, the scale
 * and today's weight), then Trend (the chart).
 */
export default function ProgressScreen() {
  const { weighIns, isLoading, add } = useWeighIns();
  const history = useWeighInHistory();
  const { unit } = useWeightUnit();
  const { goal, ready, canChange, setGoal } = useGoalWeight();

  return (
    <PagedScreen
      title="Progress"
      subtitle="Your weight, day by day."
      action={
        // The same button as Water's History.
        <Button testID="weight-history" variant="ghost" size="sm" accessibilityLabel="See every weigh-in" onPress={() => router.push('/weigh-ins')}>
          <Icon name="list" size={18} />
          <Text>Weigh-ins</Text>
        </Button>
      }
      backdropRoute="progress"
      keyboardInsets
      elastic
      pages={[
        {
          key: 'log',
          label: 'Log',
          // Waits for the goal, because it decides whether the week is at the top.
          content: !ready || isLoading ? null : (
            <WeightLog weighIns={weighIns} unit={unit} goal={goal} canChangeGoal={canChange} onLog={add} onGoal={setGoal} />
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
