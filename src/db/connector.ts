import {
  UpdateType,
  type Authenticator,
  type CrudEntry,
  type MutationUploader,
} from '@powersync/common';

import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import { getCurrentAuthOwner } from '@/features/auth/auth-provider';
import { exerciseCatalog } from '@/features/exercises/catalog.generated';
import type { ProjectionIntent, ProjectionReceipt, ProjectionTransport } from './workout-sync';

type TableName = keyof Database['public']['Tables'];

/** Preserve unresolved legacy workout transactions before any network send. */
export function preflightLegacyWorkoutQueue(operations:readonly {table:string;op?:UpdateType;opData?:Record<string,unknown>|null}[]) {
  const graph=operations.some(op=>['plans','plan_exercises','workouts'].includes(op.table));
  for(const op of operations) {
    if(['plans','plan_exercises','workouts'].includes(op.table)) {
      if(op.op!==UpdateType.PATCH) throw new Error('Legacy workout changes need recovery before sync.');
      continue;
    }
    if(op.table!=='workout_sets') continue;
    if(!graph) throw new Error('Legacy workout changes need recovery before sync.');
    const data=op.opData??{}, keys=Object.keys(data);
    if(op.op!==UpdateType.PATCH || !keys.length || keys.some(key=>!['reps','weight_kg','completed_at'].includes(key))) throw new Error('Legacy workout changes need recovery before sync.');
    if('reps' in data && data.reps!==null && (!Number.isInteger(data.reps) || Number(data.reps)<1 || Number(data.reps)>1000)) throw new Error('Legacy workout changes need recovery before sync.');
    if('weight_kg' in data && data.weight_kg!==null && (typeof data.weight_kg!=='number' || !Number.isFinite(data.weight_kg) || data.weight_kg<0 || data.weight_kg>1000)) throw new Error('Legacy workout changes need recovery before sync.');
    if('completed_at' in data && data.completed_at!==null && (typeof data.completed_at!=='string' || !Number.isFinite(Date.parse(data.completed_at)))) throw new Error('Legacy workout changes need recovery before sync.');
  }
}

/** The PowerSync Service URL; unset means the app runs local-only (no sync). */
export const POWERSYNC_URL = process.env.EXPO_PUBLIC_POWERSYNC_URL || null;
/** Explicit opt-in only after the configured endpoint's privacy cutover is verified. */
export const PRIVACY_COMPATIBLE_SYNC = process.env.EXPO_PUBLIC_POWERSYNC_PRIVACY_COMPATIBLE === '1';
/** Separate opt-in for an independently verified Workouts endpoint. */
export const WORKOUTS_COMPATIBLE_SYNC = process.env.EXPO_PUBLIC_POWERSYNC_WORKOUTS_COMPATIBLE === '1';
// The local contract remains under verification; explicit flags alone must not
// connect this build until the complete endpoint and replica path are proven.
const WORKOUTS_TRANSPORT_READY:boolean=false;
export const canConnectWorkoutSync=(url:string|null,privacy:boolean,workouts:boolean)=>WORKOUTS_TRANSPORT_READY && !!url && privacy && workouts;

export function createWorkoutProjectionTransport(owner:string,current:()=>boolean):ProjectionTransport {
  async function verified() {
    const result=await supabase.auth.getSession();
    if(result.error) throw result.error;
    if(!current() || getCurrentAuthOwner()!==owner || result.data.session?.user.id!==owner) throw new Error('Account changed.');
  }
  return {
    async apply(intent:ProjectionIntent) {
      await verified();
      const result=await supabase.rpc('fixture_apply_workout_projection' as never, {p_operation:intent.operationId,p_entity:intent.entityId,p_expected:intent.expectedRevision,p_revision:intent.revision,p_kind:intent.kind,p_action:intent.action,p_payload:intent.payload} as never) as unknown as {data:unknown;error:unknown};
      if(result.error) throw result.error;
      await verified();
      if(typeof result.data!=='number') throw new Error('Invalid projection acknowledgment.');
      return result.data;
    },
    async cancelOrReceipt(intent:ProjectionIntent) {
      await verified();
      const result=await supabase.rpc('fixture_cancel_or_receipt' as never,{p_operation:intent.operationId,p_entity:intent.entityId} as never);
      if(result.error) throw result.error;
      await verified();
      return result.data as ProjectionReceipt|null;
    },
  };
}

/**
 * Download side: PowerSync accepts the user's Supabase access token as-is
 * (it checks the signature against Supabase's public keys).
 */
export function createAuthenticator(): Authenticator {
  let forceRefresh = false;
  return {
    async resolveCredentials() {
      const { data, error } = forceRefresh
        ? await supabase.auth.refreshSession()
        : await supabase.auth.getSession(); // refreshes on its own when expired
      forceRefresh = false;
      if (error) throw error;
      if (!data.session) throw new Error('Not signed in');
      return data.session.access_token;
    },
    invalidateCredentials() {
      forceRefresh = true;
    },
  };
}

/** SQLite has no booleans: these arrive as 0/1 and go to Postgres as true/false. */
const BOOLEAN_COLUMNS: Partial<Record<TableName, string[]>> = {
  profiles: ['is_trainer'],
  workout_sets: ['is_warmup'],
};

type GuardTx = {
  getOptional<T>(sql: string, args?: unknown[]): Promise<T | null>;
  getAll<T>(sql: string, args?: unknown[]): Promise<T[]>;
  execute(sql: string, args?: unknown[]): Promise<unknown>;
};
type GuardStore = { writeTransaction<T>(work: (tx: GuardTx) => Promise<T>): Promise<T> };
type SetProvenance = { id: string; user_id: string; exercise_id: string; workout_id: string; [key: string]: unknown };
const official = new Set<string>(exerciseCatalog.map(row => row.id));
const privateTables = new Set(['workout_projection_fixture', 'workout_legacy_attestation_fixture', 'local_workout_templates', 'local_workout_template_items', 'local_workout_sessions', 'local_workout_session_items', 'local_workout_slots', 'local_workout_control', 'personal_exercises', 'personal_exercise_sets', 'personal_exercise_workouts', 'personal_set_overrides', 'exercise_recovery', 'exercise_migration', 'exercise_changes', 'exercise_kind_locks', 'exercise_deleted_owners', 'workout_sync_provenance']);

