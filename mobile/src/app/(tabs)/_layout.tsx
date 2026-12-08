import { Icon, type IconName } from '@/components/icon';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs/types';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Frost } from '@/components/glass';
import { brand, font, glass, isGlass, isMinimal } from '@/lib/brand';
import { useReduceMotion } from '@/lib/motion';
import { FEATURES } from '@/lib/features';
import { useT, type Dict } from '@/lib/i18n';

/**
 * The tabs in the bottom menu. Live classes (the raised button in the middle) and Homework show only while they are
 * on in lib/features.ts; My learning (the learn screen) takes the middle while live classes are off.
 */
const TABS: Record<string, { label: (t: Dict) => string; icon: [IconName, IconName]; center?: boolean; show: boolean }> = {
  index: { label: (t) => t.nav.home, icon: ['home-outline', 'home'], show: true },
  courses: { label: (t) => t.nav.courses, icon: ['book-outline', 'book'], show: true },
  // Glass (Dec 8, user: "fix the My classes button"): no raised button, which stuck out of the floating bar. My classes
  // is a normal tab the liquid bubble moves to, and My learning stays next to it, so the bar has five tabs.
  learn: { label: (t) => t.nav.learn, icon: ['play-circle-outline', 'play-circle'], show: !FEATURES.live || isGlass },
  classes: { label: (t) => t.nav.schedule, icon: isGlass ? ['videocam-outline', 'videocam'] : ['videocam', 'videocam'], center: !isGlass, show: FEATURES.live },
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
  const current = state.routes[state.index]?.name;
  const { t } = useT();

  const visible = state.routes.filter((r) => TABS[r.name]?.show);
  // Five tabs (live classes on) leave about 70 px each, so the words get a size smaller and the lens zooms less,
  // which keeps every label inside the glass bubble (Dec 8, user: text was spilling out of it).
  const many = visible.length >= 5;
  const labelSize = many ? (width < 345 ? 9 : width < 380 ? 9.5 : 10.5) : width < 345 ? 10 : width < 380 ? 10.5 : 11.5;
  const zoom = many ? 1.06 : 1.13;
  const activeAt = visible.findIndex((r) => r.name === current);
  const activeCenter = !!(current && TABS[current]?.center);
  const { pos, stretch } = useLiquid(activeAt, reduce);

  const items = visible.map((route, i) => {
    const tab = TABS[route.name]!;
    const on = current === route.name;
    const press = () => {
      const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!on && !e.defaultPrevented) navigateToTab(route.key);
    };
    const Item = tab.center ? CenterItem : TabItem;
    // Liquid glass lens: a tab grows while the bubble is over it (also the ones it passes on the way).
    const lens = isGlass && !tab.center ? pos.interpolate({ inputRange: [i - 1, i - 0.5, i, i + 0.5, i + 1], outputRange: [1, 1 + (zoom - 1) / 2, zoom, 1 + (zoom - 1) / 2, 1], extrapolate: 'clamp' }) : undefined;
    return <Item key={route.key} label={tab.label(t)} icon={tab.icon} on={on} onPress={press} labelSize={labelSize} reduce={reduce} noPill={isGlass} lens={lens} zoom={zoom} />;
  });

  // Glass: a frosted bar floating above the page, with one liquid-glass bubble that flows from tab to tab.
  if (isGlass)
    return (
      <View pointerEvents="box-none" style={[styles.floatWrap, { bottom: Math.max(insets.bottom, 10) }]} accessibilityRole="tablist">
        <Frost strong style={styles.float}>
          <LiquidBubble pos={pos} stretch={stretch} count={visible.length} hidden={activeCenter || activeAt < 0} reduce={reduce} />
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

type ItemProps = { label: string; icon: [IconName, IconName]; on: boolean; onPress: () => void; labelSize: number; reduce: boolean; noPill?: boolean; lens?: Animated.AnimatedInterpolation<number>; zoom?: number };

/** Springs `value` to `to`, or sets it at once with reduced motion. */
function useSpringTo(to: number, reduce: boolean) {
  const v = useState(() => new Animated.Value(to))[0];
  useEffect(() => {
    if (reduce) v.setValue(to);
    else Animated.spring(v, { toValue: to, ...SPRING }).start();
  }, [to, reduce, v]);
  return v;
}

function usePressScale(reduce: boolean, down = 0.9) {
  const scale = useState(() => new Animated.Value(1))[0];
  const go = (to: number) => {
    if (reduce) return;
    Animated.spring(scale, { toValue: to, ...SPRING, stiffness: 400 }).start();
  };
  return { scale, onPressIn: () => go(down), onPressOut: () => go(1) };
}

/**
 * The motion behind the liquid glass tab bar. `pos` is where the bubble is, in tabs (0 = first tab, 1.5 = half way
 * between the second and third), so the bubble and the lens on each tab read the same value. A tap springs `pos`
 * to the new tab with a little overshoot; `stretch` jumps up while it travels (more for a longer jump) and then
 * wobbles back through zero like jelly. Instant with reduced motion.
 */
function useLiquid(index: number, reduce: boolean) {
  const pos = useState(() => new Animated.Value(Math.max(0, index)))[0];
  const stretch = useState(() => new Animated.Value(0))[0];
  const last = useRef(index);
  useEffect(() => {
    if (index < 0) return;
    const from = last.current;
    last.current = index;
    if (reduce || from < 0 || from === index) {
      pos.setValue(index);
      return;
    }
    const dist = Math.abs(index - from);
    pos.stopAnimation();
    stretch.stopAnimation();
    Animated.parallel([
      Animated.spring(pos, { toValue: index, damping: 14, stiffness: 150, mass: 0.9, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: Math.min(1, 0.55 + dist * 0.18), duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(stretch, { toValue: 0, damping: 5, stiffness: 160, mass: 0.7, useNativeDriver: true }),
      ]),
    ]).start();
  }, [index, reduce, pos, stretch]);
  return { pos, stretch };
}

/**
 * Liquid glass (like Apple's iOS tab bar): one clear glass capsule behind the open tab. It follows `pos` across the
 * bar; while it travels it lifts (grows a little), stretches wide and slightly flat, then wobbles back into shape
 * as it lands. Glass look: mostly clear with a faint red tint, a bright white rim, a shine on the top half, a soft
 * light along the bottom edge (light bending through the glass) and a red glow under it. The tabs under it grow
 * through `lens` in TabItem, which is what sells the magnifying glass. Never takes touches.
 */
function LiquidBubble({ pos, stretch, count, hidden, reduce }: { pos: Animated.Value; stretch: Animated.Value; count: number; hidden: boolean; reduce: boolean }) {
  const [width, setWidth] = useState(0);
  const slot = count > 0 ? width / count : 0;
  const show = useState(() => new Animated.Value(hidden ? 0 : 1))[0];

  useEffect(() => {
    if (reduce) show.setValue(hidden ? 0 : 1);
    else Animated.timing(show, { toValue: hidden ? 0 : 1, duration: 180, useNativeDriver: true }).start();
  }, [hidden, reduce, show]);

  return (
    <View pointerEvents="none" style={styles.bubbleLayer} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {slot > 0 ? (
        <Animated.View
          style={[
            styles.bubbleSlot,
            {
              width: slot,
              opacity: show,
              transform: [
                { translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [0, slot] }) },
                { scale: stretch.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.97, 1, 1.1] }) },
                { scaleX: stretch.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.9, 1, 1.28] }) },
                { scaleY: stretch.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.07, 1, 0.94] }) },
              ],
            },
          ]}
        >
          <View style={styles.bubble}>
            <LinearGradient colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.25)', 'rgba(255,255,255,0)']} locations={[0, 0.35, 0.62]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.7)']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={styles.bubbleRim} />
            <View style={styles.bubbleGlint} />
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

