// PowerSync's watched queries use async iterators; must load before it does.
import '@azure/core-asynciterator-polyfill';
import '../global.css';

import { PowerSyncContext } from '@powersync/react';
import { PortalHost } from '@rn-primitives/portal';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useUniwind } from 'uniwind';

import { GlassBackdropProvider } from '@/components/glass/glass-backdrop';
import { SyncProvider, enterGuestWorkoutScope } from '@/db/sync-provider';
import { powersync } from '@/db/database';
import { newId } from '@/db/ids';
import { workoutControlId } from '@/db/workout-migration';
import { createWorkoutRepository, readScopeRevision } from '@/features/workouts/workout-repository';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { AuthProvider, getCurrentAuthOwner, useAuth } from '@/features/auth/auth-provider';
import { StartupError } from '@/features/auth/startup-error';
import { OfflineLibrary } from '@/features/exercises/offline-library';
import { WorkoutScopeProvider, WorkoutWorkspaceProvider } from '@/features/workouts/workout-scope';
import { useRestoredAppearance } from '@/lib/appearance';
import { useTopoMotion } from '@/components/topo/use-topo-motion';

SplashScreen.preventAutoHideAsync();

/**
 * On iOS/Android Switzer is embedded at build time (expo-font plugin in
 * app.json). Web has no build step for fonts, so load it at runtime there.
 */
const WEB_FONTS =
  Platform.OS === 'web'
    ? [
        {
          fontFamily: 'Switzer',
          fontDefinitions: [
            { path: require('../../assets/fonts/Switzer-Regular.otf'), weight: 400, style: 'normal' as const },
            { path: require('../../assets/fonts/Switzer-Medium.otf'), weight: 500, style: 'normal' as const },
            { path: require('../../assets/fonts/Switzer-Semibold.otf'), weight: 600, style: 'normal' as const },
            { path: require('../../assets/fonts/Switzer-Bold.otf'), weight: 700, style: 'normal' as const },
          ],
        },
      ]
    : [];

export default function RootLayout() {
  const { theme } = useUniwind();
  const [fontsLoaded, fontError] = useFonts(WEB_FONTS);
  const fontsReady = fontsLoaded || !!fontError;
  const [guest,setGuest]=React.useState(false);
  const guestActive=React.useRef(false);
  const openGuest=React.useCallback(()=>{guestActive.current=true;setGuest(true);},[]);
  const exitGuest=React.useCallback(()=>{guestActive.current=false;setGuest(false);},[]);
  const isGuestCurrent=React.useCallback(()=>guestActive.current,[]);

  return (
    <ThemeProvider value={theme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Follow the app theme (not the OS), so icons stay readable when the user forces light/dark. */}
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      {fontsReady ? guest ? <GuestShell exitGuest={exitGuest} isCurrent={isGuestCurrent} /> : <AuthProvider><AppShell openGuest={openGuest} /></AuthProvider> : null}
    </ThemeProvider>
  );
}