/** Classify a whole transaction before any network operation. Unknown rows stay queued. */
export async function guardExerciseTransaction(store: GuardStore, owner: string, operations: readonly CrudEntry[], active: () => boolean): Promise<boolean[]> {
  if (!owner || !active()) throw new Error('Account changed.');
  return store.writeTransaction(async tx => {
    const assertOwner = () => { if (!active()) throw new Error('Account changed.'); };
    assertOwner();
    const queuePayload = JSON.stringify(operations.map(op => op.toJSON()));
    await tx.execute('INSERT OR IGNORE INTO exercise_recovery (id, owner_id, database_owner, source, source_id, payload) VALUES (?, ?, ?, ?, ?, ?)',
      [JSON.stringify(['upload', owner, queuePayload]), owner, owner, 'queue', String(operations[0]?.transactionId ?? operations[0]?.clientId ?? ''), queuePayload]);
    const setKinds = new Map<number, { personal: boolean; set: SetProvenance }>();
    for (let index = 0; index < operations.length; index++) {
      const op = operations[index];
      if (op.table !== 'workout_sets') continue;
      const cached = await tx.getOptional<SetProvenance>('SELECT * FROM workout_sets WHERE id = ?', [op.id]);
      if (cached && cached.user_id !== owner) throw new Error('Set ownership is unresolved.');
      const preserved = await tx.getAll<{ payload: string }>("SELECT payload FROM exercise_recovery WHERE source = 'set' AND source_id = ? AND owner_id = ? AND database_owner = ?", [op.id, owner, owner]);
      const oldRows = preserved.map(row => JSON.parse(row.payload) as SetProvenance).filter(row => row.id === op.id && row.user_id === owner);
      const candidates = [cached, ...oldRows].filter((row): row is SetProvenance => !!row && row.user_id === owner);
      const supplied = op.opData ?? {};
      if (supplied.user_id && supplied.user_id !== owner) throw new Error('Set ownership is unresolved.');
      const exerciseId = typeof supplied.exercise_id === 'string' ? supplied.exercise_id : candidates[0]?.exercise_id;
      const workoutId = typeof supplied.workout_id === 'string' ? supplied.workout_id : candidates[0]?.workout_id;
      if (!exerciseId || !workoutId || candidates.some(row => row.exercise_id !== exerciseId || row.workout_id !== workoutId)) throw new Error('Set provenance is unresolved.');
      const local = !!await tx.getOptional('SELECT id FROM personal_exercises WHERE id = ?', [exerciseId]);
      const shared = official.has(exerciseId) || !!await tx.getOptional('SELECT id FROM exercises WHERE id = ? AND owner_id IS NULL', [exerciseId]);
      if (local === shared) throw new Error('Exercise provenance is unresolved.');
      const set = cached && cached.user_id === owner ? cached : candidates[0];
      if (local && !set) throw new Error('Personal set needs recovery.');
      if (local && op.op !== UpdateType.DELETE && !cached) throw new Error('Personal set needs recovery.');
      setKinds.set(index, { personal: local, set: set ?? { id: op.id, user_id: owner, exercise_id: exerciseId, workout_id: workoutId } });
    }
    const send: boolean[] = [];
    for (let index = 0; index < operations.length; index++) {
      const op = operations[index];
      if (privateTables.has(op.table)) throw new Error('Private data cannot be uploaded.');
      if (op.table === 'exercises') {
        const marker = await tx.getOptional('SELECT id FROM exercise_migration WHERE owner_id = ? AND legacy_id = ? AND version = 1', [owner, op.id]);
        if (!marker || op.op === UpdateType.DELETE) throw new Error('Exercise change needs recovery.');
        send.push(false); continue;
      }
      const classification = setKinds.get(index);
      if (classification) {
        if (!classification.personal) { send.push(true); continue; }
        const row = classification.set;
        if (op.op === UpdateType.DELETE) {
          await tx.execute('INSERT OR IGNORE INTO personal_set_overrides (id, owner_id, set_id, deleted, payload) VALUES (?, ?, ?, 1, NULL)', [JSON.stringify([owner, op.id]), owner, op.id]);
        } else {
          await tx.execute('INSERT OR IGNORE INTO personal_exercise_sets (id, owner_id, workout_id, exercise_id, payload) VALUES (?, ?, ?, ?, ?)', [row.id, owner, row.workout_id, row.exercise_id, JSON.stringify(row)]);
        }
        send.push(false); continue;
      }
      if (op.table === 'workouts') {
        if (op.opData?.user_id && op.opData.user_id !== owner) throw new Error('Workout ownership is unresolved.');
        const row = await tx.getOptional<{ id: string; user_id: string; plan_id: string | null }>('SELECT * FROM workouts WHERE id = ?', [op.id]);
        const local = await tx.getOptional<{ owner_id: string }>('SELECT owner_id FROM personal_exercise_workouts WHERE id = ?', [op.id]);
        const provenance = await tx.getOptional<{ classification: string }>('SELECT classification FROM workout_sync_provenance WHERE id = ? AND owner_id = ?', [op.id, owner]);
        const referenced = [...setKinds.values()].filter(value => value.set.workout_id === op.id);
        const hasPersonal = (local?.owner_id === owner) || provenance?.classification === 'personal' || referenced.some(value => value.personal);
        const hasShared = referenced.some(value => !value.personal) || !!await tx.getOptional('SELECT ws.id FROM workout_sets ws JOIN exercises e ON e.id = ws.exercise_id AND e.owner_id IS NULL WHERE ws.workout_id = ? LIMIT 1', [op.id]);
        if ((local && local.owner_id !== owner) || (provenance && !['personal', 'shared_or_ordinary'].includes(provenance.classification)) || (provenance?.classification === 'personal' && (hasShared || !!row?.plan_id))) throw new Error('Workout provenance is unresolved.');
        if (hasPersonal && !hasShared && !row?.plan_id) {
          if (!local && (!row || row.user_id !== owner || op.op === UpdateType.DELETE)) throw new Error('Workout needs recovery.');
          if (!local && row) await tx.execute('INSERT OR IGNORE INTO personal_exercise_workouts (id, owner_id, payload) VALUES (?, ?, ?)', [op.id, owner, JSON.stringify(row)]);
          send.push(false); continue;
        }
        if ((!row || row.user_id !== owner) || (!hasShared && !row.plan_id && provenance?.classification !== 'shared_or_ordinary')) throw new Error('Workout provenance is unresolved.');
      }
      send.push(true);
    }
    assertOwner();
    return send;
  });
}

function toServerRow(op: CrudEntry): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(op.opData ?? {})) {
    // On insert, leave empty columns out so Postgres defaults apply (created_at, ...).
    if (op.op === UpdateType.PUT && value === null) continue;
    row[key] = value;
  }
  for (const column of BOOLEAN_COLUMNS[op.table as TableName] ?? []) {
    if (typeof row[column] === 'number') row[column] = row[column] === 1;
  }
  if(op.table==='workout_sets' && typeof row.completed_at==='string') row.completed_at=new Date(row.completed_at).toISOString();
  return row;
}

async function applyOperation(op: CrudEntry) {
  if(op.table==='workout_sets') {
    return supabase.rpc('fixture_apply_legacy_shared_set' as never,{p_set:op.id,p_delete:op.op===UpdateType.DELETE,p_changes:op.op===UpdateType.DELETE?null:toServerRow(op)} as never);
  }
  const table = supabase.from(op.table as TableName);
  const row = toServerRow(op) as never;
  switch (op.op) {
    case UpdateType.PUT:
      return table.upsert({ ...(row as object), id: op.id } as never);
    case UpdateType.PATCH:
      return table.update(row).eq('id', op.id);
    case UpdateType.DELETE:
      return table.delete().eq('id', op.id);
  }
}

export async function processGuardedTransaction(store: GuardStore, owner: string, operations: readonly CrudEntry[], active: () => boolean,
  send: (op: CrudEntry) => Promise<{ error?: unknown } | undefined>, complete: () => Promise<void>) {
  const allowed = await guardExerciseTransaction(store, owner, operations, active);
  for (const [index, op] of operations.entries()) {
    if (!active()) throw new Error('Account changed.');
    if (!allowed[index]) continue;
    const result = await send(op);
    if (result?.error) throw result.error;
  }
  if (!active()) throw new Error('Account changed.');
  await complete();
}

