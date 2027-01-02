import * as React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

import type { StartupProblem } from './auth-provider';

const COPY: Record<StartupProblem | 'loading', { title: string; body: string }> = {
  loading: { title: 'Setting up your account', body: 'You can use workouts and exercises on this device while we connect.' },
  offline: {
    title: 'Connect to get started',
    body: 'Workouts and exercises can be used on this device while offline.',
  },
  'anonymous-disabled': {
    title: 'Sign-in is turned off',
    body: 'Guest sign-in is disabled for this server. Turn on "Allow anonymous sign-ins" in the Supabase dashboard (Authentication → Sign In / Providers).',
  },
  unknown: {
    title: 'Something went wrong',
    body: "We couldn't set up your account. Please try again.",
  },
};

/** Shown instead of the app when the very first sign-in fails. */
export function StartupError({ problem, onRetry, onOpenLibrary, onOpenWorkouts }: { problem: StartupProblem | 'loading'; onRetry: () => Promise<void>; onOpenLibrary?: () => void; onOpenWorkouts?: () => void }) {
  const [busy, setBusy] = React.useState(false);
  const spinnerColor = useCSSVariable('--color-primary-foreground');
  const { title, body } = COPY[problem];

  async function retry() {
    setBusy(true);
    try {
      await onRetry();
    } finally {
      setBusy(false);
    }
  }

  return (
    <View testID="startup-error" className="bg-background flex-1 items-center justify-center gap-4 px-8">
      <Icon name={problem === 'offline' ? 'offline' : 'guest'} size={48} color="muted-foreground" />
      <Text className="text-center text-2xl font-bold">{title}</Text>
      <Text className="text-muted-foreground text-center">{body}</Text>
      {problem !== 'loading' && <Button className="mt-2 min-w-40" onPress={retry} disabled={busy}>
        {busy ? (
          <ActivityIndicator color={typeof spinnerColor === 'string' ? spinnerColor : undefined} />
        ) : (
          <Text>Try again</Text>
        )}
      </Button>}
      {problem === 'loading' && <ActivityIndicator />}
      {onOpenWorkouts ? <Button variant="outline" onPress={onOpenWorkouts}><Text>Open guest workouts</Text></Button> : null}
      {onOpenLibrary ? <Button variant="outline" onPress={onOpenLibrary}><Text>Open exercise library</Text></Button> : null}
    </View>
  );
}
