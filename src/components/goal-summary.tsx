import * as React from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TITLE_MAX_SCALE } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useLargeText } from '@/components/use-large-text';

/** The drawings' height: the same as the text and button beside them with a goal set. */
export const VISUAL_HEIGHT = 188;
/** Between the halves, as between the tiles and buttons under them. */
const GAP = 12;
const PAGE_PADDING = 20;
/** On a tablet or a wide window the drawing stops growing. */
const MAX_VISUAL_WIDTH = 200;

type Props = {
  /** Starts every testID: `<testID>-total`, `-reached`, `-left`, `-goal-set` and `-goal-edit`. */
  testID: string;
  /** A drawing of how close the goal is, as wide as half the page. The text says the same, so it's hidden from screen readers. */
  visual: (width: number) => React.ReactNode;
  /** Null shows a dash. */
  value: string | null;
  unit: string;
  /** Under the value: when it was measured. */
  when?: string;
  /** `detail` is the goal and the share done; `left` what's still to go. */
  goal: { detail: string; left: string; reached: boolean } | null;
  /** Instead of the goal's lines, when there's none to show. */
  hint?: string | null;
  /** `name` completes "Set …" and "Edit …" for screen readers. */
  button: { name: string; isSet: boolean; disabled?: boolean; onPress: () => void } | null;
};

/**
 * Where you are against a goal: a drawing, the big number, what's left and the goal's button.
 * Two equal halves, in line with the pairs of tiles or buttons under it. Used on Progress and Water.
 */
export function GoalSummary({ testID, visual, value, unit, when, goal, hint, button }: Props) {
  const large = useLargeText();
  const { width } = useWindowDimensions();
  const half = Math.min((width - PAGE_PADDING * 2 - GAP) / 2, MAX_VISUAL_WIDTH);
  return (
    <View className={large ? 'gap-4' : 'flex-row items-center'} style={large ? undefined : { gap: GAP }}>
      {visual(half)}
      <View className={`justify-between gap-3 ${large ? '' : 'flex-1 self-stretch'}`}>
        <View accessible accessibilityLiveRegion={Platform.OS === 'web' ? 'polite' : undefined} className="gap-1">
          <View className="flex-row flex-wrap items-baseline gap-x-1.5">
            <Text testID={`${testID}-total`} maxFontSizeMultiplier={TITLE_MAX_SCALE} className="text-primary-text font-bold text-[44px] leading-[52px]">
              {value ?? '–'}
            </Text>
            <Text className="text-muted-foreground font-medium text-lg">{unit}</Text>
          </View>
          {when ? <Text className="text-muted-foreground text-sm">{when}</Text> : null}
          {goal ? (
            <>
              <Text className="text-muted-foreground text-sm">{goal.detail}</Text>
              {goal.reached ? (
                <View className="flex-row items-center gap-1.5">
                  <Icon name="done" size={18} weight="bold" color="primary-text" />
                  <Text testID={`${testID}-reached`} className="font-semibold">Goal reached</Text>
                </View>
              ) : (
                <Text testID={`${testID}-left`} className="font-semibold">{`${goal.left} to go`}</Text>
              )}
            </>
          ) : hint ? (
            <Text className="text-muted-foreground text-sm">{hint}</Text>
          ) : null}
        </View>
        {button ? (
          <Button testID={`${testID}-goal-${button.isSet ? 'edit' : 'set'}`} variant="outline" disabled={button.disabled}
            accessibilityLabel={`${button.isSet ? 'Edit' : 'Set'} ${button.name}`} onPress={button.onPress}>
            <Icon name="goal" size={18} />
            <Text>{button.isSet ? 'Edit goal' : 'Set goal'}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  );
}
