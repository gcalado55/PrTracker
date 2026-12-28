import * as React from 'react';
import { Keyboard, Platform, TextInput } from 'react-native';
import type Animated from 'react-native-reanimated';
import type { AnimatedRef, SharedValue } from 'react-native-reanimated';

/** Kept free under the field, for its error message. */
const BELOW_FIELD = 48;

/**
 * On Android the keyboard covers the bottom of a page instead of making it shorter. While
 * it's open for a field on this page, returns the space to add at the page's end, and
 * scrolls the field above it. iOS does the same by itself (`automaticallyAdjustKeyboardInsets`).
 */
export function useKeyboardRoom(scrollRef: AnimatedRef<Animated.ScrollView>, offset: SharedValue<number>, enabled: boolean): number {
  const [room, setRoom] = React.useState(0);
  React.useEffect(() => {
    if (Platform.OS !== 'android' || !enabled) return;
    const shown = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => {
      const field = TextInput.State.currentlyFocusedInput();
      const page = scrollRef.current?.getInnerViewRef();
      // A dialog's field makes its own room.
      if (!field || !page?.contains(field)) return;
      setRoom(endCoordinates.height);
      field.measureInWindow((_x, y, _width, height) => {
        const covered = y + height + BELOW_FIELD - endCoordinates.screenY;
        // The next frame, once the page has its new length.
        if (covered > 0) requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: offset.get() + covered, animated: true }));
      });
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setRoom(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [scrollRef, offset, enabled]);
  return room;
}
