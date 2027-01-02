import * as React from 'react';
import { View } from 'react-native';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/icon';
import { formatWeightValue, fromKg, parseLiftWeight, type WeightUnit } from '@/lib/units';
import { validateActual } from './workout-model';
import { NumericStepper } from './numeric-stepper';

export type SetDraft={reps:string;weight:string;reference:number|null};
type FormProps={draft?:SetDraft;onDraftChange?:(draft:SetDraft)=>void;unit:WeightUnit;initialReps:number|null;initialWeightKg:number|null;onClose:()=>void;onSaved?:()=>void;onSave:(actual:{reps:number;weightKg:number})=>Promise<void>;targetWeightKg?:number|null;setNumber?:number;previousLabel?:string};
type Props=FormProps & {open:boolean;title?:string};
export function SetEditor(props:Props) {
  const [busy,setBusy]=React.useState(false);
  return <AlertDialog open={props.open} onOpenChange={open=>{if(!open && !busy)props.onClose();}}>
    {props.open?<SetEditorContent {...props} busy={busy} setBusy={setBusy}/>:null}
  </AlertDialog>;
}
function SetEditorContent(props:Props & {busy:boolean;setBusy:(value:boolean)=>void}) {
  return <AlertDialogContent className="gap-4" testID="set-editor">
    <AlertDialogTitle>{props.title??'Record set'}</AlertDialogTitle>
    <AlertDialogDescription>Choose actual repetitions and weight. Zero weight is allowed.</AlertDialogDescription>
    <SetForm {...props} />
  </AlertDialogContent>;
}
export function InlineSetEditor(props:FormProps) {
  const [busy,setBusy]=React.useState(false);
  return <SetForm {...props} busy={busy} setBusy={setBusy} inline />;
}
function SetForm({unit,initialReps,initialWeightKg,targetWeightKg,onClose,onSaved,onSave,busy,setBusy,inline=false,setNumber,previousLabel,draft,onDraftChange}:FormProps & {busy:boolean;setBusy:(value:boolean)=>void;inline?:boolean}) {
  const initial=initialWeightKg===null?null:(inline?String(Number(formatWeightValue(initialWeightKg,unit,2))):formatWeightValue(initialWeightKg,unit,2));
  const [reps,setReps]=React.useState(draft?.reps??(initialReps===null?'':String(initialReps)));
  const [weight,setWeight]=React.useState(draft?.weight??initial??'');
  const [reference,setReference]=React.useState<number|null>(draft?.reference??initialWeightKg);
  const [error,setError]=React.useState<string|null>(null);
  const saving=React.useRef(false);
  const [saved,setSaved]=React.useState(false);
  React.useEffect(()=>{if(!saved)onDraftChange?.({reps,weight,reference});},[reps,weight,reference,onDraftChange,saved]);
  function readActual() {
    if(!/^\d{1,4}$/.test(reps.trim())) throw new Error('Enter repetitions from 1 to 1,000.');
    if(!weight.trim()) throw new Error(`Enter a weight in ${unit}.`);
    const weightKg=parseLiftWeight(weight,unit,reference??undefined);
    if(weightKg===null) throw new Error('Choose a weight between 0 and 1,000 kg equivalent.');
    return validateActual({reps:Number(reps),weightKg});
  }
  async function save() {
    if(saving.current)return;
    try {
      const actual=readActual();
      saving.current=true;setBusy(true);setError(null);
      await onSave(actual);if(inline)setSaved(true);(onSaved??onClose)();
    } catch(problem) {setError(problem instanceof Error?problem.message:'Could not save this set. Try again.');}
    finally {saving.current=false;setBusy(false);}
  }
  return <View className="gap-3">
    {inline?<View className="flex-row items-center justify-between gap-2">
      <View className="flex-1 gap-1"><Text className="text-primary-text text-sm font-semibold">Set {setNumber}</Text>{previousLabel?<Text className="text-muted-foreground text-sm">{previousLabel}</Text>:null}</View>
      <Button disabled={busy||saved} onPress={()=>void save()} accessibilityLabel="Log set">
        <Icon name="done" size={18}/><Text>{busy?'Logging…':'Log set'}</Text>
      </Button>
    </View>:null}
    {inline?<View className="flex-row gap-2">
      <NumericStepper compact label="Weight" suffix={unit} value={weight} onChange={setWeight} minimum={0} maximum={Math.floor(fromKg(1000,unit)*100)/100} decimals={2} increment={0.25} disabled={busy||saved} testID="set-weight" />
      <NumericStepper compact label="Reps" suffix="reps" value={reps} onChange={setReps} minimum={1} maximum={1000} decimals={0} disabled={busy||saved} testID="set-reps" />
    </View>:<View className="gap-3">
      <NumericStepper label="Reps" value={reps} onChange={setReps} minimum={1} maximum={1000} decimals={0} disabled={busy||saved} testID="set-reps" />
      <NumericStepper label={`Weight (${unit})`} value={weight} onChange={setWeight} minimum={0} maximum={Math.floor(fromKg(1000,unit)*100)/100} decimals={2} increment={0.25} disabled={busy||saved} testID="set-weight" />
    </View>}
    {targetWeightKg!==null && targetWeightKg!==undefined?<Button variant="ghost" disabled={busy||saved} onPress={()=>{setWeight(formatWeightValue(targetWeightKg,unit,2));setReference(targetWeightKg);}}><Text>Use target {formatWeightValue(targetWeightKg,unit,2)} {unit}</Text></Button>:null}
    {error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}
    {!inline?<View className="flex-row gap-2"><Button className="flex-1" disabled={busy||saved} onPress={()=>void save()}><Text>{busy?'Saving…':'Save set'}</Text></Button>
    <Button className="flex-1" variant="outline" disabled={busy||saved} onPress={onClose}><Text>Cancel</Text></Button></View>:null}
  </View>;
}

