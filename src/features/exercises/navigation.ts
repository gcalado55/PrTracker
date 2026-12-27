import { router } from 'expo-router';

const LIBRARY = { pathname: '/training', params: { page: 'exercises' } } as const;

/** Back, or the exercise library when a screen was opened from a link. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace(LIBRARY);
}

/** The exercise library, whichever screen came before. */
export function goToLibrary() {
  router.dismissTo(LIBRARY);
}
