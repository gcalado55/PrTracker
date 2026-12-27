import { router, useLocalSearchParams } from 'expo-router';
import * as React from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { PagedScreen } from '@/components/progress-paged-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { type Exercise, exerciseSummary, KINDS, type SetValues, startingValues } from '@/features/exercises/exercise-model';
import { ExerciseProgress } from '@/features/exercises/exercise-progress';
import { goBack } from '@/features/exercises/navigation';
import { ReadMessage } from '@/features/exercises/read-message';
import { RecordSets } from '@/features/exercises/record-sets';
import { useExerciseHistory } from '@/features/exercises/use-exercise-history';
import { useExercise, useExerciseActions } from '@/features/exercises/use-exercises';
import { useWeightUnit } from '@/features/weight/use-weight-unit';
import type { WeightUnit } from '@/lib/units';

/** One exercise, on two pages: its progress first, then logging sets. Every single set is one tap away, in its history. */
export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { exercise, status, retry } = useExercise(id);
  const history = useExerciseHistory(id);
  const { unit } = useWeightUnit();
  const [page, setPage] = React.useState('progress');
  // Archiving takes the second page away, so go back to the first, also after restoring it.
  if (exercise?.isArchived && page !== 'progress') setPage('progress');

  const progress = {
    key: 'progress',
    label: 'Progress',
    content: (
      <>
        <ReadMessage status={status} retry={retry} failed="This exercise couldn’t be read." />
        {status === 'ready' && !exercise ? <Text className="text-muted-foreground">This exercise no longer exists.</Text> : null}
        {exercise?.isArchived ? <ArchivedNotice id={id} /> : null}
        {exercise ? <ReadMessage status={history.status} retry={history.retry} failed="Your history couldn’t be read." /> : null}
        {exercise && history.status === 'ready' && !history.sessions.length ? (
          <View testID="exercise-empty" className="gap-4">
            <Text className="text-muted-foreground">
              {exercise.isArchived ? 'Nothing was recorded for this exercise.' : 'Nothing recorded yet. Your progress shows here after your first set.'}
            </Text>
            {exercise.isArchived ? null : (
              <Button testID="exercise-log-first" className="self-start" onPress={() => setPage('log')}>
                <Text>Log a set</Text>
              </Button>
            )}
          </View>
        ) : null}
        {exercise && history.sessions.length ? (
          <ExerciseProgress
            key={exercise.kind}
            exercise={exercise}
            sessions={history.sessions}
            unit={unit}
            onHistory={() => router.push({ pathname: '/exercise/[id]/history', params: { id } })}
          />
        ) : null}
      </>
    ),
  };
  // An archived exercise takes no sets until it's restored.
  const log = exercise && !exercise.isArchived ? [{
    key: 'log',
    label: 'Log sets',
    content: (
      <>
        <ReadMessage status={status} retry={retry} failed="This exercise couldn’t be read." />
        <ReadMessage status={history.status} retry={history.retry} failed="Your history couldn’t be read." />
        <Record key={`${id}:${exercise.kind}:${unit}`} exercise={exercise} history={history} unit={unit} />
      </>
    ),
  }] : [];

  return (
    <PagedScreen
      title={exercise?.name ?? 'Exercise'}
      subtitle={exercise ? `${exerciseSummary(exercise)} · ${KINDS.find((k) => k.id === exercise.kind)?.label}` : undefined}
      backdropRoute="exercise/[id]/index"
      backdrop="faded"
      elastic
      keyboardInsets
      onBack={goBack}
      activePage={page}
      onPageChange={setPage}
      action={exercise?.isOwn ? (
        <Button testID="exercise-edit" variant="ghost" size="sm" accessibilityLabel={`Edit ${exercise.name}`} onPress={() => router.push({ pathname: '/exercise/[id]/edit', params: { id } })}>
          <Icon name="edit" size={18} />
          <Text>Edit</Text>
        </Button>
      ) : undefined}
      pages={[progress, ...log]}
    />
  );
}

/** Waits for the history once, to start from the latest set. After that it stays, so a failed read never clears what's typed. */
function Record({ exercise, history, unit }: { exercise: Exercise; history: ReturnType<typeof useExerciseHistory>; unit: WeightUnit }) {
  const [start, setStart] = React.useState<SetValues | null>(null);
  if (!start && history.status === 'ready') setStart(startingValues(exercise.kind, history.sets));
  return start ? <RecordSets exercise={exercise} unit={unit} start={start} /> : null;
}

function ArchivedNotice({ id }: { id: string }) {
  const { restoreExercise } = useExerciseActions();
  const [failed, setFailed] = React.useState(false);
  return (
    <View testID="exercise-archived-notice" className="bg-foreground/5 gap-3 rounded-lg p-4">
      <Text className="text-sm">Archived. It’s hidden from your library, and its history is kept. Restore it to log more sets.</Text>
      {failed ? <Text accessibilityLiveRegion="polite" className="text-destructive text-sm">Couldn’t restore this exercise. Try again.</Text> : null}
      <Button testID="exercise-restore" variant="secondary" className="self-start" onPress={() => {
        setFailed(false);
        restoreExercise(id).catch(() => setFailed(true));
      }}>
        <Text>Restore</Text>
      </Button>
    </View>
  );
}
