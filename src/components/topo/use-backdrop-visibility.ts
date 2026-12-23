import { useRootNavigationState } from 'expo-router';
import { Platform } from 'react-native';

/** Keep decorative motion active only while this route's backdrop is exposed. */
export function useBackdropVisibility(routeName?: string, enabled = true) {
  const navigation = useRootNavigationState();
  const stack = navigation?.routes.find(route => route.name === '__root')?.state ?? navigation;
  const tabs = stack?.routes.find(route => route.name === '(tabs)');
  const tabState = tabs?.state;
  const selectedTab = tabState?.routes[tabState.index ?? 0]?.name;
  const topRoute = stack?.routes[stack.index ?? 0]?.name;
  // The iOS lab modal can leave the underlying tabs exposed.
  const tabsExposed = topRoute === '(tabs)' || (topRoute === 'lab' && Platform.OS === 'ios');
  const name = routeName?.replace(/^\//, '');
  return enabled && (!name || (tabsExposed && selectedTab === name) || topRoute === name);
}
