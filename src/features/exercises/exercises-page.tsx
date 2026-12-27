import { router } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

import { ExerciseBrowser } from './exercise-browser';
import { useExercises } from './use-exercises';

/** Training → Exercises. */
export function ExercisesPage() {
  const { archived } = useExercises();
  const create = (name: string) => router.push({ pathname: '/exercise/new', params: name ? { name } : {} });

  return (
    <ExerciseBrowser
      onPressExercise={(exercise) => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })}
      onCreate={create}>
      <View className="flex-row flex-wrap gap-2">
        <Button testID="exercise-add" variant="secondary" onPress={() => create('')}>
          <Icon name="add" size={18} />
          <Text>Add exercise</Text>
        </Button>
        {archived.length ? (
          <Button testID="exercise-archived" variant="ghost" onPress={() => router.push('/exercise/archived')}>
            <Icon name="archive" size={18} />
            <Text>Archived ({archived.length})</Text>
          </Button>
        ) : null}
      </View>
    </ExerciseBrowser>
  );
}
