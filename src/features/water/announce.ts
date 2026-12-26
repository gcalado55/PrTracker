import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, Platform } from 'react-native';

import { formatVolume, type VolumeUnit } from '@/lib/volume';

/** After a drink is saved: a success tap, and the new total for screen readers. */
export function confirmAdded(newTotalMl: number, unit: VolumeUnit) {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  AccessibilityInfo.announceForAccessibility(`Added. ${formatVolume(newTotalMl, unit)} in total.`);
}
