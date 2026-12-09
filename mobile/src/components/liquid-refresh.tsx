import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View, type GestureResponderEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/icon';
import { brand, font } from '@/lib/brand';
import { useT } from '@/lib/i18n';
import { useReduceMotion } from '@/lib/motion';
import { playSound } from '@/lib/sounds';

/**
 * "Sauce drop" pull to refresh (Dec 8, user: "make it unique, fun and smooth").
 *
 *  1. Pull: a glossy red liquid drop stretches out of the header like thick sauce. Its neck gets longer and thinner
 *     the further you pull, and the white Red Bean beans inside turn with the finger.
 *  2. Past THRESHOLD the drop snaps off with a jelly wobble and a light haptic tick ("Let go!"); pull back and it
 *     re-attaches like liquid.
 *  3. Release: the page rests at REST, the drop becomes a breathing orb, the beans are tossed like in a pan and three
 *     sauce droplets orbit it ("Cooking up fresh updates…").
 *  4. Done: the orb pops into a splash of droplets, a tick and a success haptic ("All fresh!"), and the drop is
 *     sucked back up into the header as the page springs home.
 *
 * Everything moves on the UI thread with Reanimated shared values. On phones a gesture-handler pan runs together
 * with the scroll view (raw touches are taken away by the scroll view on a real phone); in the browser build, whose
 * own scrolling cancels the pan, raw touches drive the same worklets. Reduced motion: no wobble, toss, orbit or
 * splash. Wrap the page in <GestureDetector gesture>, use the gesture-handler ScrollView with simultaneousWith,
 * put `contentStyle` on a Reanimated Animated.View around the content and render <LiquidRefreshIndicator>.
 */

const THRESHOLD = 118;
const REST = 112;
const MAX = 205;
/** Finger travel that gives most of MAX (rubber band). */
const RUBBER = 190;
const W = 170;
const H = 230;
const CX = W / 2;
const R_MIN = 9;
const R_MAX = 27;
/** Room under the drop for the line of text. */
const LABEL_SPACE = 34;

const IDLE = 0;
const PULL = 1;
const ARMED = 2;
const REFRESHING = 3;
const DONE = 4;

const APath = Animated.createAnimatedComponent(Path);
const AEllipse = Animated.createAnimatedComponent(Ellipse);

/** Drop size and centre for a pull distance (worklet, shared by the shape and the overlays). */
function geometry(pull: number) {
  'worklet';
  const r = interpolate(pull, [0, THRESHOLD], [R_MIN, R_MAX], Extrapolation.CLAMP);
  const cy = Math.max(r * 0.35 + 10, pull - r - LABEL_SPACE + 10);
  return { r, cy };
}

/** The drop snaps off: a light tap and a soft plop. */
function tick() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  playSound('plop', 0.45);
}
/** Done: a success buzz and a light pan sizzle. */
function success() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  playSound('sizzle', 0.35);
}

/** Hidden surprise: pulled almost all the way and held there this long, the beans jump out (BeanParty). */
const EGG = MAX * 0.88;
const EGG_HOLD_MS = 1000;

