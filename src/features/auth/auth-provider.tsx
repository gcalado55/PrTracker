import type { AuthError, Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as React from 'react';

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
const DELETED_OWNER_KEY = 'prtracker.deleted-owner-pending-purge';
let currentOwner: string | null = null;
export function getCurrentAuthOwner() { return currentOwner; }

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
  try {
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) return { problem: classify(sessionError) };
    if (data.session) return { session: data.session };
    const { data: created, error } = await supabase.auth.signInAnonymously();
    if (error || !created.session) return { problem: classify(error) };
    return { session: created.session };
  } catch (error) {
    return { problem: classify(error instanceof Error ? error : null) };
  }
}

function toAuthState(result: Awaited<ReturnType<typeof getOrCreateSession>>): AuthState {
  return 'session' in result ? { status: 'signed-in', session: result.session } : { status: 'error', problem: result.problem };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>({ status: 'loading' });
  const sequence = React.useRef(0);
  const deleting = React.useRef(false);
  const activeOwner = React.useRef<string | null>(null);
  const pendingDeletion = React.useRef<string | null>(null);

  const establish = React.useCallback(async () => {
    const request = ++sequence.current;
    currentOwner = null;
    setState({ status: 'loading' });
    try {
      const deletedOwner = pendingDeletion.current ?? await AsyncStorage.getItem(DELETED_OWNER_KEY);
      if (deletedOwner) {
        const { deleteLocalOwner } = await import('@/db/sync-provider');
        await deleteLocalOwner(deletedOwner);
        await AsyncStorage.removeItem(DELETED_OWNER_KEY);
        pendingDeletion.current = null;
      }
      const result = await getOrCreateSession();
      if (request === sequence.current) {
        activeOwner.current = 'session' in result ? result.session.user.id : null;
        currentOwner = activeOwner.current;
        setState(toAuthState(result));
      }
    } catch {
      if (request === sequence.current) setState({ status: 'error', problem: 'unknown' });
    }
  }, []);

  React.useEffect(() => {
    // State is set in the callback once the session is ready, not synchronously in the effect.
    let mounted = true;
    Promise.resolve().then(() => { if (mounted) void establish(); });
    if (LOCAL_PREVIEW) return () => { mounted = false; currentOwner = null; sequence.current++; };
    // Keep the session fresh (token refreshes, sign-outs on other tabs on web).
    // Only set state here: calling Supabase inside this callback can deadlock.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (pendingDeletion.current && session?.user.id === pendingDeletion.current) return;
      if (session) {
        sequence.current++;
        activeOwner.current = session.user.id;
        currentOwner = session.user.id;
        setState({ status: 'signed-in', session });
      } else {
        sequence.current++;
        activeOwner.current = null;
        currentOwner = null;
        setState({ status: 'loading' });
        if (!deleting.current) setTimeout(() => { void establish(); }, 0);
      }
    });
    return () => { mounted = false; currentOwner = null; sequence.current++; data.subscription.unsubscribe(); };
  }, [establish]);

  const deleteAccount = React.useCallback(async () => {
    if (LOCAL_PREVIEW) throw new Error('Account deletion is unavailable in the local preview.');
    if (state.status !== 'signed-in') throw new Error('No account is signed in.');
    const owner = state.session.user.id;
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error) throw error;
    const stillCurrent = activeOwner.current === owner;
    deleting.current = true;
    pendingDeletion.current = owner;
    if (stillCurrent) {
      sequence.current++;
      activeOwner.current = null;
      currentOwner = null;
      setState({ status: 'loading' });
    }
    try {
      await AsyncStorage.setItem(DELETED_OWNER_KEY, owner);
      const { deleteLocalOwner } = await import('@/db/sync-provider');
      await deleteLocalOwner(owner);
      await AsyncStorage.removeItem(DELETED_OWNER_KEY);
      pendingDeletion.current = null;
      const { data } = await supabase.auth.getSession();
      if (stillCurrent && data.session?.user.id === owner) await supabase.auth.signOut({ scope: 'local' });
    } catch (problem) {
      if (stillCurrent) setState({ status: 'error', problem: 'unknown' });
      throw problem;
    } finally {
      deleting.current = false;
    }
    if (stillCurrent && activeOwner.current === null) await establish();
  }, [establish, state]);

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
