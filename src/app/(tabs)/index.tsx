import { router } from 'expo-router';

import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TodayDashboard } from '@/features/today/today-dashboard';

export default function TodayScreen() {
  return (
    <Screen title="Today" backdropRoute="index" backdrop="faded" collapsibleTitle
      action={
        <Button variant="ghost" size="sm" accessibilityLabel="Open workout history" onPress={() => router.push('/history')}>
          <Icon name="history" size={18} />
          <Text>History</Text>
        </Button>
      }>
      <TodayDashboard />
    </Screen>
  );
}
