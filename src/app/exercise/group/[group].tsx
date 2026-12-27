import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { choiceFor, countIn, exercisesIn, groupOf, hasLibrary } from '@/features/exercises/exercise-groups';
import { ExerciseSection } from '@/features/exercises/exercise-row';
import { LibraryNotSynced } from '@/features/exercises/exercise-search';
import { goBack, goToLibrary } from '@/features/exercises/navigation';
import { ReadMessage } from '@/features/exercises/read-message';
import { useExercises } from '@/features/exercises/use-exercises';

/** Training → Exercises → one muscle area (or Full body, Cardio, Other): its exercises. */
export default function ExerciseGroupScreen() {
  const group = groupOf(useLocalSearchParams<{ group: string }>().group);
  const { active, status, retry } = useExercises();

  if (!group) {
    return (
      <Screen title="Not found" backdropRoute="exercise/group" backdrop="faded" onBack={goBack}>
        <View className="gap-3">
          <Text testID="exercise-group-missing" className="text-muted-foreground">There’s no list here. The link may be old or mistyped.</Text>
          <Button variant="secondary" className="self-start" onPress={goToLibrary}>
            <Text>Back to exercises</Text>
          </Button>
        </View>
      </Screen>
    );
  }

  const count = countIn(group, active);
  return (
    <Screen
      title={group.label}
      subtitle={count ? `${count} ${count === 1 ? 'exercise' : 'exercises'}` : undefined}
      backdropRoute="exercise/group"
      backdrop="faded"
      collapsibleTitle
      onBack={goBack}>
      <Button
        testID="exercise-add"
        variant="secondary"
        className="self-start"
        onPress={() => router.navigate({ pathname: '/exercise/new', params: choiceFor(group) })}>
        <Icon name="add" size={18} />
        <Text>Add exercise</Text>
      </Button>
      <ReadMessage status={status} retry={retry} failed="Your exercises couldn’t be read." />
      {status === 'ready' && !hasLibrary(active) ? <LibraryNotSynced /> : null}
      {status === 'ready' && hasLibrary(active) && !count ? <Text className="text-muted-foreground">No exercises here yet.</Text> : null}
      {exercisesIn(group, active).map((section) => (
        <ExerciseSection
          key={section.id}
          testID={`exercise-section-${section.id}`}
          title={section.title}
          exercises={section.exercises}
          onPressExercise={(exercise) => router.navigate({ pathname: '/exercise/[id]', params: { id: exercise.id } })}
        />
      ))}
    </Screen>
  );
}
