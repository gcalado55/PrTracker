import { router } from 'expo-router';

/** Back, or the exercise library when a screen was opened from a link. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace({ pathname: '/training', params: { page: 'exercises' } });
}