function TabItem({ label, icon, on, onPress, labelSize, reduce, noPill, lens, zoom = 1.13 }: ItemProps) {
  const active = useSpringTo(on ? 1 : 0, reduce);
  const { scale, onPressIn, onPressOut } = usePressScale(reduce);
  const color = on ? ACTIVE_ICON : INACTIVE;
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} style={styles.item}>
      <Animated.View style={{ alignItems: 'center', gap: 3, transform: lens ? [{ scale }, { translateY: lens.interpolate({ inputRange: [1, zoom], outputRange: [0, -3] }) }, { scale: lens }] : [{ scale }] }}>
        <View style={styles.iconWrap}>
          {/* Red pill behind the icon: grows in from the middle on the new tab, shrinks away on the old one.
              The glass look draws one shared LiquidBubble instead. */}
          {noPill ? null : <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.pill,
              {
                opacity: active,
                transform: [{ scaleX: active.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { scaleY: active.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }],
              },
            ]}
          />}
          <Animated.View style={{ transform: [{ translateY: active.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }] }}>
            <Icon name={icon[on ? 1 : 0]} size={21} color={color} />
          </Animated.View>
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[styles.label, { fontSize: labelSize, color: on ? ACTIVE_TEXT : INACTIVE, fontFamily: on ? (isGlass ? font.bold : font.heavy) : isMinimal ? font.medium : font.bold }]}
        >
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
  const glow = useState(() => new Animated.Value(0))[0];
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
  floatWrap: { position: 'absolute', left: 10, right: 10, alignItems: 'center' },
  float: { width: '100%', maxWidth: 520, borderRadius: 30, borderWidth: 1, borderColor: glass.edge, boxShadow: '0px 14px 34px -10px rgba(90,30,20,0.28)' },
  label: { lineHeight: 14 },
  bubbleLayer: { position: 'absolute', top: 2, bottom: 2, left: 4, right: 4 },
  bubbleSlot: { position: 'absolute', top: 0, bottom: 0, left: 0, paddingHorizontal: 1 },
  bubble: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.28)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,1)',
    boxShadow:
      'inset 0px 0px 10px rgba(255,255,255,0.75), inset 0px -3px 8px rgba(227,38,47,0.12), 0px 8px 18px -8px rgba(227,38,47,0.5), 0px 2px 6px rgba(80,30,20,0.10)',
  },
  /** Light bending along the bottom edge of the glass */
  bubbleRim: { position: 'absolute', left: 6, right: 6, bottom: 0, height: '38%', borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  /** Small bright glint near the top left, like light catching the curve */
  bubbleGlint: { position: 'absolute', top: 4, left: 12, width: 18, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.95)', transform: [{ rotate: '-12deg' }] },
  centerItem: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3, minHeight: 54 },
  centerRing: { marginTop: -26, padding: 4, borderRadius: 34, backgroundColor: isMinimal ? brand.surface : brand.ink },
  glow: { position: 'absolute', top: 4, left: 4, width: 56, height: 56, borderRadius: 28, backgroundColor: brand.accent },
  centerButton: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  liveDot: { position: 'absolute', top: 12, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: '#fff', borderWidth: 2, borderColor: brand.accent },
});
