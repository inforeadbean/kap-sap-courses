import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';


const SHOW_MS = 3400;

/**
 * App entrance: MD Sir's Kitchen Auto Pilot poster (KFCI logo, his photo, "KAP with Bobby Singh, Kitchen Auto
 * Pilot"), shown whole (contain) on the full screen. The poster carries the app name itself, so there is no
 * name bar under it. Around it a white-to-black wash matches the poster's own top and bottom. Fades in, holds
 * about three seconds, then fades into the app. A tap skips it; with reduced motion it simply shows, then closes.
 */
export function PosterIntro({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const show = useRef(new Animated.Value(0)).current;
  const zoom = useRef(new Animated.Value(1.04)).current;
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
        timer = setTimeout(close, 2400);
        return;
      }
      Animated.parallel([
        Animated.timing(show, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(zoom, { toValue: 1, duration: SHOW_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]).start();
      timer = setTimeout(close, SHOW_MS);
    });
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Pressable style={styles.root} onPress={close} accessibilityRole="button" accessibilityLabel="Kitchen Auto Pilot, with Bobby Singh. Tap to open the app.">
      {/* Matches the poster: white at the top, black at the bottom, so the space around it blends in */}
      <LinearGradient colors={['#fdfdff', '#f2f2f4', '#2a2a2c', '#080808']} locations={[0, 0.45, 0.62, 1]} style={StyleSheet.absoluteFill} />
      {mounted ? (
        <Animated.View style={[styles.fill, { opacity: show }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { top: insets.top, bottom: insets.bottom, transform: [{ scale: zoom }] }]}>
            <Image
              source={require('../../assets/photos/entrance-kap.jpg')}
              contentFit="contain"
              style={StyleSheet.absoluteFill}
              accessibilityLabel="Bobby Singh. KAP, Kitchen Auto Pilot, with Bobby Singh. Kitchen Food Consulting India."
            />
          </Animated.View>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: '#080808', overflow: 'hidden' },
  fill: { flex: 1 },
});
