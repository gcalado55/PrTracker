import { router } from 'expo-router';
import * as React from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';

import type { BodyView } from './body-map-shapes';
import { hasLibrary } from './exercise-groups';
import { ExerciseHome } from './exercise-home';
import { type Exercise, groupByRegion, searchExercises } from './exercise-model';
import { ExerciseSection } from './exercise-row';
import { ExerciseSearch, LibraryNotSynced, NoExercises } from './exercise-search';
import { ReadMessage } from './read-message';
import { useExercises } from './use-exercises';

/** Training → Exercises: search, or the body map and the other ways into the library. */
export function ExercisesPage() {
  const { active, archived, status, retry } = useExercises();
  const [query, setQuery] = React.useState('');
  const [view, setView] = React.useState<BodyView>('front');

  const search = query.trim();
  const found = search ? groupByRegion(searchExercises(active, search)) : [];
  // navigate, not push: a quick double tap must not open the same page twice.
  const create = (name: string) => router.navigate({ pathname: '/exercise/new', params: name ? { name } : {} });
  const open = (exercise: Exercise) => router.navigate({ pathname: '/exercise/[id]', params: { id: exercise.id } });

  return (
    <View className="gap-5">
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          <ExerciseSearch value={query} onChange={setQuery} />
        </View>
        <Button testID="exercise-add" variant="secondary" size="icon" className="h-12 w-12" accessibilityLabel="Add exercise" onPress={() => create('')}>
          <Icon name="add" size={20} />
        </Button>
      </View>
      <ReadMessage status={status} retry={retry} failed="Your exercises couldn’t be read." />
      {status === 'ready' && search && !hasLibrary(active) ? <LibraryNotSynced /> : null}
      {status === 'ready' && search && hasLibrary(active) && !found.length ? <NoExercises search={search} onCreate={create} /> : null}
      {found.map((group) => (
        <ExerciseSection key={group.id} testID={`exercise-group-${group.id}`} title={group.label} exercises={group.exercises} onPressExercise={open} />
      ))}
      {status === 'ready' && !search ? (
        <ExerciseHome
          active={active}
          archivedCount={archived.length}
          view={view}
          onViewChange={setView}
          onPressGroup={(group) => router.navigate({ pathname: '/exercise/group/[group]', params: { group } })}
          onPressAll={() => router.navigate('/exercise/all')}
          onPressArchived={() => router.navigate('/exercise/archived')}
        />
      ) : null}
    </View>
  );
}