export function useLiquidRefresh(onRefresh?: () => void | Promise<void>) {
  const reduce = useReduceMotion();
  const enabled = !!onRefresh;
  const pull = useSharedValue(0);
  /** 1 = the drop hangs from the header by a neck, 0 = snapped off (a round orb). */
  const neck = useSharedValue(1);
  const wobble = useSharedValue(0);
  const phase = useSharedValue(IDLE);
  const spin = useSharedValue(0);
  const toss = useSharedValue(0);
  const breathe = useSharedValue(0);
  const burst = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const tracking = useSharedValue(false);
  const busy = useSharedValue(false);
  const reduceSV = useSharedValue(reduce);
  const refreshRef = useRef(onRefresh);
  /** Hidden bean party: the finger sits at EGG; once it has stayed a second, partyKey ticks up. */
  const holding = useSharedValue(false);
  const partyFired = useRef(false);
  const [partyKey, setPartyKey] = useState(0);
  const startHold = () => {
    setTimeout(() => {
      if (!holding.value || partyFired.current) return;
      partyFired.current = true;
      setPartyKey((k) => k + 1);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      for (let i = 0; i < 4; i++) setTimeout(() => playSound('pop', 0.4, i), i * 110);
    }, EGG_HOLD_MS);
  };
  const resetHold = () => {
    partyFired.current = false;
  };
  useEffect(() => {
    refreshRef.current = onRefresh;
    reduceSV.value = reduce;
  }, [onRefresh, reduce, reduceSV]);

  /** JS side: run the screen's reload, then pop, tick and spring home. */
  const runRefresh = async () => {
    try {
      // Let the cooking play for a moment even when the reload is instant, so it never just flickers
      await Promise.all([refreshRef.current?.(), new Promise((r) => setTimeout(r, reduce ? 0 : 1200))]);
    } catch {
      // the screens show their own error; the animation just finishes
    }
    cancelAnimation(spin);
    cancelAnimation(toss);
    cancelAnimation(breathe);
    toss.value = withTiming(0, { duration: 150 });
    breathe.value = withTiming(0, { duration: 150 });
    phase.value = DONE;
    burst.value = 0;
    burst.value = reduce ? 1 : withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) });
    success();
    setTimeout(
      () => {
        // The orb melts back into a drop and is sucked up into the header
        neck.value = withTiming(1, { duration: 260 });
        pull.value = withSpring(0, { damping: 18, stiffness: 150, mass: 0.9 }, (finished) => {
          if (!finished) return;
          phase.value = IDLE;
          burst.value = 0;
          busy.value = false;
        });
      },
      reduce ? 250 : 750,
    );
  };

  const begin = () => {
    'worklet';
    tracking.value = enabled && !busy.value && scrollY.value <= 2;
    holding.value = false;
    if (globalThis._WORKLET) scheduleOnRN(resetHold);
    else resetHold();
  };

  const move = (dy: number) => {
    'worklet';
    if (!tracking.value || busy.value) return;
    const d = dy <= 0 || scrollY.value > 2 ? 0 : MAX * (1 - Math.exp(-dy / RUBBER));
    pull.value = d;
    if (d >= THRESHOLD && phase.value !== ARMED) {
      // Snap: the neck breaks and the drop wobbles like jelly
      phase.value = ARMED;
      neck.value = reduceSV.value ? 0 : withSpring(0, { damping: 9, stiffness: 320, mass: 0.6 });
      wobble.value = reduceSV.value ? 0 : withSequence(withTiming(1, { duration: 70 }), withSpring(0, { damping: 4, stiffness: 240, mass: 0.6 }));
      if (globalThis._WORKLET) scheduleOnRN(tick);
      else tick();
    } else if (d < THRESHOLD && phase.value === ARMED) {
      // Pulled back: it re-attaches like liquid
      phase.value = PULL;
      neck.value = withSpring(1, { damping: 12, stiffness: 220 });
    } else if (d > 0 && phase.value === IDLE) {
      phase.value = PULL;
    } else if (d === 0 && phase.value === PULL) {
      phase.value = IDLE;
    }
    // Hidden bean party: pulled almost all the way and held
    if (d >= EGG && !holding.value) {
      holding.value = true;
      if (globalThis._WORKLET) scheduleOnRN(startHold);
      else startHold();
    } else if (d < EGG - 10 && holding.value) {
      holding.value = false;
    }
  };

  const end = () => {
    'worklet';
    if (!tracking.value) return;
    tracking.value = false;
    holding.value = false;
    if (busy.value) return;
    if (phase.value !== ARMED) {
      phase.value = IDLE;
      neck.value = withSpring(1, { damping: 14, stiffness: 200 });
      pull.value = withSpring(0, { damping: 16, stiffness: 190, mass: 0.8 });
      return;
    }
    busy.value = true;
    phase.value = REFRESHING;
    pull.value = withSpring(REST, { damping: 13, stiffness: 170, mass: 0.9 });
    if (!reduceSV.value) {
      spin.value = 0;
      spin.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.linear }), -1);
      toss.value = withRepeat(withSequence(withTiming(1, { duration: 380, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 380, easing: Easing.in(Easing.quad) })), -1);
      breathe.value = withRepeat(withTiming(1, { duration: 760, easing: Easing.inOut(Easing.sin) }), -1, true);
    }
    if (globalThis._WORKLET) scheduleOnRN(runRefresh);
    else void runRefresh();
  };

  // Phones: a downward drag (6 pt) activates it; a sideways move fails it first, so sliders keep working.
  const gesture = usePanGesture({
    enabled: enabled && Platform.OS !== 'web',
    activeOffsetY: 6,
    failOffsetX: [-20, 20],
    onBegin: () => {
      'worklet';
      begin();
    },
    onUpdate: (e) => {
      'worklet';
      move(e.translationY);
    },
    onFinalize: () => {
      'worklet';
      end();
    },
  });

  // Browser build only: the page's own scrolling cancels the pan, so raw touches drive the same steps.
  const startY = useRef(0);
  const webTouch =
    Platform.OS === 'web' && enabled
      ? {
          onTouchStart: (e: GestureResponderEvent) => {
            begin();
            startY.current = fingerY(e);
          },
          onTouchMove: (e: GestureResponderEvent) => move(fingerY(e) - startY.current),
          onTouchEnd: () => end(),
          onTouchCancel: () => end(),
        }
      : null;

  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: pull.value }] }));

  return {
    enabled,
    gesture,
    webTouch,
    contentStyle,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.value = e.nativeEvent.contentOffset.y;
    },
    values: { pull, neck, wobble, phase, spin, toss, breathe, burst },
    /** Goes up by one each time the hidden bean party should play (render <BeanParty partyKey>). */
    partyKey,
  };
}

