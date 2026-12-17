import { Redirect } from 'expo-router';

/** Never shown: the Games tab navigates to Home (see the tab layout). */
export default function GamesTab() {
  return <Redirect href="/" />;
}
