import { Icon, type IconName } from '@/components/icon';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs/types';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Frost } from '@/components/glass';
import { brand, font, glass, isGlass, isMinimal } from '@/lib/brand';
import { FEATURES } from '@/lib/features';
import { useT, type Dict } from '@/lib/i18n';

/**
 * The tabs in the bottom menu. Live classes (the raised button in the middle) and Homework show only while they are
 * on in lib/features.ts; My learning (the learn screen) takes the middle while live classes are off.
 */
const TABS: Record<string, { label: (t: Dict) => string; icon: [IconName, IconName]; center?: boolean; show: boolean }> = {
  index: { label: (t) => t.nav.home, icon: ['home-outline', 'home'], show: true },
  courses: { label: (t) => t.nav.courses, icon: ['book-outline', 'book'], show: true },
  learn: { label: (t) => t.nav.learn, icon: ['play-circle-outline', 'play-circle'], show: !FEATURES.live },
  classes: { label: (t) => t.nav.schedule, icon: ['videocam', 'videocam'], center: true, show: FEATURES.live },
  homework: { label: (t) => t.nav.assignments, icon: ['document-text-outline', 'document-text'], show: FEATURES.homework },
  profile: { label: (t) => t.nav.profile, icon: ['person-circle-outline', 'person-circle'], show: true },
};

/**
 * Minimal (website look): a white bar with a hairline on top, grey words; the open tab sits on a light grey block
 * with a red icon. The other looks keep the dark bar with a red pill.
 */
const INACTIVE = isMinimal ? brand.muted : 'rgba(255,255,255,0.6)';
const ACTIVE_ICON = isMinimal ? brand.accent : '#fff';
const ACTIVE_TEXT = isGlass ? brand.accent : isMinimal ? brand.ink : '#fff';
const SPRING = { damping: 16, stiffness: 240, mass: 0.7, useNativeDriver: true } as const;

/** True when the phone asks for less motion; follows changes while the app is open. */
function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setReduce(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

type BarProps = Pick<BottomTabBarProps, 'state' | 'emitter' | 'navigateToTab'>;

/**
 * Bottom menu: a dark bar with icon + word, and a raised red-gradient Live classes button in the middle.
 * Drawn by hand (labels never clip); it sits over the page, and tab pages leave KAP_TAB_SPACE
 * (components/kap.tsx) under their content. The active tab's red pill grows in with a spring while the old one
 * fades out, a press gently shrinks the item, and the middle button lifts when it is the open tab.
 * All of it is instant with reduced motion.
 */
function BottomBar({ state, emitter, navigateToTab }: BarProps) {
  const insets = useSafeAreaInsets();
  const width = useWindowDimensions().width;
  const reduce = useReduceMotion();
  const labelSize = width < 345 ? 10 : width < 380 ? 10.5 : 11.5;
  const current = state.routes[state.index]?.name;
  const { t } = useT();

  const items = state.routes.map((route) => {
    const tab = TABS[route.name];
    if (!tab?.show) return null;
    const on = current === route.name;
    const press = () => {
      const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!on && !e.defaultPrevented) navigateToTab(route.key);
    };
    const Item = tab.center ? CenterItem : TabItem;
    return <Item key={route.key} label={tab.label(t)} icon={tab.icon} on={on} onPress={press} labelSize={labelSize} reduce={reduce} />;
  });

  // Glass: a frosted bar floating above the page with round ends, like the reference shots.
  if (isGlass)
    return (
      <View pointerEvents="box-none" style={[styles.floatWrap, { bottom: Math.max(insets.bottom, 10) }]} accessibilityRole="tablist">
        <Frost strong style={styles.float}>
          <View style={[styles.row, { paddingVertical: 7 }]}>{items}</View>
        </Frost>
      </View>
    );

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 6) }]} accessibilityRole="tablist">
      <View style={styles.row}>
        {items}
      </View>
    </View>
  );
}

type ItemProps = { label: string; icon: [IconName, IconName]; on: boolean; onPress: () => void; labelSize: number; reduce: boolean };

/** Springs `value` to `to`, or sets it at once with reduced motion. */
function useSpringTo(to: number, reduce: boolean) {
  const v = useRef(new Animated.Value(to)).current;
  useEffect(() => {
    if (reduce) v.setValue(to);
    else Animated.spring(v, { toValue: to, ...SPRING }).start();
  }, [to, reduce, v]);
  return v;
}