/** The finger's height on the page: phones give nativeEvent.pageY, the browser build gives it per touch. */
function fingerY(e: GestureResponderEvent): number {
  const n = e.nativeEvent as GestureResponderEvent['nativeEvent'] & { touches?: { pageY: number }[]; changedTouches?: { pageY: number }[] };
  return n.pageY ?? n.touches?.[0]?.pageY ?? n.changedTouches?.[0]?.pageY ?? 0;
}

/** The sauce drop, its shine, the beans inside, the orbiting droplets, the splash and the line of text. */
export function LiquidRefreshIndicator({ state, top }: { state: ReturnType<typeof useLiquidRefresh>; top: number }) {
  const { t } = useT();
  const { pull, neck, wobble, phase, spin, toss, breathe, burst } = state.values;

  // The liquid shape: a teardrop hanging from the header edge by a neck, or a round orb once snapped
  const shape = useAnimatedProps(() => {
    const { r, cy } = geometry(pull.value);
    const n = neck.value;
    if (pull.value < 1) return { d: 'M 0 0' };
    if (n < 0.03) {
      return { d: `M ${CX - r} ${cy} A ${r} ${r} 0 1 0 ${CX + r} ${cy} A ${r} ${r} 0 1 0 ${CX - r} ${cy} Z` };
    }
    const stretch = interpolate(cy - r, [0, 90], [0, 1], Extrapolation.CLAMP);
    const topY = Math.max(0, cy - r) * (1 - n);
    // A slim drip: the base is only a little wider than the neck, with a rounded top tucked under the header
    const bw = (7 + r * 0.55) * n + 1;
    const nw = Math.max(2.5, r * 0.7 * (1 - stretch * 0.85)) * Math.max(0.35, n);
    const neckY = topY + (cy - topY) * 0.55;
    const k1 = (neckY - topY) * 0.45;
    const k2 = (neckY - topY) * 0.3;
    return {
      d:
        `M ${CX - bw} ${topY} C ${CX - bw} ${topY + k1} ${CX - nw} ${neckY - k2} ${CX - nw} ${neckY} ` +
        `C ${CX - nw} ${neckY + k2} ${CX - r} ${cy - r * 0.75} ${CX - r} ${cy} ` +
        `A ${r} ${r} 0 1 0 ${CX + r} ${cy} ` +
        `C ${CX + r} ${cy - r * 0.75} ${CX + nw} ${neckY + k2} ${CX + nw} ${neckY} ` +
        `C ${CX + nw} ${neckY - k2} ${CX + bw} ${topY + k1} ${CX + bw} ${topY} ` +
        `Q ${CX} ${topY - bw * 0.9} ${CX - bw} ${topY} Z`,
    };
  });

  // A glossy highlight on the upper left of the drop
  const shine = useAnimatedProps(() => {
    const { r, cy } = geometry(pull.value);
    return { cx: CX - r * 0.38, cy: cy - r * 0.42, rx: r * 0.3, ry: r * 0.17 };
  });

  // Jelly wobble on snap, a soft breath while refreshing, a pop at the end
  const body = useAnimatedStyle(() => {
    const { cy } = geometry(pull.value);
    const w = wobble.value;
    const b = breathe.value * 0.05;
    const pop = phase.value === DONE ? interpolate(burst.value, [0, 0.25, 1], [1, 1.18, 1], Extrapolation.CLAMP) : 1;
    return {
      opacity: interpolate(pull.value, [0, 10], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateY: cy - H / 2 }, { scaleX: (1 + w * 0.16 + b) * pop }, { scaleY: (1 - w * 0.14 + b) * pop }, { translateY: H / 2 - cy }],
    };
  });

  // The two beans: turn with the finger, tossed like in a pan while refreshing, gone when the tick shows
  const beans = useAnimatedStyle(() => {
    const { r, cy } = geometry(pull.value);
    const s = r / R_MAX;
    const refreshing = phase.value === REFRESHING;
    const turn = refreshing ? toss.value * 180 + spin.value * 360 : pull.value * 1.6;
    return {
      opacity: phase.value === DONE ? interpolate(burst.value, [0, 0.2], [1, 0], Extrapolation.CLAMP) : interpolate(pull.value, [0, 30], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateY: cy - 15 - (refreshing ? toss.value * 9 : 0) }, { scale: s * (refreshing ? 1 - Math.abs(toss.value - 0.5) * 0.12 : 1) }, { rotate: `${turn}deg` }],
    };
  });

  const check = useAnimatedStyle(() => {
    const { cy } = geometry(pull.value);
    const done = phase.value === DONE;
    return {
      opacity: done ? interpolate(burst.value, [0.1, 0.35], [0, 1], Extrapolation.CLAMP) : 0,
      transform: [{ translateY: cy - 15 }, { scale: done ? interpolate(burst.value, [0.1, 0.45, 0.7], [0.3, 1.25, 1], Extrapolation.CLAMP) : 0.3 }],
    };
  });

  // Three sauce droplets circling the orb, like a comet tail
  const orbit = useAnimatedStyle(() => {
    const { r, cy } = geometry(pull.value);
    const size = (r + 13) * 2;
    return {
      opacity: phase.value === REFRESHING ? 1 : 0,
      width: size,
      height: size,
      left: CX - size / 2,
      transform: [{ translateY: cy - size / 2 }, { rotate: `${spin.value * 360}deg` }],
    };
  });

  return (
    // Pulled up a little so the drip's rounded top sits just under the header, like it is dripping out of it
    <View pointerEvents="none" style={[styles.wrap, { top: top - 10 }]}>
      <Animated.View style={[styles.stage, body]}>
        <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="sauce" x1="0" y1="0" x2="0.35" y2="1">
              <Stop offset="0" stopColor="#ff7a6e" />
              <Stop offset="0.45" stopColor="#e3262f" />
              <Stop offset="1" stopColor="#b8141c" />
            </LinearGradient>
          </Defs>
          <APath animatedProps={shape} fill="url(#sauce)" />
          <AEllipse animatedProps={shine} fill="rgba(255,255,255,0.55)" />
        </Svg>
        <Animated.View style={[styles.center, beans]}>
          <Image source={require('../../assets/brand/redbean-mark.png')} contentFit="contain" tintColor="#ffffff" style={styles.beans} />
        </Animated.View>
        <Animated.View style={[styles.center, check]}>
          <Icon name="checkmark" size={26} color="#fff" />
        </Animated.View>
        <Animated.View style={[styles.orbit, orbit]}>
          <View style={[styles.drip, { width: 9, height: 9, marginLeft: -4.5 }]} />
          <View style={[styles.drip, { width: 7, height: 7, marginLeft: -3.5, opacity: 0.6, transform: [{ translateX: -13 }, { translateY: 3 }] }]} />
          <View style={[styles.drip, { width: 5, height: 5, marginLeft: -2.5, opacity: 0.3, transform: [{ translateX: -24 }, { translateY: 10 }] }]} />
        </Animated.View>
        {Array.from({ length: 8 }, (_, i) => (
          <Splash key={i} index={i} pull={pull} phase={phase} burst={burst} />
        ))}
      </Animated.View>
      <Label pull={pull} phase={phase} texts={[t.app.pullToRefresh, t.app.releaseToRefresh, t.app.refreshing, t.app.updated]} />
    </View>
  );
}

