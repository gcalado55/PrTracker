import * as React from 'react';
import { AppState } from 'react-native';
import { useQuery } from '@powersync/react';
import { useSession } from '@/features/auth/auth-provider';
import { parseTimestamp } from '@/db/time';
import { activityDays, addDays, planPreviews, sessionPreviews, watchCalendarClock, weekDays } from './today-model';
import { exerciseCatalog } from '@/features/exercises/catalog.generated';

type Plan = { id: string; owner_id: string; name: string; weekdays: number };
type Detail = { id: string; owner_id: string; plan_id: string; exercise_id: string; position: number; name: string | null; target_sets: number | null };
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
  const [now, setNow] = React.useState(() => new Date());
  const historyStart = addDays(now, -83);
  const weekStart = weekDays(now)[0];
  const from = new Date(Math.min(historyStart.getTime(), weekStart.getTime())).toISOString();
  const [plans, plansReader] = useLocalRead<Plan>('plans', 'SELECT id, owner_id, name, weekdays FROM plans WHERE owner_id = ?', [owner], owner);
  const [details, detailsReader] = useLocalRead<Detail>('details', `SELECT pe.id, pe.owner_id, pe.plan_id, pe.exercise_id, pe.position, pe.target_sets, COALESCE(e.name, d.name) AS name
    FROM plan_exercises pe JOIN plans p ON p.id = pe.plan_id AND p.owner_id = pe.owner_id
    LEFT JOIN exercises e ON e.id = pe.exercise_id AND e.owner_id IS NULL
    LEFT JOIN personal_exercises d ON d.id = pe.exercise_id
    WHERE pe.owner_id = ?`, [owner], owner);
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
  const planRows = plans.data.filter(row => row.owner_id === owner).map(row => ({ id: row.id, name: row.name, weekdays: row.weekdays }));
  const planDetails = details.data.filter(row => row.owner_id === owner).map(row => ({ id: row.id, planId: row.plan_id, position: row.position, name: referenceName(row.exercise_id, row.name), targetSets: row.target_sets }));
  const workoutRows = workouts.data.filter(row => row.user_id === owner).map(row => ({ id: row.id, name: row.name, planId: row.plan_id, startedAt: parseTimestamp(row.started_at), endedAt: row.ended_at ? parseTimestamp(row.ended_at) : null }));
  const setRows = sets.data.filter(row => row.user_id === owner).map(row => ({ id: row.id, workoutId: row.workout_id, exerciseId: row.exercise_id, position: row.position, name: referenceName(row.exercise_id, row.name), completedAt: row.completed_at ? parseTimestamp(row.completed_at) : null }));
  return { owner, now, readers: [plansReader, detailsReader, workoutsReader, setsReader], plans: planPreviews(planRows, planDetails), sessions: sessionPreviews(workoutRows, setRows), activity: activityDays(now, workoutRows, setRows, planRows),
    planReads: [plans, details], historyReads: [workouts, sets] };
}
