import * as React from 'react';
import { AppState } from 'react-native';
import { useQuery } from '@powersync/react';
import { useSession } from '@/features/auth/auth-provider';
import { parseTimestamp } from '@/db/time';
import { activityDays, addDays, effectiveTodayRows, planPreviews, sessionPreviews, watchCalendarClock, weekDays } from './today-model';
import { powersync } from '@/db/database';
import { useWorkoutScope } from '@/features/workouts/workout-scope';
import { useWorkouts, type WorkoutWatchDatabase } from '@/features/workouts/use-workouts';
import { exerciseCatalog } from '@/features/exercises/catalog.generated';

type Workout = { id: string; user_id: string; name: string; plan_id: string | null; started_at: string; ended_at: string | null };
type SetRow = { id: string; user_id: string; workout_id: string; exercise_id: string; position: number; name: string | null; completed_at: string | null };
type Read<T> = { data: T[]; isLoading: boolean; isFetching: boolean; fetchReason?: string; error?: Error; refresh?: (signal?: AbortSignal) => Promise<void> };

const emptyRead = <T,>(): Read<T> => ({ data: [], isLoading: true, isFetching: false });
const emptyRows: never[] = [];
const bundledNames = new Map<string, string>(exerciseCatalog.map(row => [row.id, row.name]));
const referenceName = (id: string, name: string | null) => name ?? bundledNames.get(id) ?? null;

/** Each invisible reader owns exactly one watched query and may be remounted independently. */
function QueryReader<T>({ sql, parameters, report }: { sql: string; parameters: (string | number)[]; report: (read: Read<T>) => void }) {
  const read = useQuery<T>(sql, parameters);
  const { isLoading, isFetching, fetchReason, refresh } = read;
  const error = read.error?.message;
  const data = error ? emptyRows : read.data;
  React.useEffect(() => { report({ data, isLoading, isFetching, fetchReason, error: error ? new Error(error) : undefined, refresh }); }, [report, data, isLoading, isFetching, fetchReason, error, refresh]);
  return null;
}

function useLocalRead<T>(id: string, sql: string, parameters: (string | number)[], owner: string): [Read<T>, React.ReactElement] {
  const [generation, setGeneration] = React.useState(0);
  const [cache, setCache] = React.useState<{ owner: string; read: Read<T>; valid: boolean }>({ owner, read: emptyRead(), valid: false });
  const report = React.useCallback((incoming: Read<T>) => {
    setCache(previous => {
      const current = previous.owner === owner ? previous : { owner, read: emptyRead<T>(), valid: false };
      const pending = incoming.isLoading || incoming.fetchReason === 'settings-changed' || !!incoming.error;
      return { owner, valid: pending ? current.valid : true, read: { ...incoming,
        data: pending ? current.read.data : incoming.data,
        isLoading: (incoming.isLoading || incoming.fetchReason === 'settings-changed') && !current.valid } };
    });
  }, [owner]);
  const current = cache.owner === owner ? cache.read : emptyRead<T>();
  const queryRefresh = current.refresh;
  const refresh = React.useCallback(async () => {
    if (queryRefresh) await queryRefresh();
    else {
      setCache(previous => previous.owner === owner ? { ...previous, read: { ...previous.read, isFetching: true, error: undefined } } : previous);
      setGeneration(value => value + 1);
    }
  }, [queryRefresh, owner]);
  const reader = React.createElement(QueryReader<T>, { key: `${id}:${owner}:${generation}`, sql, parameters, report });
  return [{ ...current, refresh }, reader];
}

export function useToday() {
  const owner = useSession().user.id;
  const {scope,current}=useWorkoutScope();
  const effective=useWorkouts(powersync as unknown as WorkoutWatchDatabase,scope,current);
  const [now, setNow] = React.useState(() => new Date());
  const historyStart = addDays(now, -83);
  const weekStart = weekDays(now)[0];
  const from = new Date(Math.min(historyStart.getTime(), weekStart.getTime())).toISOString();
  const [workouts, workoutsReader] = useLocalRead<Workout>('workouts', 'SELECT id, user_id, name, plan_id, started_at, ended_at FROM workouts WHERE user_id = ? AND julianday(started_at) >= julianday(?)', [owner, from], owner);
  const [sets, setsReader] = useLocalRead<SetRow>('sets', `SELECT ws.id, ws.user_id, ws.workout_id, ws.exercise_id, ws.position, ws.completed_at, COALESCE(e.name, d.name) AS name
    FROM workout_sets ws JOIN workouts w ON w.id = ws.workout_id AND w.user_id = ws.user_id
    LEFT JOIN exercises e ON e.id = ws.exercise_id AND e.owner_id IS NULL
    LEFT JOIN personal_exercises d ON d.id = ws.exercise_id
    WHERE ws.user_id = ? AND julianday(w.started_at) >= julianday(?)`, [owner, from], owner);
  React.useEffect(() => watchCalendarClock({
    now: () => new Date(),
    timeout: (callback, delay) => setTimeout(callback, delay),
    clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
    interval: (callback, delay) => setInterval(callback, delay),
    clearInterval: handle => clearInterval(handle as ReturnType<typeof setInterval>),
    onForeground: callback => { const listener = AppState.addEventListener('change', state => { if (state === 'active') callback(); }); return () => listener.remove(); },
  }, setNow), [owner]);
  const adapted=effective.data?effectiveTodayRows(effective.data):{plans:[],details:[],workouts:[],sets:[]};
  const known=new Set(adapted.workouts.map(row=>row.id));
  // Future legacy previews remain visible without turning ambiguous rows into live sessions.
  const future=workouts.data.filter(row=>row.user_id===owner && !known.has(row.id) && parseTimestamp(row.started_at)>now).map(row=>({id:row.id,name:row.name,planId:row.plan_id,startedAt:parseTimestamp(row.started_at),endedAt:row.ended_at?parseTimestamp(row.ended_at):null}));
  const futureIds=new Set(future.map(row=>row.id));
  const futureSets=sets.data.filter(row=>row.user_id===owner && futureIds.has(row.workout_id) && row.completed_at).map(row=>({id:row.id,workoutId:row.workout_id,exerciseId:row.exercise_id,position:row.position,name:referenceName(row.exercise_id,row.name),completedAt:parseTimestamp(row.completed_at!)}));
  const workoutRows=[...adapted.workouts,...future],setRows=[...adapted.sets,...futureSets];
  const status={isLoading:effective.loading,isFetching:false,error:effective.error??undefined,refresh:async()=>effective.retry()};
  return {owner,now,readers:[workoutsReader,setsReader],plans:planPreviews(adapted.plans,adapted.details),sessions:sessionPreviews(workoutRows,setRows),activity:activityDays(now,workoutRows,setRows,adapted.plans),
    planReads:[status,status],historyReads:[status,workouts,sets],workoutRead:effective};
}
