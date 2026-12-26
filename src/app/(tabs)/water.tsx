import { useFocusEffect, useNavigation } from 'expo-router';
import * as React from 'react';

import { PagedScreen } from '@/components/progress-paged-screen';
import { useFirstEntry, useNow, useWaterGoals } from '@/features/water/use-water';
import { useVolumeUnit } from '@/features/water/use-volume-unit';
import { WaterLog } from '@/features/water/water-log';
import { WaterTrend } from '@/features/water/water-trend';

/** Water: two pages you swipe between. Log (one day's drinks and the goal), then Trend (the graph). */
export default function WaterScreen() {
  const now = useNow();
  const { unit } = useVolumeUnit();
  const goals = useWaterGoals();
  const first = useFirstEntry();
  // Changing tab starts Water over, so it always opens on Log, today. Opening Drinks
  // on top doesn't: coming back shows the same day.
  const navigation = useNavigation();
  const [visit, setVisit] = React.useState(0);
  useFocusEffect(React.useCallback(() => () => {
    const tabs = navigation.getState();
    if (tabs && tabs.routes[tabs.index]?.name !== 'water') setVisit((count) => count + 1);
  }, [navigation]));

  return (
    <PagedScreen
      title="Water"
      subtitle="What you drink, day by day."
      backdropRoute="water"
      elastic
      resetKey={visit}
      pages={[
        { key: 'log', label: 'Log', content: <WaterLog key={visit} now={now} unit={unit} goalRead={goals} goals={goals.goals} firstRead={first} first={first.first} /> },
        { key: 'trend', label: 'Trend', content: <WaterTrend key={visit} now={now} unit={unit} goalRead={goals} goals={goals.goals} firstRead={first} first={first.first} /> },
      ]}
    />
  );
}
