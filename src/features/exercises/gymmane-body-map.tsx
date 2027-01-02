import * as React from 'react';
import { Platform, Pressable, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { useReducedMotion } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import { Text } from '@/components/ui/text';
import { labelChoice } from './exercise-editor';
import { bodyBase, bodyLite, bodyFills } from './gymmane-body-art';
import { BODY_HEIGHT, BODY_WIDTH, prepareContours } from './body-hit';
import { chestSections, isChestSection } from './chest-sections';

type Choice = { kind: 'muscle' | 'region'; id: string };
export const bodyChoices: Record<string, Choice> = {
  biceps: { kind: 'muscle', id: 'biceps' },
  forearm: { kind: 'muscle', id: 'forearms' },
  chest: { kind: 'region', id: 'chest' },
  upper_chest: { kind: 'muscle', id: 'upper_chest' },
  mid_chest: { kind: 'muscle', id: 'mid_chest' },
  lower_chest: { kind: 'muscle', id: 'lower_chest' },
  triceps: { kind: 'muscle', id: 'triceps' },
  abdomen: { kind: 'muscle', id: 'abs' },
  obliques: { kind: 'muscle', id: 'obliques' },
  quads: { kind: 'muscle', id: 'quads' },
  shoulders: { kind: 'region', id: 'shoulders' },
  calves: { kind: 'muscle', id: 'calves' },
  trapezius: { kind: 'muscle', id: 'traps' },
  back: { kind: 'region', id: 'back' },
  lowerback: { kind: 'muscle', id: 'lower_back' },
  hamstrings: { kind: 'muscle', id: 'hamstrings' },
  glutes: { kind: 'muscle', id: 'glutes' },
};
const regionGroups: Record<string, string[]> = {
  chest: chestSections.map(section => section.key), shoulders: ['shoulders'], back: ['trapezius', 'back', 'lowerback'],
  arms: ['biceps', 'triceps', 'forearm'], core: ['abdomen', 'obliques'],
  legs: ['quads', 'hamstrings', 'glutes', 'calves'],
};
const fills = prepareContours(bodyFills);

function blend(a: string, b: string, amount: number) {
  if (!/^#[\da-f]{6}$/i.test(a) || !/^#[\da-f]{6}$/i.test(b)) return a;
  const channel = (i: number) => Math.round(parseInt(a.slice(i, i+2), 16) * (1-amount)
    + parseInt(b.slice(i, i+2), 16) * amount).toString(16).padStart(2, '0');
  return '#' + channel(1) + channel(3) + channel(5);
}

function selectedGroups(muscle: string | null, region: string | null): string[] {
  if (muscle && isChestSection(muscle)) return [muscle];
  if (muscle?.includes('delts')) return ['shoulders'];
  if (muscle === 'lats' || muscle === 'upper_back') return ['back'];
  if (muscle) {
    const key = Object.keys(bodyChoices).find(key => bodyChoices[key].kind === 'muscle' && bodyChoices[key].id === muscle);
    return key ? [key] : [];
  }
  return region ? regionGroups[region] ?? [] : [];
}

function focusBox(key: string | undefined) {
  const points = fills.filter(shape => shape.key === (key && isChestSection(key) ? 'chest' : key)).flatMap(shape => shape.points);
  if (!points.length) return null;
  const left = Math.min(...points.map(p => p.x)) - 12;
  const top = Math.min(...points.map(p => p.y)) - 12;
  const width = Math.max(...points.map(p => p.x)) - left + 12;
  const height = Math.max(...points.map(p => p.y)) - top + 12;
  return { left, top, width, height };
}

export function GymManeBodyMap({ muscle, region, preview = false, ink, accent, onMuscle, onRegion, heat, focus, onFocus }: {
  muscle: string | null; region: string | null; preview?: boolean;
  ink: string; accent: string; onMuscle: (id: string | null) => void; onRegion: (id: string | null) => void;
  heat?: Record<string, number>; focus?: string | null; onFocus?: (id: string | null) => void;
}) {
  const surface = String(useCSSVariable('--color-card'));
  const muted = String(useCSSVariable('--color-muted-foreground'));
  const reduced = useReducedMotion();
  const clipPrefix = 'chest-' + React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [focused, setFocused] = React.useState(true);
  const groups = selectedGroups(muscle, region);
  const box = preview && focused && groups.length === 1 ? focusBox(groups[0]) : null;
  const viewBox = box ? `${box.left} ${box.top} ${box.width} ${box.height}` : `0 0 ${BODY_WIDTH} ${BODY_HEIGHT}`;
  const idle = blend(surface, muted, 0.32);
  const base = blend(surface, ink, 0.05);
  const lite = blend(surface, ink, 0.14);

  function select(key: string) {
    if (preview) return;
    if (heat) {
      const group = isChestSection(key) && !heat[key] && heat.chest ? 'chest' : key;
      onFocus?.(focus === group ? null : group);
      return;
    }
    const choice = bodyChoices[key];
    if (!choice) return;
    if (choice.kind === 'muscle') onMuscle(muscle === choice.id ? null : choice.id);
    else onRegion(region === choice.id && !muscle ? null : choice.id);
  }
  function color(key: string) {
    const level = Math.max(0, Math.min(1, heat?.[key] ?? 0));
    return heat ? (level ? blend(idle, accent, 0.28 + 0.72 * level) : idle)
      : groups.includes(key) ? accent : idle;
  }
  function sectionColor(key: string) {
    if (heat && heat[key]) return color(key);
    return !heat && groups.includes(key) ? accent : 'transparent';
  }
  const drawing = Platform.OS === 'web'
    ? <svg width="100%" height="100%" viewBox={viewBox} aria-label="Muscle map" role={preview ? 'img' : 'group'}
        style={{ display: 'block' }}>
        <defs>{chestSections.map(section => <clipPath key={section.key} id={clipPrefix + section.key}>
          <rect x={0} y={section.top} width={BODY_WIDTH} height={section.bottom - section.top}/>
        </clipPath>)}</defs>
        {[...bodyBase, ...bodyLite].map((d, i) => <path key={'base'+i} d={d}
          fill={i < bodyBase.length ? base : lite} pointerEvents="none"/>)}
        {Object.entries(bodyFills).map(([key, paths]) => key === 'chest' ? <React.Fragment key={key}>
          {paths.map((d, i) => <path key={i} d={d} fill={heat ? color('chest') : idle}
            stroke={heat && focus === 'chest' ? accent : undefined} strokeWidth={1.5} pointerEvents="none"/>)}
          {chestSections.map(section => <g key={section.key} clipPath={`url(#${clipPrefix + section.key})`}
            role={preview ? undefined : 'button'} tabIndex={preview ? undefined : 0}
            aria-label={preview ? undefined : labelChoice(section.key)}
            aria-pressed={preview ? undefined : heat
              ? focus === section.key || (focus === 'chest' && !heat[section.key])
              : groups.includes(section.key)}
            onMouseDown={preview ? undefined : event => event.preventDefault()}
            onClick={preview ? undefined : () => select(section.key)}
            onKeyDown={preview ? undefined : event => {
              if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(section.key); }
            }} style={{ cursor: preview ? 'default' : 'pointer' }}>
            {paths.map((d, i) => <path key={i} d={d} fill={sectionColor(section.key)}
              stroke={heat && focus === section.key ? accent : undefined} strokeWidth={1.5}/>)}
          </g>)}
        </React.Fragment> : <g key={key}
          role={preview ? undefined : 'button'} tabIndex={preview ? undefined : 0}
          aria-label={preview ? undefined : labelChoice(bodyChoices[key].id)}
          aria-pressed={preview ? undefined : heat ? focus === key : groups.includes(key)}
          onMouseDown={preview ? undefined : event => event.preventDefault()}
          onClick={preview ? undefined : () => select(key)}
          onKeyDown={preview ? undefined : event => {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(key); }
          }} style={{ cursor: preview ? 'default' : 'pointer' }}>
          {paths.map((d, i) => <path key={i} d={d} fill={color(key)}
            stroke={heat && focus === key ? accent : undefined} strokeWidth={1.5}
            style={{ transition: reduced ? 'none' : 'fill 220ms ease' }}/>)}
        </g>)}
      </svg>
    : <Svg width="100%" height="100%" viewBox={viewBox} accessibilityLabel="Muscle map">
        <Defs>{chestSections.map(section => <ClipPath key={section.key} id={clipPrefix + section.key}>
          <Rect x={0} y={section.top} width={BODY_WIDTH} height={section.bottom - section.top}/>
        </ClipPath>)}</Defs>
        {[...bodyBase, ...bodyLite].map((d, i) => <Path key={'base'+i} d={d}
          fill={i < bodyBase.length ? base : lite} pointerEvents="none"/>)}
        {Object.entries(bodyFills).map(([key, paths]) => key === 'chest' ? <React.Fragment key={key}>
          {paths.map((d, i) => <Path key={i} d={d} fill={heat ? color('chest') : idle}
            stroke={heat && focus === 'chest' ? accent : undefined} strokeWidth={1.5} pointerEvents="none"/>)}
          {chestSections.map(section => <G key={section.key} clipPath={`url(#${clipPrefix + section.key})`}>
            {paths.map((d, i) => <Path key={i} d={d} fill={sectionColor(section.key)}
              stroke={heat && focus === section.key ? accent : undefined} strokeWidth={1.5}
              onPress={preview ? undefined : () => select(section.key)}
              accessible={!preview && i === 0} accessibilityLabel={labelChoice(section.key)}/>)}
          </G>)}
        </React.Fragment> : paths.map((d, i) =>
          <Path key={key+i} d={d} fill={color(key)} stroke={heat && focus === key ? accent : undefined}
            strokeWidth={1.5} onPress={preview ? undefined : () => select(key)}
            accessible={!preview && i === 0} accessibilityLabel={labelChoice(bodyChoices[key].id)}/>
        ))}
      </Svg>;

  if (preview) return <Pressable disabled={groups.length !== 1} accessibilityRole="button"
    accessibilityLabel={focused ? 'Show full body' : 'Focus on ' + labelChoice(muscle ?? region ?? '')}
    onPress={() => setFocused(value => !value)}>
    <View style={{ height: 288 }}>{drawing}</View>
    {groups.length === 1 ? <Text className="pt-2 text-center text-xs text-muted-foreground">
      {focused ? 'Show full body' : 'Focus on ' + labelChoice(muscle ?? region ?? '')}
    </Text> : null}
  </Pressable>;

  const canvasStyle = { width: '100%' as const, aspectRatio: BODY_WIDTH / BODY_HEIGHT, maxWidth: 440, alignSelf: 'center' as const };
  return <View style={canvasStyle}>{drawing}</View>;
}