function usePressScale(reduce: boolean, down = 0.9) {
  const scale = useRef(new Animated.Value(1)).current;
  const go = (to: number) => {
    if (reduce) return;
    Animated.spring(scale, { toValue: to, ...SPRING, stiffness: 400 }).start();
  };
  return { scale, onPressIn: () => go(down), onPressOut: () => go(1) };
}

function TabItem({ label, icon, on, onPress, labelSize, reduce }: ItemProps) {
  const active = useSpringTo(on ? 1 : 0, reduce);
  const { scale, onPressIn, onPressOut } = usePressScale(reduce);
  const color = on ? ACTIVE_ICON : INACTIVE;
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} style={styles.item}>
      <Animated.View style={{ alignItems: 'center', gap: 3, transform: [{ scale }] }}>
        <View style={styles.iconWrap}>
          {/* Red pill behind the icon: grows in from the middle on the new tab, shrinks away on the old one. */}
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.pill,
              {
                opacity: active,
                transform: [{ scaleX: active.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { scaleY: active.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }],
              },
            ]}
          />
          <Animated.View style={{ transform: [{ translateY: active.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }] }}>
            <Icon name={icon[on ? 1 : 0]} size={21} color={color} />
          </Animated.View>
        </View>
        <Text numberOfLines={1} style={[styles.label, { fontSize: labelSize, color: on ? ACTIVE_TEXT : INACTIVE, fontFamily: on ? font.heavy : isMinimal ? font.medium : font.bold }]}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function CenterItem({ label, icon, on, onPress, labelSize, reduce }: ItemProps) {
  const active = useSpringTo(on ? 1 : 0, reduce);
  const { scale, onPressIn, onPressOut } = usePressScale(reduce, 0.92);
  // A soft ring that breathes while Live classes is the open tab (not with reduced motion).
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on || reduce) {
      glow.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [on, reduce, glow]);

  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} style={styles.centerItem}>
      <Animated.View
        style={[
          styles.centerRing,
          { transform: [{ scale }, { translateY: active.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }] },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glow,
            {
              opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
              transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }],
            },
          ]}
        />
        <LinearGradient colors={[brand.accent, brand.accentDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.centerButton}>
          <Icon name={icon[1]} size={25} color="#fff" />
          <View style={styles.liveDot} />
        </LinearGradient>
      </Animated.View>
      <Text numberOfLines={1} style={[styles.label, { fontSize: labelSize, color: on ? ACTIVE_TEXT : INACTIVE, fontFamily: on ? font.heavy : isMinimal ? font.medium : font.bold }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  const reduce = useReduceMotion();
  const { t } = useT();
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: brand.bg }, animation: reduce ? 'none' : 'fade' }}
      tabBar={(props) => <BottomBar {...props} />}
    >
      {Object.entries(TABS).map(([name, tab]) => (
        <Tabs.Screen key={name} name={name} options={tab.show ? { title: tab.label(t) } : { href: null }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: isMinimal ? brand.surface : brand.ink, borderTopWidth: 1, borderTopColor: isMinimal ? brand.line : 'rgba(255,255,255,0.08)', paddingTop: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-end', width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 4 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', minHeight: 54 },
  iconWrap: { width: isGlass ? 58 : 54, height: isGlass ? 32 : 28, alignItems: 'center', justifyContent: 'center' },
  pill: { borderRadius: isMinimal && !isGlass ? 8 : 999, backgroundColor: isMinimal ? brand.pill : brand.accent },
  floatWrap: { position: 'absolute', left: 14, right: 14, alignItems: 'center' },
  float: { width: '100%', maxWidth: 520, borderRadius: 30, borderWidth: 1, borderColor: glass.edge, boxShadow: '0px 14px 34px -10px rgba(90,30,20,0.28)' },
  label: { lineHeight: 14 },
  centerItem: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3, minHeight: 54 },
  centerRing: { marginTop: -26, padding: 4, borderRadius: 34, backgroundColor: isMinimal ? brand.surface : brand.ink },
  glow: { position: 'absolute', top: 4, left: 4, width: 56, height: 56, borderRadius: 28, backgroundColor: brand.accent },
  centerButton: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  liveDot: { position: 'absolute', top: 12, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: '#fff', borderWidth: 2, borderColor: brand.accent },
});
