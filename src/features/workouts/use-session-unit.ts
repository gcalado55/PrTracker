import AsyncStorage from '@react-native-async-storage/async-storage';
import * as React from 'react';
import { powersync } from '@/db/database';
import type { WeightUnit } from '@/lib/units';

export function useSessionUnit(owner:string|null) {
 const [unit,setUnit]=React.useState<WeightUnit>('kg');
 React.useEffect(()=>{
  let live=true;const abort=new AbortController();
  if(owner) powersync.watch('SELECT unit_pref FROM profiles WHERE id=?',[owner],{onResult(result){const value=result.rows?._array[0]?.unit_pref;if(live && (value==='kg'||value==='lb'))setUnit(value);},onError(){/* kg remains usable */}},{signal:abort.signal});
  else void AsyncStorage.getItem('prtracker.guest-workout-unit').then(value=>{if(live && (value==='kg'||value==='lb'))setUnit(value);}).catch(()=>{});
  return ()=>{live=false;abort.abort();};
 },[owner]);
 const choose=React.useCallback((value:WeightUnit)=>{setUnit(value);if(!owner)void AsyncStorage.setItem('prtracker.guest-workout-unit',value).catch(()=>{});},[owner]);
 return {unit,choose};
}
