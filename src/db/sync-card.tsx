import { toCompilableQuery } from '@powersync/drizzle-driver';
import { useQuery, useStatus } from '@powersync/react';
import { count, eq, isNull } from 'drizzle-orm';
import * as React from 'react';
import { View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useSession } from '@/features/auth/auth-provider';

import { POWERSYNC_URL } from './connector';
import { bodyWeights, db, exercises } from './index';
import { newId } from './ids';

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
    <Card testID="sync-card">
      <CardHeader>
        <View className="flex-row items-center gap-3">
          <Icon name={icon} size={32} color="muted-foreground" />
          <View className="flex-1">
            <CardTitle testID="sync-title">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </View>
        </View>
      </CardHeader>
      {__DEV__ ? <SyncDevTools /> : null}
    </Card>
  );
}

/**
 * Dev builds only: shows what's in the on-device database and writes a test
 * weigh-in, to check sync end to end until the real screens exist.
 */
function SyncDevTools() {
  const session = useSession();
  const userId = session.user.id;

  const { data: library } = useQuery(
    toCompilableQuery(db.select({ n: count() }).from(exercises).where(isNull(exercises.owner_id)))
  );
  const { data: weights } = useQuery(
    toCompilableQuery(db.select({ n: count() }).from(bodyWeights).where(eq(bodyWeights.user_id, userId)))
  );

  async function addTestWeighIn() {
    await db.insert(bodyWeights).values({
      id: newId(),
      user_id: userId,
      measured_at: new Date().toISOString(),
      weight_kg: Math.round((70 + Math.random() * 20) * 10) / 10,
    });
  }

  return (
    <CardContent className="gap-3">
      <Text testID="sync-dev-counts" className="text-muted-foreground text-xs">
        On this device: {plural(library[0]?.n ?? 0, 'library exercise')} · {plural(weights[0]?.n ?? 0, 'weigh-in')}
      </Text>
      <Button testID="sync-dev-add-weight" size="sm" variant="secondary" onPress={addTestWeighIn}>
        <Icon name="weight" size={16} />
        <Text>Add test weigh-in (dev)</Text>
      </Button>
    </CardContent>
  );
}
