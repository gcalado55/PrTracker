import { Redirect, router } from 'expo-router';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import * as React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Uniwind, useCSSVariable, useUniwind } from 'uniwind';

import { Glass } from '@/components/glass/glass';
import { GlassTarget, type GlassTargetElement, type GlassTargetRef } from '@/components/glass/glass-backdrop';
import { Icon, ICONS, type IconName } from '@/components/icon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/**
 * Design Lab (dev builds only): every UI resource on one screen, so iOS and
 * Android can be compared side by side and checked in light and dark mode.
 * Each section has a testID so Maestro can screenshot it.
 */
export default function DesignLab() {
  const insets = useSafeAreaInsets();
  if (!__DEV__) return <Redirect href="/" />;

  return (
    <ScrollView
      className="bg-background"
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, paddingHorizontal: 20, gap: 28 }}>
      <View className="flex-row items-center justify-between">
        <Text className="font-bold text-[34px] tracking-tight">Design Lab</Text>
        <Button size="icon" variant="secondary" onPress={() => router.back()} accessibilityLabel="Close">
          <Icon name="close" size={20} />
        </Button>
      </View>
      <PlatformInfo />
      <ThemeSection />
      <TypeSection />
      <IconSection />
      <GlassSection />
      <ComponentSection />
      <SetGridSection />
    </ScrollView>
  );
}

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <View testID={`lab-${id}`} className="gap-3">
      <View>
        <Text className="font-semibold text-xl">{title}</Text>
        {note ? <Text className="text-muted-foreground text-sm">{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function PlatformInfo() {
  const { theme } = useUniwind();
  return (
    <View className="flex-row flex-wrap gap-2">
      <Badge variant="secondary"><Text>{Platform.OS} {String(Platform.Version)}</Text></Badge>
      <Badge variant="secondary"><Text>theme: {theme}</Text></Badge>
      <Badge variant={isLiquidGlassAvailable() ? 'default' : 'outline'}>
        <Text>{isLiquidGlassAvailable() ? 'Liquid Glass: native' : 'Liquid Glass: fallback'}</Text>
      </Badge>
    </View>
  );
}

function ThemeSection() {
  const { theme } = useUniwind();
  return (
    <Section id="theme" title="Theme tokens" note="Midnight and lime, from src/global.css. App tokens: primary-text, pr, glass, topo. See docs/style-guide.md.">
      <View className="flex-row gap-2">
        {(['light', 'dark'] as const).map((t) => (
          <Button key={t} size="sm" variant={theme === t ? 'default' : 'secondary'} onPress={() => Uniwind.setTheme(t)}>
            <Text className="capitalize">{t}</Text>
          </Button>
        ))}
        <Button size="sm" variant="ghost" onPress={() => Uniwind.setTheme('system')}>
          <Text>System</Text>
        </Button>
      </View>
      <View className="flex-row flex-wrap gap-3">
        {['background', 'foreground', 'card', 'primary', 'primary-text', 'secondary', 'muted', 'muted-foreground', 'accent', 'border', 'destructive', 'pr'].map(
          (name) => <Swatch key={name} name={name} />
        )}
      </View>
    </Section>
  );
}

function Swatch({ name }: { name: string }) {
  const value = useCSSVariable(`--color-${name}`);
  return (
    <View className="w-[72px] gap-1">
      <View className="border-border h-12 rounded-lg border" style={{ backgroundColor: typeof value === 'string' ? value : undefined }} />
      <Text className="text-[11px] font-medium" numberOfLines={1}>{name}</Text>
      <Text className="text-muted-foreground text-[10px]">{String(value ?? '?')}</Text>
    </View>
  );
}

const SAMPLE_WEIGHTS = [60, 62.5, 100, 102.5, 117.5, 140, 11.25, 8];

function TypeSection() {
  const [i, setI] = React.useState(0);
  React.useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % SAMPLE_WEIGHTS.length), 700);
    return () => clearInterval(id);
  }, []);
  const w = SAMPLE_WEIGHTS[i];

  return (
    <Section id="type" title="Typography: Switzer" note="One family, weights 400 / 500 / 600 / 700. Digits are tabular: the number below must not shift sideways.">
      <Text className="font-bold text-[34px] leading-[40px] tracking-tight">Monday Chest</Text>
      <Text className="font-semibold text-2xl">Bench Press</Text>
      <Text className="font-medium text-lg">4 sets · 8 reps · 90 s rest</Text>
      <Text className="text-base">Regular body text for notes and descriptions.</Text>
      <Text className="text-muted-foreground text-sm">Muted helper text, 14 px.</Text>
      <Card className="items-center py-6">
        <Text testID="lab-tabular-number" className="font-bold text-[56px] leading-[64px]">
          {w.toFixed(2).padStart(6, '0')} <Text className="text-muted-foreground text-2xl font-medium">kg</Text>
        </Text>
        <Text className="text-muted-foreground text-xs">Cycles through sample weights every 0.7 s</Text>
      </Card>
    </Section>
  );
}

