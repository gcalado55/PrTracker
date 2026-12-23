import { Screen } from '@/components/screen';
import { WeighInList } from '@/features/weight/weigh-in-list';
import { WeightCard } from '@/features/weight/weight-card';
import { WeightLogCard } from '@/features/weight/weight-log-card';
import { useWeighIns } from '@/features/weight/use-weigh-ins';
import { useWeightUnit } from '@/features/weight/use-weight-unit';

export default function ProgressScreen() {
  const { weighIns, add, remove } = useWeighIns();
  const { unit } = useWeightUnit();

  return (
    <Screen
      title="Progress"
      collapsibleTitle
      backdrop="faded"
      backdropRoute="/progress"
      backdropOpacity={0.55}
      contentMaxWidth={600}>
      <WeightCard weighIns={weighIns} unit={unit} />
      <WeightLogCard unit={unit} onLog={add} />
      <WeighInList weighIns={weighIns} unit={unit} onDelete={remove} />
    </Screen>
  );
}
