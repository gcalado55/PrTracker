import { useLocalSearchParams } from 'expo-router';
import { TemplateEditor } from '@/features/workouts/template-editor';
export default function WorkoutTemplateRoute() {
 const params=useLocalSearchParams<{id?:string;itemId?:string}>();
 return <TemplateEditor id={typeof params.id==='string'?params.id:undefined} initialItemId={typeof params.itemId==='string'?params.itemId:undefined}/>;
}
