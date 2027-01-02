import { exerciseCatalog } from '../exercises/catalog.generated';
import { validateProgressionChoice, type ProgressionChoice } from './progression';
import { scopeKey, type WorkoutScope } from './workout-model';
import { classifySession, classifyTemplate } from '../../db/workout-sync';

type Row = Record<string, any>;
type Reader = { getAll<T>(sql:string, args?:unknown[]): Promise<T[]> };
type Store = { readTransaction<T>(work:(tx:Reader)=>Promise<T>):Promise<T> };
export type EffectiveSlot = { id:string; position:number; reps:number|null; weightKg:number|null; completedAt:string|null; legacy:Row|null };
export type EffectiveItem = { id:string; exerciseId:string; origin:string; name:string; kind:string|null; unavailable:boolean; position:number; setCount:number|null; minReps:number|null; maxReps:number|null; targetKg:number|null; sourceItemId:string|null; slots:EffectiveSlot[] };
export type EffectiveTemplate = { id:string; name:string; revision:number; weekdays:number; items:EffectiveItem[]; legacy:boolean; syncRevision?:number|null };
export type EffectiveSession = { id:string; name:string; revision:number; state:string; startedAt:string; endedAt:string|null; sourceTemplateId:string|null; sourceRevision:number|null; items:EffectiveItem[]; choices:Record<string,ProgressionChoice>; legacy:boolean; syncRevision?:number|null };
export type DetachedActual = {id:string;exerciseId:string;reps:number;weightKg:number;completedAt:string};
export type WorkoutRead = {scope:string; templates:EffectiveTemplate[]; sessions:EffectiveSession[]; detached?:DetachedActual[]};
const parse = (value:unknown):Row|null => { try { const row=typeof value==='string'?JSON.parse(value):value; return row && typeof row==='object' && !Array.isArray(row)?row as Row:null; } catch { return null; } };
const compare = (a:{position:number;id:string},b:{position:number;id:string}) => a.position-b.position || a.id.localeCompare(b.id);
const sortSessions = (a:EffectiveSession,b:EffectiveSession) => b.startedAt.localeCompare(a.startedAt) || a.id.localeCompare(b.id);
const canonical=(value:unknown):string=>JSON.stringify((function normalize(item:unknown):unknown{return Array.isArray(item)?item.map(normalize):item && typeof item==='object'?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b)).map(([key,entry])=>[key,normalize(entry)])):item;})(value));

