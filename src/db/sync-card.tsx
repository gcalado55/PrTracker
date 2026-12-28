import { toCompilableQuery } from '@powersync/drizzle-driver';
import { useQuery, useStatus } from '@powersync/react';
import { count, eq, isNull } from 'drizzle-orm';
import * as React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useSession } from '@/features/auth/auth-provider';
import { ProfileDisclosure, ProfileSection } from '@/features/profile/profile-section';

import { POWERSYNC_URL, PRIVACY_COMPATIBLE_SYNC } from './connector';
import { bodyWeights, db, exercises } from './index';

/** Local changes not yet accepted by the server (PowerSync's upload queue). */
function usePendingChanges() {
  const { data } = useQuery<{ n: number }>('SELECT count(*) AS n FROM ps_crud');
  return data[0]?.n ?? 0;
}

function timeAgo(date: Date) {
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return date.toLocaleDateString();
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Profile → Sync: whether this phone's data has reached the server. */
export function SyncCard() {
  const status = useStatus();
  const pending = usePendingChanges();

  // Re-render every 30 s so "2 min ago" stays current.
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  let title: string;
  let description: string;

  if (!POWERSYNC_URL) {
    title = 'This device only';
    description = 'Sync isn’t set up in this build. Everything is saved on this phone.';
  } else if (!PRIVACY_COMPATIBLE_SYNC) {
    title = 'Sync paused';
    description = 'Account sync will resume when a compatible privacy configuration is available.';
  } else if (!status.connected) {
    title = 'Offline';
    description = pending
      ? `${plural(pending, 'change')} saved on this phone, waiting to upload when you’re back online.`
      : 'Account data syncs when you’re back online.';
  } else if (pending || status.dataFlowStatus.uploading || status.dataFlowStatus.downloading) {
    title = 'Syncing…';
    description = pending ? `${plural(pending, 'change')} waiting to finish.` : 'Getting the latest changes.';
  } else {
    title = 'Up to date';
    description = status.lastSyncedAt ? `Last synced ${timeAgo(status.lastSyncedAt)}.` : 'All changes are saved.';
  }

  return (
    <ProfileSection testID="sync-card" icon={POWERSYNC_URL && status.connected ? 'synced' : 'sync-off'} title="Sync">
      <View className="gap-1">
        <Text testID="sync-title" className="text-xl font-semibold">{title}</Text>
        <Text className="text-muted-foreground text-sm">{description}</Text>
      </View>
      <Text className="text-muted-foreground text-sm">Personal exercise definitions and logs stay on this device.</Text>
      {__DEV__ ? <SyncDevTools /> : null}
    </ProfileSection>
  );
}

/** Dev builds only: what's in the on-device database, to check sync at a glance. */
function SyncDevTools() {
  const session = useSession();
  const userId = session.user.id;

  const { data: library } = useQuery(
    toCompilableQuery(db.select({ n: count() }).from(exercises).where(isNull(exercises.owner_id)))
  );
  const { data: weights } = useQuery(
    toCompilableQuery(db.select({ n: count() }).from(bodyWeights).where(eq(bodyWeights.user_id, userId)))
  );

  return (
    <ProfileDisclosure label="Device details">
        <Text testID="sync-dev-counts" className="text-muted-foreground text-xs">
          {plural(library[0]?.n ?? 0, 'library exercise')} · {plural(weights[0]?.n ?? 0, 'weigh-in')}
        </Text>
    </ProfileDisclosure>
  );
}
