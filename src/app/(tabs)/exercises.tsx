import { Screen } from '@/components/screen';
import { GlassCard } from '@/components/glass/glass-card';
import { CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function ExercisesScreen() {
  return (
    <Screen title="Exercises" backdropRoute="exercises" collapsibleTitle subtitle="Your exercise library.">
      <GlassCard>
        <CardHeader>
          <CardTitle>Coming soon</CardTitle>
          <CardDescription>Exercise management will be available here.</CardDescription>
        </CardHeader>
      </GlassCard>
    </Screen>
  );
}
