import { router, useLocalSearchParams } from 'expo-router';

import { PagedScreen } from '@/components/progress-paged-screen';
import { Text } from '@/components/ui/text';
import { ExercisesPage } from '@/features/exercises/exercises-page';

/** Training: Plans and Exercises, side by side. `?page=exercises` opens the second. */
export default function TrainingScreen() {
  const { page } = useLocalSearchParams<{ page?: string }>();

  return (
    <PagedScreen
      title="Training"
      subtitle="Your plans and exercises."
      backdropRoute="training"
      elastic
      showLabels
      activePage={page ?? 'plans'}
      onPageChange={(key) => router.setParams({ page: key })}
      pages={[
        {
          key: 'plans',
          label: 'Plans',
          content: <Text className="text-muted-foreground">Weekly plans aren’t available yet. You can browse exercises and add your own.</Text>,
        },
        { key: 'exercises', label: 'Exercises', content: <ExercisesPage /> },
      ]}
    />
  );
}
