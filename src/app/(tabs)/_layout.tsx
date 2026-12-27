import { Tabs } from 'expo-router/js-tabs';

import { GlassTabBar } from '@/components/glass/glass-tab-bar';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <GlassTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="training" options={{ title: 'Training' }} />
      <Tabs.Screen name="water" options={{ title: 'Water' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      {/* Old addresses of the two Training pages: they redirect, and the bar leaves them out. */}
      <Tabs.Screen name="plans" />
      <Tabs.Screen name="exercises" />
    </Tabs>
  );
}
