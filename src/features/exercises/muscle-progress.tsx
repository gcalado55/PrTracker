import * as React from 'react';
import { Pressable, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Text } from '@/components/ui/text';
import { powersync } from '@/db/database';
import { useWorkoutScope } from '../workouts/workout-scope';
import { useWorkouts, type WorkoutWatchDatabase } from '../workouts/use-workouts';
import { useExercises, type WatchDatabase } from './use-exercises';
import { GymManeBodyMap, bodyChoices } from './gymmane-body-map';
import { heatBounds, muscleHeat } from './muscle-heat';
import { labelChoice } from './exercise-editor';

const noAction = () => {};
export function MuscleProgress() {
  const { scope, current } = useWorkoutScope();
  const workouts = useWorkouts(powersync as unknown as WorkoutWatchDatabase, scope, current);
  const exercises = useExercises(powersync as unknown as WatchDatabase, scope.kind === 'account' ? scope.ownerId : null);
  const [range, setRange] = React.useState<'week' | 'month'>('week');
  const [focus, setFocus] = React.useState<string | null>(null);
  const ink = String(useCSSVariable('--color-foreground'));
  const accent = String(useCSSVariable('--color-primary-text'));
  const { start, end } = heatBounds(new Date(), range);
  const { counts, intensity } = workouts.data ? muscleHeat(workouts.data, exercises.rows, start, end) : { counts: {}, intensity: {} };
  const count = focus ? counts[focus] ?? 0 : 0;
  const label = focus ? labelChoice(bodyChoices[focus].id) : null;
  return <View className="gap-4">
    <View className="gap-2">
      <Text role="heading" aria-level={2} className="text-lg font-semibold">Muscle map</Text>
      <View className="flex-row gap-2">
        {(['week','month'] as const).map(value => <Pressable key={value} accessibilityRole="button"
          accessibilityState={{ selected: range === value }} onPress={() => { setRange(value); setFocus(null); }}
          className={range === value ? 'bg-accent min-h-12 justify-center rounded-full px-4' : 'min-h-12 justify-center rounded-full px-4 active:bg-foreground/10'}>
          <Text className={range === value ? 'font-semibold text-primary-text' : 'text-muted-foreground'}>{value === 'week' ? 'This week' : '30 days'}</Text>
        </Pressable>)}
      </View>
    </View>
    {workouts.loading || exercises.loading ? <Text className="text-muted-foreground">Loading muscle activity…</Text>
      : workouts.error || exercises.error ? <View className="gap-2">
          <Text accessibilityRole="alert" className="text-destructive">Could not load muscle activity.</Text>
          <Pressable accessibilityRole="button" onPress={() => { workouts.retry(); exercises.retry(); }} className="min-h-12 justify-center">
            <Text className="font-semibold text-primary-text">Try again</Text>
          </Pressable>
        </View>
      : <GymManeBodyMap muscle={null} region={null} ink={ink} accent={accent}
          onMuscle={noAction} onRegion={noAction} heat={intensity} focus={focus} onFocus={setFocus}/>}
    <View className="flex-row items-center gap-2">
      <Text className="text-xs text-muted-foreground">Low</Text>
      <View className="flex-1 flex-row gap-1">
        {[0, 0.25, 0.5, 0.75, 1].map(level => <View key={level} className="h-2 flex-1 rounded-sm"
          style={{ backgroundColor: level ? accent : ink, opacity: level ? 0.28 + 0.72 * level : 0.24 }}/>)}
      </View>
      <Text className="text-xs text-muted-foreground">High</Text>
    </View>
    <Text accessibilityLiveRegion="polite" className="text-sm text-muted-foreground">
      {label ? `${label} · ${count} working ${count === 1 ? 'set' : 'sets'}`
        : Object.keys(counts).length ? 'Tap a muscle to see its working sets.' : 'No completed working sets in this period.'}
    </Text>
  </View>;
}
