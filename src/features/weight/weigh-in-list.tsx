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
import { CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { formatWeight, type WeightUnit } from '@/lib/units';

import { formatDate } from './format';
import type { WeighIn } from './use-weigh-ins';

/** Rows shown at first, and added by each "Show more". */
const PAGE = 50;

type Props = {
  /** Newest first. */
  weighIns: WeighIn[];
  isLoading: boolean;
  unit: WeightUnit;
  onDelete: (id: string) => Promise<void>;
};

/** The Weigh-ins screen: every weigh-in, newest first, each deletable (with confirmation). */
export function WeighInList({ weighIns, isLoading, unit, onDelete }: Props) {
  const [pending, setPending] = React.useState<WeighIn | null>(null);
  const [count, setCount] = React.useState(PAGE);

  if (!weighIns.length) {
    return isLoading ? null : (
      <GlassCard testID="weigh-in-list-empty">
        <CardContent>
          <Text className="text-muted-foreground">No weigh-ins yet. Log one on the Progress tab.</Text>
        </CardContent>
      </GlassCard>
    );
  }
  const shown = weighIns.slice(0, count);
  const left = weighIns.length - shown.length;

  async function confirmDelete() {
    if (!pending) return;
    await onDelete(pending.id);
    setPending(null);
  }

  return (
    <GlassCard testID="weigh-in-list">
      <CardHeader>
        <CardDescription>
          {weighIns.length === 1 ? '1 weigh-in' : `${weighIns.length} weigh-ins`}
        </CardDescription>
      </CardHeader>
      <CardContent className="gap-0 px-3">
        {shown.map((w, i) => (
          <View key={w.id}>
            {i > 0 ? <Separator /> : null}
            <View testID="weigh-in-row" className="flex-row items-center gap-3 py-2 pl-3">
              <Text className="text-muted-foreground flex-1 text-sm">{formatDate(w.measuredAt)}</Text>
              <Text className="font-semibold">{formatWeight(w.weightKg, unit)}</Text>
              <Pressable
                testID="weigh-in-delete"
                onPress={() => setPending(w)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Delete weigh-in from ${formatDate(w.measuredAt)}`}
                className="h-10 w-10 items-center justify-center rounded-lg active:bg-destructive/15">
                <Icon name="delete" size={18} color="destructive" />
              </Pressable>
            </View>
          </View>
        ))}
        {left > 0 ? (
          <Button testID="weigh-in-more" variant="ghost" className="mt-2" onPress={() => setCount((c) => c + PAGE)}>
            <Text>Show {Math.min(left, PAGE)} more</Text>
          </Button>
        ) : null}
      </CardContent>

      <AlertDialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this weigh-in?</AlertDialogTitle>
            <AlertDialogDescription>
              {pending ? `${formatWeight(pending.weightKg, unit)} · ${formatDate(pending.measuredAt)}` : ''}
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