type LegacyIntent = {operationId:string;queue:string;parent:string;kind:'plan'|'session';expectedRevision:number;actions:{table:string;id:string;changes:Record<string,unknown>}[]};
function canonicalJson(value:unknown):string {
  const normalize=(item:unknown):unknown=>Array.isArray(item)?item.map(normalize):item && typeof item==='object'?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b)).map(([key,entry])=>[key,normalize(entry)])):item;
  return JSON.stringify(normalize(value));
}
/** Attested legacy patches are one atomic RPC with a durable uncertain-send receipt. */
export async function processLegacyGraphTransaction(store:GuardStore,owner:string,operations:readonly CrudEntry[],active:()=>boolean,complete:(revision:number)=>Promise<void>,makeId:()=>string,channel='queue') {
  const scope=`account:${owner.toLowerCase()}`, controlId=JSON.stringify([scope,`legacy-upload:${channel}`]);
  const queue=JSON.stringify(operations.map(op=>op.toJSON()));
  const guard=()=>{if(!active() || getCurrentAuthOwner()!==owner) throw new Error('Account changed.');};
  const clear=()=>store.writeTransaction(async tx=>{guard();await tx.execute('DELETE FROM local_workout_control WHERE id = ? AND scope = ?',[controlId,scope]);guard();});
  const verify=async()=>{const session=await supabase.auth.getSession();if(session.error) throw session.error;guard();if(session.data.session?.user.id!==owner) throw new Error('Account changed.');};
  const stored=await store.writeTransaction(async tx=>{guard();return tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ? AND scope = ?',[controlId,scope]);});
  if(stored) {
    const pending=JSON.parse(stored.payload) as LegacyIntent;
    if(pending.queue!==queue) throw new Error('Legacy upload needs recovery.');
    await verify();
    const response=await supabase.rpc('fixture_cancel_or_receipt' as never,{p_operation:pending.operationId,p_entity:pending.parent} as never);
    if(response.error) throw response.error;await verify();
    const receipt=response.data as {entityId:string;kind:string;action:string;revision:number;expectedRevision:number;payload:unknown}|null;
    if(receipt) {
      if(receipt.entityId!==pending.parent || receipt.kind!==`legacy-${pending.kind}` || receipt.action!=='legacy-patch' || receipt.expectedRevision!==pending.expectedRevision || !Number.isInteger(receipt.revision) || receipt.revision<=pending.expectedRevision || canonicalJson(receipt.payload)!==canonicalJson(pending.actions)) throw new Error('Legacy upload receipt conflict.');
      guard();await complete(receipt.revision);await clear();return;
    }
    await clear();
  }
  const allowed=await guardExerciseTransaction(store,owner,operations,active);
  if(allowed.some(value=>!value)) throw new Error('Legacy graph changes need recovery before sync.');
  const pending=await store.writeTransaction(async tx=>{
    guard();const graph=await prepareLegacyGraph(tx,owner,operations,active);
    const operationId=makeId();
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(operationId)) throw new Error('Invalid legacy operation ID.');
    const intent:LegacyIntent={operationId,queue,...graph};
    await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[controlId,scope,'legacy-upload',JSON.stringify(intent),graph.expectedRevision]);guard();return intent;
  });
  const serverRevision=await store.writeTransaction(async tx=>{
    guard();const graph=await prepareLegacyGraph(tx,owner,operations,active);
    if(JSON.stringify(graph)!==JSON.stringify({parent:pending.parent,kind:pending.kind,expectedRevision:pending.expectedRevision,actions:pending.actions})) throw new Error('Legacy graph changed.');
    await verify();
    const response=await supabase.rpc('fixture_apply_legacy_graph' as never,{p_operation:pending.operationId,p_parent:pending.parent,p_expected:pending.expectedRevision,p_kind:pending.kind,p_actions:pending.actions} as never) as unknown as {data:unknown;error:unknown};
    if(response.error) throw response.error;await verify();
    if(typeof response.data!=='number' || response.data<=pending.expectedRevision) throw new Error('Invalid legacy acknowledgment.');
    guard();return response.data;
  });
  guard();await complete(serverRevision);await clear();
}

/**
 * Upload side: local changes are sent to Supabase with the user's session,
 * so the same security rules (RLS) apply as for any other request.
 * One local transaction at a time, in order.
 */
export const uploadChanges: MutationUploader = async ({ database }) => {
  for (;;) {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) return;
    preflightLegacyWorkoutQueue(transaction.crud);

    const session = await supabase.auth.getSession();
    if (session.error) throw session.error;
    const owner = session.data.session?.user.id;
    if (!owner || getCurrentAuthOwner() !== owner) throw new Error('Account changed.');
    if(transaction.crud.some(op=>['plans','plan_exercises','workouts'].includes(op.table))) {
      for await(const queued of database.getCrudTransactions()) if(queued.crud.some(op=>op.table==='workout_legacy_attestation_fixture' || op.table==='workout_projection_fixture')) throw new Error('Projection data needs recovery.');
      const {newId}=await import('./ids');
      await processLegacyGraphTransaction(database as unknown as GuardStore,owner,transaction.crud,()=>getCurrentAuthOwner()===owner,()=>transaction.complete(),newId);
      continue;
    }
    await processGuardedTransaction(database as unknown as GuardStore, owner, transaction.crud, () => getCurrentAuthOwner() === owner,
      applyOperation, () => transaction.complete());
  }
};

