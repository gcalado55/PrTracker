import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';

import { type Exercise, exerciseSummary } from './exercise-model';

/** One exercise in a list. Plain, not glass: the library shows more than a hundred. */
export function ExerciseRow({ exercise, onPress, note }: { exercise: Exercise; onPress: () => void; note?: string }) {
  const summary = [exerciseSummary(exercise), note].filter(Boolean).join(' · ');
  return (
    <View>
      <Separator />
      <Pressable
        testID={`exercise-row-${exercise.id}`}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${exercise.name}, ${summary}`}
        className="min-h-14 flex-row items-center gap-3 py-2 active:opacity-70">
        <View className="flex-1">
          <Text className="font-medium">{exercise.name}</Text>
          <Text className="text-muted-foreground text-sm">{summary}</Text>
        </View>
        <Icon name="next" size={16} color="muted-foreground" />
      </Pressable>
    </View>
  );
}
