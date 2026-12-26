import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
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
  const [visits, setVisits] = React.useState(0);
  useFocusEffect(React.useCallback(() => () => {
    const tabs = navigation.getState();
    if (tabs && tabs.routes[tabs.index]?.name !== 'water') setVisits((count) => count + 1);
  }, [navigation]));
  // A tapped reminder brings a new `from`, which starts it over too.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const visit = `${visits}:${from ?? ''}`;

  return (
    <PagedScreen
      title="Water"
      subtitle="What you drink, day by day."
      backdropRoute="water"
      elastic
      resetKey={visit}
      pages={[
        { key: 'log', label: 'Log', content: <WaterLog now={now} unit={unit} goalRead={goals} goals={goals.goals} firstRead={first} first={first.first} /> },
        { key: 'trend', label: 'Trend', content: <WaterTrend now={now} unit={unit} goalRead={goals} goals={goals.goals} firstRead={first} first={first.first} /> },
      ]}
    />
  );
}