/** Build a patch only when the authenticated replica attests the complete graph. */
export async function prepareLegacyGraph(tx:GuardTx,owner:string,operations:readonly CrudEntry[],active:()=>boolean,overlayMembership=false) {
  const fail=():never=>{throw new Error('Legacy graph changes need recovery before sync.');};
  if(!active() || !operations.length) return fail();
  const pending=await tx.getAll<{data:string}>('SELECT data FROM ps_crud');
  for(const row of pending) {
    try {if(['workout_legacy_attestation_fixture','workout_projection_fixture'].includes((JSON.parse(row.data) as {type:string}).type)) return fail();}
    catch {return fail();}
  }
  let kind:'plan'|'session'|null=null, parent:string|null=null;
  const actions:{table:string;id:string;changes:Record<string,unknown>}[]=[];
  for(const op of operations) {
    const memberChange=overlayMembership && ((op.table==='plan_exercises' && (op.op===UpdateType.PUT || op.op===UpdateType.DELETE)) || (op.table==='workout_sets' && op.op===UpdateType.DELETE) || (['plans','workouts'].includes(op.table) && op.op===UpdateType.DELETE));
    if((op.op!==UpdateType.PATCH && !memberChange) || !['plans','plan_exercises','workouts','workout_sets'].includes(op.table)) return fail();
    const type=op.table==='plans'||op.table==='plan_exercises'?'plan':'session';
    let parentId=op.id;
    if(op.table==='plan_exercises') {
      const child=await tx.getOptional<{plan_id:string;owner_id:string}>('SELECT plan_id,owner_id FROM plan_exercises WHERE id = ?',[op.id]);
      if(op.op===UpdateType.PUT && overlayMembership) {if(typeof op.opData?.plan_id!=='string') return fail();parentId=op.opData.plan_id;}
      else {if(!child || child.owner_id!==owner) return fail();parentId=child.plan_id;}
    } else if(op.table==='workout_sets') {
      const child=await tx.getOptional<{workout_id:string;user_id:string}>('SELECT workout_id,user_id FROM workout_sets WHERE id = ?',[op.id]);
      if(!child || child.user_id!==owner) return fail();parentId=child.workout_id;
    }
    if((kind && kind!==type) || (parent && parent!==parentId)) return fail();kind=type;parent=parentId;
    const allowed=op.table==='plans'?['name','weekdays']:op.table==='plan_exercises'?(op.op===UpdateType.PUT?['plan_id','exercise_id','position','target_sets','target_reps_min','target_reps_max','target_weight_kg']:['position','target_sets','target_reps_min','target_reps_max','target_weight_kg']):op.table==='workouts'?['name']:['reps','weight_kg','completed_at'];
    const changes=toServerRow(op),keys=Object.keys(changes);
    if((!keys.length && op.op!==UpdateType.DELETE) || keys.some(key=>!allowed.includes(key))) return fail();
    for(const [key,value] of Object.entries(changes)) {
      if(key==='plan_id' || key==='exercise_id') {if(typeof value!=='string' || !/^[0-9a-f-]{36}$/i.test(value)) return fail();}
      else if(key==='name') {if(typeof value!=='string' || value.trim().length<1 || Array.from(value.trim()).length>80) return fail();}
      else if(key==='completed_at') {if(value!==null && (typeof value!=='string' || !Number.isFinite(Date.parse(value)))) return fail();}
      else if(value!==null && (typeof value!=='number' || !Number.isFinite(value) || value<0 || value>1000 || (key!=='target_weight_kg' && key!=='weight_kg' && !Number.isInteger(value)))) return fail();
    }
    actions.push({table:op.table,id:op.id,changes});
  }
  if(!parent || !kind) return fail();
  const att=await tx.getOptional<{parent_id:string;owner_id:string;kind:string;child_ids:string;revision:number;visible:number}>('SELECT parent_id,owner_id,kind,child_ids,revision,visible FROM workout_legacy_attestation_fixture WHERE id = ?',[`${kind}:${parent}`]);
  if(!att || att.owner_id!==owner || att.parent_id!==parent || att.kind!==kind || !att.visible || !Number.isInteger(att.revision) || att.revision<1) return fail();
  let expected:unknown;try{expected=JSON.parse(att.child_ids);}catch{return fail();}
  if(!Array.isArray(expected) || (!expected.length && kind!=='session') || expected.some(id=>typeof id!=='string') || new Set(expected).size!==expected.length) return fail();
  type Child={id:string;exercise_id:string};
  const source=kind==='plan'?'plan_exercises':'workout_sets', parentCol=kind==='plan'?'plan_id':'workout_id', ownerCol=kind==='plan'?'owner_id':'user_id';
  const parentTable=kind==='plan'?'plans':'workouts';
  if(!await tx.getOptional(`SELECT id FROM ${parentTable} WHERE id = ? AND ${ownerCol} = ?`,[parent,owner])) return fail();
  const children=await tx.getAll<Child>(`SELECT id,exercise_id FROM ${source} WHERE ${parentCol} = ? AND ${ownerCol} = ?`,[parent,owner]);
  if(children.length!==expected.length || children.some(child=>!expected.includes(child.id))) return fail();
  for(const child of children) {
    if(await tx.getOptional('SELECT id FROM personal_exercises WHERE id = ?',[child.exercise_id])) return fail();
    if(!official.has(child.exercise_id) && !await tx.getOptional('SELECT id FROM exercises WHERE id = ? AND owner_id IS NULL',[child.exercise_id])) return fail();
  }
  const recoveries=await tx.getAll<{payload:string}>("SELECT payload FROM exercise_recovery WHERE owner_id = ? AND database_owner = ? AND source = ?",[owner,owner,kind==='plan'?'workout_plan_item':'workout_set']);
  for(const recovery of recoveries) {
    try {
      const value=JSON.parse(recovery.payload) as {id?:string;plan_id?:string;workout_id?:string;exercise_id?:string};
      if((kind==='plan'?value.plan_id:value.workout_id)===parent && !children.some(child=>child.id===value.id && child.exercise_id===value.exercise_id)) return fail();
    } catch {return fail();}
  }
  const scope=`account:${owner.toLowerCase()}`;
  if(kind==='session') {
    if(await tx.getOptional('SELECT id FROM personal_exercise_sets WHERE owner_id = ? AND workout_id = ?',[owner,parent])) return fail();
    if(await tx.getOptional('SELECT id FROM personal_exercise_workouts WHERE owner_id = ? AND id = ?',[owner,parent])) return fail();
    const overrides=await tx.getAll<{set_id:string;payload:string|null}>('SELECT set_id,payload FROM personal_set_overrides WHERE owner_id = ?',[owner]);
    for(const override of overrides) {
      if(expected.includes(override.set_id)) return fail();
      if(override.payload) {try{if((JSON.parse(override.payload) as {workout_id?:string}).workout_id===parent)return fail();}catch{return fail();}}
    }
    const local=await tx.getOptional('SELECT id FROM local_workout_sessions WHERE scope = ? AND stable_id = ?',[scope,parent]);
    if(local) {
      const items=await tx.getAll<{stable_id:string;origin:string;exercise_id:string}>('SELECT stable_id,origin,exercise_id FROM local_workout_session_items WHERE scope = ? AND session_id = ?',[scope,parent]);
      if(items.some(item=>item.origin!=='shared')) return fail();
      for(const item of items) {
        if(await tx.getOptional('SELECT id FROM personal_exercises WHERE id=?',[item.exercise_id])) return fail();
        if(!official.has(item.exercise_id) && !await tx.getOptional('SELECT id FROM exercises WHERE id=? AND owner_id IS NULL',[item.exercise_id])) return fail();
      }
      const slots=await tx.getAll<{stable_id:string;item_id:string;exercise_id:string;completed_at:string|null}>('SELECT s.stable_id,s.item_id,s.completed_at,i.exercise_id FROM local_workout_slots s JOIN local_workout_session_items i ON i.scope=s.scope AND i.stable_id=s.item_id WHERE i.scope=? AND i.session_id=?',[scope,parent]);
      if(items.some(item=>!children.some(child=>child.exercise_id===item.exercise_id) && slots.some(slot=>slot.item_id===item.stable_id && slot.completed_at!==null))) return fail();
      if(!overlayMembership && (slots.length!==expected.length || slots.some(slot=>!children.some(child=>child.id===slot.stable_id && child.exercise_id===slot.exercise_id)))) return fail();
      if(overlayMembership && (children.some(child=>!slots.some(slot=>slot.stable_id===child.id && slot.exercise_id===child.exercise_id)) || slots.some(slot=>!children.some(child=>child.id===slot.stable_id && child.exercise_id===slot.exercise_id) && slot.completed_at!==null))) return fail();
    }
  } else {
    const local=await tx.getOptional('SELECT id FROM local_workout_templates WHERE scope = ? AND stable_id = ?',[scope,parent]);
    if(local) {
      const items=await tx.getAll<{stable_id:string;origin:string;exercise_id:string}>('SELECT stable_id,origin,exercise_id FROM local_workout_template_items WHERE scope = ? AND template_id = ?',[scope,parent]);
      if(!overlayMembership && (items.length!==expected.length || items.some(item=>item.origin!=='shared' || !children.some(child=>child.id===item.stable_id && child.exercise_id===item.exercise_id)))) return fail();
      if(overlayMembership) for(const item of items) {
        if(item.origin!=='shared' || await tx.getOptional('SELECT id FROM personal_exercises WHERE id=?',[item.exercise_id])) return fail();
        if(!official.has(item.exercise_id) && !await tx.getOptional('SELECT id FROM exercises WHERE id=? AND owner_id IS NULL',[item.exercise_id])) return fail();
        const prior=children.find(child=>child.id===item.stable_id);if(prior && prior.exercise_id!==item.exercise_id) return fail();
      }
    }
  }
  if(!active()) return fail();
  return {parent,kind,expectedRevision:att.revision,actions};
}

