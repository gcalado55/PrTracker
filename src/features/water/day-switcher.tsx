import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

import { formatDay } from './format';
import { addDays, dayKey } from './water-model';

/** ‹ Today ›: one day back or forward, never past today. */
export function DaySwitcher({ day, now, onDay, testID = 'water-day' }: { day: Date; now: Date; onDay: (day: Date) => void; testID?: string }) {
  const isToday = dayKey(day) >= dayKey(now);
  return (
    <View className="flex-row items-center justify-between">
      <Button testID={`${testID}-previous`} variant="ghost" size="icon" accessibilityLabel="Previous day" onPress={() => onDay(addDays(day, -1))}>
        <Icon name="back" size={18} />
      </Button>
      <Text testID={testID} accessibilityLiveRegion="polite" className="shrink text-center font-semibold">{formatDay(day, now)}</Text>
      <Button testID={`${testID}-next`} variant="ghost" size="icon" accessibilityLabel="Next day" disabled={isToday} onPress={() => onDay(addDays(day, 1))}>
        <Icon name="next" size={18} color={isToday ? 'muted-foreground' : 'foreground'} />
      </Button>
    </View>
  );
}
