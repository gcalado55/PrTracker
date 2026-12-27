import { Redirect } from 'expo-router';

/**
 * The old exercises tab is now a page of Training. Keeps old links working. In (tabs), so
 * it doesn't open a second copy of the tabs.
 */
export default function OldTabRedirect() {
  return <Redirect href={{ pathname: '/training', params: { page: 'exercises' } }} />;
}