type LegacyOverlayAction={table:string;id:string;changes:Record<string,unknown>;op?:'PUT'|'DELETE'|'WITHDRAW'};
type LegacyOverlayIntent={operationId:string;kind:'plan'|'session';parent:string;expectedRevision:number;localRevision:number;actions:LegacyOverlayAction[]};
const legacyControl=(scope:string,kind:string,parent:string)=>JSON.stringify([scope,`${kind}:${parent}`]);
const synthetic=(action:LegacyOverlayAction)=>({clientId:0,id:action.id,table:action.table,op:action.op==='PUT'?UpdateType.PUT:action.op==='DELETE'?UpdateType.DELETE:UpdateType.PATCH,opData:action.changes,toJSON(){return {op_id:0,type:this.table,id:this.id,op:this.op,data:this.opData};}} as CrudEntry);

/** Build an allowlisted delta from the baseline that was shown at edit time. */
async function legacyOverlayCandidate(tx:GuardTx,owner:string,baseline:{kind:'plan'|'session';parent:string;serverRevision:number;childIds:string[];withdrawn?:boolean},active:()=>boolean) {
  const scope=`account:${owner.toLowerCase()}`, localTable=baseline.kind==='plan'?'local_workout_templates':'local_workout_sessions';
  const queued=await tx.getAll<{data:string}>('SELECT data FROM ps_crud');
  for(const row of queued) {try{if(['plans','plan_exercises','workouts','workout_sets','workout_legacy_attestation_fixture','workout_projection_fixture'].includes((JSON.parse(row.data) as {type:string}).type)) throw new Error('Legacy queue needs recovery.');}catch{throw new Error('Legacy queue needs recovery.');}}
  const root=await tx.getOptional<{id:string;name:string;weekdays?:number;revision:number;deleted_at:string|null;legacy_payload:string|null}>(`SELECT * FROM ${localTable} WHERE scope=? AND stable_id=?`,[scope,baseline.parent]);
  if(!root || !root.legacy_payload) throw new Error('Legacy deletion needs recovery before sync.');
  const ack=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[legacyControl(scope,'legacy-overlay-ack',`${baseline.kind}:${baseline.parent}`)]);
  if(ack) {const value=JSON.parse(ack.payload) as {localRevision:number};if(value.localRevision===root.revision) return null;}
  const items=await tx.getAll<{origin:string;exercise_id:string}>(`SELECT origin,exercise_id FROM ${baseline.kind==='plan'?'local_workout_template_items':'local_workout_session_items'} WHERE scope=? AND ${baseline.kind==='plan'?'template_id':'session_id'}=?`,[scope,baseline.parent]);
  let privateMembership=items.some(item=>item.origin!=='shared');
  for(const item of items) if(await tx.getOptional('SELECT id FROM personal_exercises WHERE id=?',[item.exercise_id]) || (!official.has(item.exercise_id) && !await tx.getOptional('SELECT id FROM exercises WHERE id=? AND owner_id IS NULL',[item.exercise_id]))) privateMembership=true;
  if(baseline.withdrawn) {
    if(!privateMembership && !root.deleted_at) throw new Error('Legacy workout needs recovery before re-sharing.');
    if(baseline.kind==='session' && !root.deleted_at) {
      const slots=await tx.getAll<{stable_id:string;reps:number|null;weight_kg:number|null;completed_at:string|null;legacy_payload:string|null}>("SELECT s.stable_id,s.reps,s.weight_kg,s.completed_at,s.legacy_payload FROM local_workout_slots s JOIN local_workout_session_items i ON i.scope=s.scope AND i.stable_id=s.item_id WHERE i.scope=? AND i.session_id=? AND i.origin='shared'",[scope,baseline.parent]);
      for(const slot of slots) {
        const tombstone=await tx.getOptional('SELECT id FROM local_workout_control WHERE id=?',[legacyControl(scope,'legacy-set-tombstone',slot.stable_id)]);
        if(tombstone && slot.reps===null && slot.weight_kg===null && slot.completed_at===null) continue;
        const old=slot.legacy_payload?JSON.parse(slot.legacy_payload) as Record<string,unknown>:null;
        const oldTime=typeof old?.completed_at==='string'?Date.parse(old.completed_at):null,currentTime=slot.completed_at?Date.parse(slot.completed_at):null;
        if(!old || (old.reps??null)!==slot.reps || (old.weight_kg??null)!==slot.weight_kg || oldTime!==currentTime) throw new Error('Legacy shared set needs recovery.');
      }
    }
    return {kind:baseline.kind,parent:baseline.parent,expectedRevision:baseline.serverRevision,localRevision:root.revision,actions:[] as LegacyOverlayAction[]};
  }
  const att=await tx.getOptional<{revision:number;parent_id:string;kind:string}>('SELECT revision,parent_id,kind FROM workout_legacy_attestation_fixture WHERE id=? AND owner_id=? AND visible=1',[`${baseline.kind}:${baseline.parent}`,owner]);
  if(!att || att.parent_id!==baseline.parent || att.kind!==baseline.kind || att.revision!==baseline.serverRevision) throw new Error('Legacy workout changed on another device.');
  if(privateMembership) {
    const actions:LegacyOverlayAction[]=[{table:'legacy-withdraw',id:baseline.parent,op:'WITHDRAW',changes:{}}];
    return {kind:baseline.kind,parent:baseline.parent,expectedRevision:baseline.serverRevision,localRevision:root.revision,actions};
  }
  if(root.deleted_at) {
    const actions:LegacyOverlayAction[]=[{table:baseline.kind==='plan'?'plans':'workouts',id:baseline.parent,op:'DELETE',changes:{}}];
    const graph=await prepareLegacyGraph(tx,owner,actions.map(synthetic),active,true);
    if(graph.parent!==baseline.parent || graph.kind!==baseline.kind || graph.expectedRevision!==baseline.serverRevision) throw new Error('Legacy workout changed on another device.');
    return {kind:baseline.kind,parent:baseline.parent,expectedRevision:baseline.serverRevision,localRevision:root.revision,actions};
  }
  const actions:LegacyOverlayAction[]=[];
  let sessionValidation:{table:string;id:string;changes:Record<string,unknown>}|null=null;
  const oldRoot=JSON.parse(root.legacy_payload) as Record<string,unknown>;
  if(baseline.kind==='plan') {
    const changes:Record<string,unknown>={};
    if(root.name!==oldRoot.name) changes.name=root.name;
    if(root.weekdays!==oldRoot.weekdays) changes.weekdays=root.weekdays;
    if(Object.keys(changes).length) actions.push({table:'plans',id:baseline.parent,changes});
    const items=await tx.getAll<{stable_id:string;origin:string;exercise_id:string;position:number;set_count:number|null;min_reps:number|null;max_reps:number|null;target_kg:number|null;legacy_payload:string|null}>('SELECT * FROM local_workout_template_items WHERE scope=? AND template_id=? ORDER BY position,stable_id',[scope,baseline.parent]);
    if(!items.length || new Set(items.map(item=>item.stable_id)).size!==items.length || items.some(item=>item.origin!=='shared')) throw new Error('Legacy membership changes need recovery before sync.');
    for(const id of baseline.childIds) if(!items.some(item=>item.stable_id===id)) actions.push({table:'plan_exercises',id,op:'DELETE',changes:{}});
    for(const item of items) {
      if(!baseline.childIds.includes(item.stable_id)) {
        if(item.legacy_payload || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.stable_id) || item.set_count===null || item.min_reps===null || item.max_reps===null || item.set_count<1 || item.set_count>20 || item.min_reps<1 || item.max_reps>100 || item.min_reps>item.max_reps) throw new Error('Legacy membership changes need recovery before sync.');
        actions.push({table:'plan_exercises',id:item.stable_id,op:'PUT',changes:{plan_id:baseline.parent,exercise_id:item.exercise_id,position:item.position,target_sets:item.set_count,target_reps_min:item.min_reps,target_reps_max:item.max_reps,target_weight_kg:item.target_kg}});continue;
      }
      if(!item.legacy_payload) throw new Error('Legacy membership changes need recovery before sync.');
      const old=JSON.parse(item.legacy_payload!) as Record<string,unknown>;
      if(old.exercise_id!==item.exercise_id) throw new Error('Legacy membership changes need recovery before sync.');
      const changes:Record<string,unknown>={};
      for(const [remote,local] of [['position','position'],['target_sets','set_count'],['target_reps_min','min_reps'],['target_reps_max','max_reps'],['target_weight_kg','target_kg']] as const) if((old[remote]??null)!==(item[local]??null)) changes[remote]=item[local]??null;
      if(Object.keys(changes).length) actions.push({table:'plan_exercises',id:item.stable_id,changes});
    }
  } else {
    const slots=await tx.getAll<{stable_id:string;exercise_id:string;origin:string;reps:number|null;weight_kg:number|null;completed_at:string|null;legacy_payload:string|null}>('SELECT s.*,i.exercise_id,i.origin FROM local_workout_slots s JOIN local_workout_session_items i ON i.scope=s.scope AND i.stable_id=s.item_id WHERE i.scope=? AND i.session_id=? ORDER BY s.stable_id',[scope,baseline.parent]);
    if(baseline.childIds.some(id=>!slots.some(slot=>slot.stable_id===id)) || slots.some(slot=>slot.origin!=='shared' || (baseline.childIds.includes(slot.stable_id) && !slot.legacy_payload) || (!baseline.childIds.includes(slot.stable_id) && slot.completed_at!==null))) throw new Error('Legacy membership changes need recovery before sync.');
    for(const slot of slots) {
      if(!baseline.childIds.includes(slot.stable_id)) continue;
      const old=JSON.parse(slot.legacy_payload!) as Record<string,unknown>;
      if(old.exercise_id!==slot.exercise_id) throw new Error('Legacy membership changes need recovery before sync.');
      if(slot.reps===null && slot.weight_kg===null && slot.completed_at===null) {actions.push({table:'workout_sets',id:slot.stable_id,op:'DELETE',changes:{}});continue;}
      if(slot.reps===null || slot.weight_kg===null || slot.completed_at===null) throw new Error('Legacy deletion needs recovery before sync.');
      sessionValidation??={table:'workout_sets',id:slot.stable_id,changes:{reps:slot.reps}};
      const changes:Record<string,unknown>={};
      for(const key of ['reps','weight_kg','completed_at'] as const) if((old[key]??null)!==(slot[key]??null)) changes[key]=slot[key];
      if(Object.keys(changes).length) actions.push({table:'workout_sets',id:slot.stable_id,changes});
    }
  }
  // A no-op still needs complete-graph validation before it can be acknowledged.
  const validation=actions.length?actions:baseline.kind==='plan'?[{table:'plans',id:baseline.parent,changes:{name:root.name}}]:sessionValidation?[sessionValidation]:[];
  if(!validation.length) throw new Error('Legacy workout needs recovery before sync.');
  const graph=await prepareLegacyGraph(tx,owner,validation.map(synthetic),active,true);
  if(graph.parent!==baseline.parent || graph.kind!==baseline.kind || graph.expectedRevision!==baseline.serverRevision) throw new Error('Legacy workout changed on another device.');
  return {kind:baseline.kind,parent:baseline.parent,expectedRevision:baseline.serverRevision,localRevision:root.revision,actions};
}

