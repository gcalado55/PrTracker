import { Screen } from '@/components/screen';
import { GlassCard } from '@/components/glass/glass-card';
import { CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function TodayScreen() {
  return (
    <Screen title="Today" backdropRoute="index" collapsibleTitle subtitle="Start a workout or pick today's plan.">
      <GlassCard>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>Placeholder screen from the Phase 0 UI spike.</CardDescription>
        </CardHeader>
      </GlassCard>
    </Screen>
  );
}
