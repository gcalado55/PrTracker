import * as React from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { DayRow, MonthHistory, MonthSection } from '@/components/month-history';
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
import { Text } from '@/components/ui/text';
import { formatWeight, formatWeightDifference, formatWeightValue, type WeightUnit } from '@/lib/units';

import { formatDate, formatMonth, formatMonthBefore, formatTime, formatWeekday } from './format';
import type { WeighIn } from './use-weigh-ins';
import type { MonthEntry, WeighInMonth } from './weigh-in-months';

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

  async function confirmDelete() {
    if (!pending) return;
    await onDelete(pending.id);
    setPending(null);
    setOpenId(null);
  }

  return (
    <>
      <MonthHistory testID="weigh-in" years={years} year={year} onYear={onYear}>
        {months
          .filter((m) => m.year === year)
          .map((month) => (
            <WeighInMonthSection
              key={month.key}
              month={month}
              unit={unit}
              openId={openId}
              onToggle={(id) => setOpenId((open) => (open === id ? null : id))}
              onDelete={setPending}
            />
          ))}
      </MonthHistory>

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
    </>
  );
}

/** A month: its average and how it compares, then its weigh-ins. */
function WeighInMonthSection({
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
  const count = month.entries.length;
  return (
    <MonthSection
      testID="weigh-in"
      id={month.key}
      title={formatMonth(month.start)}
      subtitle={count === 1 ? '1 weigh-in' : `${count} weigh-ins`}
      summary={{ value: formatWeightValue(month.avgKg, unit), label: `${unit} average` }}
      comparison={
        month.previous
          ? `${formatWeightDifference(month.avgKg, month.previous.avgKg, unit)} ${unit} vs ${formatMonthBefore(month.previous.start, month.start)}`
          : null
      }
      rows={month.entries.map((entry) => (
        <WeighInRow
          key={entry.weighIn.id}
          entry={entry}
          unit={unit}
          open={openId === entry.weighIn.id}
          onToggle={() => onToggle(entry.weighIn.id)}
          onDelete={() => onDelete(entry.weighIn)}
        />
      ))}
    />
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
    <DayRow
      testID="weigh-in"
      date={measuredAt}
      weekday={formatWeekday(measuredAt)}
      change={change}
      value={formatWeight(weightKg, unit)}
      accessibilityLabel={`${formatDate(measuredAt)}, ${formatWeight(weightKg, unit)}`}
      open={open}
      onToggle={onToggle}>
      <View className="flex-row items-center justify-between gap-3 pb-3">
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
      </View>
    </DayRow>
  );
}
