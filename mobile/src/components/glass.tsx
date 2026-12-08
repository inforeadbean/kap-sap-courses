import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { glass, isGlass } from '@/lib/brand';

/**
 * The soft wash behind every page in the glass look: peach at the top fading to an off-white, with three blurred
 * colour blobs (coral top right, rose on the left, apricot lower right) drawn as SVG radial gradients so their
 * edges melt away. The see-through cards pick these colours up, which is what makes them read as glass.
 * Draws nothing in the other looks.
 */
export function Backdrop() {
  if (!isGlass) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={['#ffe1d6', '#fff2ec', '#fbf6f4']} locations={[0, 0.3, 0.7]} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="bd1" cx="88%" cy="4%" rx="55%" ry="26%">
            <Stop offset="0" stopColor="#ff8a6b" stopOpacity="0.42" />
            <Stop offset="1" stopColor="#ff8a6b" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="bd2" cx="0%" cy="34%" rx="50%" ry="22%">
            <Stop offset="0" stopColor="#ff9fb0" stopOpacity="0.3" />
            <Stop offset="1" stopColor="#ff9fb0" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="bd3" cx="100%" cy="72%" rx="55%" ry="24%">
            <Stop offset="0" stopColor="#ffc08a" stopOpacity="0.3" />
            <Stop offset="1" stopColor="#ffc08a" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#bd1)" />
        <Rect width="100%" height="100%" fill="url(#bd2)" />
        <Rect width="100%" height="100%" fill="url(#bd3)" />
      </Svg>
    </View>
  );
}

/**
 * Frosted panel for bars that float over content (bottom menu, top bar). iOS and the web blur what is behind it;
 * Android shows a milky see-through white instead (real blur there needs a blur target and costs a lot on cheap phones).
 */
export function Frost({ children, style, strong }: { children?: ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean }) {
  const milk = strong ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.6)';
  if (Platform.OS === 'android')
    return <View style={[{ backgroundColor: strong ? 'rgba(255,255,255,0.94)' : 'rgba(255,255,255,0.86)', overflow: 'hidden' }, style]}>{children}</View>;
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <BlurView intensity={strong ? 60 : 40} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: milk }]} />
      {children}
    </View>
  );
}

/** The red-to-light-red gradient laid under a button, chip or banner (fills its parent, which needs overflow hidden). */
export function GradFill({ deep, radius }: { deep?: boolean; radius?: number }) {
  return (
    <LinearGradient
      colors={deep ? glass.gradDeep : glass.grad}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[StyleSheet.absoluteFill, radius !== undefined && { borderRadius: radius }]}
    />
  );
}

/** The gradient inside a main (red) button in the glass look; nothing in the other looks. Put it first in the button. */
export function BtnFill({ when = true }: { when?: boolean }) {
  return isGlass && when ? <GradFill /> : null;
}
