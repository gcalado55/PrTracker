import { router } from 'expo-router';
import { View } from 'react-native';

import { Screen } from '@/components/screen';
import { Text } from '@/components/ui/text';
import { ExerciseRow } from '@/features/exercises/exercise-row';
import { goBack } from '@/features/exercises/navigation';
import { ReadMessage } from '@/features/exercises/read-message';
import { useExercises } from '@/features/exercises/use-exercises';

/** Training → Exercises → Archived. Open one to see its history or restore it. */
export default function ArchivedExercisesScreen() {
  const { archived, status, retry } = useExercises();
  return (
    <Screen
      title="Archived"
      subtitle="Hidden from your library. Open one to restore it."
      backdropRoute="exercise/archived"
      backdrop="faded"
      collapsibleTitle
      onBack={goBack}>
      <ReadMessage status={status} retry={retry} failed="Your archived exercises couldn’t be read." />
      {status === 'ready' && !archived.length ? <Text className="text-muted-foreground">No archived exercises.</Text> : null}
      <View>
        {archived.map((e) => (
          <ExerciseRow key={e.id} exercise={e} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })} />
        ))}
      </View>
    </Screen>
  );
}