function IconSection() {
  const names = Object.keys(ICONS) as IconName[];
  return (
    <Section id="icons" title="Icons: Phosphor" note="Same glyphs on iOS and Android. Top: regular (idle). Bottom: fill (active).">
      <View className="flex-row flex-wrap gap-y-3">
        {names.map((name) => (
          <View key={name} className="w-1/5 items-center gap-1">
            <Icon name={name} size={26} />
            <Icon name={name} size={26} weight="fill" />
            <Text className="text-muted-foreground text-[10px]">{name}</Text>
          </View>
        ))}
      </View>
      <View className="flex-row gap-4">
        <Icon name="pr" size={28} weight="fill" color="pr" />
        <Icon name="done" size={28} weight="bold" color="primary-text" />
        <Icon name="close" size={28} color="destructive" />
      </View>
    </Section>
  );
}

const STRIPES = ['#f97316', '#0ea5e9', '#22c55e', '#a855f7', '#ef4444', '#eab308', '#14b8a6', '#ec4899'];

/**
 * Colorful backdrop for the glass samples. On Android the stripes sit in their
 * own <GlassTarget>, and the glass is a SIBLING of it (never inside it, or the
 * blur would draw itself recursively and crash the renderer).
 */
function BusyBackdrop({ children }: { children: (target: GlassTargetRef) => React.ReactNode }) {
  const target = React.useRef<GlassTargetElement>(null);
  return (
    <View className="h-56 overflow-hidden rounded-3xl">
      <GlassTarget ref={target} style={StyleSheet.absoluteFill}>
        <View className="absolute inset-0 flex-row">
          {STRIPES.map((c) => (
            <View key={c} className="flex-1" style={{ backgroundColor: c }} />
          ))}
        </View>
        <View className="absolute inset-0 justify-around px-3">
          {['BENCH 100 KG', 'SQUAT 140 KG', 'DEADLIFT 180 KG'].map((t) => (
            <Text key={t} className="font-bold text-3xl text-white">{t}</Text>
          ))}
        </View>
      </GlassTarget>
      <View className="flex-1 flex-row items-center justify-center gap-3 p-4">{children(target)}</View>
    </View>
  );
}

function GlassSection() {
  return (
    <Section
      id="glass"
      title="Glass"
      note="Left: what this device renders (native Liquid Glass on iOS 26+). Right: the fallback used on Android and older iOS. On Android both sides are the fallback.">
      <BusyBackdrop>
        {(target) => (
          <>
            <Glass radius={28} interactive blurTarget={target} style={{ flex: 1, height: 120, alignItems: 'center', justifyContent: 'center' }}>
              <Text className="font-semibold">Device glass</Text>
            </Glass>
            <Glass radius={28} forceFallback blurTarget={target} style={{ flex: 1, height: 120, alignItems: 'center', justifyContent: 'center' }}>
              <Text className="font-semibold">Fallback</Text>
            </Glass>
          </>
        )}
      </BusyBackdrop>
    </Section>
  );
}

