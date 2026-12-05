import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Loading, colors } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';

function RootStack() {
  const { session, profile, loading } = useAuth();
  // Wait for the session and, when signed in, the profile row before routing.
  if (loading || (session && !profile)) return <Loading />;

  const onboarded = !!profile?.onboarded;
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Protected guard={!session}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!!session && !onboarded}>
        <Stack.Screen name="onboarding" options={{ title: 'Set up your profile', headerBackVisible: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!!session && onboarded}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="edit-profile" options={{ title: 'Edit profile' }} />
        <Stack.Screen name="person/[id]" options={{ title: 'Profile' }} />
        <Stack.Screen name="listing/[id]" options={{ title: 'Room' }} />
        <Stack.Screen name="listing/new" options={{ title: 'Post a room' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
        <Stack.Screen name="report" options={{ title: 'Report', presentation: 'modal' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootStack />
    </AuthProvider>
  );
}
