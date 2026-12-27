import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { distanceUnitFor } from '@/lib/distance';
import type { DurationText } from '@/lib/duration';
import type { WeightUnit } from '@/lib/units';

import { type ExerciseKind, FIELDS, type SetErrors, setErrors, type SetField, type SetValues } from './exercise-model';
import { fieldMessage, fromText, type SetText, toText } from './set-text';

/**
 * The state behind a set's fields. `start` fills them once; `read` returns the
 * values to save, or null after marking what needs fixing.
 */
export function useSetFields(kind: ExerciseKind, unit: WeightUnit, start: SetValues) {
  const [text, setText] = React.useState<SetText>(() => toText(start, unit));
  const [isWarmup, setWarmup] = React.useState(start.isWarmup);
  /** Errors show after the first try to save, then follow what's typed. */
  const [tried, setTried] = React.useState(false);
  const values = fromText(kind, text, isWarmup, unit, start);
  const errors = setErrors(kind, values);

  function read(): SetValues | null {
    const valid = Object.keys(errors).length === 0;
    setTried(!valid);
    return valid ? values : null;
  }

  return { text, setText, isWarmup, setWarmup, errors: tried ? errors : NO_ERRORS, read };
}
const NO_ERRORS: SetErrors = {};

type Props = {
  kind: ExerciseKind;
  unit: WeightUnit;
  /** Weight is entered for one dumbbell. */
  isDumbbell: boolean;
  fields: ReturnType<typeof useSetFields>;
  /** Something changed: drop messages about the last save. */
  onEdit?: () => void;
  /** Starts every testID, so the form and the dialog can be told apart. */
  testID: string;
};

/** The fields of one exercise type, with the warm-up switch. */
export function SetFields({ kind, unit, isDumbbell, fields, onEdit, testID }: Props) {
  const { text, setText, errors } = fields;
  const change = (part: Partial<SetText>) => {
    setText({ ...text, ...part });
    onEdit?.();
  };
  const shown = FIELDS[kind];
  const messages = shown.flatMap(({ field }) => {
    const problem = errors[field];
    return problem ? [{ field, message: fieldMessage(field, problem, kind, unit) }] : [];
  });

  function input(field: SetField, required: boolean) {
    switch (field) {
      case 'weightKg':
        return (
          <NumberField testID={`${testID}-weight`} label={kind === 'bodyweight' ? 'Added weight' : 'Weight'} suffix={unit} decimal
            optional={!required} invalid={!!errors[field]} value={text.weightKg} onChange={(weightKg) => change({ weightKg })} />
        );
      case 'reps':
        return <NumberField testID={`${testID}-reps`} label="Reps" invalid={!!errors[field]} value={text.reps} onChange={(reps) => change({ reps })} />;
      case 'distanceM':
        return (
          <NumberField testID={`${testID}-distance`} label="Distance" suffix={distanceUnitFor(unit)} decimal
            invalid={!!errors[field]} value={text.distanceM} onChange={(distanceM) => change({ distanceM })} />
        );
      case 'durationSeconds':
        return (
          <DurationField testID={`${testID}-time`} optional={!required} invalid={!!errors[field]}
            value={text.durationSeconds} onChange={(durationSeconds) => change({ durationSeconds })} />
        );
    }
  }

  return (
    <View className="gap-3">
      <View className={kind === 'distance' ? 'gap-3' : 'flex-row gap-3'}>
        {/* flex-1 only side by side: stacked, it would collapse the height inside a dialog. */}
        {shown.map(({ field, required }) => <View key={field} className={kind === 'distance' ? undefined : 'flex-1'}>{input(field, required)}</View>)}
      </View>
      {messages.map(({ field, message }) => (
        <Text key={field} testID={`${testID}-error-${field}`} accessibilityLiveRegion="polite" className="text-destructive text-sm">{message}</Text>
      ))}
      {isDumbbell && shown.some(({ field }) => field === 'weightKg') ? (
        <Text testID={`${testID}-dumbbell-hint`} className="text-muted-foreground text-sm">Enter the weight of one dumbbell.</Text>
      ) : null}
      <Pressable
        testID={`${testID}-warmup`}
        onPress={() => {
          fields.setWarmup(!fields.isWarmup);
          onEdit?.();
        }}
        accessibilityRole="switch"
        accessibilityLabel="Warm-up set"
        accessibilityState={{ checked: fields.isWarmup }}
        aria-checked={fields.isWarmup}
        className="min-h-11 flex-row items-center justify-between gap-3">
        <Text className="text-sm font-medium">Warm-up set</Text>
        <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
          <Switch checked={fields.isWarmup} onCheckedChange={fields.setWarmup} tabIndex={-1} />
        </View>
      </Pressable>
    </View>
  );
}

function NumberField({ label, suffix, decimal = false, optional = false, invalid, value, onChange, testID }: {
  label: string;
  suffix?: string;
  decimal?: boolean;
  optional?: boolean;
  invalid: boolean;
  value: string;
  onChange: (text: string) => void;
  testID: string;
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium">{label}</Text>
      <View className="flex-row">
        <NumberInput testID={testID} suffix={suffix} decimal={decimal} invalid={invalid} value={value} onChange={onChange}
          placeholder={optional ? 'Optional' : undefined}
          accessibilityLabel={[label, suffix && `in ${suffix}`, optional && '(optional)'].filter(Boolean).join(' ')} />
      </View>
    </View>
  );
}

const PARTS: { part: keyof DurationText; suffix: string; label: string }[] = [
  { part: 'hours', suffix: 'h', label: 'Hours' },
  { part: 'minutes', suffix: 'min', label: 'Minutes' },
  { part: 'seconds', suffix: 's', label: 'Seconds' },
];

function DurationField({ optional, invalid, value, onChange, testID }: {
  optional: boolean;
  invalid: boolean;
  value: DurationText;
  onChange: (value: DurationText) => void;
  testID: string;
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium">{optional ? 'Time (optional)' : 'Time'}</Text>
      <View className="flex-row gap-2">
        {PARTS.map(({ part, suffix, label }) => (
          <NumberInput key={part} testID={`${testID}-${part}`} suffix={suffix} invalid={invalid} value={value[part]}
            onChange={(text) => onChange({ ...value, [part]: text })} accessibilityLabel={label} />
        ))}
      </View>
    </View>
  );
}

function NumberInput({ suffix, decimal = false, invalid, value, onChange, placeholder, accessibilityLabel, testID }: {
  suffix?: string;
  decimal?: boolean;
  invalid: boolean;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  accessibilityLabel: string;
  testID: string;
}) {
  return (
    <View className="flex-1 flex-row items-center">
      <Input
        testID={testID}
        className="h-12 pr-10 text-lg font-semibold sm:h-12"
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
        selectTextOnFocus
        aria-invalid={invalid}
        accessibilityLabel={accessibilityLabel}
      />
      {suffix ? <Text aria-hidden pointerEvents="none" className="text-muted-foreground absolute right-3 text-sm font-medium">{suffix}</Text> : null}
    </View>
  );
}
