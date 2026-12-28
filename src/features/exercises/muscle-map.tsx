import Animated, { Easing, interpolateColor, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { MotionSection } from './exercise-motion';
import * as React from 'react';
import { Platform, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { labelChoice } from './exercise-editor';
import { musclesByRegion, type Exercise } from './exercise-model';

type Part = [string, string];
// Left half in a 160 x 310 view box. Mirror around the spine for paired muscles.
const silhouette = 'M80 4 Q65 4 66 22 Q62 20 65 29 L69 34 L71 44 Q69 48 54 52 Q37 56 37 75 Q29 85 31 98 Q24 106 23 116 L16 136 L6 143 Q1 149 7 147 L12 144 L6 156 Q4 165 12 161 L21 151 L24 139 L39 117 L45 106 L53 89 L58 110 L55 129 Q43 161 55 195 L56 208 Q47 229 58 258 L61 282 L49 294 Q43 301 56 302 L72 298 L72 286 L70 272 Q79 242 72 219 L74 198 L79 155 L80 153 Z';
const arm: Part = ['forearms','M32 98 Q22 106 22 121 L17 136 L23 138 Q29 125 36 116 L41 103 L36 107 L25 126 L34 105 Z'];
const front: Part[] = [
  ['traps','M71 45 L56 52 L76 56 Z'],
  ['side_delts','M58 52 Q36 53 37 78 L43 72 Z'],
  ['front_delts','M58 52 Q46 56 40 74 Q51 74 56 66 L62 55 Z'],
  ['upper_chest','M62 55 Q77 55 79 61 L79 66 Q65 61 57 66 Z'],
  ['mid_chest','M57 66 Q67 62 79 66 L79 77 Q70 84 53 73 Z'],
  ['lower_chest','M53 73 Q69 83 79 77 Q75 91 59 82 Z'],
  ['biceps','M51 73 Q39 73 34 87 Q30 96 36 105 Q46 100 51 73 Z M53 76 Q51 93 40 103 Q48 100 54 86 Z'],
  arm,
  ['obliques','M54 79 L66 87 Q62 104 67 119 L57 110 L60 98 Z M57 113 Q66 124 75 129 L79 146 Q63 140 55 126 Z'],
  ['abs','M79 83 Q66 83 66 95 L79 92 Z M79 93 L66 96 L66 105 L79 103 Z M79 104 L66 106 Q65 118 79 118 Z M79 119 L67 118 Q70 133 79 145 Z'],
  ['adductors','M64 137 L79 149 Q78 169 72 183 Q70 155 64 137 Z'],
  ['quads','M55 128 Q41 161 57 196 Q61 172 55 128 Z M56 130 Q73 145 66 185 L60 200 Q63 170 56 130 Z M71 158 Q79 181 69 204 L64 198 Z'],
  ['calves','M57 211 Q48 234 62 275 Q58 237 66 212 Z M69 209 Q80 234 68 265 L66 281 Q60 246 69 209 Z'],
];
const back: Part[] = [
  ['traps','M74 29 Q70 49 58 53 Q69 59 70 71 L79 92 L79 50 L77 30 Z'],
  ['rear_delts','M58 52 Q39 53 38 74 Q52 74 63 56 Z'],
  ['upper_back','M63 57 L72 79 L63 91 Q49 86 53 71 Z'],
  ['lats','M53 76 Q59 96 72 81 L78 95 L66 115 Q54 106 53 76 Z'],
  ['lower_back','M79 93 Q60 111 69 130 L79 141 Z'],
  ['triceps','M51 73 L40 75 Q28 91 35 104 Q42 107 46 94 L43 88 L40 95 L42 80 L48 91 Z'],
  arm,
  ['abductors','M57 117 Q68 116 71 133 Q57 127 51 146 Z'],
  ['glutes','M52 143 Q63 119 79 144 L79 156 Q68 164 51 162 Z'],
  ['hamstrings','M52 163 L64 162 Q68 194 57 205 Q49 185 52 163 Z M65 162 L78 158 Q75 191 69 209 L62 202 Q69 190 65 162 Z'],
  ['calves','M58 209 Q48 225 56 245 Q66 248 65 226 Z M68 211 Q80 228 71 249 Q61 247 68 211 Z M56 246 L65 249 L72 251 L66 281 L62 280 Z'],
];

// Vertical center and visible height in the original SVG coordinates.
const frames: Record<string, [number, number]> = {
  chest: [71, 106], upper_chest: [64, 100], mid_chest: [72, 100], lower_chest: [80, 100],
  shoulders: [66, 119], arms: [92, 130], forearms: [117, 148], core: [110, 106],
  back: [87, 120], traps: [62, 106], lower_back: [115, 106], lats: [93, 110],
  legs: [201, 180], quads: [165, 120], glutes: [146, 102], calves: [248, 116],
  hamstrings: [184, 116], abductors: [145, 106], adductors: [163, 106],
};
const rear = new Set(['back','traps','rear_delts','triceps','lower_back','upper_back','lats','glutes','hamstrings','calves','abductors']);
const height = 288;

function FocusFigure({ target, children }: React.PropsWithChildren<{target:string}>) {
  const region = Object.entries(musclesByRegion).find(([, ids]) => (ids as readonly string[]).includes(target))?.[0];
  const frame = frames[target] ?? frames[region ?? ''];
  const [center, span] = frame ?? [155,310];
  const [focused, setFocused] = React.useState(!!frame);
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced && focused ? 1 : 0);
  React.useEffect(() => {
    const to = focused ? 1 : 0;
    progress.set(reduced ? to : withTiming(to, {duration: 390, easing: Easing.inOut(Easing.cubic)}));
  }, [focused, progress, reduced]);
  const camera = useAnimatedStyle(() => ({
    transform: [
      {translateY: progress.get() * (155-center) * height / span},
      {scale: 1 + progress.get() * (310/span - 1)},
    ],
  }));
  const action = focused ? 'Show full body' : 'Focus on ' + labelChoice(target);
  return <MotionSection>
    <Pressable disabled={!frame} accessibilityRole={frame ? 'button' : 'image'}
      accessibilityLabel={frame ? action : 'Full body'} onPress={() => setFocused(!focused)}>
      <View style={{height,overflow:'hidden'}} pointerEvents="none">
        <Animated.View style={[{height},camera]}>{children}</Animated.View>
      </View>
      {!!frame && <Text className="text-center text-xs text-muted-foreground pt-2">{action}</Text>}
    </Pressable>
  </MotionSection>;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
function NativeMuscle({selected, dim, ink, accent, edge, ...props}: {
  selected:boolean; dim:boolean; ink:string; accent:string; edge:string;
  d:string; transform?:string; accessibilityLabel:string; onPress:()=>void;
}) {
  const reduced = useReducedMotion();
  const amount = useSharedValue(selected ? 1 : 0);
  const opacity = useSharedValue(dim ? 0.16 : 0.24);
  React.useEffect(() => {
    const strength = selected ? 1 : 0;
    const base = dim ? 0.16 : 0.24;
    amount.set(reduced ? strength : withTiming(strength,{duration:250}));
    opacity.set(reduced ? base : withTiming(base,{duration:250}));
  },[amount, opacity, selected, dim, reduced]);
  const animatedProps = useAnimatedProps(() => ({
    fill: interpolateColor(amount.get(),[0,1],[ink,accent]),
    stroke: interpolateColor(amount.get(),[0,1],[edge,accent]),
    fillOpacity: opacity.get() + amount.get()*0.24,
  }));
  return <AnimatedPath {...props} animatedProps={animatedProps} strokeLinejoin="round"/>;
}

type Props = {
  preview?: boolean;
  rows: Exercise[];
  region: string | null;
  muscle: string | null;
  onRegion: (value: string | null) => void;
  onMuscle: (value: string | null) => void;
};
export function MuscleMap({preview, rows, region, muscle, onRegion, onMuscle}: Props) {
  const [expanded, setExpanded] = React.useState(true);
  const ink = String(useCSSVariable('--color-foreground'));
  const edge = String(useCSSVariable('--color-background'));
  const accent = String(useCSSVariable('--color-primary-text'));
  const group: readonly string[] = region ? musclesByRegion[region as keyof typeof musclesByRegion] ?? [] : [];
  const reduced = useReducedMotion();
  const target = muscle ?? region ?? 'full_body';
  function figure(parts: Part[], side: string) {
    const paths = [false,true].flatMap(mirror => {
      const transform = mirror ? 'translate(160 0) scale(-1 1)' : undefined;
      const base = { d:silhouette, transform, fill:ink, fillOpacity:0.18 };
      const body = Platform.OS === 'web' ? <path key={String(mirror)} {...base}/> : <Path key={String(mirror)} {...base}/>;
      return [body, ...parts.map(([id,d]) => {
        const selected = muscle === id || group.includes(id);
        const toggle = () => onMuscle(muscle === id ? null : id);
        const key = id + String(mirror);
        const dim = !selected && (!!muscle || group.length > 0);
        const props = { d, transform, fill:selected ? accent : ink, fillOpacity:selected ? 0.48 : dim ? 0.16 : 0.24,
          stroke:selected ? accent : edge, strokeWidth:1, strokeLinejoin:'round' as const };
        if (preview) return Platform.OS === 'web' ? <path key={key} {...props}/> : <Path key={key} {...props}/>;
        return Platform.OS === 'web'
          ? <path key={key} {...props} style={{transition: reduced ? 'none' : 'fill 250ms ease, fill-opacity 250ms ease, stroke 250ms ease'}}
              role="button" tabIndex={mirror ? -1 : 0} aria-label={labelChoice(id)} aria-pressed={selected}
              onMouseDown={event => event.preventDefault()} onClick={toggle} onKeyDown={event => { if (['Enter',' '].includes(event.key)) { event.preventDefault(); toggle(); } }}/>
          : <NativeMuscle key={key} d={d} transform={transform} selected={selected} dim={dim} ink={ink} accent={accent} edge={edge} onPress={toggle} accessibilityLabel={labelChoice(id)}/>;
      })];
    });
    return <View className="flex-1 items-center gap-1">
      {Platform.OS === 'web' ? <svg width="100%" height={preview ? height : 266} viewBox="0 0 160 310" aria-label={side}>{paths}</svg>
        : <Svg accessibilityLabel={side} width="100%" height={preview ? height : 266} viewBox="0 0 160 310">{paths}</Svg>}
    </View>;
  }
  if (preview) return <FocusFigure key={target} target={target}>
    {rear.has(target) ? figure(back,'Back') : figure(front,'Front')}
  </FocusFigure>;
  return <MotionSection>
    {expanded && <View className="flex-row gap-2">{figure(front,'Front')}{figure(back,'Back')}</View>}
    <View className="flex-row items-center justify-center gap-2">
      {['full_body','cardio'].map(r => {
        const count = rows.filter(x => !x.archived_at && x.body_region===r).length;
        return <Pressable key={r} accessibilityRole="button" accessibilityState={{selected:region===r}} accessibilityLabel={labelChoice(r)+' '+count+' exercises'}
          onPress={() => onRegion(region===r ? null : r)} className={region===r ? 'bg-accent min-h-10 justify-center rounded-lg px-3' : 'bg-foreground/5 min-h-10 justify-center rounded-lg px-3'}>
          <Text className={region===r ? 'text-primary-text text-sm font-semibold' : 'text-foreground text-sm'}>{labelChoice(r)} · {count}</Text>
        </Pressable>;
      })}
      <Pressable accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse muscle map' : 'Expand muscle map'}
        accessibilityState={{ expanded }} className="size-11 items-center justify-center" onPress={() => setExpanded(!expanded)}>
        <View style={{ transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}>
          <Icon name="next" size={18} color="muted-foreground" weight="bold" />
        </View>
      </Pressable>
    </View>
  </MotionSection>;
}