/** One droplet of the end splash: flies out from the orb and fades. */
function Splash({ index, pull, phase, burst }: { index: number; pull: SharedValue<number>; phase: SharedValue<number>; burst: SharedValue<number> }) {
  const angle = (index / 8) * Math.PI * 2 + 0.2;
  const size = index % 2 ? 6 : 9;
  const style = useAnimatedStyle(() => {
    const { r, cy } = geometry(pull.value);
    const on = phase.value === DONE;
    const dist = r + 6 + burst.value * 34;
    return {
      opacity: on ? interpolate(burst.value, [0, 0.15, 1], [0, 1, 0], Extrapolation.CLAMP) : 0,
      transform: [{ translateX: Math.cos(angle) * dist }, { translateY: cy + Math.sin(angle) * dist }, { scale: on ? interpolate(burst.value, [0, 1], [1, 0.4], Extrapolation.CLAMP) : 0 }],
    };
  });
  return <Animated.View style={[styles.splash, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }, style]} />;
}

/** The line under the drop; the four messages cross-fade by phase without re-rendering. */
function Label({ pull, phase, texts }: { pull: SharedValue<number>; phase: SharedValue<number>; texts: [string, string, string, string] }) {
  const box = useAnimatedStyle(() => {
    const { r, cy } = geometry(pull.value);
    return { opacity: interpolate(pull.value, [24, 60], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: cy + r + 9 }] };
  });
  return (
    <Animated.View style={[styles.label, box]}>
      {texts.map((text, i) => (
        <LabelText key={i} text={text} index={i} phase={phase} />
      ))}
    </Animated.View>
  );
}

