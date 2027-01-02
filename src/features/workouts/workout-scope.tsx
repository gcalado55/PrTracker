import * as React from 'react';
import { scopeKey, type WorkoutScope } from './workout-model';
import { workoutControlId } from '../../db/workout-migration';

type Tx = { getAll<T>(sql: string, args?: unknown[]): Promise<T[]>; getOptional<T>(sql: string, args?: unknown[]): Promise<T | null>; execute(sql: string, args?: unknown[]): Promise<unknown> };
type Store = { writeTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> };
type Session = { id: string; scope: string; state: string; suspended_state: string | null };

/** Suspend outgoing sessions and restore only the incoming scope atomically. */
export async function switchWorkoutScope(store: Store, incoming: WorkoutScope | null, current: () => boolean) {
  const key = incoming ? scopeKey(incoming) : null;
  await store.writeTransaction(async tx => {
    const guard = () => { if (!current()) throw new Error('Workout scope changed.'); };
    guard();
    const unfinished = await tx.getAll<Session>("SELECT id, scope, state, suspended_state FROM local_workout_sessions WHERE state IN ('active', 'paused', 'suspended')");
    const counts = new Map<string, number>();
    for (const session of unfinished) counts.set(session.scope, (counts.get(session.scope) ?? 0) + 1);
    if ([...counts.values()].some(count => count > 1)) throw new Error('Multiple unfinished workouts need recovery.');
    for (const session of unfinished) {
      guard();
      if (session.scope !== key && (session.state === 'active' || session.state === 'paused')) {
        await tx.execute("UPDATE local_workout_sessions SET suspended_state = state, state = 'suspended', revision = revision + 1 WHERE id = ? AND scope = ?", [session.id, session.scope]);
      } else if (session.scope === key && session.state === 'suspended') {
        if (session.suspended_state !== 'active' && session.suspended_state !== 'paused') throw new Error('Suspended workout needs recovery.');
        await tx.execute("UPDATE local_workout_sessions SET state = suspended_state, suspended_state = NULL, revision = revision + 1 WHERE id = ? AND scope = ?", [session.id, session.scope]);
      }
    }
    await tx.execute('INSERT OR REPLACE INTO local_workout_control (id, scope, kind, payload, revision) VALUES (?, ?, ?, ?, ?)', [workoutControlId('device', 'foreground'), 'device', 'foreground', JSON.stringify({scope:key}), 1]);
    guard();
  });
}

/** Serialize account and guest switches; newer intents invalidate queued work. */
export function createWorkoutScopeTransitions(store: Store) {
  let sequence = 0;
  let queue: Promise<void> = Promise.resolve();
  return {
    transition(scope: WorkoutScope | null, active: () => boolean) {
      const token = ++sequence;
      const run = async () => {
        if (token !== sequence || !active()) return false;
        try {
          await switchWorkoutScope(store, scope, () => token === sequence && active());
          return token === sequence && active();
        } catch (error) {
          if (token !== sequence || !active()) return false;
          throw error;
        }
      };
      const result = queue.then(run);
      queue = result.then(() => {}, () => {});
      return result;
    },
  };
}

/** Delete only this account's workout records, never device definitions. */
export async function purgeWorkoutScope(tx: Pick<Tx, 'execute' | 'getOptional'>, owner: string) {
  const scope = scopeKey({kind:'account', ownerId:owner});
  for (const table of ['local_workout_slots', 'local_workout_session_items', 'local_workout_sessions', 'local_workout_template_items', 'local_workout_templates', 'local_workout_control']) {
    await tx.execute(`DELETE FROM ${table} WHERE scope = ?`, [scope]);
  }
  await tx.execute('DELETE FROM local_workout_control WHERE scope = ? AND kind = ?', ['guest', `transfer:${owner.toLowerCase()}`]);
  const foreground = await tx.getOptional<{ payload: string }>('SELECT payload FROM local_workout_control WHERE id = ?', [workoutControlId('device', 'foreground')]);
  if (foreground && (JSON.parse(foreground.payload) as { scope: string | null }).scope === scope) await tx.execute('DELETE FROM local_workout_control WHERE id = ?', [workoutControlId('device', 'foreground')]);
}

/** Captured guards become stale on a scope change or unmount. */
export function createWorkoutScopeGeneration(initialKey: string) {
  let key = initialKey, generation = 0, mounted = true;
  return {
    select(next: string) { if (next !== key) { key = next; generation++; } },
    setMounted(value: boolean) { mounted = value; },
    capture(external: () => boolean) {
      const token = generation, captured = key;
      return {generation: token, current: () => mounted && external() && generation === token && key === captured};
    },
  };
}
type ScopeContext = { scope: WorkoutScope; generation: number; current: () => boolean };
const WorkoutScopeContext = React.createContext<ScopeContext | null>(null);
export function WorkoutScopeProvider({scope, isCurrent, children}: {scope: WorkoutScope; isCurrent: () => boolean; children: React.ReactNode}) {
  const key = scopeKey(scope);
  const guard = React.useMemo(() => createWorkoutScopeGeneration(key), [key]);
  React.useLayoutEffect(() => { guard.setMounted(true); return () => { guard.setMounted(false); }; }, [guard]);
  const captured = React.useMemo(() => guard.capture(isCurrent), [guard, isCurrent]);
  const value = React.useMemo(() => ({scope, ...captured}), [scope, captured]);
  return <WorkoutScopeContext.Provider value={value}>{children}</WorkoutScopeContext.Provider>;
}
export function useOptionalWorkoutScope() { return React.useContext(WorkoutScopeContext); }
export function useWorkoutScope() {
  const value = React.useContext(WorkoutScopeContext);
  if (!value) throw new Error('Workout scope is unavailable.');
  return value;
}


type WorkspaceContext = {openGuest:()=>void; exitGuest:()=>void; requestAssociation:()=>void; guest:boolean};
const WorkoutWorkspaceContext = React.createContext<WorkspaceContext | null>(null);
export function WorkoutWorkspaceProvider({value,children}:{value:WorkspaceContext;children:React.ReactNode}) {
  return <WorkoutWorkspaceContext.Provider value={value}>{children}</WorkoutWorkspaceContext.Provider>;
}
export function useWorkoutWorkspace() {
  const context=React.useContext(WorkoutWorkspaceContext);
  if(!context) throw new Error('Workout workspace is unavailable.');
  return context;
}