async function acknowledgeLegacyOverlay(tx:GuardTx,owner:string,intent:LegacyOverlayIntent,serverRevision:number) {
  const scope=`account:${owner.toLowerCase()}`, baselineId=legacyControl(scope,'legacy-baseline',`${intent.kind}:${intent.parent}`);
  const row=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[baselineId]);
  if(!row) throw new Error('Legacy baseline needs recovery.');
  const baseline=JSON.parse(row.payload) as {kind:string;parent:string;serverRevision:number;childIds:string[];withdrawn?:boolean};
  if(baseline.serverRevision!==intent.expectedRevision || baseline.parent!==intent.parent || baseline.kind!==intent.kind) throw new Error('Legacy baseline changed.');
  for(const action of intent.actions) {
    if(action.op==='WITHDRAW') continue;
    if(action.op==='DELETE' && (action.table==='plans' || action.table==='workouts')) continue;
    if(action.op==='DELETE' && (action.table==='plan_exercises' || action.table==='workout_sets')) {baseline.childIds=baseline.childIds.filter(id=>id!==action.id);continue;}
    const table=action.table==='plans'?'local_workout_templates':action.table==='plan_exercises'?'local_workout_template_items':action.table==='workouts'?'local_workout_sessions':'local_workout_slots';
    const key=JSON.stringify([scope,action.id]);
    const target=await tx.getOptional<{legacy_payload:string|null}>(`SELECT legacy_payload FROM ${table} WHERE id=? AND scope=?`,[key,scope]);
    if(action.op==='PUT' && action.table==='plan_exercises') {
      if(!baseline.childIds.includes(action.id)) baseline.childIds.push(action.id);
      if(target) await tx.execute(`UPDATE ${table} SET legacy_payload=? WHERE id=? AND scope=?`,[JSON.stringify({id:action.id,owner_id:owner,...action.changes}),key,scope]);
      continue;
    }
    if(!target) {if(action.table==='plans' || action.table==='workouts') throw new Error('Legacy baseline needs recovery.');continue;} // A later local edit removed the acknowledged child.
    if(!target.legacy_payload) throw new Error('Legacy baseline needs recovery.');
    const previous=JSON.parse(target.legacy_payload) as Record<string,unknown>;
    await tx.execute(`UPDATE ${table} SET legacy_payload=? WHERE id=? AND scope=?`,[JSON.stringify({...previous,...action.changes}),key,scope]);
  }
  await tx.execute('UPDATE local_workout_control SET payload=? WHERE id=?',[JSON.stringify({...baseline,serverRevision,withdrawn:baseline.withdrawn || intent.actions.some(action=>action.op==='WITHDRAW') || undefined}),baselineId]);
  const ackId=legacyControl(scope,'legacy-overlay-ack',`${intent.kind}:${intent.parent}`);
  await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[ackId,scope,'legacy-overlay-ack',JSON.stringify({localRevision:intent.localRevision,serverRevision}),intent.localRevision]);
}

