import * as React from 'react';
import { readWorkouts, type WorkoutRead } from './workout-reads';
import { scopeKey, type WorkoutScope } from './workout-model';

type Tx = {getAll<T>(sql:string,args?:unknown[]):Promise<T[]>};
export type WorkoutWatchDatabase = {
  readTransaction<T>(work:(tx:Tx)=>Promise<T>):Promise<T>;
  watch(sql:string, args:unknown[], handler:{onResult:()=>void;onError:(error:Error)=>void}, options:{signal:AbortSignal}):void;
};
export type WorkoutReadState = {scope:string;loading:boolean;error:Error|null;data:WorkoutRead|null};
const empty=(scope:string):WorkoutReadState=>({scope,loading:true,error:null,data:null});

/** All callbacks and in-flight reads are scoped and invalidated on teardown. */
export function watchWorkouts(db:WorkoutWatchDatabase, scopeValue:WorkoutScope, current:()=>boolean, report:(state:WorkoutReadState)=>void, previous:WorkoutRead|null=null) {
  const scope=scopeKey(scopeValue), abort=new AbortController();
  const names=['local_workout_templates','local_workout_template_items','local_workout_sessions','local_workout_session_items','local_workout_slots','local_workout_control','personal_exercises','exercises'];
  if(scopeValue.kind==='account') names.push('plans','plan_exercises','workouts','workout_sets','personal_set_overrides','workout_legacy_attestation_fixture','workout_projection_fixture');
  const ready=new Set<string>(), failures=new Map<string,Error>();
  let live=true, sequence=0, cached=previous?.scope===scope?previous:null;
  report({scope,loading:!cached,error:null,data:cached});
  const valid=()=>live && !abort.signal.aborted && current();
  const refresh=()=>{
    if(!valid() || ready.size!==names.length || failures.size) return;
    const token=++sequence;
    void readWorkouts(db,scopeValue,valid).then(data=>{
      if(!valid() || token!==sequence) return;
      cached=data; report({scope,loading:false,error:null,data});
    }).catch(problem=>{
      if(!valid() || token!==sequence) return;
      report({scope,loading:false,error:problem instanceof Error?problem:new Error('Could not read workouts.'),data:cached});
    });
  };
  for(const name of names) {
    const local=name.startsWith('local_workout_');
    const ownerColumn = name==='plans' || name==='plan_exercises' || name==='personal_set_overrides' || name==='workout_legacy_attestation_fixture' || name==='workout_projection_fixture' ? 'owner_id' : name==='workouts' || name==='workout_sets' ? 'user_id' : null;
    const sql=local?`SELECT * FROM ${name} WHERE scope = ?`:ownerColumn?`SELECT * FROM ${name} WHERE ${ownerColumn} = ?`:name==='exercises'?'SELECT * FROM exercises WHERE owner_id IS NULL':`SELECT * FROM ${name}`;
    const args=local?[scope]:ownerColumn && scopeValue.kind==='account'?[scopeValue.ownerId]:[];
    try {db.watch(sql,args,{
      onResult(){if(!valid()) return; ready.add(name);failures.delete(name);refresh();},
      onError(error){if(!valid()) return; ++sequence;ready.add(name);failures.set(name,error);report({scope,loading:false,error,data:cached});},
    },{signal:abort.signal});} catch(problem) {
      if(!valid()) continue;
      ++sequence;ready.add(name);const error=problem instanceof Error?problem:new Error('Could not watch workouts.');failures.set(name,error);report({scope,loading:false,error,data:cached});
    }
  }
  return ()=>{live=false;++sequence;abort.abort();};
}

export function useWorkouts(db:WorkoutWatchDatabase, scopeValue:WorkoutScope, current:()=>boolean) {
  const key=scopeKey(scopeValue);
  const [state,setState]=React.useState<WorkoutReadState>(()=>empty(key));
  const [generation,setGeneration]=React.useState(0);
  const cache=React.useRef<WorkoutRead|null>(null);
  React.useEffect(()=>{
    const previous=cache.current?.scope===key?cache.current:null;
    return watchWorkouts(db,scopeValue,current,next=>{if(next.data) cache.current=next.data;setState(next);},previous);
    // scope identity is represented by key; callers provide a stable current guard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[db,key,current,generation]);
  const retry=React.useCallback(()=>setGeneration(value=>value+1),[]);
  return {...(state.scope===key && current()?state:empty(key)),retry};
}
