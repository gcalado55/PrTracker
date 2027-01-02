import { ensurePersonalKindLock } from '../../db/personal-exercise-logs';
import { scopedWorkoutId, workoutControlId } from '../../db/workout-migration';
import { scopeKey, validateActual, validateTarget, validateWorkoutName, type WorkoutScope, type ExerciseOrigin } from './workout-model';
import { progressionEligibility, validateProgressionChoice, type ProgressionChoice } from './progression';
import { readWorkouts, type EffectiveItem } from './workout-reads';
import { exerciseCatalog } from '../exercises/catalog.generated';
import { classifySession, classifyTemplate, readProjectionProvenance } from '../../db/workout-sync';

type Row = Record<string, unknown> & {id: string; scope: string; stable_id: string};
type Tx = { getAll<T>(sql: string, args?: unknown[]): Promise<T[]>; getOptional<T>(sql: string, args?: unknown[]): Promise<T | null>; execute(sql: string, args?: unknown[]): Promise<unknown> };
type Store = { writeTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> };
const tables = {
  local_workout_templates: ['name','weekdays','revision','created_at','updated_at','legacy_payload','deleted_at'],
  local_workout_template_items: ['template_id','position','exercise_id','origin','name','kind','set_count','min_reps','max_reps','target_kg','legacy_payload'],
  local_workout_sessions: ['source_template_id','source_revision','name','state','suspended_state','revision','started_at','ended_at','legacy_payload','deleted_at'],
  local_workout_session_items: ['session_id','source_item_id','position','exercise_id','origin','name','kind','set_count','min_reps','max_reps','target_kg','legacy_payload'],
  local_workout_slots: ['item_id','position','reps','weight_kg','completed_at','operation_id','legacy_payload'],
} as const;
type Table = keyof typeof tables;
const tableNames = Object.keys(tables) as Table[];

type Revision = {revision: number};
export async function readScopeRevision(tx: Pick<Tx,'getOptional'>, scope: string) {
  return (await tx.getOptional<Revision>('SELECT revision FROM local_workout_control WHERE id = ?', [workoutControlId(scope, 'revision')]))?.revision ?? 0;
}
/** Every local mutation increments the revision inside its transaction. */
export async function bumpScopeRevision(tx: Pick<Tx,'getOptional'|'execute'>, scope: string) {
  const revision = await readScopeRevision(tx, scope) + 1;
  await tx.execute('INSERT OR REPLACE INTO local_workout_control (id, scope, kind, payload, revision) VALUES (?, ?, ?, ?, ?)', [workoutControlId(scope, 'revision'), scope, 'revision', '{}', revision]);
  if (scope.startsWith('account:')) await tx.execute('INSERT OR REPLACE INTO local_workout_control (id, scope, kind, payload, revision) VALUES (?, ?, ?, ?, ?)', [workoutControlId(scope, 'projection-pending'), scope, 'projection-pending', '{}', revision]);
  return revision;
}

