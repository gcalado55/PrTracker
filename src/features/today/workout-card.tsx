import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GlassCard } from '@/components/glass/glass-card';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { useTopoMotion } from '@/components/topo/use-topo-motion';
import { formatMinutes, setsLabel, workoutSummary, type Preview } from './today-model';

export function WorkoutDetails({ workout }: { workout: Preview }) {
  return <View className="gap-2">
    {workout.exercises.length ? workout.exercises.map(exercise => <Text key={exercise.id} className="text-sm">
      {exercise.name ?? 'Exercise unavailable'} · {exercise.sets == null ? 'Sets unavailable' : setsLabel(exercise.sets)}
    </Text>) : <Text className="text-sm text-muted-foreground">Exercise details unavailable</Text>}
    <Text className="text-sm text-muted-foreground">{workout.durationMinutes == null ? 'Estimated duration unavailable' : `${formatMinutes(workout.durationMinutes)} estimated`}</Text>
  </View>;
}

/** A workout that has begun: what was done, with nothing left to start. */
export function RecordedWorkout({ workout, now, finished }: { workout: Preview; now: Date; finished: boolean }) {
  return <View className="gap-3">
    <Text className="text-2xl font-bold">{workout.name}</Text>
    <View className="flex-row items-center gap-2">
      {finished ? <Icon name="done" size={20} weight="bold" color="primary-text" /> : null}
      <Text className="shrink font-semibold">{workoutSummary(workout, now)}</Text>
    </View>
    {workout.exercises.length ? <View className="gap-2">
      {workout.exercises.map(exercise => <Text key={exercise.id} className="text-sm">
        {exercise.name ?? 'Exercise unavailable'} · {setsLabel(exercise.sets ?? 0, exercise.doneSets)}
      </Text>)}
    </View> : <Text className="text-sm text-muted-foreground">No sets recorded.</Text>}
  </View>;
}

export function UnavailableEntry({ label }: { label: string }) {
  return <View className="gap-1">
    <View className="flex-row items-center gap-3">
      <Pressable disabled accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: true }} className="h-10 w-10 items-center justify-center rounded-full bg-foreground/10">
        <Icon name="play" size={18} color="muted-foreground" weight="fill" />
      </Pressable>
      <Text className="flex-1 font-semibold text-muted-foreground">{label}</Text>
    </View>
    <Text className="text-sm text-muted-foreground">Workout starting is not available yet.</Text>
  </View>;
}

/** Weekday plans have a day but no time; dated workouts have both. */
function upcomingDate(workout: Preview): string {
  if (!workout.date) return 'Date unavailable';
  const day = { weekday: 'long', day: 'numeric', month: 'long' } as const;
  return workout.source === 'plan' ? workout.date.toLocaleDateString(undefined, day)
    : workout.date.toLocaleString(undefined, { ...day, hour: '2-digit', minute: '2-digit' });
}

export function UpcomingCard({ workout, visible }: { workout: Preview; visible: boolean }) {
  const [expanded, setExpanded] = React.useState(false);
  const motion = useTopoMotion(visible);
  const opacity = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  React.useEffect(() => {
    cancelAnimation(opacity);
    if (expanded && motion) { opacity.set(0.75); opacity.set(withTiming(1, { duration: 180 })); }
    else opacity.set(1);
    return () => cancelAnimation(opacity);
  }, [expanded, motion, opacity]);
  return <GlassCard className="gap-0 py-0">
    <Pressable accessibilityRole="button" accessibilityLabel={`${workout.name}, ${upcomingDate(workout)}`} accessibilityState={{ expanded }} aria-expanded={expanded} onPress={() => setExpanded(value => !value)} className="min-h-10 flex-row items-center justify-between gap-3 px-5 py-4">
      <View className="flex-1"><Text className="font-semibold">{workout.name}</Text><Text className="text-sm text-muted-foreground">{upcomingDate(workout)}</Text></View>
      <Icon name="next" size={18} color="muted-foreground" style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }} />
    </Pressable>
    {expanded ? <Animated.View style={style} className="gap-3 px-5 pb-5"><WorkoutDetails workout={workout} /><UnavailableEntry label={`Start ${workout.name}`} /></Animated.View> : null}
  </GlassCard>;
}
