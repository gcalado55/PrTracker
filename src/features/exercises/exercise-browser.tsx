import * as React from 'react';
import { Pressable, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';

import { type Exercise, groupByRegion, type Region, REGIONS, searchExercises } from './exercise-model';
import { ExerciseRow } from './exercise-row';
import { ReadMessage } from './read-message';
import { useExercises, useRecentExercises } from './use-exercises';

const EVERY = 'all';

type Props = {
  /** What a row does: open the exercise, or pick it for a plan. */
  onPressExercise: (exercise: Exercise) => void;
  /** Offered with the name searched for when nothing matches. */
  onCreate: (name: string) => void;
  /** Shown between the filters and the list. */
  children?: React.ReactNode;
};

/** Search, body region filter and the active library, with recently done exercises first. */
export function ExerciseBrowser({ onPressExercise, onCreate, children }: Props) {
  const { active, status, retry } = useExercises();
  const recent = useRecentExercises(active);
  const [query, setQuery] = React.useState('');
  const [region, setRegion] = React.useState<Region | typeof EVERY>(EVERY);

  const search = query.trim();
  const filtering = search !== '' || region !== EVERY;
  const groups = groupByRegion(searchExercises(active, search, region === EVERY ? null : region));
  const regions = [
    { id: EVERY, label: 'All' },
    ...REGIONS.filter((r) => r.id === region || active.some((e) => e.region === r.id)),
  ] as const;

  const rows = (exercises: Exercise[]) => exercises.map((e) => <ExerciseRow key={e.id} exercise={e} onPress={() => onPressExercise(e)} />);

  return (
    <View testID="exercise-browser" className="gap-5">
      <View className="justify-center">
        <Input
          testID="exercise-search"
          className="h-12 pl-10 pr-11 sm:h-12"
          value={query}
          onChangeText={setQuery}
          placeholder="Search exercises"
          accessibilityLabel="Search exercises"
          autoCorrect={false}
          returnKeyType="search"
        />
        <View pointerEvents="none" className="absolute left-3">
          <Icon name="search" size={18} color="muted-foreground" />
        </View>
        {query ? (
          <Pressable
            testID="exercise-search-clear"
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            className="absolute right-0 h-12 w-11 items-center justify-center active:opacity-70">
            <Icon name="close" size={18} color="muted-foreground" />
          </Pressable>
        ) : null}
      </View>
      {status === 'ready' ? (
        <ChoiceChips testID="exercise-region" label="Body region" options={regions} value={region} onChange={setRegion} />
      ) : null}
      {children}

      <ReadMessage status={status} retry={retry} failed="Your exercises couldn’t be read." />
      {status === 'ready' && !filtering && recent.status === 'failed' ? (
        <ReadMessage status={recent.status} retry={recent.retry} failed="Your recent exercises couldn’t be read." />
      ) : null}
      {status === 'ready' && !active.length ? (
        <Text className="text-muted-foreground">The shared exercises haven’t reached this phone yet. They download the first time it syncs. You can add your own now.</Text>
      ) : null}
      {status === 'ready' && active.length > 0 && !groups.length ? (
        <View testID="exercise-no-results" className="gap-3">
          <Text accessibilityLiveRegion="polite" className="text-muted-foreground">
            {search ? `No exercises match “${search}”${region === EVERY ? '' : ` in ${regions.find((r) => r.id === region)?.label}`}.` : 'No exercises here yet.'}
          </Text>
          <Button testID="exercise-create-from-search" variant="secondary" className="self-start" onPress={() => onCreate(search)}>
            <Icon name="add" size={18} />
            <Text className="shrink">{search ? `Add “${search}”` : 'Add exercise'}</Text>
          </Button>
        </View>
      ) : null}

      {!filtering && recent.recent.length > 0 ? <Group testID="exercise-recent" title="Recent">{rows(recent.recent)}</Group> : null}
      {groups.map((group) => (
        <Group key={group.id} testID={`exercise-group-${group.id}`} title={group.label}>{rows(group.exercises)}</Group>
      ))}
    </View>
  );
}

function Group({ title, testID, children }: { title: string; testID: string; children: React.ReactNode }) {
  return (
    <View testID={testID}>
      <Text role="heading" aria-level={2} className="pb-2 text-base font-semibold">{title}</Text>
      {children}
    </View>
  );
}
