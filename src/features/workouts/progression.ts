import type { EffectiveItem, EffectiveSession, EffectiveSlot, WorkoutRead } from './workout-reads';
import { validateCanonicalWeight } from './workout-model';

const isWorking = (slot:EffectiveSlot) => !(slot.legacy?.is_warmup === 1 || slot.legacy?.is_warmup === true);
export const isActual = (slot:EffectiveSlot) => isWorking(slot) && slot.completedAt !== null && slot.reps !== null && slot.weightKg !== null && Number.isInteger(slot.reps) && slot.reps > 0 && slot.reps <= 1000 && Number.isFinite(slot.weightKg) && slot.weightKg >= 0 && slot.weightKg <= 1000 && Number.isFinite(Date.parse(slot.completedAt.replace(' ','T').replace(/(\.\d{3})\d+/,'$1')));

/** Stable tie breaks avoid changing a suggestion when timestamps are equal. */
export function latestActualWeight(read:WorkoutRead, exerciseId:string):number|null {
  const entries: {slot:EffectiveSlot; sessionId:string; itemId:string}[]=[];
  for(const session of read.sessions) for(const item of session.items) if(item.exerciseId===exerciseId) for(const slot of item.slots) if(isActual(slot)) entries.push({slot,sessionId:session.id,itemId:item.id});
  entries.sort((a,b)=>b.slot.completedAt!.localeCompare(a.slot.completedAt!) || a.sessionId.localeCompare(b.sessionId) || a.itemId.localeCompare(b.itemId) || a.slot.id.localeCompare(b.slot.id));
  return entries[0]?.slot.weightKg ?? null;
}

/** Actual matching set from the latest completed earlier session, if one exists. */
export function previousSet(read:WorkoutRead, current:EffectiveSession, exerciseId:string, position:number):EffectiveSlot|null {
  const candidates=read.sessions.filter(session=>session.id!==current.id && session.state==='completed' && !!session.endedAt && session.endedAt<current.startedAt)
    .flatMap(session=>session.items.filter(item=>item.exerciseId===exerciseId).flatMap(item=>item.slots.filter(slot=>slot.position===position && isActual(slot)).map(slot=>({slot,sessionId:session.id,itemId:item.id}))));
  candidates.sort((a,b)=>b.slot.completedAt!.localeCompare(a.slot.completedAt!) || a.sessionId.localeCompare(b.sessionId) || a.itemId.localeCompare(b.itemId) || a.slot.id.localeCompare(b.slot.id));
  return candidates[0]?.slot??null;
}

/** Repetitions are deliberately unset, even when the prior set is filled. */
export function suggestNextSet(read:WorkoutRead, item:EffectiveItem, slotId:string):{reps:null;weightKg:number|null} {
  const slots=[...item.slots].sort((a,b)=>a.position-b.position || a.id.localeCompare(b.id));
  const index=slots.findIndex(slot=>slot.id===slotId);
  if(index<0) throw new Error('Set is unavailable.');
  const prior=index>0?slots[index-1]:null;
  return {reps:null,weightKg:prior && isActual(prior)?prior.weightKg:latestActualWeight(read,item.exerciseId)};
}

export type ProgressionEligibility = {eligible:false} | {eligible:true;weightKg:number;upperReps:number};
export function progressionEligibility(item:EffectiveItem):ProgressionEligibility {
  const working=item.slots.filter(isWorking);
  if (!Number.isInteger(item.setCount) || !item.setCount || item.setCount<1 || item.setCount>20 || !Number.isInteger(item.minReps) || !item.minReps || item.minReps<1 || !Number.isInteger(item.maxReps) || !item.maxReps || item.maxReps>100 || item.minReps>item.maxReps || working.length!==item.setCount || working.some(slot=>!isActual(slot) || slot.reps!<item.maxReps!)) return {eligible:false};
  const first=working[0].weightKg!;
  if (!working.every(slot=>Math.round(slot.weightKg!*1000)===Math.round(first*1000))) return {eligible:false};
  return {eligible:true,weightKg:first,upperReps:item.maxReps};
}

/** Suggestions belong to the saved template and expire when its targets or latest result change. */
export function workoutProgressionSuggestions(template:import('./workout-reads').EffectiveTemplate, sessions:EffectiveSession[]):Set<string> {
  const completed=sessions.filter(session=>session.state==='completed' && session.sourceTemplateId===template.id && !!session.endedAt)
    .sort((a,b)=>b.endedAt!.localeCompare(a.endedAt!) || a.id.localeCompare(b.id));
  const suggestions=new Set<string>();
  for(const target of template.items) {
    if(target.unavailable) continue;
    // Use the most recent occurrence of this source item, including incomplete results.
    const result=completed.flatMap(session=>session.items.filter(item=>item.sourceItemId===target.id && item.exerciseId===target.exerciseId))[0];
    if(!result || result.setCount!==target.setCount || result.minReps!==target.minReps || result.maxReps!==target.maxReps) continue;
    const eligible=progressionEligibility(result);
    // A plan may leave weight open. In that case the consistent logged load is the baseline.
    if(eligible.eligible && (target.targetKg===null || Math.round(eligible.weightKg*1000)===Math.round(target.targetKg*1000))) suggestions.add(target.id);
  }
  return suggestions;
}
export type ProgressionChoice = {type:'skip'} | {type:'weight';weightKg:number} | {type:'range';minReps:number;maxReps:number};
export function validateProgressionChoice(item:EffectiveItem, choice:ProgressionChoice):ProgressionChoice {
  if(choice.type==='skip') return choice;
  const eligibility=progressionEligibility(item);
  if(!eligibility.eligible) throw new Error('This exercise is not eligible for progression.');
  if(choice.type==='weight') {
    validateCanonicalWeight(choice.weightKg);
    if(choice.weightKg<=eligibility.weightKg) throw new Error('Choose a higher weight.');
  } else if(choice.type==='range') {
    if(!Number.isInteger(choice.minReps) || !Number.isInteger(choice.maxReps) || choice.minReps<1 || choice.maxReps>100 || choice.minReps>choice.maxReps) throw new Error('Choose a valid repetition range from 1 to 100.');
    if(choice.minReps===item.minReps && choice.maxReps===item.maxReps) throw new Error('Choose a different repetition range.');
  } else throw new Error('Choose a progression option.');
  return choice;
}

export function actualSessions(read:WorkoutRead):EffectiveSession[] {
  return read.sessions.filter(session=>session.items.some(item=>item.slots.some(isActual)));
}

export type TemplateReviewItem = {sessionItemId:string;sourceItemId:string;setCount:number;minReps:number;maxReps:number;targetKg:number|null;weightRequiresChoice:boolean};
/** Review never treats a mixed-load occurrence as a chosen target weight. */
export function buildTemplateReview(session:EffectiveSession):TemplateReviewItem[] {
  return session.items.flatMap(item=>{
    if(!item.sourceItemId || item.setCount===null || item.minReps===null || item.maxReps===null) return [];
    const weights=item.slots.filter(isActual).map(slot=>slot.weightKg!);
    const mixed=weights.length>1 && weights.some(value=>Math.round(value*1000)!==Math.round(weights[0]*1000));
    return [{sessionItemId:item.id,sourceItemId:item.sourceItemId,setCount:item.setCount,minReps:item.minReps,maxReps:item.maxReps,targetKg:mixed?null:weights[0]??null,weightRequiresChoice:mixed}];
  });
}
