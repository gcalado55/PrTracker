import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { DayRow, MonthHistory, MonthSection } from '@/components/month-history';
import { Text } from '@/components/ui/text';
import { formatDate, formatMonth, formatMonthBefore, formatWeekday } from '@/features/weight/format';
import type { WeightUnit } from '@/lib/units';

import { type Exercise, type Measure, MEASURES, type RecordedSet } from './exercise-model';
import { changeNumber, changeText, measureParts, measureText } from './progress-text';
import type { SessionEntry, SessionMonth } from './session-months';
import { SetDialog } from './set-dialog';
import { setLabel } from './set-text';

type Props = {
  exercise: Exercise;
  /** Every month, newest first. */
  months: SessionMonth[];
  /** Newest first. */
  years: number[];
  /** The year on screen (null when nothing is recorded). */
  year: number | null;
  onYear: (year: number) => void;
  unit: WeightUnit;
};

/**
 * Every session of an exercise, laid out like Weigh-ins: a month leads with its
 * best result, and a row with its session's. Tapping a session shows its sets,
 * and tapping a set corrects or deletes it.
 */
export function ExerciseHistory({ exercise, months, years, year, onYear, unit }: Props) {
  const [openKey, setOpenKey] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<RecordedSet | null>(null);
  const measure = MEASURES[exercise.kind][0];

  return (
    <>
      {year !== null ? (
        <MonthHistory testID="history" years={years} year={year} onYear={onYear}>
          {months.filter((m) => m.year === year).map((month) => {
            const { best, previous } = month;
            const count = month.entries.length;
            const parts = best === null ? null : measureParts(measure, best, unit);
            return (
              <MonthSection
                key={month.key}
                testID="history"
                id={month.key}
                title={formatMonth(month.start)}
                subtitle={count === 1 ? '1 session' : `${count} sessions`}
                summary={parts && { value: parts.text, label: parts.suffix ? `${parts.suffix} best` : 'best' }}
                comparison={best !== null && previous ? `${changeText(measure, previous.best, best, unit)} vs ${formatMonthBefore(previous.start, month.start)}` : null}
                rows={month.entries.map((entry) => (
                  <SessionRow
                    key={entry.session.key}
                    exercise={exercise}
                    entry={entry}
                    measure={measure}
                    unit={unit}
                    open={openKey === entry.session.key}
                    onToggle={() => setOpenKey((open) => (open === entry.session.key ? null : entry.session.key))}
                    onSet={setEditing}
                  />
                ))}
              />
            );
          })}
        </MonthHistory>
      ) : null}
      <SetDialog exercise={exercise} set={editing} unit={unit} onClose={() => setEditing(null)} />
    </>
  );
}

function SessionRow({ exercise, entry: { session, value, previous }, measure, unit, open, onToggle, onSet }: {
  exercise: Exercise;
  entry: SessionEntry;
  measure: Measure;
  unit: WeightUnit;
  open: boolean;
  onToggle: () => void;
  onSet: (set: RecordedSet) => void;
}) {
  const result = value === null ? 'Warm-up' : measureText(measure, value, unit);
  const count = session.sets.length;
  const label = [formatDate(session.date), result, count === 1 ? '1 set' : `${count} sets`];
  if (value !== null && previous !== null) label.push(`${changeText(measure, previous, value, unit)} since the session before`);
  return (
    <DayRow
      testID="history"
      date={session.date}
      weekday={formatWeekday(session.date)}
      change={value !== null && previous !== null ? changeNumber(measure, previous, value, unit) : null}
      value={result}
      accessibilityLabel={label.join(', ')}
      open={open}
      onToggle={onToggle}>
      <View testID="history-session" className="pb-3">
        <Text className="text-muted-foreground text-sm">{session.name}</Text>
        {session.sets.map((set, i) => {
          const label = setLabel(exercise.kind, set, unit);
          return (
            <Pressable
              key={set.id}
              testID="history-set"
              onPress={() => onSet(set)}
              accessibilityRole="button"
              accessibilityLabel={`Set ${i + 1}, ${label}${set.isWarmup ? ', warm-up' : ''}`}
              accessibilityHint="Opens it to edit or delete"
              className="min-h-11 flex-row items-center gap-3 active:opacity-70">
              <Text className="text-muted-foreground min-w-6 text-sm">{i + 1}</Text>
              <Text className="flex-1 text-sm">{label}</Text>
              {set.isWarmup ? <Text className="text-muted-foreground text-sm">Warm-up</Text> : null}
              <Icon name="next" size={16} color="muted-foreground" />
            </Pressable>
          );
        })}
      </View>
    </DayRow>
  );
}
