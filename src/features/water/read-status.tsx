import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

import type { Read } from './use-water';

/** Shown in place of numbers that couldn't be read, so a failure never looks like 0. */
export function WaterReadError({ reads, onRetry }: { reads: Read[]; onRetry?: () => void }) {
  const failed = reads.filter((read) => read.error);
  if (!failed.length) return null;
  return (
    <View testID="water-read-error" className="items-start gap-2">
      <Text accessibilityLiveRegion="polite" className="text-destructive text-sm">Your water data couldn’t be read.</Text>
      <Button variant="outline" size="sm" onPress={() => { onRetry?.(); failed.forEach((read) => read.retry()); }}>
        <Text>Try again</Text>
      </Button>
    </View>
  );
}
