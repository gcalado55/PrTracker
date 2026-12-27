import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

import type { ReadStatus } from './use-read';

/** What to show while a read has no rows to give: loading, or a failure with a way to try again. */
export function ReadMessage({ status, retry, failed }: ReadStatus & { failed: string }) {
  if (status === 'ready') return null;
  if (status === 'loading') return <Text accessibilityLiveRegion="polite" className="text-muted-foreground">Loading…</Text>;
  return (
    <View className="gap-3">
      <Text accessibilityLiveRegion="polite" className="text-destructive">{failed}</Text>
      <Button testID="read-retry" variant="secondary" className="self-start" onPress={retry}>
        <Text>Try again</Text>
      </Button>
    </View>
  );
}
