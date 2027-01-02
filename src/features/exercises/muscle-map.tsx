import { MotionSection } from './exercise-motion';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icon';
import { Text } from '@/components/ui/text';
import { labelChoice } from './exercise-editor';
import type { Exercise } from './exercise-model';
import { GymManeBodyMap } from './gymmane-body-map';

type Props = {
  preview?: boolean;
  archived?: boolean;
  rows: Exercise[];
  region: string | null;
  muscle: string | null;
  onRegion: (value: string | null) => void;
  onMuscle: (value: string | null) => void;
};
export function MuscleMap({preview, archived = false, rows, region, muscle, onRegion, onMuscle}: Props) {
  const [expanded, setExpanded] = React.useState(true);
  const ink = String(useCSSVariable('--color-foreground'));
  const accent = String(useCSSVariable('--color-primary-text'));
  if (preview) return <MotionSection>
    <GymManeBodyMap preview muscle={muscle} region={region} ink={ink} accent={accent} onMuscle={onMuscle} onRegion={onRegion}/>
  </MotionSection>;
  const selectedLabel = muscle ? labelChoice(muscle) : region ? labelChoice(region) : null;
  return <MotionSection><View className="gap-3">
    <View className="flex-row items-center justify-between gap-2">
      <View className="min-w-0 flex-1 gap-1">
        <Text role="heading" aria-level={2} className="text-lg font-semibold">Muscle map</Text>
        <Text className="text-muted-foreground text-sm">Filter exercises by muscle</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={expanded ? 'Collapse muscle map' : 'Expand muscle map'}
        accessibilityState={{expanded}} className="size-12 items-center justify-center rounded-full active:bg-foreground/10"
        onPress={()=>{setExpanded(value=>!value);}}>
        <View style={{transform:[{rotate:expanded?'-90deg':'90deg'}]}}>
          <Icon name="next" size={20} color="muted-foreground" weight="bold"/>
        </View>
      </Pressable>
    </View>
    {expanded ? <>
      <GymManeBodyMap muscle={muscle} region={region} ink={ink} accent={accent} onMuscle={onMuscle} onRegion={onRegion}/>
      {/* Keep this row in place so selecting a muscle cannot shift the canvas. */}
      <View className={selectedLabel
        ? "bg-accent min-h-12 flex-row items-center justify-between rounded-xl pl-3"
        : "min-h-12 items-center justify-center"}>
        <Text accessibilityLiveRegion="polite" className={selectedLabel
          ? "text-primary-text flex-1 font-semibold"
          : "text-muted-foreground text-center text-sm"}>
          {selectedLabel ?? 'Tap a muscle to filter exercises.'}
        </Text>
        {selectedLabel ? <Pressable accessibilityRole="button" accessibilityLabel="Clear muscle map selection"
          className="size-12 items-center justify-center" onPress={()=>{onMuscle(null);onRegion(null);}}>
          <Icon name="close" size={18} color="primary-text" weight="bold"/>
        </Pressable> : null}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {(['full_body','cardio','other'] as const).map(r=>{
          const count=rows.filter(x=>!!x.archived_at===archived && (x.body_region ?? 'other')===r).length;
          if(!count && region!==r) return null;
          return <Pressable key={r} accessibilityRole="button" accessibilityState={{selected:region===r}}
            accessibilityLabel={labelChoice(r)+' '+count+' exercises'} onPress={()=>onRegion(region===r?null:r)}
            className={region===r?'bg-accent min-h-12 flex-row items-center gap-1 rounded-lg px-3':'bg-foreground/5 min-h-12 flex-row items-center gap-1 rounded-lg px-3'}>
            <Text className={region===r?'text-primary-text font-semibold':'text-foreground'}>{labelChoice(r)}</Text>
            <Text className="text-muted-foreground text-sm">{count}</Text>
          </Pressable>;
        })}
      </View>
    </>:null}
  </View></MotionSection>;
}

