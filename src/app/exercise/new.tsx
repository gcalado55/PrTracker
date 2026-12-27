import { router, useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/screen';
import { ExerciseForm } from '@/features/exercises/exercise-form';
import { startingChoice } from '@/features/exercises/exercise-groups';
import { goBack } from '@/features/exercises/navigation';
import { useExerciseActions, useExercises } from '@/features/exercises/use-exercises';

/** Training → Exercises → Add exercise. `?name=` starts with the name searched for, `?region=&muscle=` with the list it was opened from. */
export default function NewExerciseScreen() {
  const { name, region, muscle } = useLocalSearchParams<{ name?: string; region?: string; muscle?: string }>();
  const { all } = useExercises();
  const { createExercise } = useExerciseActions();
  // Replaces this screen, so Back from the exercise returns to the library.
  const open = (id: string) => router.replace({ pathname: '/exercise/[id]', params: { id } });

  return (
    <Screen title="Add exercise" backdropRoute="exercise/new" backdrop="faded" collapsibleTitle onBack={goBack}>
      <ExerciseForm
        initial={{ name, ...startingChoice(region, muscle) }}
        suggestFrom={all}
        onSuggestion={(exercise) => open(exercise.id)}
        submitLabel="Add exercise"
        onSubmit={async (input) => open(await createExercise(input))}
      />
    </Screen>
  );
}
