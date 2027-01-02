import { scopeKey, validateActual, validateTarget, validateWorkoutName, type WorkoutScope } from '../features/workouts/workout-model';
import type { EffectiveItem, EffectiveSession, EffectiveTemplate } from '../features/workouts/workout-reads';
import { exerciseCatalog } from '../features/exercises/catalog.generated';

/** Only IDs independently verified from the catalog or trusted shared definitions are eligible. */
export type ExerciseProvenance = { shared: ReadonlySet<string>; personal: ReadonlySet<string> };
export async function readProjectionProvenance(tx:{getAll<T>(sql:string,args?:unknown[]):Promise<T[]>}):Promise<ExerciseProvenance> {
  const [local,remote] = await Promise.all([
    tx.getAll<{id:string}>('SELECT id FROM personal_exercises'),
    tx.getAll<{id:string}>('SELECT id FROM exercises WHERE owner_id IS NULL'),
  ]);
  return {shared:new Set([...exerciseCatalog.map(row=>row.id),...remote.map(row=>row.id)]),personal:new Set(local.map(row=>row.id))};
}
export type DetachedActual = { id:string; exerciseId:string; reps:number; weightKg:number; completedAt:string };
export type Projection =
  | { kind:'suppressed' }
  | { kind:'template'; id:string; revision:number; name:string; weekdays:number; items:PublicItem[] }
  | { kind:'session'; id:string; revision:number; name:string; startedAt:string; endedAt:string; items:PublicSessionItem[] }
  | { kind:'detached'; sets:DetachedActual[] };