/** Consent is explicit; the whole graph moves or no row moves. */
export type TemplateItemDraft = {id?: string; exerciseId: string; origin: ExerciseOrigin; setCount: number; minReps: number; maxReps: number; targetKg: number | null};
type TemplateRecord = {stable_id:string; revision:number; weekdays:number; created_at:string; legacy_payload:string|null; deleted_at:string|null};
type ItemRecord = {stable_id:string; template_id:string; exercise_id:string; origin:string; name:string; kind:string; legacy_payload:string|null};
export function createWorkoutRepository({store, newId, now = () => new Date()}: {store: Store; newId: () => string; now?: () => Date}) {
  const canonical=(value:unknown):string=>JSON.stringify((function normalize(item:unknown):unknown{return Array.isArray(item)?item.map(normalize):item && typeof item==='object'?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b)).map(([key,entry])=>[key,normalize(entry)])):item;})(value));
  async function adoptRemoteProjection(tx:Tx,scopeValue:WorkoutScope,entityId:string,kind:'template'|'session',shownRevision:number|null|undefined,current:()=>boolean) {
    if(scopeValue.kind!=='account' || !shownRevision || !current()) return;
    const scope=scopeKey(scopeValue),owner=scopeValue.ownerId;
    const row=await tx.getOptional<{owner_id:string;kind:string;revision:number;payload:string;withdrawn:number}>('SELECT owner_id,kind,revision,payload,withdrawn FROM workout_projection_fixture WHERE id=?',[entityId]);
    const ackRow=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[workoutControlId(scope,`projection-ack:${entityId}`)]);
    if(!row || !ackRow || row.owner_id!==owner || row.kind!==kind || row.withdrawn || row.revision!==shownRevision) return;
    const ack=JSON.parse(ackRow.payload) as {kind:string;revision:number;payload:unknown};
    if(ack.kind!==kind || row.revision<=ack.revision) return;
    const local=await readWorkouts({readTransaction:work=>work(tx)},scopeValue,current,{preferLocal:true});
    const provenance=await readProjectionProvenance(tx);
    if(kind==='template') {
      const template=local.templates.find(value=>value.id===entityId),classified=template?classifyTemplate(scopeValue,owner,template,provenance):null;
      if(!template || classified?.kind!=='template' || canonical({name:classified.name,weekdays:classified.weekdays,items:classified.items})!==canonical(ack.payload)) return;
    } else {
      const session=local.sessions.find(value=>value.id===entityId),classified=session?classifySession(scopeValue,owner,session,provenance,()=>null):null;
      if(!session || classified?.kind!=='session' || canonical({name:classified.name,startedAt:classified.startedAt,endedAt:classified.endedAt,items:classified.items})!==canonical(ack.payload)) return;
    }
    const merged=await readWorkouts({readTransaction:work=>work(tx)},scopeValue,current);
    if(kind==='template') {
      const template=merged.templates.find(value=>value.id===entityId && value.syncRevision===shownRevision);if(!template) return;
      await tx.execute('UPDATE local_workout_templates SET name=?,weekdays=? WHERE scope=? AND stable_id=?',[template.name,template.weekdays,scope,entityId]);
      await tx.execute('DELETE FROM local_workout_template_items WHERE scope=? AND template_id=?',[scope,entityId]);
      for(const item of template.items) await tx.execute('INSERT INTO local_workout_template_items (id,scope,stable_id,template_id,position,exercise_id,origin,name,kind,set_count,min_reps,max_reps,target_kg,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,item.id),scope,item.id,entityId,item.position,item.exerciseId,'shared',item.name,item.kind,item.setCount,item.minReps,item.maxReps,item.targetKg,null]);
    } else {
      const session=merged.sessions.find(value=>value.id===entityId && value.syncRevision===shownRevision);if(!session) return;
      const oldItems=await tx.getAll<{stable_id:string}>('SELECT stable_id FROM local_workout_session_items WHERE scope=? AND session_id=?',[scope,entityId]);
      for(const item of oldItems) await tx.execute('DELETE FROM local_workout_slots WHERE scope=? AND item_id=?',[scope,item.stable_id]);
      await tx.execute('DELETE FROM local_workout_session_items WHERE scope=? AND session_id=?',[scope,entityId]);
      await tx.execute('UPDATE local_workout_sessions SET name=?,started_at=?,ended_at=? WHERE scope=? AND stable_id=?',[session.name,session.startedAt,session.endedAt,scope,entityId]);
      for(const item of session.items) {
        await tx.execute('INSERT INTO local_workout_session_items (id,scope,stable_id,session_id,source_item_id,position,exercise_id,origin,name,kind,set_count,min_reps,max_reps,target_kg,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,item.id),scope,item.id,entityId,null,item.position,item.exerciseId,'shared',item.name,item.kind,item.setCount,item.minReps,item.maxReps,item.targetKg,null]);
        for(const slot of item.slots) await tx.execute('INSERT INTO local_workout_slots (id,scope,stable_id,item_id,position,reps,weight_kg,completed_at,operation_id,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,slot.id),scope,slot.id,item.id,slot.position,slot.reps,slot.weightKg,slot.completedAt,null,null]);
      }
    }
    const payload=typeof row.payload==='string'?JSON.parse(row.payload):row.payload;
    await tx.execute('UPDATE local_workout_control SET payload=?,revision=? WHERE id=?',[JSON.stringify({entityId,kind,revision:row.revision,payload}),row.revision,workoutControlId(scope,`projection-ack:${entityId}`)]);
    if(!current()) throw new Error('Account changed.');
  }
  async function materializeProjection(tx:Tx,scopeValue:WorkoutScope,entityId:string,kind:'template'|'session',expectedRevision:number,current:()=>boolean) {
    if(scopeValue.kind!=='account' || !current()) return;
    const scope=scopeKey(scopeValue),row=await tx.getOptional<{owner_id:string;kind:string;revision:number;payload:string;withdrawn:number}>('SELECT owner_id,kind,revision,payload,withdrawn FROM workout_projection_fixture WHERE id=?',[entityId]);
    if(!row || row.owner_id!==scopeValue.ownerId || row.kind!==kind || row.revision!==expectedRevision || row.withdrawn) return;
    const view=await readWorkouts({readTransaction:work=>work(tx)},scopeValue,current);
    const entity=kind==='template'?view.templates.find(value=>value.id===entityId && value.syncRevision===expectedRevision):view.sessions.find(value=>value.id===entityId && value.syncRevision===expectedRevision);
    if(!entity || entity.legacy) return;
    const payload=typeof row.payload==='string'?JSON.parse(row.payload) as Record<string,unknown>:row.payload;
    const stamp=now().toISOString();
    if(kind==='template') {
      const template=entity as typeof view.templates[number];
      await tx.execute('INSERT INTO local_workout_templates (id,scope,stable_id,name,weekdays,revision,created_at,updated_at,legacy_payload,deleted_at) VALUES (?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,entityId),scope,entityId,template.name,template.weekdays,expectedRevision,stamp,stamp,null,null]);
      for(const item of template.items) await tx.execute('INSERT INTO local_workout_template_items (id,scope,stable_id,template_id,position,exercise_id,origin,name,kind,set_count,min_reps,max_reps,target_kg,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,item.id),scope,item.id,entityId,item.position,item.exerciseId,'shared',item.name,item.kind,item.setCount,item.minReps,item.maxReps,item.targetKg,null]);
    } else {
      const session=entity as typeof view.sessions[number];
      await tx.execute('INSERT INTO local_workout_sessions (id,scope,stable_id,source_template_id,source_revision,name,state,suspended_state,revision,started_at,ended_at,legacy_payload,deleted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,entityId),scope,entityId,null,null,session.name,'completed',null,expectedRevision,session.startedAt,session.endedAt,null,null]);
      for(const item of session.items) {
        await tx.execute('INSERT INTO local_workout_session_items (id,scope,stable_id,session_id,source_item_id,position,exercise_id,origin,name,kind,set_count,min_reps,max_reps,target_kg,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,item.id),scope,item.id,entityId,null,item.position,item.exerciseId,'shared',item.name,item.kind,item.setCount,item.minReps,item.maxReps,item.targetKg,null]);
        for(const slot of item.slots) await tx.execute('INSERT INTO local_workout_slots (id,scope,stable_id,item_id,position,reps,weight_kg,completed_at,operation_id,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,slot.id),scope,slot.id,item.id,slot.position,slot.reps,slot.weightKg,slot.completedAt,null,null]);
      }
    }
    await tx.execute('INSERT OR IGNORE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[workoutControlId(scope,`projection-ack:${entityId}`),scope,'projection-ack',JSON.stringify({entityId,kind,revision:expectedRevision,payload}),expectedRevision]);
    await tx.execute('INSERT OR IGNORE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[workoutControlId(scope,`projection-source:${kind}:${entityId}`),scope,'projection-source',JSON.stringify({kind,entityId}),1]);
    if(!current()) throw new Error('Account changed.');
  }
  async function associateGuest(input: { consent: boolean; ownerId: string; expectedGuestRevision: number; current: () => boolean }) {
    if (!input.consent) return {status:'declined' as const};
    const destination = scopeKey({kind:'account', ownerId:input.ownerId});
    const receiptId = workoutControlId('guest', `transfer:${input.ownerId.toLowerCase()}`);
    return store.writeTransaction(async tx => {
      const guard = () => { if (!input.current()) throw new Error('Account changed during association.'); };
      guard();
      await assertForeground(tx,destination);
      const receipt = await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ?', [receiptId]);
      if (receipt && (JSON.parse(receipt.payload) as {revision:number}).revision === input.expectedGuestRevision) { guard(); return {status:'already-associated' as const}; }
      if (await readScopeRevision(tx, 'guest') !== input.expectedGuestRevision) throw new Error('Guest workouts changed. Review and try again.');
      const guestSessions = await tx.getAll<Row>("SELECT * FROM local_workout_sessions WHERE scope = ? AND state IN ('active', 'paused', 'suspended')", ['guest']);
      const accountSessions = await tx.getAll<Row>("SELECT * FROM local_workout_sessions WHERE scope = ? AND state IN ('active', 'paused', 'suspended')", [destination]);
      if (guestSessions.length > 1 || accountSessions.length > 1) throw new Error('Unfinished workouts need recovery.');
      if (guestSessions.length && accountSessions.length) throw new Error('Finish or discard one unfinished workout before associating.');
      for (const [scope, sessions] of [['guest', guestSessions], [destination, accountSessions]] as const) {
        const pointer = await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ?', [workoutControlId(scope, 'current-session')]);
        if ((pointer && (JSON.parse(pointer.payload) as {sessionId:string}).sessionId !== sessions[0]?.stable_id) || (!pointer && sessions.length)) throw new Error('Unfinished workout pointer needs recovery.');
      }
      const controls = await tx.getAll<{id:string;kind:string;payload:string;revision:number}>('SELECT id,kind,payload,revision FROM local_workout_control WHERE scope = ?', ['guest']);
      if (controls.some(row => !['schema','revision','current-session','set-operation','progression-choice'].includes(row.kind) && !row.kind.startsWith('transfer:') && !row.kind.startsWith('association-decline:'))) throw new Error('Guest workout data needs recovery before association.');
      const rows = {} as Record<Table, Row[]>;
      for (const table of tableNames) rows[table] = await tx.getAll<Row>(`SELECT * FROM ${table} WHERE scope = ?`, ['guest']);
      if (tableNames.some(table => rows[table].some(row => row.legacy_payload != null))) throw new Error('Guest workout data needs recovery before association.');
      const maps = {} as Record<Table, Map<string,string>>;
      for (const table of tableNames) {
        const map = maps[table] = new Map();
        const reserved = new Set<string>();
        for (const row of rows[table]) {
          if (!row.stable_id || map.has(row.stable_id) || row.id !== scopedWorkoutId('guest', row.stable_id)) throw new Error('Guest workout identity needs recovery.');
          let id = row.stable_id;
          for (let attempts = 0; ; attempts++) {
            if (!reserved.has(id) && !await tx.getOptional(`SELECT id FROM ${table} WHERE id = ?`, [scopedWorkoutId(destination, id)])) break;
            if (attempts >= 99) throw new Error('Could not remap workout identity.');
            id = newId();
            if (!id) throw new Error('Could not remap workout identity.');
          }
          map.set(row.stable_id, id); reserved.add(id);
        }
      }
      const remap = (table: Table, value: unknown, optional = false) => {
        if (optional && value == null) return null;
        if (typeof value !== 'string' || !maps[table].has(value)) throw new Error('Guest workout links need recovery.');
        return maps[table].get(value)!;
      };
      const operationMap = new Map<string,string>();
      const operations: {row:typeof controls[number]; oldId:string; newId:string; payload:{sessionId:string;slotId:string;reps:number;weightKg:number}}[] = [];
      for (const row of controls.filter(value => value.kind === 'set-operation')) {
        let identity: unknown; let payload: {sessionId:string;slotId:string;reps:number;weightKg:number};
        try { identity = JSON.parse(row.id); payload = JSON.parse(row.payload); } catch { throw new Error('Guest workout operation needs recovery.'); }
        if (!Array.isArray(identity) || identity[0] !== 'guest' || typeof identity[1] !== 'string' || !identity[1].startsWith('set-operation:')) throw new Error('Guest workout operation needs recovery.');
        const oldId = identity[1].slice('set-operation:'.length);
        if (!payload || typeof payload !== 'object' || typeof payload.sessionId !== 'string' || typeof payload.slotId !== 'string') throw new Error('Guest workout operation needs recovery.');
        const slot = rows.local_workout_slots.find(value => value.stable_id === payload.slotId);
        const item = slot && rows.local_workout_session_items.find(value => value.stable_id === slot.item_id);
        if (!oldId || operationMap.has(oldId) || !slot || !item || item.session_id !== payload.sessionId) throw new Error('Guest workout operation needs recovery.');
        validateActual({reps:payload.reps,weightKg:payload.weightKg});
        let operationId = oldId;
        for (let attempts = 0; [...operationMap.values()].includes(operationId) || await tx.getOptional('SELECT id FROM local_workout_control WHERE id = ?', [workoutControlId(destination, `set-operation:${operationId}`)]) || await tx.getOptional('SELECT id FROM local_workout_slots WHERE scope = ? AND operation_id = ?', [destination, operationId]); attempts++) {
          if (attempts >= 99 || !(operationId = newId())) throw new Error('Could not remap workout operation.');
        }
        operationMap.set(oldId,operationId); operations.push({row,oldId,newId:operationId,payload});
      }
      const choices = controls.filter(row=>row.kind==='progression-choice').map(row=>{
        let payload:{sessionId:string;itemId:string;choice:ProgressionChoice};
        try {payload=JSON.parse(row.payload);} catch {throw new Error('Guest progression needs recovery.');}
        const item=rows.local_workout_session_items.find(value=>value.stable_id===payload?.itemId);
        if(!payload || !item || item.session_id!==payload.sessionId || !payload.choice || !['weight','range'].includes(payload.choice.type)) throw new Error('Guest progression needs recovery.');
        return {row,payload,sessionId:remap('local_workout_sessions',payload.sessionId),itemId:remap('local_workout_session_items',payload.itemId)};
      });
      const copied: {table: Table; id: string; values: Record<string, unknown>}[] = [];
      for (const table of tableNames) for (const row of rows[table]) {
        guard();
        const values: Record<string, unknown> = {...row};
        if (table === 'local_workout_template_items') values.template_id = remap('local_workout_templates', row.template_id);
        if (table === 'local_workout_sessions') values.source_template_id = remap('local_workout_templates', row.source_template_id, true);
        if (table === 'local_workout_session_items') {
          values.session_id = remap('local_workout_sessions', row.session_id);
          values.source_item_id = remap('local_workout_template_items', row.source_item_id, true);
        }
        if (table === 'local_workout_slots') {
          values.item_id = remap('local_workout_session_items', row.item_id);
          if (row.operation_id != null) {
            if (typeof row.operation_id !== 'string' || !operationMap.has(row.operation_id)) throw new Error('Guest workout operation needs recovery.');
            values.operation_id = operationMap.get(row.operation_id)!;
          }
        }
        if (table === 'local_workout_sessions' && row.state === 'suspended') {
          if (row.suspended_state !== 'active' && row.suspended_state !== 'paused') throw new Error('Suspended workout needs recovery.');
          values.state = row.suspended_state; values.suspended_state = null;
        }
        const id = maps[table].get(row.stable_id)!;
        const columns: string[] = ['id','scope','stable_id',...tables[table]];
        await tx.execute(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, [scopedWorkoutId(destination,id), destination, id, ...tables[table].map(column => values[column] ?? null)]);
        copied.push({table, id, values});
      }
      for (const operation of operations) {
        const payload = {...operation.payload, sessionId:remap('local_workout_sessions',operation.payload.sessionId), slotId:remap('local_workout_slots',operation.payload.slotId)};
        await tx.execute('INSERT INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)', [workoutControlId(destination,`set-operation:${operation.newId}`),destination,'set-operation',JSON.stringify(payload),operation.row.revision]);
      }
      for (const choice of choices) {
        const payload={...choice.payload,sessionId:choice.sessionId,itemId:choice.itemId};
        await tx.execute('INSERT INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[workoutControlId(destination,`progression-choice:${choice.sessionId}:${choice.itemId}`),destination,'progression-choice',JSON.stringify(payload),choice.row.revision]);
      }
      if (guestSessions.length) {
        const id = remap('local_workout_sessions', guestSessions[0].stable_id);
        await tx.execute('INSERT OR REPLACE INTO local_workout_control (id, scope, kind, payload, revision) VALUES (?, ?, ?, ?, ?)', [workoutControlId(destination, 'current-session'), destination, 'current-session', JSON.stringify({sessionId:id}), 1]);
      }
      guard();
      for (const copy of copied) {
        const actual = await tx.getOptional<Row>(`SELECT * FROM ${copy.table} WHERE id = ? AND scope = ?`, [scopedWorkoutId(destination,copy.id), destination]);
        if (!actual || actual.stable_id !== copy.id || tables[copy.table].some(column => (actual[column] ?? null) !== (copy.values[column] ?? null))) throw new Error('Could not verify associated workouts.');
      }
      for (const operation of operations) await tx.execute('DELETE FROM local_workout_control WHERE id = ?', [operation.row.id]);
      for (const choice of choices) await tx.execute('DELETE FROM local_workout_control WHERE id = ?', [choice.row.id]);
      for (const table of [...tableNames].reverse()) await tx.execute(`DELETE FROM ${table} WHERE scope = ?`, ['guest']);
      await tx.execute('DELETE FROM local_workout_control WHERE id = ?', [workoutControlId('guest', 'current-session')]);
      await bumpScopeRevision(tx, 'guest');
      await bumpScopeRevision(tx, destination);
      await tx.execute('INSERT OR REPLACE INTO local_workout_control (id, scope, kind, payload, revision) VALUES (?, ?, ?, ?, ?)', [receiptId, 'guest', `transfer:${input.ownerId.toLowerCase()}`, JSON.stringify({revision:input.expectedGuestRevision}), 1]);
      guard();
      return {status:'associated' as const};
    });
  }
  async function materializeLegacyTemplate(tx:Tx, scopeValue:WorkoutScope, templateId:string) {
    if(scopeValue.kind!=='account') return;
    const owner=scopeValue.ownerId,scope=scopeKey(scopeValue);
    const plan=await tx.getOptional<{id:string;owner_id:string;name:string;weekdays:number;created_at:string;updated_at:string}>('SELECT * FROM plans WHERE id=? AND owner_id=?',[templateId,owner]);
    if(!plan) return;
    if(!plan.name || !Number.isInteger(plan.weekdays) || !plan.created_at || !plan.updated_at) throw new Error('Legacy workout needs recovery.');
    const items=await tx.getAll<{id:string;owner_id:string;plan_id:string;exercise_id:string;position:number;target_sets:number|null;target_reps_min:number|null;target_reps_max:number|null;target_weight_kg:number|null}>('SELECT * FROM plan_exercises WHERE plan_id=? AND owner_id=? ORDER BY position,id',[templateId,owner]);
    const prepared:{row:typeof items[number];name:string;kind:string;origin:string}[]=[];
    for(const item of items) {
      if(item.owner_id!==owner || item.plan_id!==templateId || !item.id || !item.exercise_id || !Number.isFinite(item.position)) throw new Error('Legacy exercise needs recovery.');
      const personal=await tx.getOptional<{name:string;kind:string|null}>('SELECT name,kind FROM personal_exercises WHERE id=?',[item.exercise_id]);
      const downloaded=await tx.getOptional<{name:string;kind:string|null}>('SELECT name,kind FROM exercises WHERE id=? AND owner_id IS NULL',[item.exercise_id]);
      const shared=downloaded??exerciseCatalog.find(entry=>entry.id===item.exercise_id)??null;
      if(personal && shared) throw new Error('Exercise provenance needs recovery.');
      if(await tx.getOptional('SELECT id FROM local_workout_template_items WHERE id=?',[scopedWorkoutId(scope,item.id)])) throw new Error('Legacy exercise identity needs recovery.');
      const definition=personal??shared;prepared.push({row:item,name:definition?.name??'Unavailable exercise',kind:definition?.kind??'unknown',origin:personal?'personal':shared?'shared':'unknown'});
    }
    await tx.execute('INSERT INTO local_workout_templates (id,scope,stable_id,name,weekdays,revision,created_at,updated_at,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,templateId),scope,templateId,plan.name,plan.weekdays,0,plan.created_at,plan.updated_at,JSON.stringify(plan)]);
    for(const item of prepared) await tx.execute('INSERT INTO local_workout_template_items (id,scope,stable_id,template_id,position,exercise_id,origin,name,kind,set_count,min_reps,max_reps,target_kg,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,item.row.id),scope,item.row.id,templateId,item.row.position,item.row.exercise_id,item.origin,item.name,item.kind,item.row.target_sets,item.row.target_reps_min,item.row.target_reps_max,item.row.target_weight_kg,JSON.stringify(item.row)]);
  }
  async function saveTemplate(input: {scope: WorkoutScope; id?: string; expectedRevision: number | null; expectedSyncRevision?:number|null; name: string; items: readonly TemplateItemDraft[]; current: () => boolean}) {
    const scope = scopeKey(input.scope), name = validateWorkoutName(input.name);
    if (!input.items.length) throw new Error('Add at least one exercise.');
    for (const item of input.items) {
      if (item.origin !== 'personal' && item.origin !== 'shared') throw new Error('Exercise origin is invalid.');
      validateTarget(item);
    }
    return store.writeTransaction(async tx => {
      const guard = () => { if (!input.current()) throw new Error('Workout scope changed.'); };
      guard();
      await assertForeground(tx,scope);
      const id = input.id ?? newId();
      if (!id) throw new Error('Could not create workout identity.');
      const key = scopedWorkoutId(scope, id);
      let existing = await tx.getOptional<TemplateRecord>('SELECT stable_id, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?', [key, scope]);
      if(!existing && input.id && input.expectedRevision===0) {await materializeLegacyTemplate(tx,input.scope,input.id);existing=await tx.getOptional('SELECT stable_id, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?', [key,scope]);}
      if(!existing && input.id && input.expectedRevision!==null && input.expectedRevision>0) {await materializeProjection(tx,input.scope,input.id,'template',input.expectedRevision,input.current);existing=await tx.getOptional('SELECT stable_id, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?',[key,scope]);}
      if (input.id ? (!existing || existing.deleted_at || existing.revision !== input.expectedRevision) : (!!existing || input.expectedRevision !== null)) throw new Error('Workout changed. Reopen and try again.');
      if(existing && !existing.legacy_payload) await adoptRemoteProjection(tx,input.scope,id,'template',input.expectedSyncRevision,input.current);
      if(existing?.legacy_payload) await captureLegacyBaseline(tx,input.scope,id,'plan',input.expectedSyncRevision,existing.revision);
      const oldItems = existing ? await tx.getAll<ItemRecord>('SELECT stable_id, template_id, exercise_id, origin, name, kind, legacy_payload FROM local_workout_template_items WHERE scope = ? AND template_id = ?', [scope, id]) : [];
      const oldById = new Map(oldItems.map(item => [item.stable_id,item]));
      const prepared: {id:string; draft:TemplateItemDraft; name:string; kind:string; legacy:string|null}[] = [];
      const seen = new Set<string>();
      for (const item of input.items) {
        guard();
        const itemId = item.id ?? newId();
        if (!itemId || seen.has(itemId)) throw new Error('Exercise occurrence identity is invalid.');
        seen.add(itemId);
        const old = oldById.get(itemId);
        if (item.id && (!old || old.template_id !== id)) throw new Error('Exercise occurrence changed.');
        if (!item.id && await tx.getOptional('SELECT id FROM local_workout_template_items WHERE id = ?', [scopedWorkoutId(scope,itemId)])) throw new Error('Exercise occurrence identity is already in use.');
        const personal = await tx.getOptional<{name:string;kind:string|null;archived_at:string|null}>('SELECT name, kind, archived_at FROM personal_exercises WHERE id = ?', [item.exerciseId]);
        const downloaded = await tx.getOptional<{name:string;kind:string|null;archived_at:string|null}>('SELECT name, kind, archived_at FROM exercises WHERE id = ? AND owner_id IS NULL', [item.exerciseId]);
        const shared = downloaded ?? exerciseCatalog.find(entry => entry.id === item.exerciseId) ?? null;
        const definition = item.origin === 'personal' ? personal : shared;
        if ((personal && shared) || !definition || definition.archived_at || definition.kind !== 'weight_reps' || (item.origin === 'personal' ? !personal : !shared)) {
          // An existing unavailable occurrence keeps its historical label and may be removed or replaced.
          if (!old || old.exercise_id !== item.exerciseId || old.origin !== item.origin) throw new Error('Exercise is unavailable or cannot record weight and repetitions.');
          prepared.push({id:itemId,draft:item,name:old.name,kind:old.kind,legacy:old.legacy_payload});
        } else prepared.push({id:itemId,draft:item,name:definition.name,kind:definition.kind,legacy:old?.legacy_payload ?? null});
      }
      const stamp = now().toISOString(), revision = existing ? existing.revision + 1 : 1;
      if (existing) {
        await tx.execute('UPDATE local_workout_templates SET name = ?, revision = ?, updated_at = ? WHERE id = ? AND scope = ? AND revision = ?', [name, revision, stamp, key, scope, existing.revision]);
        await tx.execute('DELETE FROM local_workout_template_items WHERE scope = ? AND template_id = ?', [scope, id]);
        if(existing.legacy_payload) await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[workoutControlId(scope,`edited-template:${id}`),scope,'edited-template',JSON.stringify({templateId:id}),1]);
      } else await tx.execute('INSERT INTO local_workout_templates (id, scope, stable_id, name, weekdays, revision, created_at, updated_at, legacy_payload, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [key, scope, id, name, 0, revision, stamp, stamp, null, null]);
      for (const [position, item] of prepared.entries()) {
        const draft = item.draft;
        await tx.execute('INSERT INTO local_workout_template_items (id, scope, stable_id, template_id, position, exercise_id, origin, name, kind, set_count, min_reps, max_reps, target_kg, legacy_payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [scopedWorkoutId(scope,item.id),scope,item.id,id,position,draft.exerciseId,draft.origin,item.name,item.kind,draft.setCount,draft.minReps,draft.maxReps,draft.targetKg,item.legacy]);
      }
      const saved = await tx.getOptional<TemplateRecord>('SELECT stable_id, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?', [key,scope]);
      if (!saved || saved.revision !== revision) throw new Error('Could not verify workout save.');
      await bumpScopeRevision(tx, scope); guard();
      return {id,revision};
    });
  }
  async function saveWeekdayAssignments(input:{scope:WorkoutScope; changes:readonly {id:string;expectedRevision:number;expectedSyncRevision?:number|null;weekdays:number}[];current:()=>boolean}) {
    const scope=scopeKey(input.scope);
    if(new Set(input.changes.map(change=>change.id)).size!==input.changes.length || input.changes.some(change=>!Number.isInteger(change.weekdays)||change.weekdays<0||change.weekdays>127)) throw new Error('Invalid weekly schedule.');
    await store.writeTransaction(async tx=>{
      const guard=()=>{if(!input.current()) throw new Error('Workout scope changed.');};
      guard(); await assertForeground(tx,scope);
      for(const change of input.changes) {
        guard(); const key=scopedWorkoutId(scope,change.id);
        const sql='SELECT stable_id, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id=? AND scope=?';
        let existing=await tx.getOptional<TemplateRecord>(sql,[key,scope]);
        if(!existing && change.expectedRevision===0) {await materializeLegacyTemplate(tx,input.scope,change.id);existing=await tx.getOptional(sql,[key,scope]);}
        if(!existing && change.expectedRevision>0) {await materializeProjection(tx,input.scope,change.id,'template',change.expectedRevision,input.current);existing=await tx.getOptional(sql,[key,scope]);}
        if(!existing || existing.deleted_at || existing.revision!==change.expectedRevision) throw new Error('Workout changed. Reopen and try again.');
        if(!existing.legacy_payload) await adoptRemoteProjection(tx,input.scope,change.id,'template',change.expectedSyncRevision,input.current);
        else await captureLegacyBaseline(tx,input.scope,change.id,'plan',change.expectedSyncRevision,existing.revision);
        await tx.execute('UPDATE local_workout_templates SET weekdays=?,revision=?,updated_at=? WHERE id=? AND scope=? AND revision=?',[change.weekdays,existing.revision+1,now().toISOString(),key,scope,existing.revision]);
        if(existing.legacy_payload) await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[workoutControlId(scope,`edited-template:${change.id}`),scope,'edited-template',JSON.stringify({templateId:change.id}),1]);
        const saved=await tx.getOptional<{revision:number;weekdays:number}>(sql,[key,scope]);
        if(!saved || saved.revision!==existing.revision+1 || saved.weekdays!==change.weekdays) throw new Error('Could not verify schedule save.');
      }
      if(input.changes.length) await bumpScopeRevision(tx,scope);
      guard();
    });
  }
  async function deleteTemplate(input: {scope:WorkoutScope; id:string; expectedRevision:number; expectedSyncRevision?:number|null; current:()=>boolean}) {
    const scope = scopeKey(input.scope);
    await store.writeTransaction(async tx => {
      const guard = () => { if (!input.current()) throw new Error('Workout scope changed.'); }; guard();
      await assertForeground(tx,scope);
      const key = scopedWorkoutId(scope,input.id);
      let row = await tx.getOptional<TemplateRecord>('SELECT stable_id, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?', [key,scope]);
      if(!row && input.expectedRevision===0) {await materializeLegacyTemplate(tx,input.scope,input.id);row=await tx.getOptional('SELECT stable_id, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?', [key,scope]);}
      if(!row && input.expectedRevision>0) {await materializeProjection(tx,input.scope,input.id,'template',input.expectedRevision,input.current);row=await tx.getOptional('SELECT stable_id, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?',[key,scope]);}
      if (!row || row.deleted_at || row.revision !== input.expectedRevision) throw new Error('Workout changed. Reopen and try again.');
      if(!row.legacy_payload) await adoptRemoteProjection(tx,input.scope,input.id,'template',input.expectedSyncRevision,input.current);
      if(row.legacy_payload) await captureLegacyBaseline(tx,input.scope,input.id,'plan',input.expectedSyncRevision,row.revision);
      const items = await tx.getAll<{stable_id:string}>('SELECT stable_id FROM local_workout_template_items WHERE scope = ? AND template_id = ?', [scope,input.id]);
      for (const item of items) await tx.execute('UPDATE local_workout_session_items SET source_item_id = NULL WHERE scope = ? AND source_item_id = ?', [scope,item.stable_id]);
      await tx.execute('UPDATE local_workout_sessions SET source_template_id = NULL, source_revision = NULL WHERE scope = ? AND source_template_id = ?', [scope,input.id]);
      const stamp = now().toISOString();
      await tx.execute('UPDATE local_workout_templates SET deleted_at = ?, updated_at = ?, revision = ? WHERE id = ? AND scope = ? AND revision = ?', [stamp,stamp,row.revision+1,key,scope,row.revision]);
      const saved = await tx.getOptional<TemplateRecord>('SELECT stable_id, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?', [key,scope]);
      if (!saved?.deleted_at || saved.revision !== row.revision+1) throw new Error('Could not verify workout deletion.');
      await bumpScopeRevision(tx,scope); guard();
    });
  }
  async function assertForeground(tx: Tx, scope: string) {
    const row = await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ?', [workoutControlId('device','foreground')]);
    if (!row || (JSON.parse(row.payload) as {scope:string|null}).scope !== scope) throw new Error('Workout scope is no longer active.');
  }
  async function startSession(input: {scope:WorkoutScope; templateId?:string; expectedTemplateRevision?:number; expectedTemplateSyncRevision?:number|null; current:()=>boolean}) {
    const scope = scopeKey(input.scope);
    return store.writeTransaction(async tx => {
      const guard = () => { if (!input.current()) throw new Error('Workout scope changed.'); }; guard();
      await assertForeground(tx,scope);
      const occupied = await tx.getAll("SELECT id FROM local_workout_sessions WHERE scope = ? AND state IN ('active', 'paused', 'suspended')", [scope]);
      const pointer = await tx.getOptional('SELECT id FROM local_workout_control WHERE id = ?', [workoutControlId(scope,'current-session')]);
      if (occupied.length || pointer) throw new Error('Resume or discard your unfinished workout first.');
      let template: (TemplateRecord & {name:string}) | null = null;
      let items: (ItemRecord & {position:number;set_count:number;min_reps:number;max_reps:number;target_kg:number|null})[] = [];
      if (input.templateId) {
        template = await tx.getOptional('SELECT stable_id, name, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?', [scopedWorkoutId(scope,input.templateId),scope]);
        if(!template && input.expectedTemplateRevision===0) {await materializeLegacyTemplate(tx,input.scope,input.templateId);template=await tx.getOptional('SELECT stable_id, name, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?', [scopedWorkoutId(scope,input.templateId),scope]);}
        if(!template && input.expectedTemplateRevision && input.expectedTemplateRevision>0) {await materializeProjection(tx,input.scope,input.templateId,'template',input.expectedTemplateRevision,input.current);template=await tx.getOptional('SELECT stable_id, name, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?',[scopedWorkoutId(scope,input.templateId),scope]);}
        if (!template || template.deleted_at || template.revision !== input.expectedTemplateRevision) throw new Error('Workout changed. Reopen and try again.');
        if(!template.legacy_payload) {await adoptRemoteProjection(tx,input.scope,input.templateId,'template',input.expectedTemplateSyncRevision,input.current);template=await tx.getOptional('SELECT stable_id, name, revision, weekdays, created_at, legacy_payload, deleted_at FROM local_workout_templates WHERE id = ? AND scope = ?',[scopedWorkoutId(scope,input.templateId),scope]);}
        if(!template) throw new Error('Workout changed. Reopen and try again.');
        if(template.legacy_payload) await captureLegacyBaseline(tx,input.scope,input.templateId,'plan',input.expectedTemplateSyncRevision,template.revision);
        items = await tx.getAll('SELECT stable_id, template_id, exercise_id, origin, name, kind, legacy_payload, position, set_count, min_reps, max_reps, target_kg FROM local_workout_template_items WHERE scope = ? AND template_id = ? ORDER BY position, stable_id', [scope,input.templateId]);
        if (!items.length) throw new Error('Add an exercise before starting.');
        for (const item of items) {
          validateTarget({setCount:item.set_count,minReps:item.min_reps,maxReps:item.max_reps,targetKg:item.target_kg});
          const personal = await tx.getOptional<{kind:string|null;archived_at:string|null}>('SELECT kind, archived_at FROM personal_exercises WHERE id = ?', [item.exercise_id]);
          const downloaded = await tx.getOptional<{kind:string|null;archived_at:string|null}>('SELECT kind, archived_at FROM exercises WHERE id = ? AND owner_id IS NULL', [item.exercise_id]);
          const shared = downloaded ?? exerciseCatalog.find(entry => entry.id === item.exercise_id) ?? null;
          const definition = item.origin === 'personal' ? personal : item.origin === 'shared' ? shared : null;
          if ((personal && shared) || !definition || definition.archived_at || definition.kind !== 'weight_reps') throw new Error('Replace unavailable exercises before starting.');
        }
      }
      const id = newId(); if (!id || await tx.getOptional('SELECT id FROM local_workout_sessions WHERE id = ?', [scopedWorkoutId(scope,id)])) throw new Error('Could not create workout identity.');
      const stamp = now().toISOString();
      await tx.execute('INSERT INTO local_workout_sessions (id,scope,stable_id,source_template_id,source_revision,name,state,suspended_state,revision,started_at,ended_at,legacy_payload,deleted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [scopedWorkoutId(scope,id),scope,id,input.templateId ?? null,template?.revision ?? null,template?.name ?? 'Workout','active',null,1,stamp,null,null,null]);
      for (const item of items) {
        const itemId = newId(); if (!itemId || await tx.getOptional('SELECT id FROM local_workout_session_items WHERE id = ?', [scopedWorkoutId(scope,itemId)])) throw new Error('Could not create exercise identity.');
        await tx.execute('INSERT INTO local_workout_session_items (id,scope,stable_id,session_id,source_item_id,position,exercise_id,origin,name,kind,set_count,min_reps,max_reps,target_kg,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [scopedWorkoutId(scope,itemId),scope,itemId,id,item.stable_id,item.position,item.exercise_id,item.origin,item.name,item.kind,item.set_count,item.min_reps,item.max_reps,item.target_kg,null]);
        for (let position=0; position<item.set_count; position++) {
          const slotId = newId(); if (!slotId || await tx.getOptional('SELECT id FROM local_workout_slots WHERE id = ?', [scopedWorkoutId(scope,slotId)])) throw new Error('Could not create set identity.');
          await tx.execute('INSERT INTO local_workout_slots (id,scope,stable_id,item_id,position,reps,weight_kg,completed_at,operation_id,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?)', [scopedWorkoutId(scope,slotId),scope,slotId,itemId,position,null,null,null,null,null]);
        }
      }
      await tx.execute('INSERT INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)', [workoutControlId(scope,'current-session'),scope,'current-session',JSON.stringify({sessionId:id}),1]);
      await bumpScopeRevision(tx,scope); guard();
      return {id,revision:1};
    });
  }
  async function clearSetOperations(tx: Tx, scope: string, sessionId: string, slotIds?: Set<string>) {
    const operations = await tx.getAll<{id:string;payload:string}>("SELECT id,payload FROM local_workout_control WHERE scope = ? AND kind = 'set-operation'", [scope]);
    for (const operation of operations) {
      const payload = JSON.parse(operation.payload) as {sessionId:string;slotId:string};
      if (payload.sessionId === sessionId && (!slotIds || slotIds.has(payload.slotId))) await tx.execute('DELETE FROM local_workout_control WHERE id = ?', [operation.id]);
    }
  }
  async function clearProgressionChoices(tx: Tx, scope:string, sessionId:string) {
    const choices=await tx.getAll<{id:string;payload:string}>("SELECT id,payload FROM local_workout_control WHERE scope=? AND kind='progression-choice'",[scope]);
    for(const choice of choices) if((JSON.parse(choice.payload) as {sessionId:string}).sessionId===sessionId) await tx.execute('DELETE FROM local_workout_control WHERE id=?',[choice.id]);
  }
  async function sessionAction(input: {scope:WorkoutScope; id:string; expectedRevision:number; action:'pause'|'resume'|'finish'|'discard'; current:()=>boolean}) {
    const scope = scopeKey(input.scope);
    return store.writeTransaction(async tx => {
      const guard = () => { if (!input.current()) throw new Error('Workout scope changed.'); }; guard();
      await assertForeground(tx,scope);
      const key = scopedWorkoutId(scope,input.id);
      const session = await tx.getOptional<{state:string;revision:number}>('SELECT state,revision FROM local_workout_sessions WHERE id = ? AND scope = ?', [key,scope]);
      const pointer = await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ?', [workoutControlId(scope,'current-session')]);
      if (!session || session.revision !== input.expectedRevision || !pointer || (JSON.parse(pointer.payload) as {sessionId:string}).sessionId !== input.id) throw new Error('Workout changed. Reopen and try again.');
      if (input.action === 'pause' && session.state !== 'active' || input.action === 'resume' && session.state !== 'paused' || (input.action === 'finish' || input.action === 'discard') && !['active','paused'].includes(session.state)) throw new Error('Workout state changed.');
      if (input.action === 'finish') {
        const recorded = await tx.getOptional('SELECT s.id FROM local_workout_slots s JOIN local_workout_session_items i ON i.scope = s.scope AND i.stable_id = s.item_id WHERE i.scope = ? AND i.session_id = ? AND s.reps IS NOT NULL AND s.weight_kg IS NOT NULL AND s.completed_at IS NOT NULL LIMIT 1', [scope,input.id]);
        if (!recorded) throw new Error('Record at least one set before finishing.');
        await tx.execute("UPDATE local_workout_sessions SET state = 'completed', ended_at = ?, revision = ? WHERE id = ? AND scope = ? AND revision = ?", [now().toISOString(),session.revision+1,key,scope,session.revision]);
        await tx.execute('DELETE FROM local_workout_control WHERE id = ?', [workoutControlId(scope,'current-session')]);
      } else if (input.action === 'discard') {
        await clearProgressionChoices(tx,scope,input.id);
        await clearSetOperations(tx,scope,input.id);
        const items = await tx.getAll<{stable_id:string}>('SELECT stable_id FROM local_workout_session_items WHERE scope = ? AND session_id = ?', [scope,input.id]);
        for (const item of items) await tx.execute('DELETE FROM local_workout_slots WHERE scope = ? AND item_id = ?', [scope,item.stable_id]);
        await tx.execute('DELETE FROM local_workout_session_items WHERE scope = ? AND session_id = ?', [scope,input.id]);
        await tx.execute('DELETE FROM local_workout_sessions WHERE id = ? AND scope = ?', [key,scope]);
        await tx.execute('DELETE FROM local_workout_control WHERE id = ?', [workoutControlId(scope,'current-session')]);
      } else await tx.execute('UPDATE local_workout_sessions SET state = ?, revision = ? WHERE id = ? AND scope = ? AND revision = ?', [input.action === 'pause' ? 'paused' : 'active',session.revision+1,key,scope,session.revision]);
      await bumpScopeRevision(tx,scope); guard();
      return {revision:session.revision+1};
    });
  }
  async function recordSet(input: {scope:WorkoutScope; sessionId:string; slotId:string; expectedRevision:number; operationId:string; actual:{reps:number;weightKg:number}; mode?:'record'|'correct'; current:()=>boolean}) {
    const scope = scopeKey(input.scope); validateActual(input.actual);
    if (!input.operationId) throw new Error('Set operation identity is required.');
    return store.writeTransaction(async tx => {
      const guard = () => { if (!input.current()) throw new Error('Workout scope changed.'); }; guard();
      await assertForeground(tx,scope);
      const session = await tx.getOptional<{state:string;revision:number}>('SELECT state,revision FROM local_workout_sessions WHERE id = ? AND scope = ?', [scopedWorkoutId(scope,input.sessionId),scope]);
      const pointer = await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ?', [workoutControlId(scope,'current-session')]);
      if (!session || session.state !== 'active' || !pointer || (JSON.parse(pointer.payload) as {sessionId:string}).sessionId !== input.sessionId) throw new Error('Resume the workout before recording.');
      const operationKey = workoutControlId(scope, `set-operation:${input.operationId}`);
      const prior = await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ?', [operationKey]);
      if (prior) {
        const previous = JSON.parse(prior.payload) as {sessionId:string;slotId:string;reps:number;weightKg:number};
        if (previous.sessionId !== input.sessionId || previous.slotId !== input.slotId || previous.reps !== input.actual.reps || previous.weightKg !== input.actual.weightKg) throw new Error('Set operation conflicts with an earlier save.');
        guard(); return {revision:session.revision,status:'already-applied' as const};
      }
      if (session.revision !== input.expectedRevision) throw new Error('Workout changed. Reopen and try again.');
      const slot = await tx.getOptional<{id:string;reps:number|null;weight_kg:number|null;completed_at:string|null;exercise_id:string;origin:string;kind:string}>('SELECT s.id,s.reps,s.weight_kg,s.completed_at,i.exercise_id,i.origin,i.kind FROM local_workout_slots s JOIN local_workout_session_items i ON i.scope=s.scope AND i.stable_id=s.item_id WHERE s.id=? AND s.scope=? AND i.session_id=?', [scopedWorkoutId(scope,input.slotId),scope,input.sessionId]);
      if (!slot) throw new Error('Set is unavailable.');
      const filled = slot.reps !== null || slot.weight_kg !== null || slot.completed_at !== null;
      if ((input.mode === 'correct') !== filled) throw new Error(filled ? 'Set is already recorded.' : 'Set has not been recorded.');
      if (slot.kind !== 'weight_reps') throw new Error('This exercise cannot record weight and repetitions.');
      if (slot.origin === 'personal') {
        const shared = await tx.getOptional('SELECT id FROM exercises WHERE id = ? AND owner_id IS NULL', [slot.exercise_id]);
        if (shared || exerciseCatalog.some(row => row.id === slot.exercise_id)) throw new Error('Exercise provenance needs recovery.');
        await ensurePersonalKindLock(tx,slot.exercise_id,'weight_reps');
      } else if (slot.origin === 'shared') {
        const personal = await tx.getOptional('SELECT id FROM personal_exercises WHERE id = ?', [slot.exercise_id]);
        const downloaded = await tx.getOptional<{kind:string|null;archived_at:string|null}>('SELECT kind,archived_at FROM exercises WHERE id = ? AND owner_id IS NULL', [slot.exercise_id]);
        const shared = downloaded ?? exerciseCatalog.find(row => row.id === slot.exercise_id) ?? null;
        if (personal || !shared || shared.archived_at || shared.kind !== 'weight_reps') throw new Error('Exercise is unavailable or has changed.');
      } else throw new Error('Exercise provenance needs recovery.');
      const completedAt = input.mode === 'correct' ? slot.completed_at : now().toISOString();
      if (!completedAt) throw new Error('Set needs recovery.');
      await clearProgressionChoices(tx,scope,input.sessionId);
      await tx.execute('UPDATE local_workout_slots SET reps=?, weight_kg=?, completed_at=?, operation_id=? WHERE id=? AND scope=?', [input.actual.reps,input.actual.weightKg,completedAt,input.operationId,slot.id,scope]);
      await tx.execute('INSERT INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)', [operationKey,scope,'set-operation',JSON.stringify({sessionId:input.sessionId,slotId:input.slotId,reps:input.actual.reps,weightKg:input.actual.weightKg}),1]);
      await tx.execute('UPDATE local_workout_sessions SET revision=? WHERE id=? AND scope=? AND revision=?', [session.revision+1,scopedWorkoutId(scope,input.sessionId),scope,session.revision]);
      await bumpScopeRevision(tx,scope); guard();
      return {revision:session.revision+1,status:'recorded' as const};
    });
  }
  type SessionMutation =
    | {type:'add-exercise'; exerciseId:string; origin:ExerciseOrigin; setCount:number; minReps:number; maxReps:number; targetKg:number|null}
    | {type:'remove-exercise'; itemId:string; confirmed:boolean}
    | {type:'move-exercise'; itemId:string; direction:-1|1}
    | {type:'add-set'; itemId:string}
    | {type:'remove-set'; slotId:string; confirmed:boolean}
    | {type:'move-set'; slotId:string; direction:-1|1};
  async function mutateSession(input: {scope:WorkoutScope;sessionId:string;expectedRevision:number;mutation:SessionMutation;current:()=>boolean}) {
    const scope = scopeKey(input.scope);
    return store.writeTransaction(async tx => {
      const guard = () => { if (!input.current()) throw new Error('Workout scope changed.'); }; guard(); await assertForeground(tx,scope);
      const session = await tx.getOptional<{state:string;revision:number}>('SELECT state,revision FROM local_workout_sessions WHERE id=? AND scope=?', [scopedWorkoutId(scope,input.sessionId),scope]);
      const pointer = await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?', [workoutControlId(scope,'current-session')]);
      if (!session || session.state !== 'active' || session.revision !== input.expectedRevision || !pointer || (JSON.parse(pointer.payload) as {sessionId:string}).sessionId !== input.sessionId) throw new Error('Workout changed. Reopen and try again.');
      const mutation = input.mutation;
      const items = await tx.getAll<{stable_id:string;position:number;set_count:number}>('SELECT stable_id,position,set_count FROM local_workout_session_items WHERE scope=? AND session_id=? ORDER BY position,stable_id', [scope,input.sessionId]);
      if (mutation.type === 'add-exercise') {
        if (mutation.origin !== 'personal' && mutation.origin !== 'shared') throw new Error('Exercise origin is invalid.');
        validateTarget(mutation);
        const personal = await tx.getOptional<{name:string;kind:string|null;archived_at:string|null}>('SELECT name,kind,archived_at FROM personal_exercises WHERE id=?', [mutation.exerciseId]);
        const downloaded = await tx.getOptional<{name:string;kind:string|null;archived_at:string|null}>('SELECT name,kind,archived_at FROM exercises WHERE id=? AND owner_id IS NULL', [mutation.exerciseId]);
        const shared = downloaded ?? exerciseCatalog.find(row=>row.id===mutation.exerciseId) ?? null;
        const definition = mutation.origin === 'personal' ? personal : shared;
        if ((personal && shared) || !definition || definition.archived_at || definition.kind !== 'weight_reps') throw new Error('Exercise is unavailable or cannot record weight and repetitions.');
        const itemId=newId(); if (!itemId || await tx.getOptional('SELECT id FROM local_workout_session_items WHERE id=?',[scopedWorkoutId(scope,itemId)])) throw new Error('Could not create exercise identity.');
        await tx.execute('INSERT INTO local_workout_session_items (id,scope,stable_id,session_id,source_item_id,position,exercise_id,origin,name,kind,set_count,min_reps,max_reps,target_kg,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [scopedWorkoutId(scope,itemId),scope,itemId,input.sessionId,null,items.length,mutation.exerciseId,mutation.origin,definition.name,'weight_reps',mutation.setCount,mutation.minReps,mutation.maxReps,mutation.targetKg,null]);
        for (let position=0;position<mutation.setCount;position++) {
          const slotId=newId(); if (!slotId || await tx.getOptional('SELECT id FROM local_workout_slots WHERE id=?',[scopedWorkoutId(scope,slotId)])) throw new Error('Could not create set identity.');
          await tx.execute('INSERT INTO local_workout_slots (id,scope,stable_id,item_id,position,reps,weight_kg,completed_at,operation_id,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,slotId),scope,slotId,itemId,position,null,null,null,null,null]);
        }
      } else if (mutation.type === 'remove-exercise' || mutation.type === 'move-exercise') {
        const index=items.findIndex(item=>item.stable_id===mutation.itemId);
        if (index<0) throw new Error('Exercise is unavailable.');
        if (mutation.type === 'move-exercise') {
          if (mutation.direction !== -1 && mutation.direction !== 1) throw new Error('Invalid direction.');
          const other=index+mutation.direction; if (other<0 || other>=items.length) throw new Error('Exercise cannot move further.');
          [items[index],items[other]]=[items[other],items[index]];
          for (const [position,item] of items.entries()) await tx.execute('UPDATE local_workout_session_items SET position=? WHERE id=? AND scope=?',[position,scopedWorkoutId(scope,item.stable_id),scope]);
        } else {
          const slots=await tx.getAll<{stable_id:string;reps:number|null;weight_kg:number|null;completed_at:string|null}>('SELECT stable_id,reps,weight_kg,completed_at FROM local_workout_slots WHERE scope=? AND item_id=?',[scope,mutation.itemId]);
          if (slots.some(slot=>slot.reps!==null || slot.weight_kg!==null || slot.completed_at!==null) && !mutation.confirmed) throw new Error('Confirm removal of recorded sets.');
          await clearSetOperations(tx,scope,input.sessionId,new Set(slots.map(slot=>slot.stable_id)));
          await tx.execute('DELETE FROM local_workout_slots WHERE scope=? AND item_id=?',[scope,mutation.itemId]);
          await tx.execute('DELETE FROM local_workout_session_items WHERE id=? AND scope=?',[scopedWorkoutId(scope,mutation.itemId),scope]);
          items.splice(index,1);
          for (const [position,item] of items.entries()) await tx.execute('UPDATE local_workout_session_items SET position=? WHERE id=? AND scope=?',[position,scopedWorkoutId(scope,item.stable_id),scope]);
        }
      } else {
        let itemId:string;
        if (mutation.type === 'add-set') itemId=mutation.itemId;
        else {
          const slot=await tx.getOptional<{item_id:string}>('SELECT item_id FROM local_workout_slots WHERE id=? AND scope=?',[scopedWorkoutId(scope,mutation.slotId),scope]);
          if (!slot) throw new Error('Set is unavailable.'); itemId=slot.item_id;
        }
        const item=items.find(value=>value.stable_id===itemId); if (!item) throw new Error('Exercise is unavailable.');
        const slots=await tx.getAll<{stable_id:string;reps:number|null;weight_kg:number|null;completed_at:string|null}>('SELECT stable_id,reps,weight_kg,completed_at FROM local_workout_slots WHERE scope=? AND item_id=? ORDER BY position,stable_id',[scope,itemId]);
        if (mutation.type === 'add-set') {
          if (slots.length>=20) throw new Error('An exercise can have at most 20 sets.');
          const slotId=newId(); if (!slotId || await tx.getOptional('SELECT id FROM local_workout_slots WHERE id=?',[scopedWorkoutId(scope,slotId)])) throw new Error('Could not create set identity.');
          await tx.execute('INSERT INTO local_workout_slots (id,scope,stable_id,item_id,position,reps,weight_kg,completed_at,operation_id,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,slotId),scope,slotId,itemId,slots.length,null,null,null,null,null]);
          await tx.execute('UPDATE local_workout_session_items SET set_count=? WHERE id=? AND scope=?',[slots.length+1,scopedWorkoutId(scope,itemId),scope]);
        } else {
          const index=slots.findIndex(slot=>slot.stable_id===mutation.slotId); if (index<0) throw new Error('Set is unavailable.');
          if (mutation.type === 'move-set') {
            if (mutation.direction !== -1 && mutation.direction !== 1) throw new Error('Invalid direction.');
            const other=index+mutation.direction; if(other<0 || other>=slots.length) throw new Error('Set cannot move further.');
            [slots[index],slots[other]]=[slots[other],slots[index]];
          } else {
            if (slots.length<=1) throw new Error('Keep at least one set or remove the exercise.');
            const slot=slots[index];
            if ((slot.reps!==null || slot.weight_kg!==null || slot.completed_at!==null) && !mutation.confirmed) throw new Error('Confirm removal of recorded set.');
            await clearSetOperations(tx,scope,input.sessionId,new Set([slot.stable_id]));
            await tx.execute('DELETE FROM local_workout_slots WHERE id=? AND scope=?',[scopedWorkoutId(scope,slot.stable_id),scope]);
            slots.splice(index,1);
            await tx.execute('UPDATE local_workout_session_items SET set_count=? WHERE id=? AND scope=?',[slots.length,scopedWorkoutId(scope,itemId),scope]);
          }
          for (const [position,slot] of slots.entries()) await tx.execute('UPDATE local_workout_slots SET position=? WHERE id=? AND scope=?',[position,scopedWorkoutId(scope,slot.stable_id),scope]);
        }
      }
      await clearProgressionChoices(tx,scope,input.sessionId);
      await tx.execute('UPDATE local_workout_sessions SET revision=? WHERE id=? AND scope=? AND revision=?',[session.revision+1,scopedWorkoutId(scope,input.sessionId),scope,session.revision]);
      await bumpScopeRevision(tx,scope); guard(); return {revision:session.revision+1};
    });
  }
  async function saveProgressionChoice(input:{scope:WorkoutScope;sessionId:string;itemId:string;expectedRevision:number;choice:ProgressionChoice;current:()=>boolean}) {
    const scope=scopeKey(input.scope);
    await store.writeTransaction(async tx=>{
      const guard=()=>{if(!input.current()) throw new Error('Workout scope changed.');};guard();await assertForeground(tx,scope);
      const session=await tx.getOptional<{state:string;revision:number}>('SELECT state,revision FROM local_workout_sessions WHERE id=? AND scope=?',[scopedWorkoutId(scope,input.sessionId),scope]);
      const pointer=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[workoutControlId(scope,'current-session')]);
      if(!session || session.state!=='active' || session.revision!==input.expectedRevision || !pointer || (JSON.parse(pointer.payload) as {sessionId:string}).sessionId!==input.sessionId) throw new Error('Workout changed. Reopen and try again.');
      const item=await tx.getOptional<{stable_id:string;exercise_id:string;origin:string;name:string;kind:string;position:number;set_count:number;min_reps:number;max_reps:number;target_kg:number|null;source_item_id:string|null}>('SELECT * FROM local_workout_session_items WHERE id=? AND scope=? AND session_id=?',[scopedWorkoutId(scope,input.itemId),scope,input.sessionId]);
      if(!item) throw new Error('Exercise is unavailable.');
      const slots=await tx.getAll<{stable_id:string;position:number;reps:number|null;weight_kg:number|null;completed_at:string|null;legacy_payload:string|null}>('SELECT * FROM local_workout_slots WHERE scope=? AND item_id=? ORDER BY position,stable_id',[scope,input.itemId]);
      const effective:EffectiveItem={id:item.stable_id,exerciseId:item.exercise_id,origin:item.origin,name:item.name,kind:item.kind,unavailable:false,position:item.position,setCount:item.set_count,minReps:item.min_reps,maxReps:item.max_reps,targetKg:item.target_kg,sourceItemId:item.source_item_id,slots:slots.map(row=>({id:row.stable_id,position:row.position,reps:row.reps,weightKg:row.weight_kg,completedAt:row.completed_at,legacy:row.legacy_payload?JSON.parse(String(row.legacy_payload)):null}))};
      if(input.choice.type!=='skip' && !progressionEligibility(effective).eligible) throw new Error('This exercise is not eligible for progression.');
      validateProgressionChoice(effective,input.choice);
      const key=workoutControlId(scope,`progression-choice:${input.sessionId}:${input.itemId}`);
      if(input.choice.type==='skip') await tx.execute('DELETE FROM local_workout_control WHERE id=?',[key]);
      else await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[key,scope,'progression-choice',JSON.stringify({sessionId:input.sessionId,itemId:input.itemId,choice:input.choice}),1]);
      await bumpScopeRevision(tx,scope);guard();
    });
  }
  /** Turn an owner-verified replica snapshot into a local overlay on first edit. */
  async function materializeLegacySession(tx:Tx, scopeValue:WorkoutScope, sessionId:string) {
    if(scopeValue.kind!=='account') return;
    const owner=scopeValue.ownerId,scope=scopeKey(scopeValue);
    const parent=await tx.getOptional<{id:string;user_id:string;name:string;plan_id:string|null;started_at:string;ended_at:string|null}>('SELECT * FROM workouts WHERE id=? AND user_id=?',[sessionId,owner]);
    if(!parent || !parent.ended_at || !parent.started_at) return;
    const raw=await tx.getAll<{id:string;user_id:string;workout_id:string;exercise_id:string;position:number;reps:number|null;weight_kg:number|null;completed_at:string|null}>('SELECT * FROM workout_sets WHERE workout_id=? AND user_id=? ORDER BY position,id',[sessionId,owner]);
    const overrides=await tx.getAll<{set_id:string;deleted:number;payload:string|null}>('SELECT set_id,deleted,payload FROM personal_set_overrides WHERE owner_id=?',[owner]);
    const rows:typeof raw=[];
    for(const original of raw) {
      if(original.user_id!==owner || original.workout_id!==sessionId) throw new Error('Legacy workout ownership needs recovery.');
      const override=overrides.find(value=>value.set_id===original.id);
      if(override?.deleted) continue;
      const value=override?.payload?JSON.parse(override.payload) as typeof original:original;
      if(value.id!==original.id || value.user_id!==owner || value.workout_id!==sessionId || value.exercise_id!==original.exercise_id) throw new Error('Legacy set needs recovery.');
      rows.push(value);
    }
    const groups:{exerciseId:string;id:string;name:string;kind:string;origin:string;sets:typeof raw}[]=[];
    for(const set of rows) {
      if(!set.id || !set.exercise_id || !Number.isFinite(set.position)) throw new Error('Legacy set needs recovery.');
      const previous=groups[groups.length-1];
      if(previous?.exerciseId===set.exercise_id) {previous.sets.push(set);continue;}
      if(groups.some(group=>group.exerciseId===set.exercise_id)) throw new Error('Legacy exercise ordering needs recovery.');
      const personal=await tx.getOptional<{name:string;kind:string|null}>('SELECT name,kind FROM personal_exercises WHERE id=?',[set.exercise_id]);
      const downloaded=await tx.getOptional<{name:string;kind:string|null}>('SELECT name,kind FROM exercises WHERE id=? AND owner_id IS NULL',[set.exercise_id]);
      const shared=downloaded ?? exerciseCatalog.find(value=>value.id===set.exercise_id) ?? null;
      if(personal && shared) throw new Error('Exercise provenance needs recovery.');
      const definition=personal??shared;
      groups.push({exerciseId:set.exercise_id,id:`legacy-item:${sessionId}:${set.id}`,name:definition?.name??'Unavailable exercise',kind:definition?.kind??'unknown',origin:personal?'personal':shared?'shared':'unknown',sets:[set]});
    }
    if(await tx.getOptional('SELECT id FROM local_workout_sessions WHERE id=?',[scopedWorkoutId(scope,sessionId)])) throw new Error('Legacy workout identity needs recovery.');
    for(const group of groups) {
      if(await tx.getOptional('SELECT id FROM local_workout_session_items WHERE id=?',[scopedWorkoutId(scope,group.id)])) throw new Error('Legacy exercise identity needs recovery.');
      for(const set of group.sets) if(await tx.getOptional('SELECT id FROM local_workout_slots WHERE id=?',[scopedWorkoutId(scope,set.id)])) throw new Error('Legacy set identity needs recovery.');
    }
    await tx.execute('INSERT INTO local_workout_sessions (id,scope,stable_id,source_template_id,source_revision,name,state,revision,started_at,ended_at,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,sessionId),scope,sessionId,parent.plan_id,null,parent.name,'completed',0,parent.started_at,parent.ended_at,JSON.stringify(parent)]);
    for(const [position,group] of groups.entries()) {
      await tx.execute('INSERT INTO local_workout_session_items (id,scope,stable_id,session_id,source_item_id,position,exercise_id,origin,name,kind,set_count,min_reps,max_reps,target_kg,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,group.id),scope,group.id,sessionId,null,position,group.exerciseId,group.origin,group.name,group.kind,group.sets.length,null,null,null,null]);
      for(const [slotPosition,set] of group.sets.entries()) await tx.execute('INSERT INTO local_workout_slots (id,scope,stable_id,item_id,position,reps,weight_kg,completed_at,legacy_payload) VALUES (?,?,?,?,?,?,?,?,?)',[scopedWorkoutId(scope,set.id),scope,set.id,group.id,slotPosition,set.reps,set.weight_kg,set.completed_at,JSON.stringify(set)]);
    }
  }
  async function completedSetAction(input:{scope:WorkoutScope;sessionId:string;slotId:string;expectedRevision:number;expectedSyncRevision?:number|null;expectedLegacyActual?:{reps:number;weightKg:number;completedAt:string};confirmed:boolean;action:'correct'|'delete';actual?:{reps:number;weightKg:number};operationId?:string;current:()=>boolean}) {
    if(!input.confirmed) throw new Error('Confirm the completed set change.');
    if(input.action==='correct') {if(!input.actual || !input.operationId) throw new Error('Enter a valid set.');validateActual(input.actual);}
    const scope=scopeKey(input.scope);
    return store.writeTransaction(async tx=>{
      const guard=()=>{if(!input.current()) throw new Error('Workout scope changed.');};guard();await assertForeground(tx,scope);
      let session=await tx.getOptional<{state:string;revision:number;deleted_at:string|null}>('SELECT state,revision,deleted_at FROM local_workout_sessions WHERE id=? AND scope=?',[scopedWorkoutId(scope,input.sessionId),scope]);
      if(!session && input.expectedRevision===0) {await materializeLegacySession(tx,input.scope,input.sessionId);session=await tx.getOptional('SELECT state,revision,deleted_at FROM local_workout_sessions WHERE id=? AND scope=?',[scopedWorkoutId(scope,input.sessionId),scope]);}
      if(!session && input.expectedRevision>0) {await materializeProjection(tx,input.scope,input.sessionId,'session',input.expectedRevision,input.current);session=await tx.getOptional('SELECT state,revision,deleted_at FROM local_workout_sessions WHERE id=? AND scope=?',[scopedWorkoutId(scope,input.sessionId),scope]);}
      if(!session || session.state!=='completed' || session.deleted_at) throw new Error('Completed workout is unavailable.');
      const operationKey=input.operationId?workoutControlId(scope,`set-operation:${input.operationId}`):null;
      if(operationKey && input.actual) {
        const prior=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[operationKey]);
        if(prior){const value=JSON.parse(prior.payload) as {sessionId:string;slotId:string;reps:number;weightKg:number};if(value.sessionId!==input.sessionId||value.slotId!==input.slotId||value.reps!==input.actual.reps||value.weightKg!==input.actual.weightKg) throw new Error('Set operation conflicts with an earlier save.');guard();return {revision:session.revision,status:'already-applied' as const};}
      }
      if(session.revision!==input.expectedRevision) throw new Error('Workout changed. Reopen and try again.');
      await adoptRemoteProjection(tx,input.scope,input.sessionId,'session',input.expectedSyncRevision,input.current);
      await captureLegacyBaseline(tx,input.scope,input.sessionId,'session',input.expectedSyncRevision,session.revision);
      const slot=await tx.getOptional<{id:string;reps:number|null;weight_kg:number|null;completed_at:string|null;legacy_payload:string|null;kind:string;origin:string;exercise_id:string}>('SELECT s.id,s.reps,s.weight_kg,s.completed_at,s.legacy_payload,i.kind,i.origin,i.exercise_id FROM local_workout_slots s JOIN local_workout_session_items i ON i.scope=s.scope AND i.stable_id=s.item_id WHERE s.id=? AND s.scope=? AND i.session_id=?',[scopedWorkoutId(scope,input.slotId),scope,input.sessionId]);
      if(!slot || slot.completed_at===null) throw new Error('Recorded set is unavailable.');
      const graphBaseline=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[workoutControlId(scope,`legacy-baseline:session:${input.sessionId}`)]);
      let graphWithdrawn=false;try{graphWithdrawn=!!graphBaseline && (JSON.parse(graphBaseline.payload) as {withdrawn?:boolean}).withdrawn===true;}catch{/* Corrupt baselines stay local. */}
      if(input.scope.kind==='account' && slot.origin==='shared' && slot.legacy_payload && input.expectedLegacyActual && (!graphBaseline || graphWithdrawn)) {
        const old=JSON.parse(slot.legacy_payload) as {id?:string;user_id?:string;workout_id?:string;exercise_id?:string;is_warmup?:boolean|number};
        if(old.id===input.slotId && old.user_id===input.scope.ownerId && old.workout_id===input.sessionId && old.exercise_id===slot.exercise_id && !old.is_warmup && Number.isFinite(Date.parse(input.expectedLegacyActual.completedAt))) {
          let valid=false;try {validateActual(input.expectedLegacyActual);valid=true;} catch {/* Unsupported legacy metrics stay local. */}
          if(valid) {
            const expected={reps:input.expectedLegacyActual.reps,weightKg:input.expectedLegacyActual.weightKg,completedAt:new Date(input.expectedLegacyActual.completedAt).toISOString()};
            await tx.execute('INSERT OR IGNORE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[workoutControlId(scope,`legacy-set-baseline:${input.slotId}`),scope,'legacy-set-baseline',JSON.stringify({sessionId:input.sessionId,slotId:input.slotId,exerciseId:slot.exercise_id,expected}),1]);
          }
        }
      }
      if(input.action==='correct') {
        if(slot.reps===null || slot.weight_kg===null) throw new Error('This historical metric cannot be edited here.');
        if(slot.kind!=='weight_reps') throw new Error('This historical metric cannot be edited here.');
        if(slot.origin==='personal') {
          const shared=await tx.getOptional('SELECT id FROM exercises WHERE id=? AND owner_id IS NULL',[slot.exercise_id]);
          if(shared || exerciseCatalog.some(row=>row.id===slot.exercise_id)) throw new Error('Exercise provenance needs recovery.');
          const definition=await tx.getOptional<{kind:string|null}>('SELECT kind FROM personal_exercises WHERE id=?',[slot.exercise_id]);
          const lock=await tx.getOptional<{kind:string|null;unresolved:number}>('SELECT kind,unresolved FROM exercise_kind_locks WHERE id=?',[slot.exercise_id]);
          if((definition && definition.kind!=='weight_reps') || (lock && (lock.unresolved || lock.kind!=='weight_reps'))) throw new Error('Exercise kind needs recovery.');
          if(definition && !lock) await tx.execute('INSERT INTO exercise_kind_locks (id,kind,unresolved) VALUES (?,?,0)',[slot.exercise_id,'weight_reps']);
        } else if(slot.origin==='shared') {
          if(await tx.getOptional('SELECT id FROM personal_exercises WHERE id=?',[slot.exercise_id])) throw new Error('Exercise provenance needs recovery.');
        } else throw new Error('Exercise provenance needs recovery.');
        await tx.execute('UPDATE local_workout_slots SET reps=?,weight_kg=?,operation_id=? WHERE id=? AND scope=?',[input.actual!.reps,input.actual!.weightKg,input.operationId,slot.id,scope]);
        await tx.execute('INSERT INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[operationKey,scope,'set-operation',JSON.stringify({sessionId:input.sessionId,slotId:input.slotId,reps:input.actual!.reps,weightKg:input.actual!.weightKg}),1]);
      } else {
        await clearSetOperations(tx,scope,input.sessionId,new Set([input.slotId]));
        await tx.execute('UPDATE local_workout_slots SET reps=NULL,weight_kg=NULL,completed_at=NULL,operation_id=NULL WHERE id=? AND scope=?',[slot.id,scope]);
      }
      if(slot.origin==='personal' && slot.legacy_payload && input.scope.kind==='account') {
        const original=JSON.parse(slot.legacy_payload) as Record<string,unknown>;
        if(original.id!==input.slotId || original.user_id!==input.scope.ownerId || original.workout_id!==input.sessionId || original.exercise_id!==slot.exercise_id) throw new Error('Legacy set needs recovery.');
        const payload=input.action==='correct'?JSON.stringify({...original,reps:input.actual!.reps,weight_kg:input.actual!.weightKg}):null;
        await tx.execute('INSERT OR REPLACE INTO personal_set_overrides (id,owner_id,set_id,deleted,payload) VALUES (?,?,?,?,?)',[JSON.stringify([input.scope.ownerId,input.slotId]),input.scope.ownerId,input.slotId,input.action==='delete'?1:0,payload]);
      }
      await tx.execute('UPDATE local_workout_sessions SET revision=? WHERE id=? AND scope=? AND revision=?',[session.revision+1,scopedWorkoutId(scope,input.sessionId),scope,session.revision]);
      await bumpScopeRevision(tx,scope);guard();return {revision:session.revision+1,status:'saved' as const};
    });
  }
  async function deleteCompletedSession(input:{scope:WorkoutScope;id:string;expectedRevision:number;expectedSyncRevision?:number|null;confirmed:boolean;current:()=>boolean}) {
    if(!input.confirmed) throw new Error('Confirm deletion of the completed workout.');
    const scope=scopeKey(input.scope);
    await store.writeTransaction(async tx=>{
      const guard=()=>{if(!input.current()) throw new Error('Workout scope changed.');};guard();await assertForeground(tx,scope);
      const key=scopedWorkoutId(scope,input.id);
      let session=await tx.getOptional<{state:string;revision:number;deleted_at:string|null}>('SELECT state,revision,deleted_at FROM local_workout_sessions WHERE id=? AND scope=?',[key,scope]);
      if(!session && input.expectedRevision===0) {await materializeLegacySession(tx,input.scope,input.id);session=await tx.getOptional('SELECT state,revision,deleted_at FROM local_workout_sessions WHERE id=? AND scope=?',[key,scope]);}
      if(!session && input.expectedRevision>0) {await materializeProjection(tx,input.scope,input.id,'session',input.expectedRevision,input.current);session=await tx.getOptional('SELECT state,revision,deleted_at FROM local_workout_sessions WHERE id=? AND scope=?',[key,scope]);}
      if(!session || session.state!=='completed' || session.deleted_at || session.revision!==input.expectedRevision) throw new Error('Workout changed. Reopen and try again.');
      await adoptRemoteProjection(tx,input.scope,input.id,'session',input.expectedSyncRevision,input.current);
      await captureLegacyBaseline(tx,input.scope,input.id,'session',input.expectedSyncRevision,session.revision);
      await tx.execute('UPDATE local_workout_sessions SET deleted_at=?,revision=? WHERE id=? AND scope=? AND revision=?',[now().toISOString(),session.revision+1,key,scope,session.revision]);
      await clearProgressionChoices(tx,scope,input.id);await clearSetOperations(tx,scope,input.id);
      await bumpScopeRevision(tx,scope);guard();
    });
  }
  async function applyTemplateReview(input:{scope:WorkoutScope;sessionId:string;expectedTemplateRevision:number;confirmed:boolean;changes:{sessionItemId:string;selected:boolean;setCount:number;minReps:number;maxReps:number;weight:{type:'unchanged'}|{type:'clear'}|{type:'set';kg:number}}[];current:()=>boolean}) {
    if(!input.confirmed) throw new Error('Confirm the template update.');
    const chosen=input.changes.filter(change=>change.selected);
    if(!chosen.length) throw new Error('Select at least one exercise to update.');
    if(new Set(chosen.map(change=>change.sessionItemId)).size!==chosen.length) throw new Error('Exercise selection is duplicated.');
    const scope=scopeKey(input.scope);
    return store.writeTransaction(async tx=>{
      const guard=()=>{if(!input.current()) throw new Error('Workout scope changed.');};guard();await assertForeground(tx,scope);
      const session=await tx.getOptional<{state:string;source_template_id:string|null;source_revision:number|null;deleted_at:string|null}>('SELECT state,source_template_id,source_revision,deleted_at FROM local_workout_sessions WHERE id=? AND scope=?',[scopedWorkoutId(scope,input.sessionId),scope]);
      if(!session || session.state!=='completed' || session.deleted_at || !session.source_template_id || session.source_revision!==input.expectedTemplateRevision) throw new Error('Source workout is unavailable or changed.');
      const templateId=session.source_template_id,key=scopedWorkoutId(scope,templateId);
      const template=await tx.getOptional<TemplateRecord>('SELECT stable_id,revision,weekdays,created_at,legacy_payload,deleted_at FROM local_workout_templates WHERE id=? AND scope=?',[key,scope]);
      if(!template || template.deleted_at || template.revision!==input.expectedTemplateRevision) throw new Error('Source workout changed. Reopen it before updating.');
      for(const change of chosen) {
        guard();
        const item=await tx.getOptional<{source_item_id:string|null;exercise_id:string}>('SELECT source_item_id,exercise_id FROM local_workout_session_items WHERE id=? AND scope=? AND session_id=?',[scopedWorkoutId(scope,change.sessionItemId),scope,input.sessionId]);
        if(!item?.source_item_id) throw new Error('Source exercise is unavailable.');
        const source=await tx.getOptional<{exercise_id:string;target_kg:number|null}>('SELECT exercise_id,target_kg FROM local_workout_template_items WHERE id=? AND scope=? AND template_id=?',[scopedWorkoutId(scope,item.source_item_id),scope,templateId]);
        if(!source || source.exercise_id!==item.exercise_id) throw new Error('Source exercise changed.');
        const weight=change.weight.type==='unchanged'?source.target_kg:change.weight.type==='clear'?null:change.weight.type==='set'?change.weight.kg:undefined;
        if(weight===undefined) throw new Error('Choose a valid weight option.');
        validateTarget({setCount:change.setCount,minReps:change.minReps,maxReps:change.maxReps,targetKg:weight});
        await tx.execute('UPDATE local_workout_template_items SET set_count=?,min_reps=?,max_reps=?,target_kg=? WHERE id=? AND scope=? AND template_id=?',[change.setCount,change.minReps,change.maxReps,weight,scopedWorkoutId(scope,item.source_item_id),scope,templateId]);
      }
      await tx.execute('UPDATE local_workout_templates SET revision=?,updated_at=? WHERE id=? AND scope=? AND revision=?',[template.revision+1,now().toISOString(),key,scope,template.revision]);
      if(template.legacy_payload) await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[workoutControlId(scope,`edited-template:${templateId}`),scope,'edited-template',JSON.stringify({templateId}),1]);
      const saved=await tx.getOptional<{revision:number}>('SELECT revision FROM local_workout_templates WHERE id=? AND scope=?',[key,scope]);
      if(!saved || saved.revision!==template.revision+1) throw new Error('Could not verify template update.');
      await bumpScopeRevision(tx,scope);guard();return {templateId,revision:template.revision+1};
    });
  }
  return {associateGuest, saveTemplate, saveWeekdayAssignments, deleteTemplate, startSession, sessionAction, recordSet, mutateSession, saveProgressionChoice, completedSetAction, deleteCompletedSession, applyTemplateReview};
}


/** Capture a server-attested legacy baseline only if it still matches the
 * revision shown to the editor. Without it, the edit remains local. */
export async function captureLegacyBaseline(tx:Tx,scopeValue:WorkoutScope,parent:string,kind:'plan'|'session',shownRevision:number|null|undefined,localRevision:number) {
  if(scopeValue.kind!=='account' || !Number.isInteger(shownRevision) || !shownRevision || shownRevision<1) return;
  const scope=scopeKey(scopeValue),owner=scopeValue.ownerId,control=workoutControlId(scope,`legacy-baseline:${kind}:${parent}`);
  const old=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ?',[control]);
  if(old) {
    const ack=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ?',[workoutControlId(scope,`legacy-overlay-ack:${kind}:${parent}`)]);
    if(!ack) return;
    try {const value=JSON.parse(ack.payload) as {localRevision:number;serverRevision:number};if(value.localRevision!==localRevision || shownRevision<value.serverRevision) return;} catch{return;}
  } else if(localRevision!==0) return;
  const att=await tx.getOptional<{owner_id:string;parent_id:string;kind:string;child_ids:string;revision:number;visible:number}>('SELECT owner_id,parent_id,kind,child_ids,revision,visible FROM workout_legacy_attestation_fixture WHERE id = ?',[`${kind}:${parent}`]);
  if(!att || att.owner_id!==owner || att.parent_id!==parent || att.kind!==kind || !att.visible || att.revision!==shownRevision) return;
  let expected:unknown;try{expected=JSON.parse(att.child_ids);}catch{return;}
  if(!Array.isArray(expected) || (!expected.length && kind!=='session') || expected.some(id=>typeof id!=='string') || new Set(expected).size!==expected.length) return;
  const queued=await tx.getAll<{data:string}>('SELECT data FROM ps_crud');
  for(const row of queued) {try{if(['workout_legacy_attestation_fixture','workout_projection_fixture','plans','plan_exercises','workouts','workout_sets'].includes((JSON.parse(row.data) as {type:string}).type)) return;}catch{return;}}
  const ownerCol=kind==='plan'?'owner_id':'user_id',parentCol=kind==='plan'?'plan_id':'workout_id',parentTable=kind==='plan'?'plans':'workouts',childTable=kind==='plan'?'plan_exercises':'workout_sets';
  const root=await tx.getOptional<Record<string,unknown>>(`SELECT * FROM ${parentTable} WHERE id=? AND ${ownerCol}=?`,[parent,owner]);
  const children=await tx.getAll<Record<string,unknown>>(`SELECT * FROM ${childTable} WHERE ${parentCol}=? AND ${ownerCol}=?`,[parent,owner]);
  if(!root || children.length!==expected.length || children.some(row=>typeof row.id!=='string' || !expected.includes(row.id))) return;
  for(const child of children) {
    const exerciseId=child.exercise_id;
    if(typeof exerciseId!=='string' || await tx.getOptional('SELECT id FROM personal_exercises WHERE id=?',[exerciseId])) return;
    if(!exerciseCatalog.some(row=>row.id===exerciseId) && !await tx.getOptional('SELECT id FROM exercises WHERE id=? AND owner_id IS NULL',[exerciseId])) return;
  }
  const recovery=await tx.getAll<{payload:string}>("SELECT payload FROM exercise_recovery WHERE owner_id=? AND database_owner=? AND source=?",[owner,owner,kind==='plan'?'workout_plan_item':'workout_set']);
  for(const row of recovery) {try{const value=JSON.parse(row.payload) as Record<string,unknown>;if(value[parentCol]===parent && !children.some(child=>child.id===value.id && child.exercise_id===value.exercise_id)) return;}catch{return;}}
  if(kind==='session' && (await tx.getOptional('SELECT id FROM personal_exercise_sets WHERE owner_id=? AND workout_id=?',[owner,parent]) || await tx.getOptional('SELECT id FROM personal_exercise_workouts WHERE owner_id=? AND id=?',[owner,parent]))) return;
  const localItems=await tx.getAll<{stable_id:string;origin:string;exercise_id:string}>(`SELECT stable_id,origin,exercise_id FROM ${kind==='plan'?'local_workout_template_items':'local_workout_session_items'} WHERE scope=? AND ${kind==='plan'?'template_id':'session_id'}=?`,[scope,parent]);
  if(kind==='plan') {
    if(localItems.length!==children.length || localItems.some(item=>item.origin!=='shared' || !children.some(child=>child.id===item.stable_id && child.exercise_id===item.exercise_id))) return;
    await tx.execute('UPDATE local_workout_templates SET legacy_payload=? WHERE id=? AND scope=?',[JSON.stringify(root),scopedWorkoutId(scope,parent),scope]);
    for(const child of children) await tx.execute('UPDATE local_workout_template_items SET legacy_payload=? WHERE id=? AND scope=?',[JSON.stringify(child),scopedWorkoutId(scope,String(child.id)),scope]);
  } else {
    if(localItems.some(item=>item.origin!=='shared')) return;
    for(const item of localItems) {
      if(await tx.getOptional('SELECT id FROM personal_exercises WHERE id=?',[item.exercise_id])) return;
      if(!exerciseCatalog.some(row=>row.id===item.exercise_id) && !await tx.getOptional('SELECT id FROM exercises WHERE id=? AND owner_id IS NULL',[item.exercise_id])) return;
    }
    const slots=await tx.getAll<{stable_id:string;item_id:string;exercise_id:string;completed_at:string|null}>('SELECT s.stable_id,s.item_id,s.completed_at,i.exercise_id FROM local_workout_slots s JOIN local_workout_session_items i ON i.scope=s.scope AND i.stable_id=s.item_id WHERE i.scope=? AND i.session_id=?',[scope,parent]);
    if(children.some(child=>!slots.some(slot=>slot.stable_id===child.id && slot.exercise_id===child.exercise_id)) || slots.some(slot=>!children.some(child=>child.id===slot.stable_id && child.exercise_id===slot.exercise_id) && slot.completed_at!==null)) return;
    await tx.execute('UPDATE local_workout_sessions SET legacy_payload=? WHERE id=? AND scope=?',[JSON.stringify(root),scopedWorkoutId(scope,parent),scope]);
    for(const child of children) await tx.execute('UPDATE local_workout_slots SET reps=?,weight_kg=?,completed_at=?,legacy_payload=? WHERE id=? AND scope=?',[child.reps??null,child.weight_kg??null,child.completed_at??null,JSON.stringify(child),scopedWorkoutId(scope,String(child.id)),scope]);
  }
  await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[control,scope,'legacy-baseline',JSON.stringify({kind,parent,serverRevision:shownRevision,childIds:expected}),1]);
}
