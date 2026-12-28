import { useWindowDimensions } from 'react-native';

import { STACK_HEADER_SCALE } from '@/components/screen';

/** With large text there's no room for two things side by side, so rows become columns, as the screen header does. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= STACK_HEADER_SCALE;
}

/** Fields and their unit keep a fixed height, so their text stops growing where it still fits. */
export const FIELD_MAX_SCALE = 1.3;
