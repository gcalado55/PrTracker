import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from './database.types';
import { LOCAL_PREVIEW } from './preview';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if ((!url || !publishableKey) && !LOCAL_PREVIEW) {
  throw new Error(
    'Supabase is not configured. Copy .env.example to .env.local and fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
  );
}

/**
 * The one Supabase client. The session is kept in AsyncStorage (localStorage
 * on web), so people stay signed in between launches, including offline.
 */
export const supabase = createClient<Database>(LOCAL_PREVIEW ? 'http://127.0.0.1:54321' : url!, LOCAL_PREVIEW ? 'local-preview' : publishableKey!, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: !LOCAL_PREVIEW,
    persistSession: !LOCAL_PREVIEW,
    detectSessionInUrl: false,
  },
});

/**
 * Refresh the session only while the app is in the foreground (Supabase's
 * advice for React Native): timers don't run reliably in the background.
 */
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
