import { Platform } from 'react-native';

/** Local web preview only. Never enabled in production or on native devices. */
export const LOCAL_PREVIEW = __DEV__ && Platform.OS === 'web' && process.env.EXPO_PUBLIC_LOCAL_PREVIEW === '1';

export const PREVIEW_USER_ID = '00000000-0000-4000-8000-000000000001';
