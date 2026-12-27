import * as React from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import {
  AlertDialog, AlertDialogCancel, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useSession } from '@/features/auth/auth-provider';
import { TodaySection } from '@/features/today/today-section';

import { clockText, parseClock } from './clock';
import { FormDialogContent } from './form-dialog-content';
import { formatTime, TWELVE_HOUR } from './format';
import { type Permission, requestExactTimes, requestPermission, useExactTimes, usePermission } from './reminder-permission';
import { EVERY_HOURS, MAX_PER_DAY, type ReminderSettings, reminderTimes, scheduleProblem } from './reminder-schedule';
import { saveReminderSettings, useReminderSettings } from './reminder-store';
import { openCategorySettings, REMINDERS_SUPPORTED } from './reminders';
import { TimeField } from './time-field';
import { useLargeText } from './use-large-text';

const timeLabel = (minutes: number) => formatTime(new Date(2026, 0, 1, 0, minutes));
const everyLabel = (hours: number) => (hours === 1 ? 'Every hour' : `Every ${hours} hours`);

/** How to let reminders through again, by what stops them. */
const ALLOW = { ask: requestPermission, blocked: () => Linking.openSettings(), 'category-off': openCategorySettings };

/** Water → Log → Reminders: this phone's schedule, and whether the phone lets them through. */
export function ReminderSettingsSection({ hasGoal }: { hasGoal: boolean }) {
  const userId = useSession().user.id;
  const settings = useReminderSettings(userId);
  const permission = usePermission();
  const [editing, setEditing] = React.useState(false);
  const save = React.useCallback((next: ReminderSettings) => saveReminderSettings(userId, next), [userId]);

  if (!REMINDERS_SUPPORTED) {
    return (
      <TodaySection icon="reminder" title="Reminders">
        <Text testID="reminders-unsupported" className="text-muted-foreground">Reminders are available in the phone app.</Text>
      </TodaySection>
    );
  }
  if (!settings || !permission) return null;
  return (
    <ReminderCard settings={settings} permission={permission} hasGoal={hasGoal} editing={editing} onEditing={setEditing} onSave={save} />
  );
}

function ReminderCard({ settings, permission, hasGoal, editing, onEditing, onSave }: {
  settings: ReminderSettings;
  permission: Permission;
  hasGoal: boolean;
  editing: boolean;
  onEditing: (editing: boolean) => void;
  onSave: (settings: ReminderSettings) => Promise<void>;
}) {
  const large = useLargeText();
  const exact = useExactTimes();
  const [problem, setProblem] = React.useState(false);
  const ask = (request: () => Promise<unknown>) => {
    request().then(() => setProblem(false), () => setProblem(true));
  };

  return (
    <TodaySection icon="reminder" title="Reminders">
      {settings.enabled ? (
        <View className="gap-3">
          <View className={large ? 'items-start gap-3' : 'flex-row items-center justify-between gap-3'}>
            <View className={large ? undefined : 'flex-1'}>
              <Text testID="reminders-summary" className="font-semibold">{everyLabel(settings.everyHours)}</Text>
              <Text className="text-muted-foreground text-sm">{`${timeLabel(settings.start)} to ${timeLabel(settings.end)}`}</Text>
            </View>
            <Button testID="reminders-edit" variant="ghost" size="sm" accessibilityLabel="Edit reminders" onPress={() => onEditing(true)}>
              <Text>Edit</Text>
            </Button>
          </View>
          {permission === 'granted' ? (
            <Text className="text-muted-foreground text-sm">
              {hasGoal ? 'They stop for the day once you reach your goal.' : 'Set a daily goal, and they’ll say how much is left.'}
            </Text>
          ) : (
            <View testID="reminders-blocked" className="items-start gap-3">
              <Text accessibilityLiveRegion="polite" className="text-destructive text-sm">
                {permission === 'category-off'
                  ? 'Reminders can’t be shown, because “Water reminders” is turned off in this phone’s notification settings.'
                  : 'Reminders can’t be shown, because notifications are off for PrTracker on this phone.'}
              </Text>
              <Button testID="reminders-allow" variant="outline" size="sm" onPress={() => ask(ALLOW[permission])}>
                <Text>{permission === 'ask' ? 'Allow notifications' : 'Open phone settings'}</Text>
              </Button>
            </View>
          )}
          {permission === 'granted' && exact === false ? (
            <View testID="reminders-inexact" className="items-start gap-3">
              <Text className="text-muted-foreground text-sm">
                Android may deliver them up to an hour late. Allow exact times to get them on time.
              </Text>
              <Button testID="reminders-exact" variant="outline" size="sm" onPress={() => ask(requestExactTimes)}>
                <Text>Allow exact times</Text>
              </Button>
            </View>
          ) : null}
          {problem ? <Text accessibilityLiveRegion="polite" className="text-destructive text-sm">Something went wrong. Please try again.</Text> : null}
        </View>
      ) : (
        <View className="items-start gap-3">
          <Text className="text-muted-foreground">Get a nudge to drink during the day, on this phone.</Text>
          <Button testID="reminders-set-up" variant="outline" size="sm" onPress={() => onEditing(true)}>
            <Icon name="add" size={18} />
            <Text>Set up reminders</Text>
          </Button>
        </View>
      )}
      <AlertDialog open={editing} onOpenChange={onEditing}>
        <FormDialogContent>
          {editing ? <ReminderForm settings={settings} onSave={onSave} onDone={() => onEditing(false)} /> : null}
        </FormDialogContent>
      </AlertDialog>
    </TodaySection>
  );
}

