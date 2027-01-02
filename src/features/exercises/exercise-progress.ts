import type { WorkoutRead } from '../workouts/workout-reads';
import { isActual } from '../workouts/progression';
export type ProgressRange='month'|'year'|'all';
export type ExerciseActual={id:string;sessionId:string;completedAt:Date;reps:number;weightKg:number};
const day=(date:Date)=>new Date(date.getFullYear(),date.getMonth(),date.getDate());
function clamped(date:Date,years:number,months:number) {
 const first=new Date(date.getFullYear()+years,date.getMonth()+months,1);
 const last=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
 return new Date(first.getFullYear(),first.getMonth(),Math.min(date.getDate(),last));
}
export function progressBounds(now:Date,range:ProgressRange) {
 const today=day(now),end=new Date(today.getFullYear(),today.getMonth(),today.getDate()+1);
 return {start:range==='all'?null:range==='month'?clamped(today,0,-1):clamped(today,-1,0),end};
}
export function exerciseActuals(read:WorkoutRead,exerciseId:string,range:ProgressRange,now:Date):ExerciseActual[] {
 const {start,end}=progressBounds(now,range),rows:ExerciseActual[]=[];
 for(const session of read.sessions) for(const item of session.items) if(item.exerciseId===exerciseId) for(const slot of item.slots) {
  if(!isActual(slot))continue;
  const completedAt=new Date(slot.completedAt!.replace(' ','T').replace(/(\.\d{3})\d+/,'$1'));
  if(!Number.isFinite(completedAt.getTime()) || completedAt>=end || (start && completedAt<start))continue;
  rows.push({id:slot.id,sessionId:session.id,completedAt,reps:slot.reps!,weightKg:slot.weightKg!});
 }
 for(const value of read.detached??[]) if(value.exerciseId===exerciseId) {
  const completedAt=new Date(value.completedAt.replace(' ','T').replace(/(\.\d{3})\d+/,'$1'));
  if(!Number.isFinite(completedAt.getTime()) || completedAt>=end || (start && completedAt<start))continue;
  rows.push({id:value.id,sessionId:'detached',completedAt,reps:value.reps,weightKg:value.weightKg});
 }
 return rows.sort((a,b)=>b.completedAt.getTime()-a.completedAt.getTime()||a.sessionId.localeCompare(b.sessionId)||a.id.localeCompare(b.id));
}
