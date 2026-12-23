import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Glass } from './glass';
import type { GlassTargetRef } from './glass-backdrop';

/** Keep the glyph above the glass compositor on web and native. */
export function GlassBackButton({ onPress, blurTarget }: { onPress: () => void; blurTarget: GlassTargetRef }) {
  return (
    <Pressable
      testID="screen-back"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Back"
      className="self-start"
      style={styles.button}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Glass radius={22} blurTarget={blurTarget} style={styles.surface} />
      </View>
      <View pointerEvents="none" style={styles.glyph}>
        <Icon name="back" size={20} weight="bold" color="foreground" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  surface: { width: '100%', height: '100%' },
  glyph: { zIndex: 1, alignItems: 'center', justifyContent: 'center' },
});
