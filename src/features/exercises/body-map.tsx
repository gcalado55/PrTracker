import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { type LayoutChangeEvent, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useResolveClassNames } from 'uniwind';

import { ChoiceChips } from '@/components/choice-chips';
import { COMPACT_TITLE_HEIGHT } from '@/components/screen';
import { Text } from '@/components/ui/text';

import { areaAt, AREAS, BODY_HEIGHT, BODY_WIDTH, type BodyArea, type BodyView, figureHeight, FIGURES, labelMaxWidth, labelPlace, prepareTouch } from './body-map-shapes';
import type { GroupId } from './exercise-groups';
import { labelOf } from './exercise-model';

const VIEWS = [{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }] as const;
/** Lists with no place on the body. Their buttons follow the muscles, on both sides. */
const OFF_BODY = ['full_body', 'cardio'] as const;
/** Moving sooner than this scrolls or changes page. After it, the finger slides between muscles. */
const HOLD_MS = 250;

/** Keeps a word like "Hamstrings" whole in the space beside the finger. The buttons below grow with the phone's text size. */
const LABEL_MAX_SCALE = 1.4;
/** `top` is where the drawing starts on the screen, which scrolling changes. */
type Touch = { area: BodyArea; x: number; y: number; top: number };
type Props = {
  view: BodyView;
  onViewChange: (view: BodyView) => void;
  /** How many exercises an area's list holds. */
  countOf: (area: GroupId) => number;
  onPressArea: (area: GroupId) => void;
};

/**
 * The body, one side at a time, with a button per muscle area under it, then Full body and Cardio. Tap a muscle, or
 * hold and slide to the right one and let go. A quick drag still scrolls or changes page.
 */
