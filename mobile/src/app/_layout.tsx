import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold, useFonts } from '@expo-google-fonts/manrope';
import { Urbanist_400Regular, Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold, Urbanist_800ExtraBold } from '@expo-google-fonts/urbanist';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { PosterIntro } from '@/components/poster-intro';
import { AuthProvider, useAuth } from '@/lib/auth';
import { brand, isGlass, isMinimal, isRoyal } from '@/lib/brand';
import { LangProvider } from '@/lib/i18n';
import { usePush } from '@/lib/push';
import { initSounds } from '@/lib/sounds';

SplashScreen.preventAutoHideAsync();

function Routes() {
  const { ready, session } = useAuth();

  // Only the font of the current look is loaded: Urbanist (Glass), Inter (Minimal, like the website), Urbanist (KAP / Royal Purple)
  // or Manrope (Ocean Blue). If a font cannot load we carry on with the phone font.
  const [fontsLoaded, fontError] = useFonts(
    isGlass
      ? { Urbanist_400Regular, Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold, Urbanist_800ExtraBold }
      : isMinimal
      ? { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold }
      : isRoyal
        ? { Urbanist_400Regular, Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold, Urbanist_800ExtraBold }
        : { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold },
  );
  const fontsReady = fontsLoaded || !!fontError;
  const [introDone, setIntroDone] = useState(false);
  const finishIntro = useCallback(() => setIntroDone(true), []);

  // The native splash and the animated intro share the same dark background and white logo, so the hand-off is seamless.
  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync().catch(() => {});
  }, [fontsReady]);
  // UI sounds: read the Sounds setting and keep them quiet in silent mode (lib/sounds.ts)
  useEffect(() => {
    void initSounds();
  }, []);

  // Phone notifications: once someone is signed in, has filled their profile and the entrance is over
  usePush(ready && fontsReady && introDone && session && !session.user.needsProfile ? session.token : null);

  return (
    <View style={{ flex: 1, backgroundColor: introDone ? brand.bg : brand.ink }}>
      {/* Before the screens, so a screen that sets its own status bar style (welcome) wins */}
      {/* Dark icons over the light top of the entrance poster; light ones over the dark app bar after it */}
      <StatusBar style={!introDone ? 'dark' : isRoyal ? 'light' : 'dark'} />
      {ready && fontsReady ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: brand.bg } }}>
          {/* Signed-out screens first, so the welcome page is where a signed-out visit lands */}
          <Stack.Protected guard={!session}>
            <Stack.Screen name="welcome" />
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
          </Stack.Protected>
          {/* "Complete your profile": the only screen while a student's details are missing; later "Edit my details" */}
          <Stack.Protected guard={!!session}>
            <Stack.Screen name="complete-profile" />
          </Stack.Protected>
          <Stack.Protected guard={!!session && !session.user.needsProfile} redirectTo="/welcome">
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="course/[slug]" />
            <Stack.Screen name="lesson/[id]" />
            <Stack.Screen name="assignment/[id]" />
            <Stack.Screen name="doubts" />
            <Stack.Screen name="attendance" />
            <Stack.Screen name="fees" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="certificates" />
            <Stack.Screen name="notices" />
            <Stack.Screen name="event/[id]" />
            <Stack.Screen name="course-info/[slug]" />
          </Stack.Protected>
        </Stack>
      ) : null}
      {/* Entrance: MD Sir's Roadmap poster */}
      {!introDone && fontsReady ? <PosterIntro onDone={finishIntro} /> : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    // Needed by react-native-gesture-handler (the liquid pull to refresh)
    <GestureHandlerRootView style={{ flex: 1 }}>
      <LangProvider>
        <AuthProvider>
          <Routes />
        </AuthProvider>
      </LangProvider>
    </GestureHandlerRootView>
  );
}
