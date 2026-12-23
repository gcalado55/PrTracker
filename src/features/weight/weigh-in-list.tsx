import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { formatWeight, type WeightUnit } from '@/lib/units';

import { formatDate, formatTime } from './format';
import type { WeighIn } from './use-weigh-ins';

/** How many rows the history shows. */
const SHOWN = 30;

type Props = {
  weighIns: WeighIn[];
  unit: WeightUnit;
  onDelete: (id: string) => Promise<void>;
};

/** Progress → History: recent weigh-ins, newest first, each deletable (with confirmation). */
export function WeighInList({ weighIns, unit, onDelete }: Props) {
  const [pending, setPending] = React.useState<WeighIn | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  if (!weighIns.length) return null;
  const shown = weighIns.slice(0, SHOWN);
  // Neighbouring entries are chronological, in the phone's local time zone.
  const rows = shown.map((w, i) => {
    const date = formatDate(w.measuredAt);
    const neighbours = [weighIns[i - 1], weighIns[i + 1]].filter(
      (other) => other && other.measuredAt.toDateString() === w.measuredAt.toDateString()
    );
    const sameMinute = neighbours.some((other) => formatTime(other.measuredAt) === formatTime(w.measuredAt));
    const time = neighbours.length ? formatTime(w.measuredAt, sameMinute) : null;
    const weight = formatWeight(w.weightKg, unit);
    return { w, date, time, weight, description: [weight, date, time].filter(Boolean).join(' · ') };
  });

  async function confirmDelete() {
    if (!pending || deleting) return;
    setDeleting(true);
    setFailed(false);
    try {
      await onDelete(pending.id);
      setPending(null);
    } catch {
      setFailed(true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <View testID="weigh-in-list" className="gap-2 pt-2">
      <View className="gap-1">
        <Text className="text-xl font-semibold">History</Text>
        {weighIns.length > SHOWN ? (
          <Text className="text-muted-foreground text-sm">Latest {SHOWN} weigh-ins</Text>
        ) : null}
      </View>
      <View>
        {rows.map(({ w, date, time, weight, description }, i) => (
          <View key={w.id}>
            {i > 0 ? <Separator /> : null}
            <View testID="weigh-in-row" className="flex-row items-center gap-3 py-2">
              <View className="flex-1">
                <Text className="text-sm font-medium">{date}</Text>
                {time ? <Text className="text-muted-foreground text-sm tabular-nums">{time}</Text> : null}
              </View>
              <Text className="font-semibold tabular-nums">{weight}</Text>
              <Pressable
                testID="weigh-in-delete"
                onPress={() => {
                  setFailed(false);
                  setPending(w);
                }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Delete weigh-in, ${description}`}
                className="h-8 w-8 items-center justify-center rounded-md active:bg-muted">
                <Icon name="delete" size={18} color="muted-foreground" />
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      <AlertDialog open={!!pending} onOpenChange={(open) => !open && !deleting && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this weigh-in?</AlertDialogTitle>
            <AlertDialogDescription>
              {rows.find(({ w }) => w.id === pending?.id)?.description}
            </AlertDialogDescription>
            {failed ? <Text accessibilityRole="alert" className="text-destructive text-sm">Couldn’t delete this weigh-in. Try again.</Text> : null}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <Button testID="confirm-delete-weigh-in" variant="destructive" disabled={deleting} onPress={confirmDelete}>
              <Text>{deleting ? 'Deleting…' : failed ? 'Try again' : 'Delete'}</Text>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </View>
  );
}
