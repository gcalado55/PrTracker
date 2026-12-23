import { router } from 'expo-router';

import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TodayDashboard } from '@/features/today/today-dashboard';

export default function TodayScreen() {
  return (
    <Screen title="Today" backdropRoute="index" backdrop="faded" collapsibleTitle subtitle="Start a workout or pick today's plan."
      action={
        <Button variant="ghost" size="sm" accessibilityLabel="Open workout history" onPress={() => router.push('/history')}>
          <Icon name="history" size={18} color="muted-foreground" />
          <Text>History</Text>
        </Button>
      }>
      <TodayDashboard />
    </Screen>
  );
}
