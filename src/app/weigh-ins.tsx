import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { WeighInList } from '@/features/weight/weigh-in-list';
import { removeWeighIn, useWeighInHistory } from '@/features/weight/use-weigh-ins';
import { useWeightUnit } from '@/features/weight/use-weight-unit';

/** Progress → Body weight → Weigh-ins: every weigh-in, newest first, each deletable. */
export default function WeighInsScreen() {
  const { weighIns, isLoading } = useWeighInHistory({ newestFirst: true });
  const { unit } = useWeightUnit();

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/progress');
  }

  return (
    <Screen title="Weigh-ins" subtitle="Every weigh-in, newest first." onBack={back}>
      <WeighInList weighIns={weighIns} isLoading={isLoading} unit={unit} onDelete={removeWeighIn} />
    </Screen>
  );
}
