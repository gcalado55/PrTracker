import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { GlassCard } from '@/components/glass/glass-card';
import { CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function HistoryScreen() {
  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <Screen title="History" backdropRoute="history" collapsibleTitle subtitle="Every workout you have logged." onBack={back}>
      <GlassCard>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>Workout history will be available here.</CardDescription>
        </CardHeader>
      </GlassCard>
    </Screen>
  );
}
