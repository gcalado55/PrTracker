import { Screen } from '@/components/screen';
import { GlassCard } from '@/components/glass/glass-card';
import { CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function HistoryScreen() {
  return (
    <Screen title="History" backdropRoute="history" collapsibleTitle subtitle="Every workout you have logged.">
      <GlassCard>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>Placeholder screen from the Phase 0 UI spike.</CardDescription>
        </CardHeader>
      </GlassCard>
    </Screen>
  );
}