type PublicItem = { id:string; exerciseId:string; position:number; setCount:number; minReps:number; maxReps:number; targetKg:number|null };
type PublicSessionItem = PublicItem & { sets:{id:string;position:number;reps:number;weightKg:number;completedAt:string}[] };
const uuid = (value:string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const validDate = (value:string|null):value is string => !!value && Number.isFinite(Date.parse(value));

/** The mapping stays in the local-only control table and survives retries. */
export async function detachedProjectionId(
  tx:{getOptional<T>(sql:string,args?:unknown[]):Promise<T|null>; execute(sql:string,args?:unknown[]):Promise<unknown>},
  scope:WorkoutScope, slotId:string, newId:()=>string, current:()=>boolean,
):Promise<string> {
  if(scope.kind!=='account' || !uuid(slotId) || !current()) throw new Error('Projection identity is unavailable.');
  const key=scopeKey(scope), kind=`projection-set:${slotId}`, controlId=JSON.stringify([key,kind]);
  const existing=await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ? AND scope = ?',[controlId,key]);
  if(!current()) throw new Error('Account changed.');
  if(existing) {
    const value=JSON.parse(existing.payload) as {id?:unknown};
    if(typeof value.id!=='string' || !uuid(value.id) || value.id===slotId) throw new Error('Projection identity needs recovery.');
    return value.id;
  }
  const id=newId();
  if(!uuid(id) || id===slotId) throw new Error('Projection identity is invalid.');
  await tx.execute('INSERT INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[controlId,key,'projection-set',JSON.stringify({id}),1]);
  if(!current()) throw new Error('Account changed.');
  return id;
}
const classification = (item:EffectiveItem, sources:ExerciseProvenance):'shared'|'personal'|'unknown' => {
  const shared=sources.shared.has(item.exerciseId), personal=sources.personal.has(item.exerciseId);
  if (!uuid(item.exerciseId) || shared===personal || item.unavailable || item.kind!=='weight_reps') return 'unknown';
  return item.origin==='shared' && shared ? 'shared' : item.origin==='personal' && personal ? 'personal' : 'unknown';
};
function publicItem(item:EffectiveItem):PublicItem {
  if (!uuid(item.id) || !Number.isInteger(item.position) || item.position<0 || item.setCount===null || item.minReps===null || item.maxReps===null) throw new Error('Unresolved workout item.');
  validateTarget({setCount:item.setCount,minReps:item.minReps,maxReps:item.maxReps,targetKg:item.targetKg});
  return {id:item.id,exerciseId:item.exerciseId,position:item.position,setCount:item.setCount,minReps:item.minReps,maxReps:item.maxReps,targetKg:item.targetKg};
}
function actual(slot:EffectiveItem['slots'][number]) {
  if (slot.reps===null || slot.weightKg===null || !validDate(slot.completedAt)) return null;
  try { validateActual({reps:slot.reps,weightKg:slot.weightKg}); } catch { return null; }
  return {reps:slot.reps,weightKg:slot.weightKg,completedAt:slot.completedAt};
}
const accountMatches=(scope:WorkoutScope, owner:string)=>scope.kind==='account' && scopeKey(scope)===`account:${owner.toLowerCase()}`;
/** Build allowlisted output only from the current committed snapshot. */
export function classifyTemplate(scope:WorkoutScope, owner:string, template:EffectiveTemplate, provenance:ExerciseProvenance):Projection {
  if (!accountMatches(scope,owner) || template.legacy || !uuid(template.id) || !Number.isInteger(template.revision) || template.revision<1 || !template.items.length || template.items.some(item=>classification(item,provenance)!=='shared')) return {kind:'suppressed'};
  try {
    const name=validateWorkoutName(template.name);
    if (!Number.isInteger(template.weekdays) || template.weekdays<0 || template.weekdays>127) throw new Error('Invalid weekdays.');
    const items=template.items.map(publicItem);
    if(new Set(items.map(item=>item.id)).size!==items.length || new Set(items.map(item=>item.position)).size!==items.length) throw new Error('Duplicate item.');
    return {kind:'template',id:template.id,revision:template.revision,name,weekdays:template.weekdays,items};
  } catch { return {kind:'suppressed'}; }
}
/** Mixed graphs expose only independently verified actuals under unrelated stable IDs. */
export function classifySession(scope:WorkoutScope, owner:string, session:EffectiveSession, provenance:ExerciseProvenance, detachedId:(slotId:string)=>string|null):Projection {
  if (!accountMatches(scope,owner) || session.legacy || !uuid(session.id) || session.state!=='completed' || !validDate(session.startedAt) || !validDate(session.endedAt) || !session.items.length || !Number.isInteger(session.revision) || session.revision<1) return {kind:'suppressed'};
  const classes=session.items.map(item=>classification(item,provenance));
  if (classes.includes('unknown')) return {kind:'suppressed'};
  try {
    const publicItems=session.items.map(publicItem);
    if (new Set(publicItems.map(item=>item.id)).size!==publicItems.length || new Set(publicItems.map(item=>item.position)).size!==publicItems.length) throw new Error('Duplicate item.');
    const slotIds=session.items.flatMap(item=>item.slots.map(slot=>slot.id));
    if(slotIds.some(id=>!uuid(id)) || new Set(slotIds).size!==slotIds.length) throw new Error('Invalid set identity.');
    for (const item of session.items) {
      if (item.slots.some(slot=>!Number.isInteger(slot.position) || slot.position<0) || new Set(item.slots.map(slot=>slot.position)).size!==item.slots.length) throw new Error('Invalid set position.');
      if (item.slots.some(slot=>[slot.reps,slot.weightKg,slot.completedAt].some(value=>value!==null) && !actual(slot))) throw new Error('Invalid set actual.');
    }
    if(classes.includes('personal')) {
      const sets:DetachedActual[]=[];
      for (let i=0;i<session.items.length;i++) if(classes[i]==='shared') for(const slot of session.items[i].slots) {
        const value=actual(slot); if(!value) continue;
        const id=detachedId(slot.id);
        if(!id || !uuid(id) || id===slot.id || id===session.id || sets.some(set=>set.id===id)) throw new Error('Unresolved detached identity.');
        sets.push({id,exerciseId:session.items[i].exerciseId,...value});
      }
      return sets.length ? {kind:'detached',sets} : {kind:'suppressed'};
    }
    const name=validateWorkoutName(session.name);
    const items=publicItems.map((item,index)=>({...item,sets:session.items[index].slots.flatMap(slot=>{
      const value=actual(slot); return value ? [{id:slot.id,position:slot.position,...value}] : [];
    })}));
    return {kind:'session',id:session.id,revision:session.revision,name,startedAt:session.startedAt,endedAt:session.endedAt,items};
  } catch { return {kind:'suppressed'}; }
}

export type ProjectionIntent = { operationId:string; entityId:string; kind:'template'|'session'|'detached'; action:'put'|'withdraw'; expectedRevision:number; revision:number; payload:Record<string,unknown>|null; localRevision:number };
export type ProjectionAck = { entityId:string; kind:ProjectionIntent['kind']; revision:number; payload:Record<string,unknown>|null };
export type ProjectionReceipt = Pick<ProjectionIntent,'entityId'|'kind'|'revision'|'action'>;
export interface ProjectionTransport {
  apply(intent:ProjectionIntent):Promise<number>;
  /** Cancels an absent operation atomically; a delayed apply then cannot commit. */
  cancelOrReceipt(intent:ProjectionIntent):Promise<ProjectionReceipt|null>;
}
export interface ProjectionJournal {
  /** Operations are serialized with local writes; current is checked inside each transaction. */
  inspect(current:()=>boolean):Promise<{intent:ProjectionIntent|null; desired:Map<string,{kind:ProjectionIntent['kind'];payload:Record<string,unknown>}>; acks:ProjectionAck[]; revision:number}>;
  saveIntent(intent:ProjectionIntent,current:()=>boolean):Promise<boolean>;
  /** Must lock local writes, rebuild current classification and only invoke send if unchanged. */
  sendIfCurrent(intent:ProjectionIntent,send:()=>Promise<number>,current:()=>boolean):Promise<'sent'|'changed'>;
  resolveIntent(intent:ProjectionIntent,receipt:ProjectionReceipt|null,current:()=>boolean):Promise<void>;
  markClean(revision:number,current:()=>boolean):Promise<boolean>;
}
const samePayload=(a:Record<string,unknown>|null,b:Record<string,unknown>|null)=>JSON.stringify(a)===JSON.stringify(b);
/**
 * Send at most one validated revision at a time. An uncertain network result is
 * resolved by server-side cancel-or-receipt, never by replaying an old payload.
 */
async function reconcile(journal:ProjectionJournal, transport:ProjectionTransport, newId:()=>string, current:()=>boolean):Promise<void> {
  for (;;) {
    if(!current()) throw new Error('Account changed.');
    const state=await journal.inspect(current);
    if(!current()) throw new Error('Account changed.');
    if(state.intent) {
      const receipt=await transport.cancelOrReceipt(state.intent);
      if(!current()) throw new Error('Account changed.');
      if(receipt && (receipt.entityId!==state.intent.entityId || receipt.kind!==state.intent.kind || receipt.revision!==state.intent.revision || receipt.action!==state.intent.action)) throw new Error('Projection receipt conflict.');
      await journal.resolveIntent(state.intent,receipt,current);
      continue;
    }
    const acks=new Map(state.acks.map(ack=>[ack.entityId,ack]));
    let change:{entityId:string;kind:ProjectionIntent['kind'];payload:Record<string,unknown>|null}|null=null;
    for(const [entityId,value] of state.desired) {
      const ack=acks.get(entityId);
      if(ack && ack.kind!==value.kind) throw new Error('Projection identity conflict.');
      if(!ack || !samePayload(ack.payload,value.payload)) {change={entityId,kind:value.kind,payload:value.payload};break;}
    }
    if(!change) for(const ack of state.acks) if(ack.payload!==null && !state.desired.has(ack.entityId)) {change={entityId:ack.entityId,kind:ack.kind,payload:null};break;}
    if(!change) { if(await journal.markClean(state.revision,current)) return; continue; }
    const ack=acks.get(change.entityId), operationId=newId();
    if(!uuid(operationId)) throw new Error('Invalid projection operation ID.');
    const expectedRevision=ack?.revision??0;
    const intent:ProjectionIntent={operationId,entityId:change.entityId,kind:change.kind,action:change.payload?'put':'withdraw',expectedRevision,revision:expectedRevision+1,payload:change.payload,localRevision:state.revision};
    if(!await journal.saveIntent(intent,current)) continue;
    await journal.sendIfCurrent(intent,async()=>{
      if(!current()) throw new Error('Account changed.');
      const revision=await transport.apply(intent);
      if(revision!==intent.revision) throw new Error('Projection acknowledgment conflict.');
      return revision;
    },current);
  }
}
const runningJournals=new WeakMap<ProjectionJournal,Promise<void>>();
export function reconcileWorkoutProjections(journal:ProjectionJournal, transport:ProjectionTransport, newId:()=>string, current:()=>boolean):Promise<void> {
  const previous=runningJournals.get(journal)??Promise.resolve();
  const result=previous.catch(()=>{}).then(()=>reconcile(journal,transport,newId,current));
  runningJournals.set(journal,result);
  return result.finally(()=>{if(runningJournals.get(journal)===result) runningJournals.delete(journal);});
}

type JournalTx = {getAll<T>(sql:string,args?:unknown[]):Promise<T[]>;getOptional<T>(sql:string,args?:unknown[]):Promise<T|null>;execute(sql:string,args?:unknown[]):Promise<unknown>};
type JournalStore = {writeTransaction<T>(work:(tx:JournalTx)=>Promise<T>):Promise<T>};
const controlId=(scope:string,kind:string)=>JSON.stringify([scope,kind]);
const controlPayload=<T>(row:{payload:string}|null):T|null=>row ? JSON.parse(row.payload) as T : null;
/** SQLite journal: the in-flight intent is committed before any RPC. */
export function createProjectionJournal(input:{
  store:JournalStore; scope:WorkoutScope; newId:()=>string;
  readSnapshot:(tx:JournalTx,current:()=>boolean)=>Promise<{templates:EffectiveTemplate[];sessions:EffectiveSession[]}>;
}):ProjectionJournal {
  if(input.scope.kind!=='account') throw new Error('Account required.');
  const scope=scopeKey(input.scope), owner=input.scope.ownerId;
  const guard=(current:()=>boolean)=>{if(!current()) throw new Error('Account changed.');};
  const readRevision=async(tx:JournalTx)=>(await tx.getOptional<{revision:number}>('SELECT revision FROM local_workout_control WHERE id = ?',[controlId(scope,'revision')]))?.revision??0;
  const row=async(tx:JournalTx,kind:string)=>tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id = ? AND scope = ?',[controlId(scope,kind),scope]);
  const save=async(tx:JournalTx,kind:string,payload:unknown,revision:number)=>tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[controlId(scope,kind),scope,kind.split(':')[0],JSON.stringify(payload),revision]);
  const snapshot=async(tx:JournalTx,current:()=>boolean)=>{
    guard(current);
    const [read,provenance,revision,localTemplates,localSessions]=await Promise.all([input.readSnapshot(tx,current),readProjectionProvenance(tx),readRevision(tx),tx.getAll<{stable_id:string}>('SELECT stable_id FROM local_workout_templates WHERE scope=? AND deleted_at IS NULL',[scope]),tx.getAll<{stable_id:string}>('SELECT stable_id FROM local_workout_sessions WHERE scope=? AND deleted_at IS NULL',[scope])]);
    const templateIds=new Set(localTemplates.map(value=>value.stable_id)),sessionIds=new Set(localSessions.map(value=>value.stable_id));
    const desired=new Map<string,{kind:ProjectionIntent['kind'];payload:Record<string,unknown>}>();
    const add=(id:string,kind:ProjectionIntent['kind'],payload:Record<string,unknown>)=>{if(desired.has(id)) throw new Error('Projection identity conflict.');desired.set(id,{kind,payload});};
    for(const template of read.templates) {
      if(!templateIds.has(template.id)) continue;
      const projection=classifyTemplate(input.scope,owner,template,provenance);
      if(projection.kind==='template') add(projection.id,'template',{name:projection.name,weekdays:projection.weekdays,items:projection.items});
    }
    for(const session of read.sessions) {
      if(!sessionIds.has(session.id)) continue;
      const ids=new Map<string,string>();
      if(session.items.some(item=>item.origin==='personal')) for(const item of session.items) if(item.origin==='shared') for(const slot of item.slots) if(actual(slot)) ids.set(slot.id,await detachedProjectionId(tx,input.scope,slot.id,input.newId,current));
      const projection=classifySession(input.scope,owner,session,provenance,id=>ids.get(id)??null);
      if(projection.kind==='session') add(projection.id,'session',{name:projection.name,startedAt:projection.startedAt,endedAt:projection.endedAt,items:projection.items});
      if(projection.kind==='detached') for(const set of projection.sets) add(set.id,'detached',{exerciseId:set.exerciseId,reps:set.reps,weightKg:set.weightKg,completedAt:set.completedAt});
    }
    guard(current);return {desired,revision};
  };
  const readIntent=async(tx:JournalTx)=>controlPayload<ProjectionIntent>(await row(tx,'projection-inflight'));
  const checkIntent=async(tx:JournalTx,intent:ProjectionIntent)=>{if(JSON.stringify(await readIntent(tx))!==JSON.stringify(intent)) throw new Error('Projection intent changed.');};
  const writeAck=async(tx:JournalTx,intent:ProjectionIntent)=>save(tx,`projection-ack:${intent.entityId}`,{entityId:intent.entityId,kind:intent.kind,revision:intent.revision,payload:intent.payload},intent.revision);
  const clearIntent=async(tx:JournalTx)=>tx.execute('DELETE FROM local_workout_control WHERE id = ? AND scope = ?',[controlId(scope,'projection-inflight'),scope]);
  return {
    inspect:current=>input.store.writeTransaction(async tx=>{
      guard(current);
      const intent=await readIntent(tx);
      if(intent) return {intent,desired:new Map(),acks:[],revision:await readRevision(tx)};
      const view=await snapshot(tx,current);
      const rows=await tx.getAll<{payload:string}>("SELECT payload FROM local_workout_control WHERE scope = ? AND kind = 'projection-ack'",[scope]);
      const acks=rows.map(value=>JSON.parse(value.payload) as ProjectionAck);
      if(acks.some(value=>!uuid(value.entityId) || !['template','session','detached'].includes(value.kind) || !Number.isInteger(value.revision) || value.revision<1)) throw new Error('Projection acknowledgment needs recovery.');
      guard(current);return {...view,acks,intent:null};
    }),
    saveIntent:(intent,current)=>input.store.writeTransaction(async tx=>{
      guard(current);if(await readIntent(tx) || await readRevision(tx)!==intent.localRevision) return false;
      await save(tx,'projection-inflight',intent,intent.localRevision);guard(current);return true;
    }),
    sendIfCurrent:(intent,send,current)=>input.store.writeTransaction(async tx=>{
      guard(current);await checkIntent(tx,intent);const view=await snapshot(tx,current), candidate=view.desired.get(intent.entityId);
      const equal=intent.action==='put' ? !!candidate && candidate.kind===intent.kind && samePayload(candidate.payload,intent.payload) : !candidate;
      if(view.revision!==intent.localRevision || !equal) {await clearIntent(tx);guard(current);return 'changed';}
      const revision=await send();guard(current);
      if(revision!==intent.revision) throw new Error('Projection acknowledgment conflict.');
      await writeAck(tx,intent);await clearIntent(tx);guard(current);return 'sent';
    }),
    resolveIntent:(intent,receipt,current)=>input.store.writeTransaction(async tx=>{
      guard(current);await checkIntent(tx,intent);if(receipt) await writeAck(tx,intent);await clearIntent(tx);guard(current);
    }),
    markClean:(revision,current)=>input.store.writeTransaction(async tx=>{
      guard(current);if(await readRevision(tx)!==revision || await readIntent(tx)) return false;
      const legacyTemplates=await tx.getAll<{stable_id:string;revision:number}>("SELECT t.stable_id,t.revision FROM local_workout_templates t WHERE t.scope=? AND t.legacy_payload IS NOT NULL AND t.revision>0 AND (t.deleted_at IS NOT NULL OR EXISTS (SELECT 1 FROM local_workout_template_items i WHERE i.scope=t.scope AND i.template_id=t.stable_id AND i.origin='shared') OR EXISTS (SELECT 1 FROM local_workout_control c WHERE c.scope=t.scope AND c.id=json_array(t.scope,'legacy-baseline:plan:'||t.stable_id)))",[scope]);
      const legacySessions=await tx.getAll<{stable_id:string;revision:number;deleted_at:string|null}>("SELECT s.stable_id,s.revision,s.deleted_at FROM local_workout_sessions s WHERE s.scope=? AND s.legacy_payload IS NOT NULL AND s.revision>0 AND (s.deleted_at IS NOT NULL OR EXISTS (SELECT 1 FROM local_workout_session_items i WHERE i.scope=s.scope AND i.session_id=s.stable_id AND i.origin='shared') OR EXISTS (SELECT 1 FROM local_workout_control c WHERE c.scope=s.scope AND c.id=json_array(s.scope,'legacy-baseline:session:'||s.stable_id)))",[scope]);
      for(const [kind,rows] of [['plan',legacyTemplates],['session',legacySessions]] as const) for(const value of rows) {
        const ack=controlPayload<{localRevision:number}>(await tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[controlId(scope,`legacy-overlay-ack:${kind}:${value.stable_id}`)]));
        if(ack && ack.localRevision===value.revision) continue;
        if(kind==='session') {
          const session=value as {stable_id:string;revision:number;deleted_at:string|null};
          const personal=await tx.getOptional("SELECT id FROM local_workout_session_items WHERE scope=? AND session_id=? AND origin='personal' LIMIT 1",[scope,session.stable_id]);
          if(personal) {
            if(session.deleted_at) continue; // Whole mixed deletions are intentionally local.
            const slots=await tx.getAll<{stable_id:string;reps:number|null;weight_kg:number|null;completed_at:string|null;legacy_payload:string|null}>("SELECT s.stable_id,s.reps,s.weight_kg,s.completed_at,s.legacy_payload FROM local_workout_slots s JOIN local_workout_session_items i ON i.scope=s.scope AND i.stable_id=s.item_id WHERE i.scope=? AND i.session_id=? AND i.origin='shared'",[scope,session.stable_id]);
            let unresolved=false;
            for(const slot of slots) {
              const tombstone=await tx.getOptional('SELECT id FROM local_workout_control WHERE id=?',[controlId(scope,`legacy-set-tombstone:${slot.stable_id}`)]);
              if(tombstone && slot.reps===null && slot.weight_kg===null && slot.completed_at===null) continue;
              try {const old=slot.legacy_payload?JSON.parse(slot.legacy_payload) as Record<string,unknown>:null;const oldTime=typeof old?.completed_at==='string'?Date.parse(old.completed_at):null;const currentTime=slot.completed_at?Date.parse(slot.completed_at):null;if(!old || (old.reps??null)!==slot.reps || (old.weight_kg??null)!==slot.weight_kg || oldTime!==currentTime) unresolved=true;} catch {unresolved=true;}
            }
            if(!unresolved) continue;
          }
        }
        throw new Error('Legacy workout changes need recovery before sync.');
      }
      const pending=await tx.getOptional<{revision:number}>('SELECT revision FROM local_workout_control WHERE id = ? AND scope = ?',[controlId(scope,'projection-pending'),scope]);
      if(pending && pending.revision<=revision) await tx.execute('DELETE FROM local_workout_control WHERE id = ? AND scope = ? AND revision <= ?',[controlId(scope,'projection-pending'),scope,revision]);
      guard(current);return true;
    }),
  };
}
