import { useSession } from '@/features/auth/auth-provider';
import { ExerciseLibrary } from '@/features/exercises/exercise-library';

export default function ExercisesScreen() {
  return <ExerciseLibrary owner={useSession().user.id} />;
}
