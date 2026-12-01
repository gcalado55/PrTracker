import { Screen } from '@/components/screen';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function PlansScreen() {
  return (
    <Screen title="Plans" subtitle="Your training plans, like Monday Chest.">
      <Card>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>Placeholder screen from the Phase 0 UI spike.</CardDescription>
        </CardHeader>
      </Card>
    </Screen>
  );
}
