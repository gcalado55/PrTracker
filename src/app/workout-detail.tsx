import { useLocalSearchParams } from 'expo-router';
import { Text } from '@/components/ui/text';
import { SessionDetail } from '@/features/workouts/session-detail';
export default function WorkoutDetailRoute(){const {id}=useLocalSearchParams<{id?:string}>();return typeof id==='string'?<SessionDetail id={id}/>:<Text>Workout is unavailable.</Text>;}
