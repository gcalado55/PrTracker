import { View } from 'react-native';

import { Text } from '@/components/ui/text';

import { Arrows } from './arrows';
import { periodLabel } from './format';
import type { Period } from './water-model';

/** December 2026 ‹ ›: one week, month or year back or forward. */
export function PeriodSwitcher({ period, older, newer, onMove }: { period: Period; older: boolean; newer: boolean; onMove: (by: -1 | 1) => void }) {
  return (
    <View className="min-h-12 flex-row items-center justify-between gap-1">
      <Text testID="water-period" accessibilityLiveRegion="polite" className="shrink font-semibold">{periodLabel(period)}</Text>
      <Arrows testID="water-period" previous={`Previous ${period.kind}`} next={`Next ${period.kind}`} older={older} newer={newer} onMove={onMove} />
    </View>
  );
}
