import { toCompilableQuery } from '@powersync/drizzle-driver';
import { useQuery, useStatus } from '@powersync/react';
import { count, eq, isNull } from 'drizzle-orm';
import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { useSession } from '@/features/auth/auth-provider';
import { ProfileSection } from '@/features/profile/profile-section';

import { POWERSYNC_URL } from './connector';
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

  let icon: IconName;
  let title: string;
  let description: string;

  if (!POWERSYNC_URL) {
    icon = 'sync-off';
    title = 'This device only';
    description = 'Sync isn’t set up in this build. Everything is saved on this phone.';
  } else if (!status.connected) {
    icon = 'offline';
    title = 'Offline';
    description = pending
      ? `${plural(pending, 'change')} saved on this phone, waiting to upload when you’re back online.`
      : 'Everything is saved on this phone and syncs when you’re back online.';
  } else if (pending || status.dataFlowStatus.uploading || status.dataFlowStatus.downloading) {
    icon = 'syncing';
    title = 'Syncing…';
    description = pending ? `Uploading ${plural(pending, 'change')}.` : 'Getting the latest changes.';
  } else {
    icon = 'synced';
    title = 'Up to date';
    description = status.lastSyncedAt ? `Last synced ${timeAgo(status.lastSyncedAt)}.` : 'All changes are saved.';
  }

  return (
    <ProfileSection testID="sync-card" titleTestID="sync-title" icon={icon} title={title} description={description}>
      {__DEV__ ? <SyncDevTools /> : null}
    </ProfileSection>
  );
}

/** Dev builds only: what's in the on-device database, to check sync at a glance. */
function SyncDevTools() {
  const [expanded, setExpanded] = React.useState(false);
  const session = useSession();
  const userId = session.user.id;

  const { data: library } = useQuery(
    toCompilableQuery(db.select({ n: count() }).from(exercises).where(isNull(exercises.owner_id)))
  );
  const { data: weights } = useQuery(
    toCompilableQuery(db.select({ n: count() }).from(bodyWeights).where(eq(bodyWeights.user_id, userId)))
  );

  return (
    <View className="gap-1">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
        className="min-h-11 flex-row items-center gap-1 self-start">
        <Text className="text-muted-foreground text-sm">Device details</Text>
        <Icon
          name="next"
          size={16}
          color="muted-foreground"
          style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}
        />
      </Pressable>
      {expanded ? (
        <Text testID="sync-dev-counts" className="text-muted-foreground text-xs">
          {plural(library[0]?.n ?? 0, 'library exercise')} · {plural(weights[0]?.n ?? 0, 'weigh-in')}
        </Text>
      ) : null}
    </View>
  );
}