/** Reconcile locally edited legacy snapshots without replaying uncertain data. */
export async function reconcileLegacyOverlays(store:GuardStore,owner:string,active:()=>boolean,makeId:()=>string) {
  const scope=`account:${owner.toLowerCase()}`,guard=()=>{if(!active() || getCurrentAuthOwner()!==owner) throw new Error('Account changed.');};
  const verify=async()=>{const session=await supabase.auth.getSession();if(session.error) throw session.error;guard();if(session.data.session?.user.id!==owner) throw new Error('Account changed.');};
  for(;;) {
    const pending=await store.writeTransaction(async tx=>{guard();return tx.getOptional<{id:string;payload:string}>("SELECT id,payload FROM local_workout_control WHERE scope=? AND kind='legacy-overlay-inflight' LIMIT 1",[scope]);});
    if(pending) {
      const intent=JSON.parse(pending.payload) as LegacyOverlayIntent;
      await verify();const result=await supabase.rpc('fixture_cancel_or_receipt' as never,{p_operation:intent.operationId,p_entity:intent.parent} as never);
      if(result.error) throw result.error;await verify();
      const receipt=result.data as {entityId:string;kind:string;action:string;revision:number;expectedRevision:number;payload:unknown}|null;
      const withdrawal=intent.actions.some(action=>action.op==='WITHDRAW');
      if(receipt && (receipt.entityId!==intent.parent || receipt.kind!==`legacy-${intent.kind}` || receipt.action!==(withdrawal?'legacy-withdraw':'legacy-patch') || receipt.expectedRevision!==intent.expectedRevision || !Number.isInteger(receipt.revision) || receipt.revision<=intent.expectedRevision || canonicalJson(receipt.payload)!==canonicalJson(withdrawal?{withdraw:true}:intent.actions))) throw new Error('Legacy overlay receipt conflict.');
      await store.writeTransaction(async tx=>{guard();const saved=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[pending.id]);if(!saved || saved.payload!==pending.payload) throw new Error('Legacy overlay changed.');if(receipt) await acknowledgeLegacyOverlay(tx,owner,intent,receipt.revision);await tx.execute('DELETE FROM local_workout_control WHERE id=?',[pending.id]);guard();});
      continue;
    }
    const next=await store.writeTransaction(async tx=>{
      guard();const records=await tx.getAll<{payload:string}>("SELECT payload FROM local_workout_control WHERE scope=? AND kind='legacy-baseline' ORDER BY id",[scope]);
      for(const record of records) {
        const baseline=JSON.parse(record.payload) as {kind:'plan'|'session';parent:string;serverRevision:number;childIds:string[]};
        const candidate=await legacyOverlayCandidate(tx,owner,baseline,active);if(!candidate) continue;
        if(!candidate.actions.length) {await acknowledgeLegacyOverlay(tx,owner,{...candidate,operationId:makeId()},candidate.expectedRevision);continue;}
        const intent:LegacyOverlayIntent={...candidate,operationId:makeId()};
        if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(intent.operationId)) throw new Error('Invalid legacy operation ID.');
        const id=legacyControl(scope,'legacy-overlay-inflight',`${intent.kind}:${intent.parent}`);
        await tx.execute('INSERT INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[id,scope,'legacy-overlay-inflight',JSON.stringify(intent),intent.localRevision]);guard();return {id,intent};
      }
      guard();return null;
    });
    if(!next) return;
    await store.writeTransaction(async tx=>{
      guard();const baselineRow=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[legacyControl(scope,'legacy-baseline',`${next.intent.kind}:${next.intent.parent}`)]);
      if(!baselineRow) throw new Error('Legacy baseline needs recovery.');
      const baseline=JSON.parse(baselineRow.payload) as {kind:'plan'|'session';parent:string;serverRevision:number;childIds:string[]};
      const candidate=await legacyOverlayCandidate(tx,owner,baseline,active);
      if(!candidate || canonicalJson(candidate)!==canonicalJson({kind:next.intent.kind,parent:next.intent.parent,expectedRevision:next.intent.expectedRevision,localRevision:next.intent.localRevision,actions:next.intent.actions})) {await tx.execute('DELETE FROM local_workout_control WHERE id=?',[next.id]);return;}
      await verify();const withdrawal=next.intent.actions.some(action=>action.op==='WITHDRAW');
      const result=await supabase.rpc((withdrawal?'fixture_withdraw_legacy_graph':'fixture_apply_legacy_graph') as never,(withdrawal?{p_operation:next.intent.operationId,p_parent:next.intent.parent,p_expected:next.intent.expectedRevision,p_kind:next.intent.kind}:{p_operation:next.intent.operationId,p_parent:next.intent.parent,p_expected:next.intent.expectedRevision,p_kind:next.intent.kind,p_actions:next.intent.actions}) as never) as unknown as {data:unknown;error:unknown};
      if(result.error) throw result.error;await verify();
      if(typeof result.data!=='number' || result.data<=next.intent.expectedRevision) throw new Error('Invalid legacy acknowledgment.');
      await acknowledgeLegacyOverlay(tx,owner,next.intent,result.data);await tx.execute('DELETE FROM local_workout_control WHERE id=?',[next.id]);guard();
    });
  }
}

