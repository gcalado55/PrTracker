/** Step an explicitly entered value without losing its decimal fraction. */
export function stepSetValue(text:string, direction:-1|1, minimum:number, maximum:number, decimals:number, increment=1):string {
  const normalized=String(text??'').trim().replace(',', '.');
  if(!normalized) return String(direction>0?Math.min(maximum,Math.max(minimum,increment)):minimum);
  if(!(decimals ? /^\d{1,4}(\.\d{1,2})?$/ : /^\d{1,4}$/).test(normalized)) return text;
  const value=Number(normalized);
  if(!Number.isFinite(value)) return text;
  const next=Math.max(minimum,Math.min(maximum,Math.round((value+direction*increment)*100)/100));
  return decimals?String(Number(next.toFixed(decimals))):String(Math.round(next));
}
