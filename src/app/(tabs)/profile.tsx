import { Link } from 'expo-router';
import { View } from 'react-native';
import { useUniwind } from 'uniwind';

import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { SyncCard } from '@/db/sync-card';
import { AccountActions, AccountCard } from '@/features/auth/account-card';
import { ProfileMotionProvider } from '@/features/profile/profile-motion';
import { ProfileChoice, ProfileSection } from '@/features/profile/profile-section';
import { UnitsCard } from '@/features/weight/units-card';
import { APPEARANCES, setAppearance } from '@/lib/appearance';

export default function ProfileScreen() {
  const { theme, hasAdaptiveThemes } = useUniwind();
  const active = hasAdaptiveThemes ? 'system' : theme;

  return (
    <ProfileMotionProvider>
      <Screen title="Profile" backdropRoute="profile" backdrop="faded" collapsibleTitle subtitle="Account and app settings." contentMaxWidth={600}>
        <AccountCard />
        <SyncCard />
        <UnitsCard />

        <ProfileSection icon="appearance" title="Appearance" description="Choose a theme or follow your phone.">
          <View className="flex-row flex-wrap gap-2">
            {APPEARANCES.map((t) => (
              <ProfileChoice
                key={t}
                label={t[0].toUpperCase() + t.slice(1)}
                selected={active === t}
                onPress={() => setAppearance(t)}
              />
            ))}
          </View>
        </ProfileSection>

        <AccountActions />

        <View className="gap-1">
          <Text className="font-semibold">Legal notices</Text>
          <Text className="text-sm text-muted-foreground">Based on GymMane by InlitX</Text>
          <Text className="text-sm text-muted-foreground">GymMane artwork is licensed under GPL-3.0-only.</Text>
        </View>

        {__DEV__ ? (
          <Link href="/lab" asChild>
            <Button variant="ghost" className="self-start">
              <Text>Open Design Lab</Text>
            </Button>
          </Link>
        ) : null}
      </Screen>
    </ProfileMotionProvider>
  );
}