type LegacySetActual={reps:number;weightKg:number;completedAt:string};
type LegacySetBaseline={sessionId:string;slotId:string;exerciseId:string;expected:LegacySetActual};
type LegacySetIntent={operationId:string;sessionId:string;slotId:string;exerciseId:string;expected:LegacySetActual;changes:LegacySetActual|null;localRevision:number};
function validSetActual(value:LegacySetActual|null):value is LegacySetActual {
  return !!value && Number.isInteger(value.reps) && value.reps>=1 && value.reps<=1000 && Number.isFinite(value.weightKg) && value.weightKg>=0 && value.weightKg<=1000 && Number.isFinite(Date.parse(value.completedAt));
}
async function legacySetCandidate(tx:GuardTx,owner:string,baseline:LegacySetBaseline,active:()=>boolean) {
  if(!active() || !validSetActual(baseline.expected)) throw new Error('Legacy set needs recovery.');
  const scope=`account:${owner.toLowerCase()}`;
  const queue=await tx.getAll<{data:string}>('SELECT data FROM ps_crud');
  for(const row of queue) {try{if(['workout_sets','workout_legacy_attestation_fixture','workout_projection_fixture'].includes((JSON.parse(row.data) as {type:string}).type)) throw new Error('Legacy queue needs recovery.');}catch{throw new Error('Legacy queue needs recovery.');}}
  const session=await tx.getOptional<{revision:number;deleted_at:string|null}>('SELECT revision,deleted_at FROM local_workout_sessions WHERE scope=? AND stable_id=?',[scope,baseline.sessionId]);
  if(!session) throw new Error('Legacy set needs recovery.');
  if(session.deleted_at) return null;
  const slot=await tx.getOptional<{origin:string;exercise_id:string;reps:number|null;weight_kg:number|null;completed_at:string|null;legacy_payload:string|null}>('SELECT s.reps,s.weight_kg,s.completed_at,s.legacy_payload,i.origin,i.exercise_id FROM local_workout_slots s JOIN local_workout_session_items i ON i.scope=s.scope AND i.stable_id=s.item_id WHERE s.scope=? AND s.stable_id=? AND i.session_id=?',[scope,baseline.slotId,baseline.sessionId]);
  if(!slot || slot.origin!=='shared' || slot.exercise_id!==baseline.exerciseId || !slot.legacy_payload) throw new Error('Legacy set needs recovery.');
  const original=JSON.parse(slot.legacy_payload) as {id?:string;user_id?:string;workout_id?:string;exercise_id?:string;is_warmup?:boolean|number};
  if(original.id!==baseline.slotId || original.user_id!==owner || original.workout_id!==baseline.sessionId || original.exercise_id!==baseline.exerciseId || original.is_warmup) throw new Error('Legacy set needs recovery.');
  if(await tx.getOptional('SELECT id FROM personal_exercises WHERE id=?',[baseline.exerciseId]) || (!official.has(baseline.exerciseId) && !await tx.getOptional('SELECT id FROM exercises WHERE id=? AND owner_id IS NULL',[baseline.exerciseId]))) throw new Error('Legacy set needs recovery.');
  const changes=slot.reps===null && slot.weight_kg===null && slot.completed_at===null?null:slot.reps!==null && slot.weight_kg!==null && slot.completed_at!==null?{reps:slot.reps,weightKg:slot.weight_kg,completedAt:new Date(slot.completed_at).toISOString()}:undefined;
  if(changes===undefined || (changes!==null && !validSetActual(changes))) throw new Error('Legacy set needs recovery.');
  if(changes && canonicalJson(changes)===canonicalJson(baseline.expected)) return null;
  if(!active()) throw new Error('Account changed.');
  return {...baseline,changes,localRevision:session.revision};
}
async function acknowledgeLegacySet(tx:GuardTx,owner:string,intent:LegacySetIntent,syncId:string,syncRevision:number) {
  const scope=`account:${owner.toLowerCase()}`,baselineId=legacyControl(scope,'legacy-set-baseline',intent.slotId),slotId=JSON.stringify([scope,intent.slotId]);
  const row=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[baselineId]);
  if(!row) throw new Error('Legacy set baseline needs recovery.');
  const baseline=JSON.parse(row.payload) as LegacySetBaseline;
  if(baseline.sessionId!==intent.sessionId || baseline.exerciseId!==intent.exerciseId || canonicalJson(baseline.expected)!==canonicalJson(intent.expected)) throw new Error('Legacy set baseline changed.');
  const slot=await tx.getOptional<{reps:number|null;weight_kg:number|null;completed_at:string|null;legacy_payload:string|null}>('SELECT reps,weight_kg,completed_at,legacy_payload FROM local_workout_slots WHERE id=? AND scope=?',[slotId,scope]);
  if(!slot?.legacy_payload) throw new Error('Legacy set baseline needs recovery.');
  if(intent.changes) {
    const previous=JSON.parse(slot.legacy_payload) as Record<string,unknown>;
    await tx.execute('UPDATE local_workout_slots SET legacy_payload=? WHERE id=? AND scope=?',[JSON.stringify({...previous,reps:intent.changes.reps,weight_kg:intent.changes.weightKg,completed_at:intent.changes.completedAt}),slotId,scope]);
    await tx.execute('UPDATE local_workout_control SET payload=? WHERE id=?',[JSON.stringify({...baseline,expected:intent.changes}),baselineId]);
    const ackId=legacyControl(scope,'legacy-set-ack',intent.slotId);
    await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[ackId,scope,'legacy-set-ack',JSON.stringify({syncId,syncRevision,actual:intent.changes}),intent.localRevision]);
  } else if(slot.reps===null && slot.weight_kg===null && slot.completed_at===null) {
    const tombstone=legacyControl(scope,'legacy-set-tombstone',intent.slotId);
    await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[tombstone,scope,'legacy-set-tombstone',JSON.stringify({setId:intent.slotId}),intent.localRevision]);
    await tx.execute('DELETE FROM local_workout_control WHERE id=?',[baselineId]);
  } else throw new Error('Deleted legacy set needs recovery.');
}
export async function reconcileLegacySets(store:GuardStore,owner:string,active:()=>boolean,makeId:()=>string) {
  const scope=`account:${owner.toLowerCase()}`,guard=()=>{if(!active() || getCurrentAuthOwner()!==owner) throw new Error('Account changed.');};
  const verify=async()=>{const session=await supabase.auth.getSession();if(session.error) throw session.error;guard();if(session.data.session?.user.id!==owner) throw new Error('Account changed.');};
  const receiptFor=async(intent:LegacySetIntent)=>{
    await verify();const result=await supabase.rpc('fixture_cancel_or_receipt' as never,{p_operation:intent.operationId,p_entity:intent.slotId} as never);if(result.error) throw result.error;await verify();
    const receipt=result.data as {entityId:string;kind:string;action:string;revision:number;payload:Record<string,unknown>}|null;
    if(!receipt) return null;
    const payload=receipt.payload, expectedBody={expected:intent.expected,changes:intent.changes,delete:intent.changes===null};
    const {syncId,syncRevision,...request}=payload;
    if(receipt.entityId!==intent.slotId || receipt.kind!=='legacy-set' || receipt.action!==(intent.changes?'legacy-set-patch':'legacy-set-delete') || receipt.revision!==1 || canonicalJson(request)!==canonicalJson(expectedBody) || typeof syncId!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(syncId) || !Number.isInteger(syncRevision) || Number(syncRevision)<1) throw new Error('Legacy set receipt conflict.');
    return {syncId,syncRevision:Number(syncRevision)};
  };
  for(;;) {
    const pending=await store.writeTransaction(async tx=>{guard();return tx.getOptional<{id:string;payload:string}>("SELECT id,payload FROM local_workout_control WHERE scope=? AND kind='legacy-set-inflight' LIMIT 1",[scope]);});
    if(pending) {
      const intent=JSON.parse(pending.payload) as LegacySetIntent,receipt=await receiptFor(intent);
      await store.writeTransaction(async tx=>{guard();const current=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[pending.id]);if(!current || current.payload!==pending.payload) throw new Error('Legacy set changed.');if(receipt) await acknowledgeLegacySet(tx,owner,intent,receipt.syncId,receipt.syncRevision);await tx.execute('DELETE FROM local_workout_control WHERE id=?',[pending.id]);guard();});
      continue;
    }
    const next=await store.writeTransaction(async tx=>{
      guard();const records=await tx.getAll<{payload:string}>("SELECT payload FROM local_workout_control WHERE scope=? AND kind='legacy-set-baseline' ORDER BY id",[scope]);
      for(const row of records) {
        const baseline=JSON.parse(row.payload) as LegacySetBaseline,candidate=await legacySetCandidate(tx,owner,baseline,active);
        if(!candidate) continue;
        const operationId=makeId();if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(operationId)) throw new Error('Invalid legacy operation ID.');
        const intent:LegacySetIntent={...candidate,operationId},id=legacyControl(scope,'legacy-set-inflight',baseline.slotId);
        await tx.execute('INSERT INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[id,scope,'legacy-set-inflight',JSON.stringify(intent),candidate.localRevision]);guard();return {id,intent};
      }
      return null;
    });
    if(!next) return;
    await store.writeTransaction(async tx=>{
      guard();const row=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[legacyControl(scope,'legacy-set-baseline',next.intent.slotId)]);if(!row) throw new Error('Legacy set needs recovery.');
      const candidate=await legacySetCandidate(tx,owner,JSON.parse(row.payload) as LegacySetBaseline,active);
      const expected={sessionId:next.intent.sessionId,slotId:next.intent.slotId,exerciseId:next.intent.exerciseId,expected:next.intent.expected,changes:next.intent.changes,localRevision:next.intent.localRevision};
      if(!candidate || canonicalJson(candidate)!==canonicalJson(expected)) {await tx.execute('DELETE FROM local_workout_control WHERE id=?',[next.id]);return;}
      await verify();const result=await supabase.rpc('fixture_apply_mixed_shared_set' as never,{p_operation:next.intent.operationId,p_set:next.intent.slotId,p_expected:next.intent.expected,p_changes:next.intent.changes,p_delete:next.intent.changes===null} as never) as unknown as {data:unknown;error:unknown};
      if(result.error) throw result.error;await verify();if(result.data!==1) throw new Error('Invalid legacy set acknowledgment.');
      const receipt=await receiptFor(next.intent);if(!receipt) throw new Error('Legacy set receipt missing.');
      await acknowledgeLegacySet(tx,owner,next.intent,receipt.syncId,receipt.syncRevision);await tx.execute('DELETE FROM local_workout_control WHERE id=?',[next.id]);guard();
    });
  }
}