function ComponentSection() {
  const [on, setOn] = React.useState(true);
  return (
    <Section id="components" title="Components: React Native Reusables">
      <View className="flex-row flex-wrap gap-2">
        <Button><Text>Start workout</Text></Button>
        <Button variant="secondary"><Text>Secondary</Text></Button>
        <Button variant="outline"><Text>Outline</Text></Button>
        <Button variant="ghost"><Text>Ghost</Text></Button>
        <Button variant="destructive"><Text>Delete</Text></Button>
      </View>
      <View className="flex-row flex-wrap gap-2">
        <Badge><Text>Default</Text></Badge>
        <Badge variant="secondary"><Text>Secondary</Text></Badge>
        <Badge variant="outline"><Text>Outline</Text></Badge>
        <Badge className="bg-pr"><Text className="text-pr-foreground">PR</Text></Badge>
      </View>
      <Card>
        <CardHeader>
          <CardTitle>Log body weight</CardTitle>
          <CardDescription>Card + Label + Input + Switch + Progress</CardDescription>
        </CardHeader>
        <CardContent className="gap-4">
          <View className="gap-1.5">
            <Label nativeID="weight">Weight (kg)</Label>
            <Input aria-labelledby="weight" keyboardType="decimal-pad" placeholder="82.4" />
          </View>
          <View className="flex-row items-center justify-between">
            <Label nativeID="reminder">Daily reminder</Label>
            <Switch aria-labelledby="reminder" checked={on} onCheckedChange={setOn} />
          </View>
          <Separator />
          <View className="gap-1.5">
            <Text className="text-muted-foreground text-sm">Workout progress · 3 of 5 exercises</Text>
            <Progress value={60} />
          </View>
        </CardContent>
      </Card>
    </Section>
  );
}

type SetRow = { set: number; previous: string; kg: string; reps: string; done: boolean; pr?: boolean };

const INITIAL_SETS: SetRow[] = [
  { set: 1, previous: '80 × 8', kg: '80', reps: '8', done: true },
  { set: 2, previous: '85 × 6', kg: '85', reps: '6', done: true },
  { set: 3, previous: '87.5 × 5', kg: '90', reps: '5', done: false, pr: true },
  { set: 4, previous: '87.5 × 4', kg: '', reps: '', done: false },
];

function SetGridSection() {
  const [rows, setRows] = React.useState(INITIAL_SETS);
  const toggle = (i: number) => setRows((r) => r.map((row, j) => (j === i ? { ...row, done: !row.done } : row)));

  return (
    <Section id="set-grid" title="Set grid prototype" note="The core logging row: Set · Previous · kg · Reps · done. Tap ✓ to complete a set.">
      <Card className="gap-0 py-3">
        <View className="flex-row items-center px-4 pb-2">
          <Text className="text-muted-foreground w-10 text-xs font-medium">SET</Text>
          <Text className="text-muted-foreground flex-1 text-xs font-medium">PREVIOUS</Text>
          <Text className="text-muted-foreground w-20 text-center text-xs font-medium">KG</Text>
          <Text className="text-muted-foreground w-16 text-center text-xs font-medium">REPS</Text>
          <View className="w-10" />
        </View>
        {rows.map((row, i) => (
          <View key={row.set} className={cn('flex-row items-center px-4 py-1.5', row.done && 'bg-accent')}>
            <View className="w-10 flex-row items-center gap-1">
              <Text className="font-semibold">{row.set}</Text>
              {row.pr ? <Icon name="pr" size={14} weight="fill" color="pr" /> : null}
            </View>
            <Text className="text-muted-foreground flex-1 text-sm">{row.previous}</Text>
            <View className="w-20 px-1">
              <Input className="h-9 text-center font-semibold" defaultValue={row.kg} placeholder="–" keyboardType="decimal-pad" />
            </View>
            <View className="w-16 px-1">
              <Input className="h-9 text-center font-semibold" defaultValue={row.reps} placeholder="–" keyboardType="number-pad" />
            </View>
            <View className="w-10 items-end">
              <Pressable
                onPress={() => toggle(i)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: row.done }}
                className={cn('h-8 w-8 items-center justify-center rounded-lg', row.done ? 'bg-primary' : 'bg-muted')}>
                <Icon name="done" size={18} weight="bold" color={row.done ? 'primary-foreground' : 'muted-foreground'} />
              </Pressable>
            </View>
          </View>
        ))}
      </Card>
    </Section>
  );
}
