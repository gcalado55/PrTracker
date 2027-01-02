import { MotionSection, EditorSurface } from './exercise-motion';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/icon';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { GlassCard } from '@/components/glass/glass-card';
import { OnGlassProvider } from '@/components/glass/on-glass';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { MuscleMap } from './muscle-map';
import { ExerciseDetails } from './exercise-details';
import { ExerciseEditor, labelChoice } from './exercise-editor';
import { ExerciseImport } from './exercise-sharing';
import { equipmentChoices, filterExercises, regions } from './exercise-model';
import type { Exercise, ExerciseDraft } from './exercise-model';

type Props = {
  onDetailChange?: (id: string | null) => void;
  rows: Exercise[]; loading: boolean; error: Error | null; retryRead: () => void;
  owner: string | null;
  creating?: boolean; onCreatingChange?: (creating: boolean) => void; onBrowsingChange?: (browsing: boolean) => void;
  save?: (draft: ExerciseDraft, id?: string) => Promise<void>;
  archive?: (id: string) => Promise<void>; restore?: (id: string) => Promise<void>;
  outstanding?: number; failed?: number; retrySync?: () => Promise<void>;
};
export function ExerciseBrowser({ onDetailChange, rows, loading, error, retryRead, owner, save, archive, restore, creating = false, onCreatingChange, onBrowsingChange, outstanding = 0, failed = 0, retrySync }: Props) {
  const [search, setSearch] = React.useState('');
  const [region, setRegion] = React.useState<string | null>(null);
  const [muscle, setMuscle] = React.useState<string | null>(null);
  const [equipment, setEquipment] = React.useState<string | null>(null);
  const [archived, setArchived] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<'edit' | null>(null);
  const [limit, setLimit] = React.useState(30);
  const [retryError, setRetryError] = React.useState(false);
  const [retrying, setRetrying] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const item = rows.find(row => row.id === selected);
  const filtered = filterExercises(rows, { search, muscle, equipment, archived }).filter(row => !region || (row.body_region ?? 'other') === region);
  React.useLayoutEffect(() => {
    onDetailChange?.(item?.id ?? null);
  }, [item?.id, onDetailChange]);
  React.useEffect(() => {
    onBrowsingChange?.(!selected && !editing && !creating && !archived && !loading && !error);
  }, [selected, editing, creating, archived, loading, error, onBrowsingChange]);
  if (loading) return <Text accessibilityLiveRegion="polite">Loading exercises…</Text>;
  if (error) return <View className="gap-2"><Text accessibilityRole="alert" className="text-destructive">Could not load exercises.</Text><Button variant="outline" className="self-start" onPress={retryRead}><Text>Try again</Text></Button></View>;
  function closeEditor() {
    if (saving) return;
    setEditing(null);
    onCreatingChange?.(false);
  }
  const editor = save && (creating || editing) ? <AlertDialog open onOpenChange={open => { if (!open) closeEditor(); }}>
    <AlertDialogContent overlayClassName="justify-end p-0 bg-black/65" testID="exercise-editor-dialog" className="w-full gap-0 border-0 bg-transparent p-0 shadow-none animate-none" style={{ maxHeight: '92%', maxWidth: 480, width: '100%' }}>
      <EditorSurface creating={!!creating}>
      <GlassCard pointerEvents="none" className="gap-0 py-0" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
      <OnGlassProvider value>
      <View className="px-5 pb-3 pt-3">
        <View className="flex-row items-center justify-between gap-3">
          <AlertDialogTitle className="text-xl font-semibold">{editing ? 'Edit exercise' : 'New exercise'}</AlertDialogTitle>
          <Pressable accessibilityRole="button" accessibilityLabel="Close exercise editor" disabled={saving} onPress={closeEditor}
            testID="close-exercise-editor" className="size-12 items-center justify-center rounded-full border border-border bg-foreground/5 active:bg-foreground/15">
            <Icon name="close" size={20} color="foreground" weight="bold" />
          </Pressable>
        </View>
        <AlertDialogDescription className="sr-only">{editing ? 'Update your personal exercise.' : 'Only the name is required.'}</AlertDialogDescription>
      </View>
        <ExerciseEditor embedded initial={editing ? item : undefined} onCancel={closeEditor} onSave={async draft => {
          setSaving(true);
          try {
            await save(draft, editing ? item?.id : undefined);
            setEditing(null);
            onCreatingChange?.(false);
            if (creating) setSelected(null);
          } finally { setSaving(false); }
        }} />

      </OnGlassProvider>
      </EditorSurface>
    </AlertDialogContent>
  </AlertDialog> : null;
  if (selected && item) return <>
    <ExerciseDetails key={JSON.stringify([owner,item.id])} owner={owner} rows={rows} onSelect={setSelected} exercise={item} onBack={() => setSelected(null)} onEdit={item.origin === 'personal' ? () => setEditing('edit') : undefined} onArchive={item.origin === 'personal' && archive ? async () => { await archive(item.id); setSelected(null); } : undefined} onRestore={item.origin === 'personal' && restore ? async () => { await restore(item.id); setSelected(null); } : undefined} />
    {editor}
  </>;
  const filtersActive = !!search.trim() || !!muscle || !!equipment || !!region;
  const unfiltered = filterExercises(rows, { search: '', muscle: null, equipment: null, archived });
  const active = [
    { label: equipment, clear: () => setEquipment(null) },
    { label: archived ? 'Archived' : null, clear: () => setArchived(false) },
  ];
  const filterCount = Number(!!search.trim()) + Number(!!muscle || !!region) + Number(!!equipment) + Number(archived);
  const visible = filtered.slice(0, limit);
  const groups = regions.map(region => ({ region, rows: visible.filter(row => (row.body_region ?? 'other') === region).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)) })).filter(group => group.rows.length);
  function chooseEquipment(value: string | null) {
    setEquipment(value);
    setMenuOpen(false);
    setLimit(30);
  }
  return <>
    {editor}
    {outstanding > 0 ? <View className="border-border gap-2 border-b pb-3"><Text accessibilityLiveRegion="polite" className="text-muted-foreground text-sm">{outstanding} exercise {outstanding === 1 ? 'change' : 'changes'} waiting to sync{failed ? ` · ${failed} need attention` : ''}.</Text>{retrySync ? <Button variant="outline" className="self-start" disabled={retrying} onPress={async () => { setRetrying(true); setRetryError(false); try { await retrySync(); } catch { setRetryError(true); } finally { setRetrying(false); } }}><Text>Retry sync</Text></Button> : null}{retryError ? <Text accessibilityRole="alert" className="text-destructive">Could not retry sync. Please try again.</Text> : null}</View> : null}
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          <Input accessibilityLabel="Search exercises" className="pr-12" value={search}
            onChangeText={value => { setSearch(value); setLimit(30); }} placeholder="Search exercises" />
          {!!search && <Pressable accessibilityRole="button" accessibilityLabel="Clear search"
            className="absolute inset-y-0 right-0 w-12 items-center justify-center" onPress={() => { setSearch(''); setLimit(30); }}>
            <Icon name="close" size={18} color="muted-foreground" />
          </Pressable>}
        </View>
        {save && <ExerciseImport create={draft => save(draft)} />}
        <Pressable accessibilityRole="button" accessibilityLabel="Exercise filters" accessibilityState={{ expanded: menuOpen }}
          className={`size-12 items-center justify-center rounded-full active:bg-foreground/10 ${menuOpen || equipment || archived ? 'border border-primary bg-accent' : ''}`} onPress={() => setMenuOpen(!menuOpen)}>
          <Icon name="filters" color={menuOpen ? 'primary-text' : 'foreground'} weight="bold" />
        </Pressable>
      </View>
      {menuOpen && <View className="gap-3">
        <Text className="text-muted-foreground text-sm font-semibold">Equipment</Text>
        <View className="flex-row flex-wrap gap-2">
          {[null, ...equipmentChoices].map(choice=>
            <Pressable key={choice ?? 'all'} accessibilityRole="button" accessibilityState={{selected:equipment===choice}} onPress={()=>chooseEquipment(choice)} className={`min-h-12 justify-center rounded-lg border px-3 active:opacity-60 ${equipment===choice?'border-primary bg-accent':'border-border'}`}>
              <Text className={equipment===choice?'text-primary-text font-semibold':'text-foreground'}>{choice?labelChoice(choice):'All equipment'}</Text>
            </Pressable>)}
        </View>
        {!!save && <Pressable accessibilityRole="button" accessibilityState={{selected:archived}}
          className="min-h-12 flex-row items-center gap-2" onPress={()=>{setArchived(!archived);setLimit(30);setMenuOpen(false);}}>
          <Icon name={archived?'done':'history'} size={20} color={archived?'primary-text':'muted-foreground'}/>
          <Text className={archived?'text-primary-text font-semibold':'text-foreground'}>{archived?'Show active exercises':'Show archived exercises'}</Text>
        </Pressable>}
      </View>}
      {active.some(item => item.label) && <View className="flex-row flex-wrap gap-2">
        {active.map(({ label, clear }, index) => label && (
          <Pressable key={index} accessibilityRole="button" accessibilityLabel={'Remove ' + labelChoice(label) + ' filter'}
            className="min-h-10 flex-row items-center gap-2 rounded-lg bg-accent px-3" onPress={() => { clear(); setLimit(30); }}>
            <Text className="text-primary-text text-sm font-semibold">{labelChoice(label)}</Text>
            <Icon name="close" size={14} color="primary-text" weight="bold" />
          </Pressable>
        ))}
      </View>}
    </View>
    <MuscleMap rows={rows} archived={archived} region={region} muscle={muscle} onRegion={value => { setRegion(value); setMuscle(null); setLimit(30); }} onMuscle={value => { setMuscle(value); setRegion(null); setLimit(30); }} />
    <View className="flex-row items-center justify-between gap-2">
      <View className="flex-1 gap-1">
        <Text role="heading" aria-level={2} className="text-lg font-semibold">{archived ? 'Archived exercises' : filtersActive ? 'Results' : 'All exercises'}</Text>
        <Text accessibilityLiveRegion="polite" className="text-muted-foreground text-sm">{filtered.length} {filtered.length===1?'exercise':'exercises'}</Text>
      </View>
      {filterCount > 1 ? <Pressable accessibilityRole="button" accessibilityLabel="Clear all exercise filters" className="min-h-12 justify-center px-3 active:opacity-60"
        onPress={()=>{setSearch('');setMuscle(null);setRegion(null);setEquipment(null);setArchived(false);setMenuOpen(false);setLimit(30);}}>
        <Text className="text-primary-text font-semibold">Clear filters</Text>
      </Pressable>:null}
    </View>
    {!filtered.length ? <View className="gap-2"><Text className="text-muted-foreground">{unfiltered.length && filtersActive ? 'No exercises match these filters.' : archived ? 'No archived exercises yet.' : 'No exercises available.'}</Text>{filtersActive?<Button variant="outline" className="self-start" onPress={()=>{setSearch('');setMuscle(null);setRegion(null);setEquipment(null);setLimit(30);}}><Text>Clear filters</Text></Button>:null}</View> : groups.map(group => <MotionSection key={group.region}>
      <Text role="heading" aria-level={3} className="text-muted-foreground text-xs font-semibold tracking-widest">{labelChoice(group.region).toUpperCase()}</Text>
      {group.rows.map(row => <Pressable key={row.id} accessibilityRole="button" accessibilityLabel={`${row.name}, ${row.origin === 'personal' ? 'Personal' : 'Shared'}`} onPress={() => setSelected(row.id)} className="border-border/60 min-h-14 flex-row items-center justify-between gap-3 border-b py-2">
        <View className="min-w-0 flex-1 gap-1"><Text className="font-semibold">{row.name}</Text><Text className="text-muted-foreground text-sm">{[row.equipment, muscle ? null : row.muscle].filter((value): value is string => !!value).map(labelChoice).concat(row.origin === 'personal' ? ['Personal'] : []).join(' · ') || 'Shared'}</Text></View>
        <Icon name="next" color="muted-foreground" size={18} weight="bold" />
      </Pressable>)}
    </MotionSection>)}
    {filtered.length > limit ? <Button variant="ghost" onPress={() => setLimit(value => value + 30)}><Text>Show more exercises</Text><Icon name="next" size={16} color="muted-foreground" style={{transform:[{rotate:'90deg'}]}}/></Button> : null}
  </>;
}
