import { useLocalSearchParams } from 'expo-router';
import * as React from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { ExerciseForm } from '@/features/exercises/exercise-form';
import type { Equipment, Region } from '@/features/exercises/exercise-model';
import { goBack } from '@/features/exercises/navigation';
import { ReadMessage } from '@/features/exercises/read-message';
import { useExerciseHistory } from '@/features/exercises/use-exercise-history';
import { useExercise, useExerciseActions } from '@/features/exercises/use-exercises';

/** Edit or archive one of the user's own exercises. */
export default function EditExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { exercise, status, retry } = useExercise(id);
  const history = useExerciseHistory(id);
  const { updateExercise, archiveExercise } = useExerciseActions();
  const [archiveFailed, setArchiveFailed] = React.useState(false);
  const kindLocked = history.sets.length ? 'The type can’t change once sets are recorded.' : null;

  return (
    <Screen title="Edit exercise" backdropRoute="exercise/[id]/edit" backdrop="faded" collapsibleTitle onBack={goBack}>
      <ReadMessage status={status} retry={retry} failed="This exercise couldn’t be read." />
      {status === 'ready' && !exercise ? <Text className="text-muted-foreground">This exercise no longer exists.</Text> : null}
      {exercise && !exercise.isOwn ? <Text className="text-muted-foreground">Shared exercises can’t be edited.</Text> : null}
      {exercise?.isOwn ? (
        <>
          <ExerciseForm
            initial={{ ...exercise, region: exercise.region as Region, equipment: exercise.equipment as Equipment }}
            kindLocked={kindLocked}
            submitLabel="Save"
            onSubmit={async (input) => {
              await updateExercise(id, input);
              goBack();
            }}
          />
          {!exercise.isArchived ? (
            <View className="gap-3 pt-4">
              <Separator />
              <Text className="text-muted-foreground text-sm">Archiving hides this exercise from your library and keeps its history. You can restore it at any time.</Text>
              {archiveFailed ? <Text accessibilityLiveRegion="polite" className="text-destructive text-sm">Couldn’t archive this exercise. Try again.</Text> : null}
              <Button testID="exercise-archive" variant="outline" className="self-start" onPress={() => {
                setArchiveFailed(false);
                archiveExercise(id).then(goBack, () => setArchiveFailed(true));
              }}>
                <Icon name="archive" size={18} />
                <Text>Archive exercise</Text>
              </Button>
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