/** Keeps the splash screen up until we know who the user is. */
function AppShell({openGuest}:{openGuest:()=>void}) {
  const motion=useTopoMotion(true);
  const auth = useAuth();
  const [offlineLibrary, setOfflineLibrary] = React.useState(false);
  const [associationRequest,setAssociationRequest]=React.useState(0);
  const requestAssociation=React.useCallback(()=>setAssociationRequest(value=>value+1),[]);
  const workspace=React.useMemo(()=>({guest:false,openGuest,exitGuest:()=>{},requestAssociation}),[openGuest,requestAssociation]);
  const owner = auth.status === 'signed-in' ? auth.session.user.id : null;
  const isOwnerCurrent = React.useCallback(() => !!owner && getCurrentAuthOwner() === owner, [owner]);
  const workoutScope = React.useMemo(() => owner ? {kind: 'account' as const, ownerId: owner} : null, [owner]);
  const appearanceRestored = useRestoredAppearance();
  const ready = appearanceRestored;

  React.useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!appearanceRestored) return null;
  if (offlineLibrary) return <OfflineLibrary onBack={() => setOfflineLibrary(false)} onOpenWorkouts={openGuest} />;
  if (auth.status === 'loading') return <StartupError problem="loading" onRetry={auth.retry} onOpenLibrary={() => setOfflineLibrary(true)} onOpenWorkouts={openGuest} />;
  if (auth.status === 'error') {
    return <StartupError problem={auth.problem} onRetry={auth.retry} onOpenLibrary={() => setOfflineLibrary(true)} onOpenWorkouts={openGuest} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SyncProvider>
      <WorkoutScopeProvider key={auth.session.user.id} scope={workoutScope!} isCurrent={isOwnerCurrent}>
      <WorkoutWorkspaceProvider value={workspace}>
      <GlassBackdropProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="history" />
          <Stack.Screen name="workout-template" />
          <Stack.Screen name="workout-session" options={{animation:motion?'fade':'none'}} />
          <Stack.Screen name="workout-detail" />
          <Stack.Protected guard={__DEV__}><Stack.Screen name="workout-reference" /></Stack.Protected>
          <Stack.Screen name="weigh-ins" />
          <Stack.Screen name="lab" options={{ presentation: 'modal' }} />
          <Stack.Protected guard={false}><Stack.Screen name="guest-workouts" /></Stack.Protected>
        </Stack>
        {/* Dialogs (React Native Reusables) render here, above every screen. */}
        <PortalHost />
        <AssociationPrompt owner={auth.session.user.id} destination={auth.session.user.email || 'this account'} requested={associationRequest} />
      </GlassBackdropProvider>
      </WorkoutWorkspaceProvider>
      </WorkoutScopeProvider>
    </SyncProvider>
    </GestureHandlerRootView>
  );
}

function GuestShell({exitGuest,isCurrent}:{exitGuest:()=>void;isCurrent:()=>boolean}) {
  const motion=useTopoMotion(true);
  const [attempt,setAttempt]=React.useState(0);
  const [state,setState]=React.useState<'loading'|'ready'|'error'>('loading');
  const scope=React.useMemo(()=>({kind:'guest' as const}),[]);
  const workspace=React.useMemo(()=>({guest:true,openGuest:()=>{},exitGuest,requestAssociation:exitGuest}),[exitGuest]);
  React.useEffect(()=>{
    let live=true;
    void enterGuestWorkoutScope(()=>live && isCurrent()).then(applied=>{if(live && applied) setState('ready');}).catch(()=>{if(live) setState('error');});
    return ()=>{live=false;};
  },[attempt,isCurrent]);
  if(state!=='ready') return <View className="bg-background flex-1 items-center justify-center gap-4 px-8">
    {state==='loading'?<><ActivityIndicator /><Text>Opening guest workouts…</Text></>:<><Text accessibilityRole="alert">Could not open guest workouts. Your data remains on this device.</Text><Button onPress={()=>{setState('loading');setAttempt(value=>value+1);}}><Text>Try again</Text></Button><Button variant="outline" onPress={exitGuest}><Text>Back</Text></Button></>}
  </View>;
  return <GestureHandlerRootView style={{flex:1}}><PowerSyncContext.Provider value={powersync}>
    <WorkoutScopeProvider scope={scope} isCurrent={isCurrent}><WorkoutWorkspaceProvider value={workspace}><GlassBackdropProvider>
      <Stack screenOptions={{headerShown:false}}>
        <Stack.Screen name="guest-workouts" />
        <Stack.Screen name="workout-template" />
        <Stack.Screen name="workout-session" options={{animation:motion?'fade':'none'}} />
        <Stack.Screen name="workout-detail" />
        <Stack.Protected guard={__DEV__}><Stack.Screen name="workout-reference" /></Stack.Protected>
        <Stack.Screen name="history" />
        <Stack.Protected guard={false}><Stack.Screen name="(tabs)" /><Stack.Screen name="weigh-ins" /><Stack.Screen name="lab" /></Stack.Protected>
      </Stack>
      <PortalHost />
    </GlassBackdropProvider></WorkoutWorkspaceProvider></WorkoutScopeProvider>
  </PowerSyncContext.Provider></GestureHandlerRootView>;
}

