import { router, useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/screen';
import { ExerciseForm } from '@/features/exercises/exercise-form';
import { goBack } from '@/features/exercises/navigation';
import { useExerciseActions, useExercises } from '@/features/exercises/use-exercises';

/** Training → Exercises → Add exercise. `?name=` starts with the name searched for. */
export default function NewExerciseScreen() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  const { all } = useExercises();
  const { createExercise } = useExerciseActions();
  // Replaces this screen, so Back from the exercise returns to the library.
  const open = (id: string) => router.replace({ pathname: '/exercise/[id]', params: { id } });

  return (
    <Screen title="Add exercise" backdropRoute="exercise/new" backdrop="faded" collapsibleTitle onBack={goBack}>
      <ExerciseForm
        initial={{ name }}
        suggestFrom={all}
        onSuggestion={(exercise) => open(exercise.id)}
        submitLabel="Add exercise"
        onSubmit={async (input) => open(await createExercise(input))}
      />
    </Screen>
  );
}