function LabelText({ text, index, phase }: { text: string; index: number; phase: SharedValue<number> }) {
  // index 0 = pull (and idle), 1 = armed, 2 = refreshing, 3 = done
  const style = useAnimatedStyle(() => {
    const p = phase.value <= PULL ? 0 : phase.value - 1;
    const on = p === index;
    return { opacity: withTiming(on ? 1 : 0, { duration: 160 }), transform: [{ translateY: withTiming(on ? 0 : 5, { duration: 160 }) }] };
  });
  return (
    <Animated.Text numberOfLines={1} style={[styles.labelText, index === 1 && { color: brand.accent }, index === 3 && { color: brand.ok }, style]}>
      {text}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 15 },
  stage: { width: W, height: H },
  center: { position: 'absolute', left: CX - 15, top: 0, width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  beans: { width: 30, height: 30 },
  orbit: { position: 'absolute', top: 0 },
  drip: { position: 'absolute', top: -2, left: '50%', borderRadius: 10, backgroundColor: '#e3262f' },
  splash: { position: 'absolute', left: CX, top: 0, borderRadius: 10, backgroundColor: '#e3262f' },
  label: { position: 'absolute', top: 0, left: 0, right: 0, height: 22, alignItems: 'center' },
  flying: { position: 'absolute', left: 0, top: 0 },
  labelText: { position: 'absolute', fontFamily: font.bold, fontSize: 13, color: brand.muted, textShadowColor: 'rgba(255,255,255,0.9)', textShadowRadius: 6 },
});

