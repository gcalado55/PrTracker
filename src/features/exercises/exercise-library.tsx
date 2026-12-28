import * as React from 'react';
import { Pressable, View } from 'react-native';
import { Screen } from '@/components/screen';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { powersync } from '@/db/database';
import { newId } from '@/db/ids';
import { ExerciseBrowser } from './exercise-browser';
import { createExerciseRepository } from './exercise-repository';
import type { Store } from './exercise-repository';
import { useExercises } from './use-exercises';
import type { WatchDatabase } from './use-exercises';

/** One controller is shared by the signed-in and pre-session library. */
export function ExerciseLibrary({ owner, offline = false }: { owner: string | null; offline?: boolean }) {
  const [detail, setDetail] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [browsing, setBrowsing] = React.useState(true);
  const read = useExercises(powersync as unknown as WatchDatabase, owner);
  const repository = React.useMemo(() => createExerciseRepository({ store: powersync as unknown as Store, newId, now: () => new Date() }), []);
  const browser = <ExerciseBrowser onDetailChange={setDetail} rows={read.rows} loading={read.loading} error={read.error} retryRead={read.retry} owner={owner}
    creating={creating} onCreatingChange={setCreating} onBrowsingChange={setBrowsing}
    save={async (draft, id) => { await repository.save(owner, id ? 'edit' : 'create', draft, id); }}
    archive={async id => { await repository.save(owner, 'archive', undefined, id); }}
    restore={async id => { await repository.save(owner, 'restore', undefined, id); }} />;
  if (offline) return <View className="gap-4">
    {browsing && !creating && <Button onPress={() => setCreating(true)}><Text>Add exercise</Text></Button>}
    {browser}
  </View>;
  return <Screen scrollKey={detail ?? 'library'} title={read.rows.find(row => row.id === detail)?.name ?? 'Exercises'} backdropRoute="exercises" backdrop="faded" collapsibleTitle
    floatingAction={browsing && !creating ? <Pressable accessibilityRole="button" accessibilityLabel="Add exercise" onPress={() => setCreating(true)}
      className="bg-primary h-14 w-14 items-center justify-center rounded-full shadow-lg active:opacity-80">
      <Icon name="add" weight="bold" size={28} color="primary-foreground" />
    </Pressable> : undefined}>{browser}</Screen>;
}
