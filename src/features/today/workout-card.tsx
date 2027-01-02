import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { useTopoMotion } from '@/components/topo/use-topo-motion';
import type { Preview } from './today-model';

export function WorkoutDetails({ workout }: { workout: Preview }) {
  return <View className="gap-2">
    {workout.exercises.length ? workout.exercises.slice(0,3).map(exercise => <Text key={exercise.id} className="text-sm text-muted-foreground">
      {exercise.name ?? 'Exercise unavailable'} · {exercise.sets == null ? 'Sets unavailable' : `${exercise.sets} ${exercise.countKind === 'recorded' ? 'recorded ' : ''}sets`}
    </Text>) : <Text className="text-sm text-muted-foreground">Exercise details unavailable</Text>}
    {workout.exercises.length>3?<Text className="text-sm text-muted-foreground">+{workout.exercises.length-3} more exercises</Text>:null}
    {workout.durationMinutes!==null?<Text className="text-sm text-muted-foreground">{workout.durationMinutes} min estimated</Text>:null}
  </View>;
}

export function AvailableEntry({label,onPress,disabled=false,primary=false,navigate=false}:{label:string;onPress:()=>void;disabled?:boolean;primary?:boolean;navigate?:boolean}) {
  return <Button variant={primary?'default':'ghost'} disabled={disabled} accessibilityLabel={label} onPress={onPress} className={`justify-start ${primary?'':'px-2'}`}>
    <Icon name={navigate?'next':'play'} size={18} weight={navigate?'regular':'fill'} color={primary?'primary-foreground':'muted-foreground'}/><Text numberOfLines={2}>{label}</Text>
  </Button>;
}

export function UnavailableEntry({ label }: { label: string }) {
  return <Text className="text-sm text-muted-foreground" accessibilityLabel={label}>Starting this preview is unavailable.</Text>;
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
  return <View className="border-border border-b">
    <Pressable accessibilityRole="button" accessibilityLabel={`${workout.name}, ${workout.date?.toLocaleString() ?? 'date unavailable'}`} accessibilityState={{ expanded }} aria-expanded={expanded} onPress={() => setExpanded(value => !value)} className="min-h-12 flex-row items-center justify-between gap-3 py-3 active:opacity-70">
      <View className="flex-1"><Text className="font-semibold">{workout.name}</Text><Text className="text-sm text-muted-foreground">{workout.source === 'session' ? 'Recorded session · ' : ''}{workout.date?.toLocaleString() ?? 'Date unavailable'}</Text></View>
      <Icon name="next" size={18} color="muted-foreground" style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }} />
    </Pressable>
    {expanded ? <Animated.View style={style} className="gap-3 pb-3"><WorkoutDetails workout={workout} /></Animated.View> : null}
  </View>;
}
