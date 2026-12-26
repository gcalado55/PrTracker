import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { useRubberCardMotion } from '@/components/rubber-card-motion';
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
import { formatWeight, formatWeightDifference, formatWeightValue, type WeightUnit } from '@/lib/units';
import { cn } from '@/lib/utils';

import { formatDate, formatMonth, formatMonthShort, formatTime, formatWeekday } from './format';
import type { WeighIn } from './use-weigh-ins';
import type { MonthEntry, WeighInMonth } from './weigh-in-months';

/** Weigh-ins a month shows before "Show all". */
const PREVIEW = 5;

type Props = {
  /** Every month, newest first. */
  months: WeighInMonth[];
  /** Newest first. */
  years: number[];
  /** The year on screen (null when there are no weigh-ins). */
  year: number | null;
  onYear: (year: number) => void;
  isLoading: boolean;
  unit: WeightUnit;
  onDelete: (id: string) => Promise<void>;
};

/**
 * The Weigh-ins screen: one year at a time, month by month, straight on the
 * background. Tapping a weigh-in opens its time, what its change is measured
 * from, and Delete (with confirmation).
 */
export function WeighInList({ months, years, year, onYear, isLoading, unit, onDelete }: Props) {
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<WeighIn | null>(null);

  if (year === null) {
    return isLoading ? null : (
      <Text testID="weigh-in-list-empty" className="text-muted-foreground">
        No weigh-ins yet. Log one on the Progress tab.
      </Text>
    );
  }
  const earlier = years[years.indexOf(year) + 1];

  async function confirmDelete() {
    if (!pending) return;
    await onDelete(pending.id);
    setPending(null);
    setOpenId(null);
  }

  return (
    <View testID="weigh-in-list" className="gap-6">
      {years.length > 1 ? (
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {years.map((y) => (
            <Pressable
              key={y}
              testID={`weigh-in-year-${y}`}
              onPress={() => onYear(y)}
              accessibilityRole="radio"
              accessibilityState={{ checked: y === year }}
              hitSlop={4}
              className={cn(
                'min-h-10 items-center justify-center rounded-lg px-4',
                y === year ? 'bg-accent' : 'bg-foreground/5 active:bg-muted'
              )}>
              <Text className={cn('text-sm', y === year ? 'text-accent-foreground font-semibold' : 'text-muted-foreground')}>
                {y}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {months
        .filter((m) => m.year === year)
        .map((month) => (
          <MonthSection
            key={month.key}
            month={month}
            unit={unit}
            openId={openId}
            onToggle={(id) => setOpenId((open) => (open === id ? null : id))}
            onDelete={setPending}
          />
        ))}

      {earlier !== undefined ? (
        <Button testID="weigh-in-earlier" variant="outline" onPress={() => onYear(earlier)}>
          <Text>See {earlier}</Text>
        </Button>
      ) : null}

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
    </View>
  );
}

/** A month: its average and how it compares, then its latest weigh-ins. */
function MonthSection({
  month,
  unit,
  openId,
  onToggle,
  onDelete,
}: {
  month: WeighInMonth;
  unit: WeightUnit;
  openId: string | null;
  onToggle: (id: string) => void;
  onDelete: (weighIn: WeighIn) => void;
}) {
  const motion = useRubberCardMotion();
  const [all, setAll] = React.useState(false);
  const count = month.entries.length;
  // One hidden row isn't worth a button.
  const canExpand = count > PREVIEW + 1;
  const shown = canExpand && !all ? month.entries.slice(0, PREVIEW) : month.entries;

  return (
    <Animated.View testID={`weigh-in-month-${month.key}`} onLayout={motion.onLayout} style={motion.style}>
      <View className="flex-row items-end justify-between gap-3 pb-2">
        <View className="shrink">
          <Text role="heading" aria-level={3} className="text-base font-semibold">
            {formatMonth(month.start)}
          </Text>
          <Text className="text-muted-foreground text-sm">{count === 1 ? '1 weigh-in' : `${count} weigh-ins`}</Text>
        </View>
        <View className="items-end">
          <View className="flex-row items-baseline gap-1.5">
            <Text className="text-2xl font-bold">{formatWeightValue(month.avgKg, unit)}</Text>
            <Text className="text-muted-foreground text-sm">{unit} average</Text>
          </View>
          {month.previous ? (
            <Text className="text-muted-foreground text-sm">
              {formatWeightDifference(month.avgKg, month.previous.avgKg, unit)} {unit} vs {formatMonthShort(month.previous.start)}
            </Text>
          ) : null}
        </View>
      </View>

      {shown.map((entry) => (
        <WeighInRow
          key={entry.weighIn.id}
          entry={entry}
          unit={unit}
          open={openId === entry.weighIn.id}
          onToggle={() => onToggle(entry.weighIn.id)}
          onDelete={() => onDelete(entry.weighIn)}
        />
      ))}

      {canExpand ? (
        <>
          <Separator />
          <Pressable
            testID={`weigh-in-more-${month.key}`}
            onPress={() => setAll((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded: all }}
            className="min-h-12 justify-center active:opacity-70">
            <Text className="text-muted-foreground text-sm font-medium">{all ? 'Show fewer' : `Show all ${count}`}</Text>
          </Pressable>
        </>
      ) : null}
    </Animated.View>
  );
}

function WeighInRow({
  entry: { weighIn, previous },
  unit,
  open,
  onToggle,
  onDelete,
}: {
  entry: MonthEntry;
  unit: WeightUnit;
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { measuredAt, weightKg } = weighIn;
  const change = previous ? formatWeightDifference(weightKg, previous.weightKg, unit) : null;
  return (
    <View>
      <Separator />
      <Pressable
        testID="weigh-in-row"
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${formatDate(measuredAt)}, ${formatWeight(weightKg, unit)}`}
        className="min-h-12 flex-row items-center gap-3 active:opacity-70">
        {/* Day first in every language, so the numbers line up. */}
        <Text className="min-w-6 font-semibold">{measuredAt.getDate()}</Text>
        <Text className="text-muted-foreground flex-1 text-sm">{formatWeekday(measuredAt)}</Text>
        {change !== null ? (
          <Text className="text-muted-foreground text-sm">{change}</Text>
        ) : null}
        <Text className="min-w-20 text-right font-semibold">{formatWeight(weightKg, unit)}</Text>
      </Pressable>
      {open ? (
        <Animated.View entering={FadeIn.duration(180)} className="flex-row items-center justify-between gap-3 pb-3">
          <View className="shrink">
            <Text className="text-sm">Weighed at {formatTime(measuredAt)}</Text>
            <Text className="text-muted-foreground text-sm">
              {previous
                ? `${change} ${unit} since ${formatDate(previous.measuredAt)}`
                : 'Your first weigh-in'}
            </Text>
          </View>
          <Button
            testID="weigh-in-delete"
            variant="destructive-outline"
            size="sm"
            onPress={onDelete}
            accessibilityLabel={`Delete weigh-in from ${formatDate(measuredAt)}`}>
            <Icon name="delete" size={18} color="destructive" />
            <Text>Delete</Text>
          </Button>
        </Animated.View>
      ) : null}
    </View>
  );
}
