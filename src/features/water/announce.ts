import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, Platform } from 'react-native';

import { formatVolume, type VolumeUnit } from '@/lib/volume';

/**
 * After a drink is saved: a success tap, and the new total for screen readers.
 * On web the totals on screen are live regions, which do the speaking.
 */
export async function confirmAdded(readTotal: () => Promise<number>, unit: VolumeUnit): Promise<void> {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  try {
    AccessibilityInfo.announceForAccessibility(`Added. ${formatVolume(await readTotal(), unit)} in total.`);
  } catch {
    // The drink is saved; only its total couldn't be read.
    AccessibilityInfo.announceForAccessibility('Added.');
  }
}
