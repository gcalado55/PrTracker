import { useLocalSearchParams } from 'expo-router';
import { Text } from '@/components/ui/text';
import { WorkoutSession } from '@/features/workouts/session';
export default function WorkoutSessionRoute() {
 const {id}=useLocalSearchParams<{id?:string}>();
 return typeof id==='string'?<WorkoutSession id={id}/>:<Text>Workout is unavailable.</Text>;
}
