import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, Platform } from 'react-native';

import { formatVolume, type VolumeUnit } from '@/lib/volume';

/**
 * After a drink is saved or undone: a tap, and the new total for screen readers.
 * On web the totals on screen are live regions, which do the speaking.
 * Without `readTotal` (an earlier day) it only says what happened.
 */
async function confirm(what: 'Added' | 'Removed', readTotal: (() => Promise<number>) | null, unit: VolumeUnit): Promise<void> {
  if (Platform.OS === 'web') return;
  if (what === 'Added') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else Haptics.selectionAsync();
  try {
    AccessibilityInfo.announceForAccessibility(readTotal ? `${what}. ${formatVolume(await readTotal(), unit)} in total.` : `${what}.`);
  } catch {
    // The change is saved; only the total couldn't be read.
    AccessibilityInfo.announceForAccessibility(`${what}.`);
  }
}

export const confirmAdded = (readTotal: (() => Promise<number>) | null, unit: VolumeUnit) => confirm('Added', readTotal, unit);
export const confirmRemoved = (readTotal: (() => Promise<number>) | null, unit: VolumeUnit) => confirm('Removed', readTotal, unit);
