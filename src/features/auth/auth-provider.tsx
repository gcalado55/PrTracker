import type { AuthError, Session } from '@supabase/supabase-js';
import * as React from 'react';

import { powersync } from '@/db/database';
import { forgetReminderSettings } from '@/features/water/reminder-store';
import { applyReminders } from '@/features/water/reminders';
import { supabase } from '@/lib/supabase';
import { LOCAL_PREVIEW, PREVIEW_USER_ID } from '@/lib/preview';

/**
 * Sign-in for PrTracker.
 *
 * - First launch: we create an anonymous account, so there's nothing to fill in.
 *   This is the only moment the app needs signal.
 * - Later launches: the saved session is used, online or offline.
 * - Linking Apple / Google / email to the anonymous account comes later; the
 *   user id (and all data) stays the same when they link.
 */
type AuthState =
  | { status: 'loading' }
  | { status: 'signed-in'; session: Session }
  | { status: 'error'; problem: StartupProblem };

/** Why we couldn't create the first session. */
export type StartupProblem = 'offline' | 'anonymous-disabled' | 'unknown';

type AuthContextValue = AuthState & {
  /** Try to get a session again (e.g. after the user reconnects). */
  retry: () => Promise<void>;
  /** Delete the account and all its data on the server, then start fresh. */
  deleteAccount: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

function classify(error: AuthError | Error | null): StartupProblem {
  if (!error) return 'unknown';
  if ('code' in error && error.code === 'anonymous_provider_disabled') return 'anonymous-disabled';
  // supabase-js reports failed fetches as AuthRetryableFetchError (status 0).
  if (error.name === 'AuthRetryableFetchError' || /network|fetch/i.test(error.message)) return 'offline';
  return 'unknown';
}

/** Use the saved session, or create an anonymous account on first launch. */
async function getOrCreateSession(): Promise<{ session: Session } | { problem: StartupProblem }> {
  if (LOCAL_PREVIEW) {
    return {
      session: {
        access_token: 'local-preview',
        refresh_token: 'local-preview',
        token_type: 'bearer',
        expires_in: 3600,
        user: {
          id: PREVIEW_USER_ID,
          aud: 'authenticated',
          app_metadata: {},
          user_metadata: {},
          created_at: '2026-01-01T00:00:00Z',
          is_anonymous: true,
        },
      },
    };
  }
  const { data } = await supabase.auth.getSession();
  if (data.session) return { session: data.session };

  const { data: created, error } = await supabase.auth.signInAnonymously();
  if (error || !created.session) return { problem: classify(error) };
  return { session: created.session };
}

function toAuthState(result: Awaited<ReturnType<typeof getOrCreateSession>>): AuthState {
  return 'session' in result ? { status: 'signed-in', session: result.session } : { status: 'error', problem: result.problem };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>({ status: 'loading' });

  const establish = React.useCallback(async () => {
    setState(toAuthState(await getOrCreateSession()));
  }, []);

  React.useEffect(() => {
    // State is set in the callback once the session is ready, not synchronously in the effect.
    getOrCreateSession().then((result) => setState(toAuthState(result)));
    if (LOCAL_PREVIEW) return;
    // Keep the session fresh (token refreshes, sign-outs on other tabs on web).
    // Only set state here: calling Supabase inside this callback can deadlock.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setState({ status: 'signed-in', session });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const deleteAccount = React.useCallback(async () => {
    if (LOCAL_PREVIEW) throw new Error('Account deletion is unavailable in the local preview.');
    const { data } = await supabase.auth.getSession();
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error) throw error;
    // Stop water reminders first: the account is gone, whatever fails after this.
    try {
      if (data.session) await forgetReminderSettings(data.session.user.id);
      await applyReminders([]);
    } catch (reminderError) {
      // The next account's scheduler removes any that are left.
      console.warn('[water] Could not remove reminders', reminderError);
    }
    // The server account is gone: wipe its rows (and unsent changes) from this device,
    // drop the local session and start a new guest account.
    await powersync.disconnectAndClear();
    // (supabase-js still calls /logout, which answers 403 for a deleted user; it clears
    // the local session regardless, so that error is expected and harmless.)
    await supabase.auth.signOut({ scope: 'local' });
    await establish();
  }, [establish]);

  const value = React.useMemo<AuthContextValue>(
    () => ({ ...state, retry: establish, deleteAccount }),
    [state, establish, deleteAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = React.useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/** The signed-in session. Only for screens behind the auth gate (everything in the app). */
export function useSession() {
  const auth = useAuth();
  if (auth.status !== 'signed-in') throw new Error('useSession used before sign-in finished');
  return auth.session;
}