function ReminderForm({ settings, onSave, onDone }: {
  settings: ReminderSettings; onSave: (settings: ReminderSettings) => Promise<void>; onDone: () => void;
}) {
  const large = useLargeText();
  const text = (minutes: number) => clockText(Math.floor(minutes / 60), minutes % 60, TWELVE_HOUR);
  const [start, setStart] = React.useState(() => text(settings.start));
  const [end, setEnd] = React.useState(() => text(settings.end));
  const [everyHours, setEveryHours] = React.useState(settings.everyHours);
  const [failed, setFailed] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const from = parseClock(start);
  const to = parseClock(end);
  const next = from && to
    ? { enabled: true, start: from.hours * 60 + from.minutes, end: to.hours * 60 + to.minutes, everyHours }
    : null;
  const problem = next && scheduleProblem(next);
  const count = next && !problem ? reminderTimes(next).length : 0;
  // Half-typed times aren't mistakes yet; too many reminders is worth saying at once.
  const error = failed ? 'Couldn’t save your reminders. Please try again.'
    : problem === 'too-many' ? `${reminderTimes(next!).length} reminders a day is too many. ${MAX_PER_DAY} at most.`
      : !submitted ? null
        : !next ? 'Enter both times.'
          : problem === 'order' ? 'The last reminder must be later than the first.' : null;

  async function run(value: ReminderSettings, ask: boolean) {
    if (saving) return;
    setSaving(true);
    try {
      // Saved either way: if the phone says no, the page explains it and offers the settings.
      if (ask) await requestPermission();
      await onSave(value);
      onDone();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  function save() {
    setSubmitted(true);
    if (next && !problem) void run(next, true);
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Reminders</AlertDialogTitle>
        <AlertDialogDescription>Every day, on this phone only.</AlertDialogDescription>
      </AlertDialogHeader>
      <View className="gap-4">
        <TimeField testID="reminders-start" label="From" value={start} onChange={(value) => { setStart(value); setSubmitted(false); }} />
        <TimeField testID="reminders-end" label="Until" value={end} onChange={(value) => { setEnd(value); setSubmitted(false); }} />
        <View className="gap-1.5">
          <Text className="text-muted-foreground text-sm">Hours between reminders</Text>
          <View accessibilityRole="radiogroup" className="flex-row gap-2">
            {EVERY_HOURS.map((hours) => (
              <Pressable key={hours} testID={`reminders-every-${hours}`} accessibilityRole="radio" accessibilityLabel={everyLabel(hours)}
                accessibilityState={{ checked: hours === everyHours }} aria-checked={hours === everyHours} onPress={() => setEveryHours(hours)}
                className={`min-h-11 flex-1 items-center justify-center rounded-lg ${hours === everyHours ? 'bg-accent' : 'bg-foreground/5'}`}>
                <Text className={hours === everyHours ? 'text-accent-foreground font-semibold' : 'text-muted-foreground'}>{hours}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Text testID="reminders-message" accessibilityLiveRegion="polite" className={error ? 'text-destructive text-sm' : 'text-muted-foreground text-sm'}>
          {error ?? (count ? `${count} ${count === 1 ? 'reminder' : 'reminders'} a day` : ' ')}
        </Text>
      </View>
      <AlertDialogFooter>
        <Button testID="reminders-save" onPress={save} disabled={saving}><Text>{settings.enabled ? 'Save' : 'Turn on'}</Text></Button>
        {/* One row, so the form still fits above the keyboard on a small phone. */}
        <View className={large ? 'gap-2' : 'flex-row gap-2'}>
          <View className={large ? undefined : 'flex-1'}><AlertDialogCancel><Text>Cancel</Text></AlertDialogCancel></View>
          {settings.enabled ? (
            <Button testID="reminders-off" variant="ghost" className={large ? undefined : 'flex-1'} disabled={saving} onPress={() => { void run({ ...settings, enabled: false }, false); }}>
              <Text className="text-destructive">Turn off</Text>
            </Button>
          ) : null}
        </View>
      </AlertDialogFooter>
    </>
  );
}
