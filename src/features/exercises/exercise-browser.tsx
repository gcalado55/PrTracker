import * as React from 'react';
import { View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';

import { hasLibrary } from './exercise-groups';
import { type Exercise, groupByRegion, type Region, REGIONS, searchExercises } from './exercise-model';
import { ExerciseSection } from './exercise-row';
import { ExerciseSearch, LibraryNotSynced, NoExercises } from './exercise-search';
import { ReadMessage } from './read-message';
import { useExercises } from './use-exercises';

const EVERY = 'all';

type Props = {
  /** What a row does: open the exercise, or pick it for a plan. */
  onPressExercise: (exercise: Exercise) => void;
  /** Offered with the name searched for when nothing matches. */
  onCreate: (name: string) => void;
  /** Shown between the filters and the list. */
  children?: React.ReactNode;
};

/** Search, body region filter and the active library by body region. */
export function ExerciseBrowser({ onPressExercise, onCreate, children }: Props) {
  const { active, status, retry } = useExercises();
  const [query, setQuery] = React.useState('');
  const [region, setRegion] = React.useState<Region | typeof EVERY>(EVERY);

  const search = query.trim();
  const groups = groupByRegion(searchExercises(active, search, region === EVERY ? null : region));
  const regions = [
    { id: EVERY, label: 'All' },
    ...REGIONS.filter((r) => r.id === region || active.some((e) => e.region === r.id)),
  ] as const;

  return (
    <View testID="exercise-browser" className="gap-5">
      <ExerciseSearch value={query} onChange={setQuery} />
      {status === 'ready' ? (
        <ChoiceChips testID="exercise-region" label="Body region" options={regions} value={region} onChange={setRegion} />
      ) : null}
      {children}

      <ReadMessage status={status} retry={retry} failed="Your exercises couldn’t be read." />
      {status === 'ready' && !hasLibrary(active) ? <LibraryNotSynced /> : null}
      {status === 'ready' && hasLibrary(active) && !groups.length ? (
        <NoExercises search={search} within={regions.find((r) => r.id === region && r.id !== EVERY)?.label} onCreate={onCreate} />
      ) : null}

      {groups.map((group) => (
        <ExerciseSection key={group.id} testID={`exercise-group-${group.id}`} title={group.label} exercises={group.exercises} onPressExercise={onPressExercise} />
      ))}
    </View>
  );
}
