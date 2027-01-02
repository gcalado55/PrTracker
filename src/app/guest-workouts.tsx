import * as React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ExerciseLibrary } from '@/features/exercises/exercise-library';
import { useWorkoutWorkspace } from '@/features/workouts/workout-scope';
import { TemplateLibrary } from '@/features/workouts/templates';

/** Guest screens use only device-local providers and the guest scope. */
export default function GuestWorkoutsScreen() {
  const [library,setLibrary]=React.useState(false);
  const {exitGuest}=useWorkoutWorkspace();
  return <Screen title={library?'Exercises':'Guest workouts'} subtitle={library?'Available on this device.':'Your workouts stay on this device until you choose otherwise.'} onBack={library?()=>setLibrary(false):exitGuest} backdrop={library?'faded':'lines'}>
    {library?<ExerciseLibrary owner={null} offline />:<View className="gap-4">
      <TemplateLibrary secondaryCreate />
      <Button variant="outline" onPress={()=>router.push('/history')}><Text>Open history</Text></Button>
      <Button variant="outline" onPress={()=>setLibrary(true)}><Text>Open exercise library</Text></Button>
      <Text className="text-muted-foreground text-sm">Your saved workouts and history are available here as they are created.</Text>
    </View>}
  </Screen>;
}
