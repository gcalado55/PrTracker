import * as React from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

const ProfileMotionContext = React.createContext(true);

/** Follow changes to the system preference while Profile is open. */
export function ProfileMotionProvider({ children }: { children: React.ReactNode }) {
  const initial = useReducedMotion();
  const [reduced, setReduced] = React.useState(initial);

  React.useEffect(() => {
    let live = true;
    let changed = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      changed = true;
      if (live) setReduced(value);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (live && !changed) setReduced(value);
    }).catch(() => {});
    return () => { live = false; subscription.remove(); };
  }, []);

  return <ProfileMotionContext.Provider value={reduced}>{children}</ProfileMotionContext.Provider>;
}

export function useProfileReducedMotion() {
  return React.useContext(ProfileMotionContext);
}