/* ───────── Hidden surprise: the bean party ───────── */

const PARTY_MS = 2800;
const BEANS = 16;
const G = 2600;

/** Height of a bouncing bean `t` seconds after launch: gravity, floor bounces that lose energy, then rest. */
function bounceY(t: number, y0: number, vy: number, floor: number) {
  'worklet';
  let y = y0;
  let v = vy;
  let left = t;
  for (let i = 0; i < 7; i++) {
    const a = 0.5 * G;
    const c = y - floor;
    const disc = v * v - 4 * a * c;
    const hit = (-v + Math.sqrt(Math.max(0, disc))) / (2 * a);
    if (left < hit) return y + v * left + a * left * left;
    left -= hit;
    y = floor;
    v = -(v + G * hit) * 0.55;
    if (Math.abs(v) < 90) return floor;
  }
  return floor;
}

/** Small seeded random number generator (mulberry32). */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** x that bounces off the screen sides instead of leaving the screen. */
function wallX(x: number, min: number, max: number) {
  'worklet';
  const span = max - min;
  let u = (x - min) % (2 * span);
  if (u < 0) u += 2 * span;
  return min + (u <= span ? u : 2 * span - u);
}

/**
 * Pull almost all the way down and hold for a second: sixteen red beans burst out of the drop, fly up, bounce off
 * the sides and the bottom of the screen and fade away, with a heavy tap and a few pops. Nothing announces it.
 * Full-screen overlay that never takes touches. Skipped with reduced motion.
 */
export function BeanParty({ partyKey, originY }: { partyKey: number; originY: number }) {
  const { width, height } = useWindowDimensions();
  const reduce = useReduceMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!partyKey || reduce) return;
    setShown(partyKey); // eslint-disable-line react-hooks/set-state-in-effect
    const t = setTimeout(() => setShown(0), PARTY_MS + 100);
    return () => clearTimeout(t);
  }, [partyKey, reduce]);
  // Seeded by the party number, so every party looks different but rendering stays pure
  const beans = useMemo(() => {
    const rnd = seeded(shown * 7919 + 13);
    return Array.from({ length: BEANS }, (_, i) => ({
      id: `${shown}-${i}`,
      vx: (rnd() - 0.5) * 900,
      vy: -900 - rnd() * 700,
      size: 24 + rnd() * 20,
      spin: (rnd() - 0.5) * 1400,
      rot0: rnd() * 360,
      delay: i * 18,
    }));
  }, [shown]);
  if (!shown) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 40 }]}>
      {beans.map((b) => (
        <FlyingBean key={b.id} bean={b} x0={width / 2} y0={originY} width={width} floor={height - 120} />
      ))}
    </View>
  );
}

function FlyingBean({ bean, x0, y0, width, floor }: { bean: { vx: number; vy: number; size: number; spin: number; rot0: number; delay: number }; x0: number; y0: number; width: number; floor: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelayedTiming(bean.delay);
  }, [p, bean.delay]);
  const style = useAnimatedStyle(() => {
    const t = (p.value * PARTY_MS) / 1000;
    const left = (PARTY_MS - bean.delay) / 1000;
    const x = wallX(x0 + bean.vx * t, 6, width - bean.size - 6) - bean.size / 2;
    const y = bounceY(t, y0, bean.vy, floor - bean.size);
    return {
      opacity: interpolate(t, [0, 0.08, left - 0.5, left], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${bean.rot0 + bean.spin * t}deg` }],
    };
  });
  return (
    <Animated.View style={[styles.flying, { width: bean.size, height: bean.size }, style]}>
      <Image source={require('../../assets/brand/redbean-mark.png')} contentFit="contain" style={{ width: bean.size, height: bean.size }} />
    </Animated.View>
  );
}

function withDelayedTiming(delay: number) {
  'worklet';
  return withSequence(withTiming(0, { duration: delay }), withTiming(1, { duration: PARTY_MS - delay, easing: Easing.linear }));
}

declare global {
  // Reanimated sets this on the UI thread
  var _WORKLET: boolean | undefined;
}
