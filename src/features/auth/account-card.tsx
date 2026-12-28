import * as React from 'react';
import { ActivityIndicator } from 'react-native';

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
import { Text } from '@/components/ui/text';
import { ProfileSection } from '@/features/profile/profile-section';

import { useAuth, useSession } from './auth-provider';

/** Profile → Account: the current identity. */
export function AccountCard() {
  const session = useSession();
  const isGuest = session.user.is_anonymous ?? false;

  return (
    <ProfileSection
      testID="account-card"
      icon="profile"
      title="Account"
      description={isGuest ? 'No sign-up needed to use PrTracker.' : 'Signed in.'}>
      <Text className="text-2xl font-bold" selectable>{isGuest ? 'Guest account' : (session.user.email ?? 'Signed in')}</Text>
      <Text className="text-muted-foreground text-xs" selectable>
        Account ID {session.user.id.slice(0, 8)}
      </Text>
      <Text className="text-muted-foreground text-sm">Personal exercise definitions stay on this device across accounts. Personal exercise logs belong to the signed-in account and are not backed up to the cloud.</Text>
    </ProfileSection>
  );
}

/** Keep permanent account actions separate from identity and routine settings. */
export function AccountActions() {
  const { deleteAccount } = useAuth();
  const [open, setOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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
    <ProfileSection
      testID="account-actions"
      icon="delete"
      title="Account actions">
        <AlertDialog open={open} onOpenChange={(next) => !deleting && setOpen(next)}>
          <AlertDialogTrigger asChild>
            <Button testID="delete-account" variant="destructive-outline" size="sm" className="self-start">
              <Text className="text-destructive">Delete account</Text>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently deletes your workouts, plans, body weight log and trainer links. Personal exercise definitions remain on this device. It can&apos;t be undone.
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
    </ProfileSection>
  );
}