export function BodyMap({ view, onViewChange, countOf, onPressArea }: Props) {
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const height = figureHeight(screenHeight);
  const scale = height / BODY_HEIGHT;
  const width = BODY_WIDTH * scale;
  const [rowWidth, setRowWidth] = React.useState(0);
  const [touch, setTouch] = React.useState<Touch | null>(null);
  const [pressed, setPressed] = React.useState<GroupId | null>(null);

  React.useEffect(() => prepareTouch(view), [view]);

  // The gestures cover only the body, so a slow drag beside it still scrolls. Once sliding, the finger can wander off it.
  const find = (x: number, y: number, current: BodyArea | null = null) => areaAt(view, (x - width / 2) / scale, y / scale, { scale, current });
  function follow({ x, y, absoluteY }: { x: number; y: number; absoluteY: number }, sliding: boolean) {
    const area = find(x, y, sliding ? touch?.area : null);
    if (sliding && area && area !== touch?.area && Platform.OS !== 'web') void Haptics.selectionAsync();
    setTouch(area ? { area, x, y, top: absoluteY - y } : null);
  }
  function open(area: BodyArea | null) {
    if (area) onPressArea(area);
  }
  // A tap opens the muscle it was labelled with: where it began, not where the finger rolled to.
  const start = React.useRef({ x: 0, y: 0 });

  const slide = usePanGesture({
    runOnJS: true,
    activateAfterLongPress: HOLD_MS,
    maxPointers: 1,
    onBegin: (e) => follow(e, false),
    onUpdate: (e) => follow(e, true),
    onDeactivate: (e) => {
      if (!e.canceled) open(find(e.x, e.y, touch?.area));
    },
    // Also when a quick drag takes the touch away to scroll.
    onFinalize: () => setTouch(null),
  });
  const tap = useTapGesture({
    runOnJS: true,
    maxDistance: 10,
    onBegin: (e) => {
      start.current = { x: e.x, y: e.y };
    },
    onActivate: () => open(find(start.current.x, start.current.y)),
  });
  const gesture = useCompetingGestures(slide, tap);

  return (
    <View testID="body-map" className="gap-4">
      <View className="items-center">
        <ChoiceChips testID="body-view" label="Side of the body" options={VIEWS} value={view} onChange={onViewChange} />
      </View>
      <View className="items-center" onLayout={(e: LayoutChangeEvent) => setRowWidth(e.nativeEvent.layout.width)}>
        <GestureDetector gesture={gesture}>
          <View testID="body-figure" style={{ width, height }}>
            <BodyFigure view={view} height={height} highlighted={touch?.area ?? pressed} />
            {touch ? (
              <TouchLabel
                touch={touch}
                count={countOf(touch.area)}
                margin={Math.max(0, (rowWidth - width) / 2)}
                width={width}
                ceiling={insets.top + COMPACT_TITLE_HEIGHT - touch.top}
              />
            ) : null}
          </View>
        </GestureDetector>
      </View>
      <View className="flex-row flex-wrap justify-center gap-2">
        {[...AREAS[view], ...OFF_BODY].map((area) => {
          const count = countOf(area);
          return (
            <Pressable
              key={area}
              testID={`body-area-${area}`}
              onPress={() => onPressArea(area)}
              onPressIn={() => setPressed(area)}
              onPressOut={() => setPressed(null)}
              accessibilityRole="button"
              accessibilityLabel={`${labelOf(area)}, ${exercises(count)}`}
              className="bg-secondary min-h-11 flex-row items-center gap-2 rounded-lg px-3.5 py-2 active:opacity-70">
              <Text className="text-secondary-foreground shrink text-sm font-medium">{labelOf(area)}</Text>
              <Text className="text-muted-foreground text-sm">{count}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const exercises = (count: number) => `${count} ${count === 1 ? 'exercise' : 'exercises'}`;

/** Names the muscle under the finger, clear of the finger and of the page's title. Screen readers use the buttons instead. */
function TouchLabel({ touch, count, width, margin, ceiling }: {
  touch: Touch;
  count: number;
  /** The body's width, and the free space on each side of it that the label may use. */
  width: number;
  margin: number;
  /** The highest the label may go, under the title that covers a scrolled page. */
  ceiling: number;
}) {
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const { left, top } = labelPlace({ x: touch.x, y: touch.y, label: size, width, margin, ceiling });
  return (
    <View
      testID="body-touch-label"
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e: LayoutChangeEvent) => setSize(e.nativeEvent.layout)}
      className="bg-foreground absolute left-0 top-0 flex-row flex-wrap items-center gap-x-2 rounded-lg px-3 py-2"
      // Moved with a transform: in browsers, `left` would narrow the label near the edge and make it wrap.
      // Hidden until measured, so it never flashes in the wrong place.
      style={{ transform: [{ translateX: left }, { translateY: top }], maxWidth: labelMaxWidth(width, margin), opacity: size.width ? 1 : 0 }}>
      <Text maxFontSizeMultiplier={LABEL_MAX_SCALE} className="text-background text-sm font-semibold">{labelOf(touch.area)}</Text>
      <Text maxFontSizeMultiplier={LABEL_MAX_SCALE} className="text-background text-sm">{count}</Text>
    </View>
  );
}

type FigureProps = {
  view: BodyView;
  /** In points. The width follows. */
  height: number;
  /** The muscle being touched, in lime. */
  highlighted?: GroupId | null;
};

/** The body, front or back, in the theme's colors. Drawing only: the buttons under it are what screen readers use. */
function BodyFigure({ view, height, highlighted = null }: FigureProps) {
  const color = (style: { color?: unknown }) => style.color as string;
  const body = color(useResolveClassNames('text-muted'));
  const line = color(useResolveClassNames('text-muted-foreground'));
  const lime = color(useResolveClassNames('text-primary'));
  const limeEdge = color(useResolveClassNames('text-primary-text'));
  const { outline, details, areas } = FIGURES[view];

  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg
        width={(height * BODY_WIDTH) / BODY_HEIGHT}
        height={height}
        viewBox={`${-BODY_WIDTH / 2} 0 ${BODY_WIDTH} ${BODY_HEIGHT}`}>
        <Path d={outline} fill={body} stroke={line} strokeOpacity={0.7} strokeWidth={1.2} />
        <Path d={details} fill={line} fillOpacity={0.2} />
        {areas.map(({ area, path }) =>
          area === highlighted ? (
            // Lime alone is too pale on the light body, so it gets the darker lime around it.
            <Path key={area} d={path} fill={lime} stroke={limeEdge} strokeWidth={1.2} />
          ) : (
            <Path key={area} d={path} fill={line} fillOpacity={0.7} />
          )
        )}
      </Svg>
    </View>
  );
}
