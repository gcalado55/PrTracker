import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

import { periodLabel } from './format';
import type { Period } from './water-model';

/** ‹ December 2026 ›: one week, month or year back or forward. */
export function PeriodSwitcher({ period, older, newer, onMove }: { period: Period; older: boolean; newer: boolean; onMove: (by: -1 | 1) => void }) {
  return (
    <View className="flex-row items-center justify-between gap-1">
      <Button testID="water-older" variant="ghost" size="icon" disabled={!older} onPress={() => onMove(-1)} accessibilityLabel={`Previous ${period.kind}`}>
        <Icon name="back" size={18} color={older ? 'foreground' : 'muted-foreground'} />
      </Button>
      <Text testID="water-period" accessibilityLiveRegion="polite" className="shrink text-center font-medium text-sm">{periodLabel(period)}</Text>
      <Button testID="water-newer" variant="ghost" size="icon" disabled={!newer} onPress={() => onMove(1)} accessibilityLabel={`Next ${period.kind}`}>
        <Icon name="next" size={18} color={newer ? 'foreground' : 'muted-foreground'} />
      </Button>
    </View>
  );
}
