import { router } from 'expo-router';
import * as React from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { prepareBackdrop } from '@/components/topo/topo-wave';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TodaySection } from '@/features/today/today-section';
import { formatVolume, formatVolumeValue, QUICK_AMOUNTS, toMl, volumeLabel } from '@/lib/volume';

import { confirmAdded } from './announce';
import { SAVE_FAILED } from './quick-add';
import { WaterReadError } from './read-status';
import { useNow, useWaterActions, useWaterEntries, useWaterGoals } from './use-water';
import { useLargeText } from '@/components/use-large-text';
import { useVolumeUnit } from './use-volume-unit';
import { addDays, dayKey, fillOf, goalOn, goalReached, startOfDay, sumMl } from './water-model';

/**
 * Today → Water: the current day's total and one quick amount. Always about
 * the current date, whichever day is picked above it. It reads its own data,
 * so a problem with workouts doesn't touch it, nor the other way round.
 */
export function WaterCard() {
  const now = useNow();
  const { unit, read: unitRead } = useVolumeUnit();
  const large = useLargeText();
  const today = startOfDay(now);
  const read = useWaterEntries(today, addDays(today, 1));
  const goalRead = useWaterGoals();
  const { add, totalToday } = useWaterActions();
  const [error, setError] = React.useState(false);

  const total = read.ready && unitRead.ready ? sumMl(read.entries) : null;
  const goal = goalRead.ready && unitRead.ready ? goalOn(goalRead.goals, dayKey(today)) : null;
  const fill = total === null ? null : fillOf(total, goal);
  const reached = total !== null && goal !== null && goalReached(total, goal);
  const quick = toMl(QUICK_AMOUNTS[unit][0], unit);
  const summary = total === null ? 'Water'
    : `Water: ${formatVolume(total, unit)}${goal === null ? '' : ` of ${formatVolume(goal, unit)}${reached ? ', goal reached' : ''}`}`;

  async function addQuick() {
    try {
      await add(quick);
      setError(false);
      void confirmAdded(totalToday, unit);
    } catch {
      setError(true);
    }
  }

  return (
    <TodaySection icon="water" title="Water">
      <WaterReadError reads={[read, goalRead, unitRead]} onRetry={() => setError(false)} />
      {/* Side by side, not one inside the other: screen readers couldn't reach a button inside a button. */}
      <View testID="water-card" className={large ? 'gap-3' : 'flex-row items-center gap-3'}>
        <Pressable
          testID="water-card-open"
          accessibilityRole="button"
          accessibilityLabel={`${summary}. Open Water`}
          onPressIn={() => prepareBackdrop('water')}
          onPress={() => router.navigate('/water')}
          className={`min-h-12 justify-center gap-2 active:opacity-70 ${large ? '' : 'flex-1'}`}>
          <View className="flex-row flex-wrap items-baseline gap-x-1.5">
            <Text testID="water-card-total" className="text-2xl font-bold">{total === null ? '–' : formatVolumeValue(total, unit)}</Text>
            <Text className="text-muted-foreground text-sm">{!unitRead.ready ? '' : goal === null ? volumeLabel(unit) : `of ${formatVolume(goal, unit)}`}</Text>
            {reached ? <Icon name="done" size={16} weight="bold" color="primary-text" /> : null}
          </View>
          {fill === null ? null : (
            <View className="bg-foreground/10 h-2 overflow-hidden" style={{ borderRadius: 4 }}>
              <View testID="water-card-bar" className="bg-primary-text h-full" style={{ width: `${fill * 100}%`, borderRadius: 4 }} />
            </View>
          )}
        </Pressable>
        {unitRead.ready ? (
          <Button testID="water-card-add" variant="secondary" accessibilityLabel={`Add ${formatVolume(quick, unit)} of water`} onPress={() => { void addQuick(); }}>
            <Icon name="add" size={18} />
            <Text>{formatVolume(quick, unit)}</Text>
          </Button>
        ) : null}
      </View>
      {/* The total above is part of a button, which browsers don't read out when it changes. */}
      {Platform.OS === 'web' ? <Text accessibilityLiveRegion="polite" className="sr-only">{summary}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite" className="text-destructive text-sm">{SAVE_FAILED}</Text> : null}
    </TodaySection>
  );
}
