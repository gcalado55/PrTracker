import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';

const ARROW = 18;

/** ‹ ›, ending at the page's right margin. */
export function Arrows({ testID, previous, next, older = true, newer, onMove }: {
  testID: string; previous: string; next: string; older?: boolean; newer: boolean; onMove: (by: -1 | 1) => void;
}) {
  return (
    // The icon sits in the middle of its 48 px button: pull the empty part past the margin.
    <View className="flex-row" style={{ marginRight: -(48 - ARROW) / 2 }}>
      <Button testID={`${testID}-older`} variant="ghost" size="icon" className="h-12 w-12" disabled={!older} accessibilityLabel={previous} onPress={() => onMove(-1)}>
        <Icon name="back" size={ARROW} color={older ? 'foreground' : 'muted-foreground'} />
      </Button>
      <Button testID={`${testID}-newer`} variant="ghost" size="icon" className="h-12 w-12" disabled={!newer} accessibilityLabel={next} onPress={() => onMove(1)}>
        <Icon name="next" size={ARROW} color={newer ? 'foreground' : 'muted-foreground'} />
      </Button>
    </View>
  );
}
