import { Screen } from '@/components/screen';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function HistoryScreen() {
  return (
    <Screen title="History" subtitle="Every workout you have logged.">
      <Card>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>Placeholder screen from the Phase 0 UI spike.</CardDescription>
        </CardHeader>
      </Card>
    </Screen>
  );
}
