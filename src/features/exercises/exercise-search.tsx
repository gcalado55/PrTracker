import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';

/** The search field, with a button to clear it. */
export function ExerciseSearch({ value, onChange }: { value: string; onChange: (query: string) => void }) {
  return (
    <View className="justify-center">
      <Input
        testID="exercise-search"
        className="h-12 pl-10 pr-11 sm:h-12"
        value={value}
        onChangeText={onChange}
        placeholder="Search exercises"
        accessibilityLabel="Search exercises"
        autoCorrect={false}
        returnKeyType="search"
      />
      <View pointerEvents="none" className="absolute left-3">
        <Icon name="search" size={18} color="muted-foreground" />
      </View>
      {value ? (
        <Pressable
          testID="exercise-search-clear"
          onPress={() => onChange('')}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          className="absolute right-0 h-12 w-11 items-center justify-center active:opacity-70">
          <Icon name="close" size={18} color="muted-foreground" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Nothing matches: offers to add an exercise with the name searched for. `within` names the filter in use. */
export function NoExercises({ search, within, onCreate }: { search: string; within?: string; onCreate: (name: string) => void }) {
  return (
    <View testID="exercise-no-results" className="gap-3">
      <Text accessibilityLiveRegion="polite" className="text-muted-foreground">
        {search ? `No exercises match “${search}”${within ? ` in ${within}` : ''}.` : 'No exercises here yet.'}
      </Text>
      <Button testID="exercise-create-from-search" variant="secondary" className="self-start" onPress={() => onCreate(search)}>
        <Icon name="add" size={18} />
        <Text className="shrink">{search ? `Add “${search}”` : 'Add exercise'}</Text>
      </Button>
    </View>
  );
}

/** A new phone before its first sync. Not the same as an empty list. */
export function LibraryNotSynced() {
  return (
    <Text className="text-muted-foreground">
      The shared exercises haven’t reached this phone yet. They download the first time it syncs. You can add your own now.
    </Text>
  );
}
