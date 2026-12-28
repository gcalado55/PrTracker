import { Screen } from '@/components/screen';
import { TodayDashboard } from '@/features/today/today-dashboard';

export default function TodayScreen() {
  return (
    <Screen title="Today" backdropRoute="index" collapsibleTitle>
      <TodayDashboard />
    </Screen>
  );
}
