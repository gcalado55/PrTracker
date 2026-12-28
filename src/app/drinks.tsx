import { router, useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/screen';
import { DrinkList } from '@/features/water/drink-list';
import { WaterReadError } from '@/features/water/read-status';
import { useNow } from '@/features/water/use-water';
import { useVolumeUnit } from '@/features/water/use-volume-unit';
import { parseDayKey, startOfDay } from '@/features/water/water-model';

/** Water → History: every drink by day, one month at a time. `day` (YYYY-MM-DD) starts open. */
export default function DrinksScreen() {
  const { day } = useLocalSearchParams<{ day?: string }>();
  const now = useNow();
  const { unit, read: unitRead } = useVolumeUnit();
  const today = startOfDay(now);
  const asked = parseDayKey(day);

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/water');
  }

  return (
    <Screen title="History" subtitle="Tap a day to see or change its drinks." backdropRoute="drinks" backdrop="faded" collapsibleTitle onBack={back}>
      {unitRead.ready
        ? <DrinkList day={asked && asked < today ? asked : today} now={now} unit={unit} />
        : <WaterReadError reads={[unitRead]} />}
    </Screen>
  );
}
