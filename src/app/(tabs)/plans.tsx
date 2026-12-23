import { Screen } from '@/components/screen';
import { GlassCard } from '@/components/glass/glass-card';
import { CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function PlansScreen() {
  return (
    <Screen title="Plans" backdropRoute="plans" collapsibleTitle subtitle="Your training plans, like Monday Chest.">
      <GlassCard>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>Placeholder screen from the Phase 0 UI spike.</CardDescription>
        </CardHeader>
      </GlassCard>
    </Screen>
  );
}
