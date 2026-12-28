import { router } from 'expo-router';
import { View } from 'react-native';
import { Icon } from '@/components/icon';
import { prepareBackdrop } from '@/components/topo/topo-wave';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TodaySection } from './today-section';
import { StartButton, StartUnavailable } from './workout-card';

/** Shown instead of the dashboard while there are no plans and no workouts in the last 12 weeks: one message and what works today. */
export function EmptyToday() {
  return <>
    <TodaySection icon="today" title="Today's workout">
      <Text className="text-2xl font-bold">No workouts to show</Text>
      <Text className="text-muted-foreground">Your workout for the day, your consistency and what comes next will show here.</Text>
      <View className="gap-2"><StartButton label="Start empty workout" /><StartUnavailable /></View>
    </TodaySection>
    <TodaySection icon="weight" title="Body weight">
      <Text className="text-muted-foreground">Ready to use now. Log it to see your trend.</Text>
      <Button variant="secondary" className="self-start" onPressIn={() => prepareBackdrop('progress')} onPress={() => router.navigate('/progress')}>
        <Icon name="weight" size={18} />
        <Text>Log your weight</Text>
      </Button>
    </TodaySection>
  </>;
}