/** Read all components in one local snapshot; never use a nullable owner wildcard. */
export async function readWorkouts(store:Store, scopeValue:WorkoutScope, current:()=>boolean, options:{preferLocal?:boolean}={}):Promise<WorkoutRead> {
  const scope=scopeKey(scopeValue);
  return store.readTransaction(async tx=>{
    const guard=()=>{if(!current()) throw new Error('Workout scope changed.');}; guard();
    const [templates,templateItems,sessions,sessionItems,slots,controls,personal,shared] = await Promise.all([
      tx.getAll<Row>('SELECT * FROM local_workout_templates WHERE scope=?',[scope]),
      tx.getAll<Row>('SELECT * FROM local_workout_template_items WHERE scope=?',[scope]),
      tx.getAll<Row>('SELECT * FROM local_workout_sessions WHERE scope=?',[scope]),
      tx.getAll<Row>('SELECT * FROM local_workout_session_items WHERE scope=?',[scope]),
      tx.getAll<Row>('SELECT * FROM local_workout_slots WHERE scope=?',[scope]),
      tx.getAll<Row>('SELECT * FROM local_workout_control WHERE scope=?',[scope]),
      tx.getAll<Row>('SELECT id,name,kind,archived_at FROM personal_exercises'),
      tx.getAll<Row>('SELECT id,name,kind,archived_at FROM exercises WHERE owner_id IS NULL'),
    ]);
    const personals=new Map(personal.map(row=>[row.id,row]));
    const shareds=new Map<string,Row>(exerciseCatalog.map(row=>[row.id,row]));
    for(const row of shared) shareds.set(row.id,row);
    const unavailable=(exerciseId:string,origin:string,kind:string|null)=>{
      const p=personals.get(exerciseId), s=shareds.get(exerciseId);
      const definition=origin==='personal'?p:origin==='shared'?s:null;
      return !!(p && s) || !definition || !!definition.archived_at || definition.kind!==kind || kind!=='weight_reps';
    };
    const makeSlot=(row:Row):EffectiveSlot=>({id:row.stable_id,position:row.position,reps:row.reps??null,weightKg:row.weight_kg??null,completedAt:row.completed_at??null,legacy:parse(row.legacy_payload)});
    const makeItem=(row:Row, includeSlots:boolean):EffectiveItem=>({id:row.stable_id,exerciseId:row.exercise_id,origin:row.origin,name:row.name,kind:row.kind,unavailable:unavailable(row.exercise_id,row.origin,row.kind),position:row.position,setCount:row.set_count??null,minReps:row.min_reps??null,maxReps:row.max_reps??null,targetKg:row.target_kg??null,sourceItemId:row.source_item_id??null,slots:includeSlots?slots.filter(slot=>slot.item_id===row.stable_id).map(makeSlot).sort(compare):[]});
    const templateMap=new Map<string,EffectiveTemplate>();
    for(const row of templates) if(!row.deleted_at) templateMap.set(row.stable_id,{id:row.stable_id,name:row.name,revision:row.revision,weekdays:row.weekdays,items:templateItems.filter(item=>item.template_id===row.stable_id).map(item=>makeItem(item,false)).sort(compare),legacy:!!row.legacy_payload});
    const sessionMap=new Map<string,EffectiveSession>();
    for(const row of sessions) if(!row.deleted_at) sessionMap.set(row.stable_id,{id:row.stable_id,name:row.name,revision:row.revision,state:row.state,startedAt:row.started_at,endedAt:row.ended_at??null,sourceTemplateId:row.source_template_id??null,sourceRevision:row.source_revision??null,items:sessionItems.filter(item=>item.session_id===row.stable_id).map(item=>makeItem(item,true)).sort(compare),choices:{},legacy:!!row.legacy_payload});
    const detached:DetachedActual[]=[];
    if(scopeValue.kind==='account') {
      const owner=scopeValue.ownerId;
      const [legacyPlans,legacyPlanItems,legacySessions,legacySets,overrides,attestations,projections]=await Promise.all([
        tx.getAll<Row>('SELECT * FROM plans WHERE owner_id=?',[owner]), tx.getAll<Row>('SELECT * FROM plan_exercises WHERE owner_id=?',[owner]),
        tx.getAll<Row>('SELECT * FROM workouts WHERE user_id=?',[owner]), tx.getAll<Row>('SELECT * FROM workout_sets WHERE user_id=?',[owner]),
        tx.getAll<Row>('SELECT * FROM personal_set_overrides WHERE owner_id=?',[owner]),
        tx.getAll<Row>('SELECT * FROM workout_legacy_attestation_fixture WHERE owner_id=? AND visible=1',[owner]),
        tx.getAll<Row>('SELECT * FROM workout_projection_fixture WHERE owner_id=?',[owner]),
      ]);
      const decodedDetached=new Map<string,DetachedActual & {revision:number}>();
      for(const row of projections) if(row.owner_id===owner && !row.withdrawn && row.kind==='detached' && typeof row.id==='string') {
        const value=parse(row.payload),exerciseId=value?.exerciseId;
        if(typeof exerciseId!=='string' || personals.has(exerciseId) || shareds.get(exerciseId)?.kind!=='weight_reps' || !Number.isInteger(value?.reps) || value!.reps<1 || value!.reps>1000 || typeof value?.weightKg!=='number' || !Number.isFinite(value.weightKg) || value.weightKg<0 || value.weightKg>1000 || typeof value?.completedAt!=='string' || !Number.isFinite(Date.parse(value.completedAt)) || !Number.isInteger(row.revision)) continue;
        decodedDetached.set(row.id,{id:row.id,exerciseId,reps:value.reps,weightKg:value.weightKg,completedAt:value.completedAt,revision:row.revision});
      }
      const localProjectionIds=new Set<string>();
      for(const control of controls) if(control.kind==='projection-set' || control.kind==='legacy-set-ack') {const value=parse(control.payload);const id=control.kind==='projection-set'?value?.id:value?.syncId;if(typeof id==='string') localProjectionIds.add(id);}
      for(const value of decodedDetached.values()) if(!localProjectionIds.has(value.id)) detached.push({id:value.id,exerciseId:value.exerciseId,reps:value.reps,weightKg:value.weightKg,completedAt:value.completedAt});
      const legacyRevision=(kind:string,id:string)=>{const row=attestations.find(value=>value.kind===kind && value.parent_id===id && value.owner_id===owner);return row && Number.isInteger(row.revision)?row.revision:null;};
      for(const value of templateMap.values()) if(value.legacy) value.syncRevision=legacyRevision('plan',value.id);
      for(const value of sessionMap.values()) if(value.legacy) value.syncRevision=legacyRevision('session',value.id);
      const deletedTemplates=new Set(templates.filter(row=>row.deleted_at).map(row=>row.stable_id));
      const deletedSessions=new Set(sessions.filter(row=>row.deleted_at).map(row=>row.stable_id));
      const tombstones=new Set<string>();
      for(const row of controls.filter(row=>row.kind==='legacy-set-tombstone')) {const payload=parse(row.payload); if(typeof payload?.setId==='string') tombstones.add(payload.setId);}
      for(const control of controls.filter(row=>row.kind==='projection-set' || row.kind==='legacy-set-ack')) {
        if(options.preferLocal) continue;
        const value=parse(control.payload);let slotId:string|null=null,syncId:string|null=null,expected:Row|null=null,revision:number|null=null;
        if(control.kind==='legacy-set-ack') {
          const key=typeof control.id==='string'?JSON.parse(control.id):null;slotId=Array.isArray(key)&&typeof key[1]==='string'?key[1].replace(/^legacy-set-ack:/,''):null;
          syncId=typeof value?.syncId==='string'?value.syncId:null;expected=value?.actual??null;revision=Number.isInteger(value?.syncRevision)?value!.syncRevision:null;
        } else {
          const key=typeof control.id==='string'?JSON.parse(control.id):null;slotId=Array.isArray(key)&&typeof key[1]==='string'?key[1].replace(/^projection-set:/,''):null;
          syncId=typeof value?.id==='string'?value.id:null;
          const ack=syncId?parse(controls.find(row=>row.id===JSON.stringify([scope,`projection-ack:${syncId}`]))?.payload):null;
          expected=ack?.payload??null;revision=Number.isInteger(ack?.revision)?ack!.revision:null;
        }
        const remote=projections.find(row=>row.id===syncId && row.owner_id===owner && row.withdrawn && Number.isInteger(row.revision) && revision!==null && row.revision>revision);
        const local=slots.find(row=>row.stable_id===slotId);
        if(remote && local && expected && local.reps===expected.reps && local.weight_kg===expected.weightKg && local.completed_at && Date.parse(local.completed_at)===Date.parse(expected.completedAt)) tombstones.add(slotId!);
      }
      for(const session of sessionMap.values()) if(!session.legacy) for(const item of session.items) item.slots=item.slots.filter(slot=>!tombstones.has(slot.id));
      const overrideMap=new Map<string,Row>();
      for(const row of overrides) if(typeof row.set_id==='string') {if(row.deleted) tombstones.add(row.set_id); else {const value=parse(row.payload); if(value?.id===row.set_id && value.user_id===owner) overrideMap.set(row.set_id,value);}}
      const definition=(exerciseId:string)=>{const p=personals.get(exerciseId),s=shareds.get(exerciseId); return {row:p&&!s?p:s&&!p?s:null,origin:p&&!s?'personal':s&&!p?'shared':'unknown'};};
      const legacyPlanItem=(item:Row):EffectiveItem=>{const d=definition(item.exercise_id);return {id:item.id,exerciseId:item.exercise_id,origin:d.origin,name:d.row?.name??'Unavailable exercise',kind:d.row?.kind??null,unavailable:unavailable(item.exercise_id,d.origin,d.row?.kind??null),position:item.position,setCount:item.target_sets??null,minReps:item.target_reps_min??null,maxReps:item.target_reps_max??null,targetKg:item.target_weight_kg??null,sourceItemId:null,slots:[]};};
      for(const plan of legacyPlans) {
        if(plan.owner_id!==owner || deletedTemplates.has(plan.id)) continue;
        const children=legacyPlanItems.filter(item=>item.owner_id===owner && item.plan_id===plan.id);
        const existing=templateMap.get(plan.id);
        if(existing) {
          const local=templates.find(row=>row.stable_id===plan.id), baseline=parse(local?.legacy_payload);
          const edited=controls.some(control=>control.kind==='edited-template' && parse(control.payload)?.templateId===plan.id);
          const ack=parse(controls.find(control=>control.id===JSON.stringify([scope,`legacy-overlay-ack:plan:${plan.id}`]))?.payload);
          const acknowledged=ack?.localRevision===existing.revision && typeof ack?.serverRevision==='number' && (legacyRevision('plan',plan.id)??0)>=ack.serverRevision;
          if(!existing.legacy || ((existing.revision!==0 && existing.revision!==1) && !acknowledged) || (edited && !acknowledged) || !baseline || !local) continue;
          if(local.name===baseline.name && local.weekdays===baseline.weekdays) {existing.name=plan.name;existing.weekdays=plan.weekdays;}
          for(const child of children) {
            const currentItem=existing.items.find(item=>item.id===child.id);
            if(!currentItem) {existing.items.push(legacyPlanItem(child));continue;}
            const original=templateItems.find(item=>item.stable_id===child.id && item.template_id===plan.id), previous=parse(original?.legacy_payload);
            if(previous && original && original.exercise_id===previous.exercise_id && original.position===previous.position && (original.set_count??null)===(previous.target_sets??null) && (original.min_reps??null)===(previous.target_reps_min??null) && (original.max_reps??null)===(previous.target_reps_max??null) && (original.target_kg??null)===(previous.target_weight_kg??null)) Object.assign(currentItem,legacyPlanItem(child));
          }
          existing.items.sort(compare);continue;
        }
        templateMap.set(plan.id,{id:plan.id,name:plan.name,revision:0,weekdays:plan.weekdays,items:children.map(legacyPlanItem).sort(compare),legacy:true,syncRevision:legacyRevision('plan',plan.id)});
      }
      const rawSessions=new Map(legacySessions.filter(row=>row.user_id===owner && !!row.ended_at && !deletedSessions.has(row.id)).map(row=>[row.id,row]));
      for(const row of rawSessions.values()) if(!sessionMap.has(row.id)) sessionMap.set(row.id,{id:row.id,name:row.name,revision:0,state:'completed',startedAt:row.started_at,endedAt:row.ended_at,sourceTemplateId:row.plan_id??null,sourceRevision:null,items:[],choices:{},legacy:true,syncRevision:legacyRevision('session',row.id)});
      for(const session of sessionMap.values()) {
        if(!session.legacy) continue;
        const ack=parse(controls.find(control=>control.id===JSON.stringify([scope,`legacy-overlay-ack:session:${session.id}`]))?.payload);
        const echoReady=!ack || (ack.localRevision===session.revision && typeof ack.serverRevision==='number' && (legacyRevision('session',session.id)??0)>=ack.serverRevision);
        const replica=rawSessions.get(session.id);
        const localParent=sessions.find(row=>row.stable_id===session.id);
        const baseline=parse(localParent?.legacy_payload);
        if(replica && baseline && localParent && localParent.name===baseline.name && localParent.started_at===baseline.started_at && localParent.ended_at===baseline.ended_at) {session.name=replica.name;session.startedAt=replica.started_at;session.endedAt=replica.ended_at;}
        const candidates=legacySets.filter(row=>row.user_id===owner && row.workout_id===session.id && !tombstones.has(row.id)).sort((a,b)=>a.position-b.position || String(a.id).localeCompare(String(b.id)));
        const byId=new Map(candidates.map(row=>[row.id,row]));
        const seen=new Set<string>();
        for(const item of session.items) {
          item.slots=item.slots.filter(slot=>!tombstones.has(slot.id));
          for(const slot of item.slots) {
            seen.add(slot.id);
            const setAck=parse(controls.find(control=>control.id===JSON.stringify([scope,`legacy-set-ack:${slot.id}`]))?.payload);
            const detachedEcho=typeof setAck?.syncId==='string'?decodedDetached.get(setAck.syncId):null;
            const sameActual=setAck?.actual && slot.reps===setAck.actual.reps && slot.weightKg===setAck.actual.weightKg && !!slot.completedAt && Date.parse(slot.completedAt)===Date.parse(setAck.actual.completedAt);
            if(setAck && detachedEcho && detachedEcho.exerciseId===item.exerciseId && detachedEcho.revision>=setAck.syncRevision && sameActual) {slot.reps=detachedEcho.reps;slot.weightKg=detachedEcho.weightKg;slot.completedAt=detachedEcho.completedAt;continue;}
            const override=overrideMap.get(slot.id), replicaSet=byId.get(slot.id);
            const sameLink=(row:Row|undefined)=>row && row.workout_id===session.id && row.exercise_id===item.exerciseId;
            const unchanged=slot.legacy && slot.reps===(slot.legacy.reps??null) && slot.weightKg===(slot.legacy.weight_kg??null) && slot.completedAt===(slot.legacy.completed_at??null);
            const source=sameLink(override)?override:(!setAck && echoReady && unchanged && item.origin==='shared' && sameLink(replicaSet)?replicaSet:null);
            if(source){slot.reps=source.reps??null;slot.weightKg=source.weight_kg??null;slot.completedAt=source.completed_at??null;slot.legacy=source;}
          }
        }
        for(const row of candidates) if(!seen.has(row.id)) {
          const value=overrideMap.get(row.id)??row;
          if(value.workout_id!==session.id || value.exercise_id!==row.exercise_id) continue;
          const matching=session.items.filter(item=>item.exerciseId===row.exercise_id);
          let item=matching.length===1?matching[0]:undefined;
          if(!item){const d=definition(row.exercise_id);item={id:`legacy:${session.id}:${row.id}`,exerciseId:row.exercise_id,origin:d.origin,name:d.row?.name??'Unavailable exercise',kind:d.row?.kind??null,unavailable:unavailable(row.exercise_id,d.origin,d.row?.kind??null),position:row.position,setCount:null,minReps:null,maxReps:null,targetKg:null,sourceItemId:null,slots:[]};session.items.push(item);}
          item.slots.push({id:row.id,position:row.position,reps:value.reps??null,weightKg:value.weight_kg??null,completedAt:value.completed_at??null,legacy:value});
        }
        session.items.sort(compare); for(const item of session.items) item.slots.sort(compare);
      }
      const decodeItem=(value:unknown,withSets:boolean):EffectiveItem|null=>{
        const row=parse(value);if(!row || typeof row.id!=='string' || typeof row.exerciseId!=='string' || personals.has(row.exerciseId) || shareds.get(row.exerciseId)?.kind!=='weight_reps' || !Number.isInteger(row.position) || row.position<0 || !Number.isInteger(row.setCount) || row.setCount<1 || row.setCount>20 || !Number.isInteger(row.minReps) || !Number.isInteger(row.maxReps) || row.minReps<1 || row.maxReps>100 || row.minReps>row.maxReps || (row.targetKg!==null && (typeof row.targetKg!=='number' || !Number.isFinite(row.targetKg) || row.targetKg<0 || row.targetKg>1000))) return null;
        const slots:EffectiveSlot[]=[];
        if(withSets) {
          if(!Array.isArray(row.sets)) return null;
          for(const value of row.sets) {
            const slot=parse(value);if(!slot || typeof slot.id!=='string' || !Number.isInteger(slot.position) || slot.position<0 || !Number.isInteger(slot.reps) || slot.reps<1 || slot.reps>1000 || typeof slot.weightKg!=='number' || !Number.isFinite(slot.weightKg) || slot.weightKg<0 || slot.weightKg>1000 || typeof slot.completedAt!=='string' || !Number.isFinite(Date.parse(slot.completedAt))) return null;
            slots.push({id:slot.id,position:slot.position,reps:slot.reps,weightKg:slot.weightKg,completedAt:slot.completedAt,legacy:null});
          }
        }
        return {id:row.id,exerciseId:row.exerciseId,origin:'shared',name:shareds.get(row.exerciseId)?.name??'Unavailable exercise',kind:'weight_reps',unavailable:unavailable(row.exerciseId,'shared','weight_reps'),position:row.position,setCount:row.setCount,minReps:row.minReps,maxReps:row.maxReps,targetKg:row.targetKg,sourceItemId:null,slots:slots.sort(compare)};
      };
      for(const row of projections) {
        if(row.owner_id!==owner || typeof row.id!=='string' || !Number.isInteger(row.revision) || row.revision<1 || !['template','session'].includes(row.kind)) continue;
        if(row.withdrawn) {
          if(options.preferLocal) continue;
          const ack=parse(controls.find(control=>control.id===JSON.stringify([scope,`projection-ack:${row.id}`]))?.payload);
          const provenance={shared:new Set(shareds.keys()),personal:new Set(personals.keys())};
          const template=templateMap.get(row.id),session=sessionMap.get(row.id);
          if(ack && ack.kind===row.kind && Number.isInteger(ack.revision) && row.revision>ack.revision) {
            if(row.kind==='template' && template && !template.legacy) {const value=classifyTemplate(scopeValue,owner,template,provenance);if(value.kind==='template' && canonical({name:value.name,weekdays:value.weekdays,items:value.items})===canonical(ack.payload)) templateMap.delete(row.id);}
            if(row.kind==='session' && session && !session.legacy) {const value=classifySession(scopeValue,owner,session,provenance,()=>null);if(value.kind==='session' && canonical({name:value.name,startedAt:value.startedAt,endedAt:value.endedAt,items:value.items})===canonical(ack.payload)) sessionMap.delete(row.id);}
          }
          continue;
        }
        const payload=parse(row.payload);if(!payload || typeof payload.name!=='string' || !payload.name.trim() || !Array.isArray(payload.items)) continue;
        const items=payload.items.map((value:unknown)=>decodeItem(value,row.kind==='session'));
        if(items.some((item:EffectiveItem|null)=>!item) || (row.kind==='template' && !items.length)) continue;
        const decoded=items as EffectiveItem[];
        if(new Set(decoded.map(item=>item.id)).size!==decoded.length) continue;
        const ack=parse(controls.find(control=>control.id===JSON.stringify([scope,`projection-ack:${row.id}`]))?.payload);
        const provenance={shared:new Set(shareds.keys()),personal:new Set(personals.keys())};
        const localTemplate=templateMap.get(row.id),localSession=sessionMap.get(row.id);
        let clean=false;
        if(!options.preferLocal && ack && ack.kind===row.kind && Number.isInteger(ack.revision) && row.revision>ack.revision) {
          if(row.kind==='template' && localTemplate && !localTemplate.legacy) {const value=classifyTemplate(scopeValue,owner,localTemplate,provenance);if(value.kind==='template') clean=canonical({name:value.name,weekdays:value.weekdays,items:value.items})===canonical(ack.payload);}
          if(row.kind==='session' && localSession && !localSession.legacy) {const value=classifySession(scopeValue,owner,localSession,provenance,()=>null);if(value.kind==='session') clean=canonical({name:value.name,startedAt:value.startedAt,endedAt:value.endedAt,items:value.items})===canonical(ack.payload);}
        }
        if(clean && row.kind==='template' && localTemplate && Number.isInteger(payload.weekdays) && payload.weekdays>=0 && payload.weekdays<=127) {templateMap.set(row.id,{...localTemplate,name:payload.name,weekdays:payload.weekdays,items:decoded.sort(compare),syncRevision:row.revision});continue;}
        if(clean && row.kind==='session' && localSession && typeof payload.startedAt==='string' && typeof payload.endedAt==='string' && Number.isFinite(Date.parse(payload.startedAt)) && Number.isFinite(Date.parse(payload.endedAt)) && Date.parse(payload.endedAt)>=Date.parse(payload.startedAt)) {sessionMap.set(row.id,{...localSession,name:payload.name,startedAt:payload.startedAt,endedAt:payload.endedAt,items:decoded.sort(compare),syncRevision:row.revision});continue;}
        if(row.kind==='template' && !templateMap.has(row.id) && !deletedTemplates.has(row.id) && Number.isInteger(payload.weekdays) && payload.weekdays>=0 && payload.weekdays<=127) templateMap.set(row.id,{id:row.id,name:payload.name,revision:row.revision,weekdays:payload.weekdays,items:decoded.sort(compare),legacy:false,syncRevision:row.revision});
        if(row.kind==='session' && !sessionMap.has(row.id) && !deletedSessions.has(row.id) && typeof payload.startedAt==='string' && typeof payload.endedAt==='string' && Number.isFinite(Date.parse(payload.startedAt)) && Number.isFinite(Date.parse(payload.endedAt)) && Date.parse(payload.endedAt)>=Date.parse(payload.startedAt)) sessionMap.set(row.id,{id:row.id,name:payload.name,revision:row.revision,state:'completed',startedAt:payload.startedAt,endedAt:payload.endedAt,sourceTemplateId:null,sourceRevision:null,items:decoded.sort(compare),choices:{},legacy:false,syncRevision:row.revision});
      }
    }
    for(const control of controls.filter(row=>row.kind==='progression-choice')) {
      const value=parse(control.payload), session=typeof value?.sessionId==='string'?sessionMap.get(value.sessionId):null;
      const item=session?.items.find(entry=>entry.id===value?.itemId);
      if(!session || !item || !value?.choice) continue;
      try {session.choices[item.id]=validateProgressionChoice(item,value.choice as ProgressionChoice);} catch { /* stale choices are not suggestions */ }
    }
    guard();
    return {scope,templates:[...templateMap.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)),sessions:[...sessionMap.values()].sort(sortSessions),detached};
  });
}

