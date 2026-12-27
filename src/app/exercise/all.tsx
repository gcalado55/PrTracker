import { router } from 'expo-router';

import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ExerciseBrowser } from '@/features/exercises/exercise-browser';
import { goBack } from '@/features/exercises/navigation';

/** Training → Exercises → All exercises: the whole library by body region. */
export default function AllExercisesScreen() {
  const create = (name: string) => router.navigate({ pathname: '/exercise/new', params: name ? { name } : {} });
  return (
    <Screen title="All exercises" backdropRoute="exercise/all" backdrop="faded" collapsibleTitle onBack={goBack}>
      <ExerciseBrowser
        onPressExercise={(exercise) => router.navigate({ pathname: '/exercise/[id]', params: { id: exercise.id } })}
        onCreate={create}>
        <Button testID="exercise-add" variant="secondary" className="self-start" onPress={() => create('')}>
          <Icon name="add" size={18} />
          <Text>Add exercise</Text>
        </Button>
      </ExerciseBrowser>
    </Screen>
  );
}
