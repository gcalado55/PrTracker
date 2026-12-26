import { router } from 'expo-router';
import * as React from 'react';

import { Screen } from '@/components/screen';
import { formatMonthYear } from '@/features/weight/format';
import { WeighInList } from '@/features/weight/weigh-in-list';
import { groupByMonth, yearsOf } from '@/features/weight/weigh-in-months';
import { removeWeighIn, useWeighInHistory } from '@/features/weight/use-weigh-ins';
import { useWeightUnit } from '@/features/weight/use-weight-unit';

/** Progress → Body weight → Weigh-ins: every weigh-in by month, one year at a time. */
export default function WeighInsScreen() {
  const { weighIns, isLoading } = useWeighInHistory({ newestFirst: true });
  const { unit } = useWeightUnit();
  const months = React.useMemo(() => groupByMonth(weighIns), [weighIns]);
  const years = yearsOf(months);
  const [picked, setPicked] = React.useState<number | null>(null);
  // The newest year at first, and again if the picked year's last weigh-in was deleted.
  const year = picked !== null && years.includes(picked) ? picked : (years[0] ?? null);

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/progress');
  }

  const first = weighIns[weighIns.length - 1];
  const subtitle = first
    ? `${weighIns.length} since ${formatMonthYear(first.measuredAt)}.`
    : 'Every weigh-in, month by month.';

  return (
    <Screen
      title="Weigh-ins"
      backdropRoute="weigh-ins"
      backdrop="faded"
      collapsibleTitle
      subtitle={subtitle}
      scrollKey={year ?? undefined}
      onBack={back}>
      <WeighInList
        months={months}
        years={years}
        year={year}
        onYear={setPicked}
        isLoading={isLoading}
        unit={unit}
        onDelete={removeWeighIn}
      />
    </Screen>
  );
}
