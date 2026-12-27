import * as React from 'react';
import { View } from 'react-native';

import {
  AlertDialog, AlertDialogCancel, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { editableVolume, ENTRY_ML, formatVolume, limitsLabel, parseVolume, QUICK_AMOUNTS, type VolumeUnit, volumeLabel } from '@/lib/volume';

import { clockText, parseClock } from './clock';
import { DaySwitcher } from './day-switcher';
import { FormDialogContent } from './form-dialog-content';
import { formatDay, formatTime, TWELVE_HOUR } from './format';
import { SAVE_FAILED } from './quick-add';
import { TimeField } from './time-field';
import { FIELD_MAX_SCALE } from './use-large-text';
import { timeOn, type WaterEntry } from './water-model';

/** What the dialog is for: changing an entry, or adding one to a day. */
export type EntryTarget = { entry: WaterEntry } | { day: Date };

type Props = {
  target: EntryTarget | null;
  now: Date;
  unit: VolumeUnit;
  onClose: () => void;
  onSave: (ml: number, at: Date, id: string | null) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

export function EntryDialog({ target, onClose, ...rest }: Props) {
  return (
    <AlertDialog open={!!target} onOpenChange={(open) => { if (!open) onClose(); }}>
      <FormDialogContent>
        {/* Mounted only while open, so the fields start fresh every time. */}
        {target ? <EntryForm target={target} onClose={onClose} {...rest} /> : null}
      </FormDialogContent>
    </AlertDialog>
  );
}

function EntryForm({ target, now, unit, onClose, onSave, onDelete }: Omit<Props, 'target'> & { target: EntryTarget }) {
  const entry = 'entry' in target ? target.entry : null;
  const [day, setDay] = React.useState('entry' in target ? target.entry.at : target.day);
  const [amount, setAmount] = React.useState(entry ? editableVolume(entry.ml, unit) : String(QUICK_AMOUNTS[unit][0]));
  const [clock, setClock] = React.useState(() =>
    entry ? clockText(entry.at.getHours(), entry.at.getMinutes(), TWELVE_HOUR) : { hours: '', minutes: '', pm: TWELVE_HOUR ? false : null });
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  async function run(change: () => Promise<void>, message: string) {
    if (saving) return;
    setSaving(true);
    try {
      await change();
      onClose();
    } catch {
      setError(message);
      setSaving(false);
    }
  }

  function save() {
    // An untouched amount keeps its exact value: the field shows it rounded.
    const untouched = entry && amount === editableVolume(entry.ml, unit);
    const ml = untouched ? entry.ml : parseVolume(amount, unit, ENTRY_ML);
    if (ml === null) return setError(`Enter an amount ${limitsLabel(ENTRY_ML, unit)}.`);
    const time = parseClock(clock);
    const at = time ? timeOn(day, time.hours, time.minutes) : null;
    if (!at) return setError('Enter the time you drank it.');
    if (at > new Date()) return setError('That time hasn’t happened yet.');
    void run(() => onSave(ml, at, entry?.id ?? null), SAVE_FAILED);
  }

  if (entry && deleting) {
    return (
      <>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this drink?</AlertDialogTitle>
          <AlertDialogDescription>{`${formatVolume(entry.ml, unit)} · ${formatDay(entry.at, now)}, ${formatTime(entry.at)}`}</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? <Text className="text-destructive text-sm">{error}</Text> : null}
        <AlertDialogFooter>
          <AlertDialogCancel><Text>Cancel</Text></AlertDialogCancel>
          <Button testID="water-entry-confirm-delete" variant="destructive" disabled={saving}
            onPress={() => { void run(() => onDelete(entry.id), 'Couldn’t delete this drink. Please try again.'); }}>
            <Text>Delete</Text>
          </Button>
        </AlertDialogFooter>
      </>
    );
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{entry ? 'Edit drink' : 'Add a drink'}</AlertDialogTitle>
        <AlertDialogDescription className="sr-only">The amount, the day and the time.</AlertDialogDescription>
      </AlertDialogHeader>
      <View className="gap-4">
        <DaySwitcher testID="water-entry-day" day={day} now={now} onDay={(next) => { setDay(next); setError(null); }} />
        <View className="gap-1.5">
          <Text className="text-muted-foreground text-sm">Amount</Text>
          <View className="flex-row items-center">
            <Input
              testID="water-entry-amount"
              maxFontSizeMultiplier={FIELD_MAX_SCALE}
              className="h-11 flex-1 pr-14 font-semibold text-lg"
              value={amount}
              onChangeText={(text) => { setAmount(text); setError(null); }}
              keyboardType="decimal-pad"
              returnKeyType="done"
              onSubmitEditing={save}
              selectTextOnFocus
              accessibilityLabel={`Amount in ${volumeLabel(unit)}`}
            />
            <Text maxFontSizeMultiplier={FIELD_MAX_SCALE} className="text-muted-foreground absolute right-3 font-medium">{volumeLabel(unit)}</Text>
          </View>
        </View>
        <TimeField testID="water-entry-time" label="Time" value={clock} onChange={(next) => { setClock(next); setError(null); }} />
        {error ? <Text testID="water-entry-error" accessibilityLiveRegion="polite" className="text-destructive text-sm">{error}</Text> : null}
      </View>
      <AlertDialogFooter>
        <Button testID="water-entry-save" onPress={save} disabled={saving}><Text>Save</Text></Button>
        {entry ? (
          <Button testID="water-entry-delete" variant="ghost" onPress={() => { setError(null); setDeleting(true); }}>
            <Text className="text-destructive">Delete</Text>
          </Button>
        ) : null}
        <AlertDialogCancel><Text>Cancel</Text></AlertDialogCancel>
      </AlertDialogFooter>
    </>
  );
}
