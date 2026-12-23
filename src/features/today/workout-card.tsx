import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GlassCard } from '@/components/glass/glass-card';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { useTopoMotion } from '@/components/topo/use-topo-motion';
import type { Preview } from './today-model';

export function WorkoutDetails({ workout }: { workout: Preview }) {
  return <View className="gap-2">
    {workout.exercises.length ? workout.exercises.map(exercise => <Text key={exercise.id} className="text-sm">
      {exercise.name ?? 'Exercise unavailable'} · {exercise.sets == null ? 'Sets unavailable' : `${exercise.sets} ${exercise.countKind === 'recorded' ? 'recorded ' : ''}sets`}
    </Text>) : <Text className="text-sm text-muted-foreground">Exercise details unavailable</Text>}
    <Text className="text-sm text-muted-foreground">{workout.durationMinutes == null ? 'Estimated duration unavailable' : `${workout.durationMinutes} min estimated`}</Text>
  </View>;
}

export function UnavailableEntry({ label }: { label: string }) {
  return <View className="gap-1">
    <View className="flex-row items-center gap-3">
      <Pressable disabled accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: true }} className="h-10 w-10 items-center justify-center rounded-full bg-foreground/10">
        <Icon name="play" size={18} color="muted-foreground" weight="fill" />
      </Pressable>
      <Text className="flex-1 font-semibold">{label}</Text>
    </View>
    <Text className="text-sm text-muted-foreground">Workout starting is not available yet.</Text>
  </View>;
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
    <Pressable accessibilityRole="button" accessibilityLabel={`${workout.name}, ${workout.date?.toLocaleString() ?? 'date unavailable'}`} accessibilityState={{ expanded }} aria-expanded={expanded} onPress={() => setExpanded(value => !value)} className="min-h-10 flex-row items-center justify-between gap-3 px-5 py-4">
      <View className="flex-1"><Text className="font-semibold">{workout.name}</Text><Text className="text-sm text-muted-foreground">{workout.source === 'session' ? 'Recorded session · ' : ''}{workout.date?.toLocaleString() ?? 'Date unavailable'}</Text></View>
      <Icon name="next" size={18} color="muted-foreground" style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }} />
    </Pressable>
    {expanded ? <Animated.View style={style} className="gap-3 px-5 pb-5"><WorkoutDetails workout={workout} /><UnavailableEntry label={`Start ${workout.name}`} /></Animated.View> : null}
  </GlassCard>;
}
