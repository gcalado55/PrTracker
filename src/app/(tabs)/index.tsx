import { Screen } from '@/components/screen';
import { TodayDashboard } from '@/features/today/today-dashboard';

export default function TodayScreen() {
  return (
    <Screen title="Today" backdropRoute="index" backdrop="faded" collapsibleTitle subtitle="Start a workout or pick today's plan.">
      <TodayDashboard />
    </Screen>
  );
}
