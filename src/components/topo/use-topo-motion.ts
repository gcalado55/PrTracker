import * as React from 'react';
import { AppState, AccessibilityInfo, Platform } from 'react-native';
import * as Battery from 'expo-battery';

let allowed = false;
const listeners = new Set<() => void>();
let cleanup: (() => void) | undefined;

function start() {
  let live = true;
  let active = Platform.OS === 'web' || AppState.currentState === 'active';
  let focused = true;
  let reduced: boolean | null = null;
  let saving: boolean | null = Platform.OS === 'web' ? false : null;
  let motionVersion = 0;
  let powerVersion = 0;
  const publish = () => {
    const next = active && focused && reduced === false && saving === false;
    if (next !== allowed) { allowed = next; listeners.forEach(listener => listener()); }
  };
  const refreshPower = () => {
    if (Platform.OS === 'web') return;
    saving = null;
    publish();
    const version = ++powerVersion;
    Battery.isLowPowerModeEnabledAsync().then(value => {
      if (live && version === powerVersion) { saving = value; publish(); }
    }).catch(() => { if (live && version === powerVersion) { saving = true; publish(); } });
  };
  const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
    motionVersion++;
    reduced = value;
    publish();
  });
  const power = Platform.OS !== 'web' ? Battery.addLowPowerModeListener(event => {
    powerVersion++;
    saving = event.lowPowerMode;
    publish();
  }) : null;
  const version = motionVersion;
  AccessibilityInfo.isReduceMotionEnabled().then(value => {
    if (live && version === motionVersion) { reduced = value; publish(); }
  }).catch(() => { if (live && version === motionVersion) { reduced = true; publish(); } });
  const app = AppState.addEventListener('change', state => {
    active = state === 'active';
    if (active) refreshPower();
    publish();
  });
  const blur = Platform.OS === 'android' ? AppState.addEventListener('blur', () => { focused = false; publish(); }) : null;
  const focus = Platform.OS === 'android' ? AppState.addEventListener('focus', () => { focused = true; refreshPower(); publish(); }) : null;
  const webFocus = () => { focused = document.visibilityState !== 'hidden' && document.hasFocus(); publish(); };
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    webFocus();
    window.addEventListener('focus', webFocus);
    window.addEventListener('blur', webFocus);
    document.addEventListener('visibilitychange', webFocus);
  }
  refreshPower();
  publish();
  return () => {
    live = false;
    motion.remove(); power?.remove(); app.remove(); blur?.remove(); focus?.remove();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.removeEventListener('focus', webFocus);
      window.removeEventListener('blur', webFocus);
      document.removeEventListener('visibilitychange', webFocus);
    }
    allowed = false;
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!cleanup) cleanup = start();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { cleanup?.(); cleanup = undefined; }
  };
}

export function useTopoMotion(visible: boolean) {
  const permitted = React.useSyncExternalStore(subscribe, () => allowed, () => false);
  return visible && permitted;
}
