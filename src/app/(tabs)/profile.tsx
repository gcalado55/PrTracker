import { Link } from 'expo-router';
import { View } from 'react-native';
import { Uniwind, useUniwind } from 'uniwind';

import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { GlassCard } from '@/components/glass/glass-card';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { SyncCard } from '@/db/sync-card';
import { AccountCard } from '@/features/auth/account-card';
import { UnitsCard } from '@/features/weight/units-card';

const THEMES = ['system', 'light', 'dark'] as const;

export default function ProfileScreen() {
  const { theme, hasAdaptiveThemes } = useUniwind();
  const active = hasAdaptiveThemes ? 'system' : theme;

  return (
    <Screen title="Profile" backdropRoute="profile" subtitle="Settings and trainer mode.">
      <AccountCard />
      <SyncCard />
      <UnitsCard />

      <GlassCard>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Follow the phone, or force light or dark.</CardDescription>
        </CardHeader>
        <CardContent>
          <View className="flex-row gap-2">
            {THEMES.map((t) => (
              <Button key={t} size="sm" variant={active === t ? 'default' : 'secondary'} onPress={() => Uniwind.setTheme(t)}>
                <Text className="capitalize">{t}</Text>
              </Button>
            ))}
          </View>
        </CardContent>
      </GlassCard>

      {__DEV__ ? (
        <Link href="/lab" asChild>
          <Button variant="outline">
            <Icon name="next" size={18} />
            <Text>Open Design Lab</Text>
          </Button>
        </Link>
      ) : null}
    </Screen>
  );
}
