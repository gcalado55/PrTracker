import { Screen } from '@/components/screen';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function ProgressScreen() {
  return (
    <Screen title="Progress" subtitle="Body weight and personal records.">
      <Card>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>Placeholder screen from the Phase 0 UI spike.</CardDescription>
        </CardHeader>
      </Card>
    </Screen>
  );
}
