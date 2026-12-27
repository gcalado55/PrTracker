import { router, useLocalSearchParams } from 'expo-router';
import * as React from 'react';

import { Screen } from '@/components/screen';
import { Text } from '@/components/ui/text';
import { ExerciseHistory } from '@/features/exercises/exercise-history';
import { MEASURES } from '@/features/exercises/exercise-model';
import { ReadMessage } from '@/features/exercises/read-message';
import { sessionsByMonth } from '@/features/exercises/session-months';
import { useExerciseHistory } from '@/features/exercises/use-exercise-history';
import { useExercise } from '@/features/exercises/use-exercises';
import { formatMonthYear } from '@/features/weight/format';
import { useWeightUnit } from '@/features/weight/use-weight-unit';
import { yearsOf } from '@/features/weight/weigh-in-months';

/** An exercise → History: every session by month, one year at a time, laid out like Weigh-ins. */
export default function ExerciseHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { exercise, status, retry } = useExercise(id);
  const history = useExerciseHistory(id);
  const { unit } = useWeightUnit();
  const { sessions } = history;
  const measure = exercise ? MEASURES[exercise.kind][0] : null;
  const months = React.useMemo(() => (measure ? sessionsByMonth(sessions, measure) : []), [sessions, measure]);
  const years = yearsOf(months);
  const [picked, setPicked] = React.useState<number | null>(null);
  // The newest year at first, and again if the picked year's last session was deleted.
  const year = picked !== null && years.includes(picked) ? picked : (years[0] ?? null);
  const count = sessions.length;

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/exercise/[id]', params: { id } });
  }

  return (
    <Screen
      title="History"
      subtitle={exercise ? `${exercise.name}${count ? ` · ${count} ${count === 1 ? 'session' : 'sessions'} since ${formatMonthYear(sessions[count - 1].date)}` : ''}` : undefined}
      backdropRoute="exercise/[id]/history"
      backdrop="faded"
      collapsibleTitle
      scrollKey={year ?? undefined}
      onBack={back}>
      <ReadMessage status={status} retry={retry} failed="This exercise couldn’t be read." />
      {status === 'ready' && !exercise ? <Text className="text-muted-foreground">This exercise no longer exists.</Text> : null}
      {exercise ? <ReadMessage status={history.status} retry={history.retry} failed="Your history couldn’t be read." /> : null}
      {exercise && history.status === 'ready' && !count ? <Text testID="history-empty" className="text-muted-foreground">Nothing recorded yet.</Text> : null}
      {/* Stays mounted when the last set goes, so the dialog that deleted it can close. */}
      {exercise ? <ExerciseHistory exercise={exercise} months={months} years={years} year={year} onYear={setPicked} unit={unit} /> : null}
    </Screen>
  );
}
