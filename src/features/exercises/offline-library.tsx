import * as React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PortalHost } from '@rn-primitives/portal';
import { GlassTarget, InScreenGlassTargetProvider } from '@/components/glass/glass-backdrop';
import type { GlassTargetElement } from '@/components/glass/glass-backdrop';
import { TopoBackdrop } from '@/components/topo/topo-backdrop';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ExerciseLibrary } from './exercise-library';

/** Pre-session browsing uses the device database without account hooks. */
export function OfflineLibrary({ onBack, onOpenWorkouts }: { onBack: () => void; onOpenWorkouts?: () => void }) {
  const target = React.useRef<GlassTargetElement>(null);
  return <GestureHandlerRootView style={{ flex: 1 }}><View className="bg-background flex-1">
    <GlassTarget ref={target} pointerEvents="none" className="bg-background" style={StyleSheet.absoluteFill}><TopoBackdrop /></GlassTarget>
    <InScreenGlassTargetProvider value={target}><SafeAreaView style={{ flex: 1 }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}>
      <Button variant="outline" onPress={onBack}><Text>Back to connection</Text></Button>
      {onOpenWorkouts ? <Button variant="outline" onPress={onOpenWorkouts}><Text>Open guest workouts</Text></Button> : null}
      <Text role="heading" aria-level={1} className="text-3xl font-bold">Exercises</Text>
      <Text className="text-muted-foreground">Your personal exercises are stored on this device.</Text>
      <ExerciseLibrary owner={null} offline />
    </ScrollView><PortalHost /></SafeAreaView></InScreenGlassTargetProvider>
  </View></GestureHandlerRootView>;
}
