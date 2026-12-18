import * as React from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Icon } from '@/components/icon';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/glass/glass-card';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';

import { useAuth, useSession } from './auth-provider';

/** Profile → Account: who you are, and permanent account deletion (required by the App Store). */
export function AccountCard() {
  const session = useSession();
  const { deleteAccount } = useAuth();
  const [open, setOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isGuest = session.user.is_anonymous ?? false;

  async function confirmDelete() {
    setDeleting(true);
    setError(null);
    try {
      await deleteAccount();
      setOpen(false);
    } catch {
      setError("Your account couldn't be deleted. Check your connection and try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <GlassCard testID="account-card">
      <CardHeader>
        <View className="flex-row items-center gap-3">
          <Icon name={isGuest ? 'guest' : 'profile'} size={32} color="muted-foreground" />
          <View className="flex-1">
            <CardTitle>{isGuest ? 'Guest account' : (session.user.email ?? 'Signed in')}</CardTitle>
            <CardDescription>
              {isGuest
                ? 'No sign-up needed. Signing in with Apple, Google or email is coming soon.'
                : 'Signed in.'}
            </CardDescription>
          </View>
        </View>
      </CardHeader>
      <CardContent className="gap-3">
        <AlertDialog open={open} onOpenChange={(next) => !deleting && setOpen(next)}>
          <AlertDialogTrigger asChild>
            <Button testID="delete-account" variant="outline" className="border-destructive/40">
              <Icon name="delete" size={18} color="destructive" />
              <Text className="text-destructive">Delete account</Text>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently deletes your workouts, plans, body weight log and trainer links. It can&apos;t be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {error ? <Text className="text-destructive text-sm">{error}</Text> : null}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>
                <Text>Cancel</Text>
              </AlertDialogCancel>
              {/* A plain Button, not AlertDialogAction: the dialog stays open while we delete. */}
              <Button testID="confirm-delete-account" variant="destructive" onPress={confirmDelete} disabled={deleting}>
                {deleting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text>Delete account</Text>
                )}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Text className="text-muted-foreground text-xs" selectable>
          Account ID {session.user.id.slice(0, 8)}
        </Text>
      </CardContent>
    </GlassCard>
  );
}
