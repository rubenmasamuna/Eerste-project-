import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Hoofdindeling van de app: een simpele stapel schermen.
export default function RootLayout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
