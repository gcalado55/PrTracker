import { Screen } from '@/components/screen';
import { WeighInList } from '@/features/weight/weigh-in-list';
import { WeightCard } from '@/features/weight/weight-card';
import { useWeighIns } from '@/features/weight/use-weigh-ins';
import { useWeightUnit } from '@/features/weight/use-weight-unit';

export default function ProgressScreen() {
  const { weighIns, add, remove } = useWeighIns();
  const { unit } = useWeightUnit();

  return (
    <Screen
      title="Progress"
      backdrop="faded"
      backdropRoute="/progress"
      backdropOpacity={0.55}
      subtitle="Body weight and personal records."
      // The body weight card stays in view while the history scrolls under it.
      pinned={<WeightCard weighIns={weighIns} unit={unit} onLog={add} />}>
      <WeighInList weighIns={weighIns} unit={unit} onDelete={remove} />
    </Screen>
  );
}
