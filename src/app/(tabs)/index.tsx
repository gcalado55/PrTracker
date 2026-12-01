import { Screen } from '@/components/screen';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function TodayScreen() {
  return (
    <Screen title="Today" subtitle="Start a workout or pick today's plan.">
      <Card>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>Placeholder screen from the Phase 0 UI spike.</CardDescription>
        </CardHeader>
      </Card>
    </Screen>
  );
}
