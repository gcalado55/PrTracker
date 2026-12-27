import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';

import { BodyMap } from './body-map';
import type { BodyView } from './body-map-shapes';
import { countIn, type GroupId, groupOf, hasLibrary } from './exercise-groups';
import type { Exercise } from './exercise-model';
import { LibraryNotSynced } from './exercise-search';

type Props = {
  active: readonly Exercise[];
  archivedCount: number;
  /** Which side of the body shows. The page keeps it, so it survives a search. */
  view: BodyView;
  onViewChange: (view: BodyView) => void;
  onPressGroup: (group: GroupId) => void;
  onPressAll: () => void;
  onPressArchived: () => void;
};

/** The ways into the library: the body map with its buttons, and the remaining lists. */
export function ExerciseHome({ active, archivedCount, view, onViewChange, onPressGroup, onPressAll, onPressArchived }: Props) {
  const countOf = (id: GroupId) => {
    const group = groupOf(id);
    return group ? countIn(group, active) : 0;
  };

  return (
    <View testID="exercise-home" className="gap-6">
      {/* Before the first sync a map would only show zeros. The person's own exercises stay reachable below. */}
      {hasLibrary(active) ? <BodyMap view={view} onViewChange={onViewChange} countOf={countOf} onPressArea={onPressGroup} /> : <LibraryNotSynced />}
      <View>
        {countOf('other') ? <ListRow testID="exercise-open-other" label="Other" count={countOf('other')} onPress={() => onPressGroup('other')} /> : null}
        {active.length ? <ListRow testID="exercise-open-all" label="All exercises" count={active.length} onPress={onPressAll} /> : null}
        {archivedCount ? <ListRow testID="exercise-archived" label="Archived" count={archivedCount} onPress={onPressArchived} /> : null}
      </View>
    </View>
  );
}

/** Opens a list. */
function ListRow({ label, count, onPress, testID }: { label: string; count: number; onPress: () => void; testID: string }) {
  return (
    <View>
      <Separator />
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${count} ${count === 1 ? 'exercise' : 'exercises'}`}
        className="min-h-14 flex-row items-center gap-3 py-2 active:opacity-70">
        {/* With large text the count moves under the label, which would otherwise break inside a word. */}
        <View className="flex-1 flex-row flex-wrap items-center justify-between gap-x-3">
          <Text className="font-medium">{label}</Text>
          <Text className="text-muted-foreground text-sm">{count}</Text>
        </View>
        <Icon name="next" size={16} color="muted-foreground" />
      </Pressable>
    </View>
  );
}
