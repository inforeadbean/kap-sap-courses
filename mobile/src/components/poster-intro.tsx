import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { brand, font } from '@/lib/brand';

const SHOW_MS = 3400;

/**
 * App entrance: MD Sir's full-screen poster ("अपना Business करना है… Businessman बनने का Roadmap यहाँ है…")
 * with the app's name under it: the logo, "KAP", "Kitchen Auto Pilot" and "with Bobby Singh".
 * The poster always shows whole (contain) in the space above the name bar, which never covers its text;
 * around it the poster's own light-grey top and black bottom fill the screen. Fades in, holds about three
 * seconds, then fades into the app. A tap skips it; with reduced motion it simply shows, then closes.
 * The earlier animated entrance is still in components/brand-intro.tsx.
 */
export function PosterIntro({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const show = useRef(new Animated.Value(0)).current;
  const zoom = useRef(new Animated.Value(1.04)).current;
  const rise = useRef(new Animated.Value(18)).current;
  const [mounted, setMounted] = useState(false);
  const closing = useRef(false);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(show, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => onDone());
  };

  useEffect(() => {
    setMounted(true);
    let timer: ReturnType<typeof setTimeout>;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) {
        show.setValue(1);
        zoom.setValue(1);
        rise.setValue(0);
        timer = setTimeout(close, 2400);
        return;
      }
      Animated.parallel([
        Animated.timing(show, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(zoom, { toValue: 1, duration: SHOW_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(rise, { toValue: 0, duration: 650, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
      timer = setTimeout(close, SHOW_MS);
    });
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Pressable style={styles.root} onPress={close} accessibilityRole="button" accessibilityLabel="Kitchen Auto Pilot, with Bobby Singh. Tap to open the app.">
      {/* Matches the poster: light grey at the top, black at the bottom */}
      <LinearGradient colors={['#eef0f3', '#d9dbde', '#1a1a1c', '#050505']} locations={[0, 0.42, 0.62, 1]} style={StyleSheet.absoluteFill} />
      {mounted ? (
        <Animated.View style={[styles.fill, { opacity: show }]}>
          <View style={[styles.posterArea, { paddingTop: insets.top }]}>
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom }] }]}>
              <Image source={require('../../assets/photos/entrance-roadmap.jpg')} contentFit="contain" style={StyleSheet.absoluteFill} accessibilityLabel="Bobby Singh: अपना Business करना है, पर रास्ता नहीं है? Businessman बनने का Roadmap यहाँ है" />
            </Animated.View>
          </View>

          {/* The app's name under the poster */}
          <Animated.View style={[styles.bar, { paddingBottom: insets.bottom + 14, transform: [{ translateY: rise }] }]}>
            <LinearGradient colors={['rgba(5,5,5,0)', '#050505']} locations={[0, 0.35]} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <View style={styles.brandRow}>
              <View style={styles.logo}>
                <Image source={require('../../assets/brand/redbean-logo-white.png')} contentFit="contain" style={{ width: 72, height: 60 }} accessibilityLabel="Red Bean Hospitality" />
              </View>
              <View style={{ flexShrink: 1 }}>
                <View style={styles.nameRow}>
                  <View style={styles.kap}>
                    <Text style={styles.kapText}>KAP</Text>
                  </View>
                  <Text style={styles.with}>with Bobby Singh</Text>
                </View>
                <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
                  Kitchen <Text style={{ color: '#ff4d5b' }}>Auto Pilot</Text>
                </Text>
              </View>
            </View>
            <Text style={styles.skip}>Tap to skip</Text>
          </Animated.View>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: '#050505', overflow: 'hidden' },
  fill: { flex: 1 },
  posterArea: { flex: 1 },
  bar: { paddingTop: 16, paddingHorizontal: 20, alignItems: 'center', gap: 10 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, maxWidth: 420 },
  logo: { alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kap: { backgroundColor: brand.accent, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  kapText: { fontFamily: font.heavy, fontSize: 12, letterSpacing: 1.5, color: '#fff' },
  with: { fontFamily: font.bold, fontSize: 13.5, color: 'rgba(255,255,255,0.78)' },
  name: { fontFamily: font.heavy, fontSize: 27, lineHeight: 32, color: '#fff', letterSpacing: -0.4 },
  skip: { fontFamily: font.bold, fontSize: 12, color: 'rgba(255,255,255,0.55)' },
});
