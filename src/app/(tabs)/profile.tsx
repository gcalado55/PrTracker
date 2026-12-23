import { Link } from 'expo-router';
import { View } from 'react-native';
import { Uniwind, useUniwind } from 'uniwind';

import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { SyncCard } from '@/db/sync-card';
import { AccountActions, AccountCard } from '@/features/auth/account-card';
import { ProfileMotionProvider } from '@/features/profile/profile-motion';
import { ProfileChoice, ProfileSection } from '@/features/profile/profile-section';
import { UnitsCard } from '@/features/weight/units-card';

const THEMES = ['system', 'light', 'dark'] as const;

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
            {THEMES.map((t) => (
              <ProfileChoice
                key={t}
                label={t[0].toUpperCase() + t.slice(1)}
                selected={active === t}
                onPress={() => Uniwind.setTheme(t)}
              />
            ))}
          </View>
        </ProfileSection>

        <AccountActions />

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
