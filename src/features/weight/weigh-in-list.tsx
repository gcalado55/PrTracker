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
import { GlassCard } from '@/components/glass/glass-card';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { formatWeight, type WeightUnit } from '@/lib/units';

import { formatWhen } from './format';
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

  if (!weighIns.length) return null;
  const shown = weighIns.slice(0, SHOWN);

  async function confirmDelete() {
    if (!pending) return;
    await onDelete(pending.id);
    setPending(null);
  }

  return (
    <GlassCard testID="weigh-in-list" className="gap-3">
      <CardHeader>
        <CardTitle>History</CardTitle>
        {weighIns.length > SHOWN ? <CardDescription>Your latest {SHOWN} weigh-ins.</CardDescription> : null}
      </CardHeader>
      <CardContent className="gap-0 px-3">
        {shown.map((w, i) => (
          <View key={w.id}>
            {i > 0 ? <Separator /> : null}
            <View testID="weigh-in-row" className="flex-row items-center gap-3 py-2 pl-3">
              <Text className="text-muted-foreground flex-1 text-sm">{formatWhen(w.measuredAt)}</Text>
              <Text className="font-semibold">{formatWeight(w.weightKg, unit)}</Text>
              <Pressable
                testID="weigh-in-delete"
                onPress={() => setPending(w)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Delete weigh-in from ${formatWhen(w.measuredAt)}`}
                className="h-8 w-8 items-center justify-center rounded-md active:bg-muted">
                <Icon name="delete" size={18} color="muted-foreground" />
              </Pressable>
            </View>
          </View>
        ))}
      </CardContent>

      <AlertDialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this weigh-in?</AlertDialogTitle>
            <AlertDialogDescription>
              {pending ? `${formatWeight(pending.weightKg, unit)} · ${formatWhen(pending.measuredAt)}` : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <Button testID="confirm-delete-weigh-in" variant="destructive" onPress={confirmDelete}>
              <Text>Delete</Text>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </GlassCard>
  );
}