/** Count guest records without exposing their contents in the account workspace. */
function AssociationPrompt({owner,destination,requested}:{owner:string;destination:string;requested:number}) {
  const [revision,setRevision]=React.useState<number|null>(null);
  const [open,setOpen]=React.useState(false);
  const [hasGuest,setHasGuest]=React.useState(false);
  const [busy,setBusy]=React.useState(false);
  const [error,setError]=React.useState<string|null>(null);
  const [retry,setRetry]=React.useState(0);
  React.useEffect(()=>{
    let live=true;
    void powersync.readTransaction(async tx=>{
      const [templates,sessions,version,declined]=await Promise.all([
        tx.getOptional<{n:number}>("SELECT count(*) AS n FROM local_workout_templates WHERE scope='guest' AND deleted_at IS NULL"),
        tx.getOptional<{n:number}>("SELECT count(*) AS n FROM local_workout_sessions WHERE scope='guest' AND deleted_at IS NULL"),
        readScopeRevision(tx,'guest'),
        tx.getOptional<{payload:string}>('SELECT payload FROM local_workout_control WHERE id=?',[workoutControlId('guest',`association-decline:${owner}`)]),
      ]);
      return {count:(templates?.n??0)+(sessions?.n??0),version,declined:declined ? JSON.parse(declined.payload) as {revision:number} : null};
    }).then(result=>{
      if(!live || getCurrentAuthOwner()!==owner) return;
      setRevision(result.version);
      setHasGuest(result.count>0);
      setOpen(requested>0 || (result.count>0 && result.declined?.revision!==result.version));
      setError(null);
    }).catch(()=>{if(live && getCurrentAuthOwner()===owner){setError('Could not check guest workouts. Try again.');setOpen(true);}});
    return ()=>{live=false;};
  },[owner,requested,retry]);
  async function decline() {
    if(revision===null) {setOpen(false);return;}
    setBusy(true);setError(null);
    try {
      await powersync.writeTransaction(async tx=>{
        if(getCurrentAuthOwner()!==owner || await readScopeRevision(tx,'guest')!==revision) throw new Error('Guest workouts changed. Try again.');
        await tx.execute('INSERT OR REPLACE INTO local_workout_control (id,scope,kind,payload,revision) VALUES (?,?,?,?,?)',[workoutControlId('guest',`association-decline:${owner}`),'guest',`association-decline:${owner}`,JSON.stringify({revision}),1]);
        if(getCurrentAuthOwner()!==owner) throw new Error('Account changed.');
      });
      setOpen(false);
    } catch {setError('Could not save your choice. Try again.');} finally {setBusy(false);}
  }
  async function associate() {
    if(revision===null) {setRetry(value=>value+1);return;}
    setBusy(true);setError(null);
    try {
      const repository=createWorkoutRepository({store:powersync,newId});
      await repository.associateGuest({consent:true,ownerId:owner,expectedGuestRevision:revision,current:()=>getCurrentAuthOwner()===owner});
      setOpen(false);
    } catch(problem) {setError(problem instanceof Error?problem.message:'Could not associate guest workouts. Try again.');} finally {setBusy(false);}
  }
  return <AlertDialog open={open} onOpenChange={value=>{if(!busy)setOpen(value);}}><AlertDialogContent>
    <AlertDialogTitle>{!hasGuest && revision!==null?'No guest workouts':'Associate guest workouts?'}</AlertDialogTitle>
    <AlertDialogDescription>{!hasGuest && revision!==null?'There are no guest workouts to associate on this device.':`Associate the workouts stored on this device with ${destination}. Eligible shared exercise data may sync when a compatible connection is available. Personal exercise data stays local.`}</AlertDialogDescription>
    {error?<Text accessibilityRole="alert" className="text-destructive">{error}</Text>:null}
    {!hasGuest && revision!==null?<Button onPress={()=>setOpen(false)}><Text>Close</Text></Button>:<><Button disabled={busy} onPress={()=>void associate()}><Text>{revision===null?'Try again':'Associate workouts'}</Text></Button>
    <Button variant="outline" disabled={busy} onPress={()=>void decline()}><Text>Keep on device</Text></Button></>}
  </AlertDialogContent></AlertDialog>;
}

