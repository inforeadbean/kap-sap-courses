import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Backdrop, Frost, GradFill } from '@/components/glass';
import { brand, font, glass, isGlass, isMinimal } from '@/lib/brand';
import { initials } from '@/lib/community';
import { useUnread } from '@/lib/unread';
import { useT } from '@/lib/i18n';
import { useReduceMotion } from '@/lib/motion';
import { BeanParty, LiquidRefreshIndicator, useLiquidRefresh } from '@/components/liquid-refresh';
import { GestureDetector, ScrollView as GHScrollView } from 'react-native-gesture-handler';
import ReAnimated from 'react-native-reanimated';

/** Room under tab-screen content so the bottom menu (and its raised Live classes button) never covers a card. */
export const KAP_TAB_SPACE = 96;
const MAX_W = 640;
/** Space between the blocks of a tab page (on the wrapper that the pull to refresh moves). */
const COLUMN_GAP = isGlass ? 16 : isMinimal ? 14 : 12;
const BAR_H_STYLE = 60;

/**
 * The red-black gradient top bar of every main tab: the logo and app name on the left, the notices bell on the
 * right. `back` adds a Back button before the logo (for stack screens that reuse it).
 */
/** `hello` (Home): the student's initials and a welcome line take the place of the logo and app name. */
export type Hello = { kicker: string; name: string; avatar?: string | null };

export function AppBar({ title, back, hello, onHeight, expanded, onBubble }: { title?: string; back?: boolean; hello?: Hello; onHeight?: (h: number) => void; expanded?: boolean; onBubble?: () => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const row = (
      <View style={[styles.barRow, isGlass && styles.barRowGlass]}>
        {hello ? (
          <View style={styles.brandRow}>
            <UserBadge uri={hello.avatar} size={isGlass ? 44 : 48} label={hello.name} />
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.helloKicker} numberOfLines={1}>
                {hello.kicker}
              </Text>
              <Text style={styles.helloName} numberOfLines={1}>
                {hello.name}
              </Text>
            </View>
          </View>
        ) : (
        <View style={styles.brandRow}>
          {back ? <BarIcon icon="chevron-back" label={t.common.back} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} /> : null}
          <View style={[styles.logoBadge, isGlass && styles.logoGlass]}>
            {isMinimal ? (
              <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={isGlass ? { width: 54, height: 45 } : { width: 44, height: 36 }} accessibilityLabel="Red Bean Hospitality" />
            ) : (
              <Image source={require('../../assets/brand/redbean-logo-white.png')} contentFit="contain" style={{ width: 52, height: 43 }} accessibilityLabel="Red Bean Hospitality" />
            )}
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text style={[styles.appName, isMinimal && { color: brand.ink, fontSize: isGlass ? 18 : 16 }]} numberOfLines={1}>
              {title ?? t.nav.appName}
            </Text>
            <Text style={[styles.appBy, isMinimal && { color: brand.muted }]} numberOfLines={1}>
              {t.nav.appBy.toUpperCase()}
            </Text>
          </View>
        </View>
        )}
        <View style={styles.barIcons}>
          <Bell />
        </View>
      </View>
  );

  // Glass (Dec 8, user: make the header liquid glass too): a frosted capsule floating over the page like the bottom
  // menu. The page scrolls behind it and shows through, blurred; a soft wash keeps the clock area clean.
  // Main tabs morph (MorphBar): a round bubble at the top of the page, the full bar once the page scrolls.
  if (isGlass && !back) return <MorphBar title={title} hello={hello} expanded={!!expanded} onHeight={onHeight} onBubble={onBubble} />;
  // Screens with Back (Dec 8, user): three separate glass pieces instead of one bar (SplitBar).
  if (isGlass) return <SplitBar title={title} onHeight={onHeight} />;

  return (
    <View style={[styles.bar, isMinimal && styles.barMinimal, { paddingTop: insets.top + 8 }]}>
      {isMinimal ? null : <LinearGradient colors={brand.band} locations={[0, 0.62, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
      {row}
    </View>
  );
}

/**
 * The student's photo, or the Red Bean logo until they add one (Dec 8, user: not initials). Either sits in the
 * exact centre of its box.
 */
export function UserBadge({ uri, size, label, ring = true, onDark }: { uri?: string | null; size: number; label?: string; ring?: boolean; onDark?: boolean }) {
  // The logo stands on its own, with no white circle behind it (Dec 8, user); the ring is for photos only.
  // On a red card (onDark) it keeps a white circle: the word "red" in the logo is red and would vanish there.
  if (!uri && onDark)
    return (
      <View style={[styles.badge, ring && styles.badgeRing, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={{ width: size * 0.82, height: size * 0.82 }} accessibilityLabel="Red Bean Hospitality" />
      </View>
    );
  if (!uri)
    return (
      // Nudged up a touch: the round badge art reads low in a circle, and the user saw too much space above it
      <View style={[styles.badgeLogo, { width: size, height: size, transform: [{ translateY: -Math.round(size * 0.06) }] }]}>
        <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={{ width: size, height: size }} accessibilityLabel="Red Bean Hospitality" />
      </View>
    );
  return (
    <View style={[styles.badge, ring && styles.badgeRing, { width: size, height: size, borderRadius: size / 2 }]}>
      <Image source={{ uri }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={label} />
    </View>
  );
}

/**
 * The glass top of every screen with Back (Dec 8, user): a round Back button top left, the app name as a pill in the
 * top centre, and a round bell top right, each a separate piece of glass floating over the page.
 * Also used by Screen (components/ui.tsx), so stack screens all share it.
 */
export function SplitBar({ title, onHeight }: { title?: string; onHeight?: (h: number) => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  return (
    <View pointerEvents="box-none" style={styles.barFloatWrap} onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}>
      <TopFade />
      <View pointerEvents="box-none" style={[styles.splitRow, { paddingTop: insets.top + 6 }]}>
        <GlassRound icon="chevron-back" label={t.common.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View pointerEvents="box-none" style={styles.splitCenter}>
          <Frost style={styles.namePill}>
            <GlassShine />
            <View style={styles.namePillRow}>
              <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={{ width: 30, height: 30 }} accessibilityLabel="Red Bean Hospitality" />
              <Text style={styles.namePillText} numberOfLines={1}>
                {title ?? t.nav.appName}
              </Text>
            </View>
          </Frost>
        </View>
        <Bell round />
      </View>
    </View>
  );
}

/** The bell of every top bar, with how many notifications are new. */
function Bell({ round }: { round?: boolean }) {
  const { t } = useT();
  const unread = useUnread();
  const label = unread ? `${t.home.announcements}, ${t.home.unread(unread)}` : t.home.announcements;
  const Button = round ? GlassRound : BarIcon;
  return (
    <View>
      <Button icon="notifications-outline" label={label} onPress={() => router.push('/notices')} />
      <UnreadDot n={unread} />
    </View>
  );
}

function UnreadDot({ n }: { n: number }) {
  if (!n) return null;
  return (
    <View pointerEvents="none" style={styles.unread}>
      <Text style={styles.unreadText} maxFontSizeMultiplier={1.2}>
        {n > 9 ? '9+' : n}
      </Text>
    </View>
  );
}

/** A round liquid-glass button floating on its own (Back, bell). */
function GlassRound({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => [pressed && { transform: [{ scale: 0.94 }] }]}>
      <Frost style={styles.roundGlass}>
        <GlassShine />
        <View style={styles.roundInner}>
          <Icon name={icon} size={22} color={brand.ink} />
        </View>
      </Frost>
    </Pressable>
  );
}

/** Liquid glass: a bright shine along the top and a soft light along the bottom edge. */
function GlassShine() {
  return (
    <>
      <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.85)', 'rgba(255,255,255,0)']} locations={[0, 1]} style={styles.barShine} />
      <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)']} style={styles.barRim} />
    </>
  );
}

/** Peach wash behind the clock and battery, so scrolled content never sits under them. */
function TopFade() {
  const insets = useSafeAreaInsets();
  return <LinearGradient pointerEvents="none" colors={['rgba(255,225,214,0.96)', 'rgba(255,225,214,0.7)', 'rgba(255,225,214,0)']} locations={[0, 0.55, 1]} style={[styles.barFade, { height: insets.top + 46 }]} />;
}

const BAR_H = 60;
const LEAD = 44;

/**
 * The main-tab top bar in the glass look (Dec 8, user: at the very top it sits collapsed in the centre as the profile
 * icon; on scroll it flows out left and right into the full bar, and folds back at the top, like liquid glass).
 * One capsule whose width springs between a 60 px bubble and the full bar. The leading icon keeps the same 8 px
 * from the capsule's left edge, so it rides from the centre to the left while the capsule grows both ways; a short
 * squash-and-stretch on every change gives the jelly feel. The words and the bell fade in once there is room.
 */
function MorphBar({ title, hello, expanded, onHeight, onBubble }: { title?: string; hello?: Hello; expanded: boolean; onHeight?: (h: number) => void; onBubble?: () => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const { width } = useWindowDimensions();
  const reduce = useReduceMotion();
  const unread = useUnread();
  const full = Math.min(width - 24, MAX_W);
  const p = useState(() => new Animated.Value(expanded ? 1 : 0))[0];
  const squash = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    if (reduce) {
      p.setValue(expanded ? 1 : 0);
      return;
    }
    // Width and squash change layout, so these run on the JS driver (one small view, 60 fps is fine).
    const anim = Animated.parallel([
      Animated.spring(p, { toValue: expanded ? 1 : 0, damping: 14, stiffness: 160, mass: 0.9, useNativeDriver: false }),
      Animated.sequence([
        Animated.timing(squash, { toValue: 1, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.spring(squash, { toValue: 0, damping: 6, stiffness: 170, mass: 0.8, useNativeDriver: false }),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [expanded, reduce, p, squash]);

  // Overshoot past the full bar is the liquid wobble; below the bubble it would cut the photo, so that side is held.
  const capW = p.interpolate({ inputRange: [0, 1], outputRange: [BAR_H, full], extrapolateLeft: 'clamp' });
  const scaleY = squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] });
  const scaleX = squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] });
  const fade = p.interpolate({ inputRange: [0.5, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const slide = p.interpolate({ inputRange: [0, 1], outputRange: [-14, 0], extrapolate: 'clamp' });
  const bellIn = p.interpolate({ inputRange: [0.6, 1], outputRange: [0.6, 1], extrapolate: 'clamp' });

  const lead = hello ? (
    <UserBadge uri={hello.avatar} size={LEAD} label={hello.name} />
  ) : (
    // Other tabs: the same logo as Home shows without a photo (same size, same nudge, no white circle)
    <UserBadge size={LEAD} />
  );

  return (
    <View pointerEvents="box-none" style={styles.barFloatWrap} onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}>
      <TopFade />
      <View pointerEvents="box-none" style={{ paddingTop: insets.top + 6, alignItems: 'center' }}>
        <Animated.View style={[styles.morph, { width: capW, transform: [{ scaleX }, { scaleY }] }]}>
          <Frost style={StyleSheet.absoluteFill} />
          <GlassShine />
          {/* Collapsed, a tap opens the bar (short pages never scroll, and the bell lives in it); open, the photo goes to My profile */}
          <Pressable accessibilityRole="button" accessibilityLabel={expanded || !onBubble ? t.profile.title : t.home.announcements} onPress={() => (expanded || !onBubble ? router.push('/profile') : onBubble())} hitSlop={6} style={styles.morphLead}>
            {lead}
          </Pressable>
          <Animated.View pointerEvents={expanded ? 'auto' : 'none'} style={[styles.morphText, { width: Math.max(0, full - 2 * (LEAD + 16)), opacity: fade, transform: [{ translateX: slide }] }]}>
            {hello ? (
              <>
                <Text style={styles.helloKicker} numberOfLines={1}>
                  {hello.kicker}
                </Text>
                <Text style={styles.helloName} numberOfLines={1}>
                  {hello.name}
                </Text>
              </>
            ) : (
              <>
                <Text style={[styles.appName, { color: brand.ink, fontSize: 18 }]} numberOfLines={1}>
                  {title ?? t.nav.appName}
                </Text>
                <Text style={[styles.appBy, { color: brand.muted }]} numberOfLines={1}>
                  {t.nav.appBy.toUpperCase()}
                </Text>
              </>
            )}
          </Animated.View>
          <Animated.View pointerEvents={expanded ? 'auto' : 'none'} style={[styles.morphBell, { opacity: fade, transform: [{ scale: bellIn }] }]}>
            <Bell />
          </Animated.View>
        </Animated.View>
        {/* Folded, the bell is hidden, so the number sits on the edge of the bubble (outside it: the capsule clips) */}
        {expanded ? null : (
          <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 6, left: '50%', marginLeft: BAR_H / 2 - 18, width: 20, height: 20 }}>
            <UnreadDot n={unread} />
          </View>
        )}
      </View>
    </View>
  );
}

function BarIcon({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.barIcon, isMinimal && styles.barIconMinimal, isGlass && styles.barIconGlass, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={22} color={isMinimal ? brand.ink : '#fff'} />
    </Pressable>
  );
}

/** A main tab page: the top bar, optional pills under it, then scrolling content in a centred column. */
export function TabPage({ pills, children, onRefresh, scroll = true, back, hello }: { pills?: ReactNode; children: ReactNode; onRefresh?: () => void | Promise<void>; scroll?: boolean; back?: boolean; hello?: Hello }) {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  // Glass: the floating header's height, so the content starts just under it (it scrolls up behind the glass)
  const [barH, setBarH] = useState(insets.top + 76);
  // Glass main tabs: the top bar is a bubble at the very top and the full bar once the page has scrolled a little
  const [scrolled, setScrolled] = useState(false);
  // A tap on the bubble opens the bar until the page is back at the top
  const [pinned, setPinned] = useState(false);
  const onScroll =
    isGlass && !back
      ? (e: NativeSyntheticEvent<NativeScrollEvent>) => {
          const down = e.nativeEvent.contentOffset.y > 14;
          setScrolled(down);
          if (!down) setPinned(false);
        }
      : undefined;
  const expanded = scrolled || pinned;
  // Glass: the liquid-glass pull to refresh (components/liquid-refresh.tsx) instead of the phone's spinner
  const lr = useLiquidRefresh(isGlass && scroll ? onRefresh : undefined);
  const refresh = onRefresh
    ? async () => {
        setRefreshing(true);
        await onRefresh();
        setRefreshing(false);
      }
    : undefined;
  return (
    <View style={styles.page}>
      <Backdrop />
      {isGlass ? null : <AppBar back={back} hello={hello} />}
      {pills && !isGlass ? <View style={styles.pillsWrap}>{pills}</View> : null}
      {scroll ? (
        // The pull-to-refresh pan runs together with the scroll view (GestureDetector + simultaneousWith)
        <GestureDetector gesture={lr.gesture}>
          <View style={{ flex: 1 }} collapsable={false}>
            <GHScrollView
              simultaneousWith={lr.gesture}
              contentContainerStyle={[styles.column, { paddingBottom: KAP_TAB_SPACE + insets.bottom }, isGlass && { paddingTop: barH + 4 }]}
              scrollIndicatorInsets={isGlass ? { top: barH } : undefined}
              onScroll={(e) => {
                lr.onScroll(e);
                onScroll?.(e);
              }}
              scrollEventThrottle={16}
              keyboardShouldPersistTaps="handled"
              // The custom pull replaces the bounce at the top (else both would move the page)
              bounces={!lr.enabled}
              overScrollMode={lr.enabled ? 'never' : undefined}
              refreshControl={refresh && !lr.enabled ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={brand.accent} colors={[brand.accent]} progressViewOffset={isGlass ? barH : undefined} /> : undefined}
            >
              <ReAnimated.View style={[{ gap: COLUMN_GAP }, lr.contentStyle]} {...lr.webTouch}>
                {pills && isGlass ? <View style={styles.pillsInline}>{pills}</View> : null}
                {children}
              </ReAnimated.View>
            </GHScrollView>
          </View>
        </GestureDetector>
      ) : (
        <View style={{ flex: 1, paddingTop: isGlass ? barH : 0 }}>
          {pills && isGlass ? pills : null}
          {children}
        </View>
      )}
      <LiquidRefreshIndicator state={lr} top={barH} />
      <BeanParty partyKey={lr.partyKey} originY={barH + 120} />
      {/* Last, so it floats over the content */}
      {isGlass ? <AppBar back={back} hello={hello} onHeight={setBarH} expanded={expanded || !scroll} onBubble={() => setPinned(true)} /> : null}
    </View>
  );
}

/** Round pill tabs (Explore / My Courses / LIVE ...). The active one is filled red-black; the row scrolls sideways. */
export function Pills<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: IconName }[]; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={({ pressed }) => [styles.pill, isMinimal && !isGlass && styles.pillMinimal, isGlass && styles.pillGlass, on && (isGlass ? styles.pillGlassOn : isMinimal ? styles.pillMinimalOn : styles.pillOn), pressed && !on && { opacity: 0.75 }]}>
            {on && (!isMinimal || isGlass) ? <LinearGradient colors={[brand.accent, brand.accentDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 999 }]} /> : null}
            {o.icon ? (
              <View>
                <Icon name={o.icon} size={16} color={on && (!isMinimal || isGlass) ? '#fff' : on ? brand.ink : isGlass ? brand.accent : isMinimal ? brand.muted : brand.ink} />
              </View>
            ) : null}
            <Text style={[styles.pillText, isMinimal && { fontFamily: font.medium, color: isGlass ? brand.ink : brand.muted }, on && { color: isMinimal && !isGlass ? brand.ink : '#fff' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** A round photo, or the initials when there is no photo. */
export function Avatar({ person, size = 44 }: { person: { name: string; avatarUrl?: string | null; isTeam?: boolean }; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }, person.isTeam && styles.avatarTeam]}>
      {person.avatarUrl ? (
        <Image source={{ uri: person.avatarUrl }} contentFit="cover" style={StyleSheet.absoluteFill} />
      ) : (
        <Text style={[styles.avatarText, { fontSize: size * 0.36 }, person.isTeam && { color: '#fff' }]}>{initials(person.name)}</Text>
      )}
    </View>
  );
}

/** Red gradient banner: an offer or a call to action. */
export function Banner({ kicker, title, sub, cta, icon, onPress, style }: { kicker?: string; title: string; sub?: string; cta?: string; icon?: IconName; onPress?: () => void; style?: ViewStyle }) {
  return (
    <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress} style={({ pressed }) => [styles.banner, style, pressed && { opacity: 0.9 }]}>
      {isGlass ? <GradFill deep /> : <LinearGradient colors={brand.band} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
      <Image source={require('../../assets/brand/redbean-mark.png')} contentFit="contain" tintColor="#fff" style={styles.bannerBean} />
      <View style={{ flex: 1, gap: 3 }}>
        {kicker ? <Text style={styles.bannerKicker}>{kicker}</Text> : null}
        <Text style={styles.bannerTitle}>{title}</Text>
        {sub ? <Text style={styles.bannerSub}>{sub}</Text> : null}
        {cta ? (
          <View style={styles.bannerCta}>
            <Text style={styles.bannerCtaText}>{cta}</Text>
            <Icon name="arrow-forward" size={14} color={brand.ink} />
          </View>
        ) : null}
      </View>
      {icon ? (
        <View style={styles.bannerIcon}>
          <Icon name={icon} size={30} color="#fff" />
        </View>
      ) : null}
    </Pressable>
  );
}

/** A small uppercase label with an optional "View all" link. */
export function Heading({ children, action, onAction }: { children: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.heading}>
      {isMinimal ? null : <View style={styles.headingTick} />}
      <Text style={styles.headingText}>{children}</Text>
      {action && onAction ? (
        <Text style={styles.headingLink} onPress={onAction} accessibilityRole="link">
          {action} ›
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: brand.bg },
  bar: { paddingHorizontal: 14, paddingBottom: 12, overflow: 'hidden' },
  barRow: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  // The white version of the logo straight on the dark bar (no tile behind it).
  logoBadge: { alignItems: 'center', justifyContent: 'center' },
  appName: { fontFamily: font.heavy, fontSize: 17, color: '#fff', letterSpacing: -0.2 },
  appBy: { fontFamily: font.bold, fontSize: 9.5, letterSpacing: 1.2, color: 'rgba(255,255,255,0.72)' },
  // Minimal: a white bar with a hairline under it, like the website's top bar
  barMinimal: { backgroundColor: brand.surface, borderBottomWidth: 1, borderBottomColor: brand.line, paddingBottom: 10 },
  barIcons: { flexDirection: 'row', gap: 4 },
  badge: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  badgeLogo: { alignItems: 'center', justifyContent: 'center' },
  badgeRing: { borderWidth: 2, borderColor: '#fff', boxShadow: '0px 4px 12px -4px rgba(90,30,20,0.28)' },
  helloAvatar: { width: isGlass ? 44 : 48, height: isGlass ? 44 : 48, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: brand.accent, borderWidth: 2, borderColor: '#fff', boxShadow: isGlass ? glass.glow : undefined },
  helloInitials: { fontFamily: font.heavy, fontSize: 17, color: '#fff' },
  helloKicker: { fontFamily: font.medium, fontSize: 13.5, color: brand.accent },
  helloName: { fontFamily: font.heavy, fontSize: 19, color: brand.ink, letterSpacing: -0.2 },
  barIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  unread: { position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.accent, borderWidth: 2, borderColor: '#fff' },
  unreadText: { fontFamily: font.bold, fontSize: 11, lineHeight: 14, color: '#fff' },
  barIconMinimal: { borderRadius: 8, backgroundColor: 'transparent', borderWidth: 1, borderColor: brand.line },
  // Glass: a liquid-glass capsule floating over the page (same family as the bottom menu)
  barFloatWrap: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20 },
  barFade: { position: 'absolute', top: 0, left: 0, right: 0 },
  barCapsule: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.95)',
    boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.95), inset 0px -6px 14px rgba(227,38,47,0.05), 0px 12px 30px -12px rgba(90,30,20,0.30), 0px 2px 6px rgba(80,30,20,0.06)',
  },
  barShine: { position: 'absolute', top: 0, left: 0, right: 0, height: '55%', borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  barRim: { position: 'absolute', left: 14, right: 14, bottom: 0, height: '35%' },
  morph: {
    height: BAR_H_STYLE,
    borderRadius: BAR_H_STYLE / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.95), inset 0px -6px 14px rgba(227,38,47,0.05), 0px 12px 30px -12px rgba(90,30,20,0.30), 0px 2px 6px rgba(80,30,20,0.06)',
  },
  // A box exactly over the whole bubble (pulled back over its 1 px border), so the icon is centred on the circle itself
  morphLead: { position: 'absolute', left: -1, top: -1, width: BAR_H_STYLE, height: BAR_H_STYLE, alignItems: 'center', justifyContent: 'center' },
  morphText: { position: 'absolute', left: 6.5 + 44 + 10, top: 0, bottom: 0, justifyContent: 'center' },
  morphBell: { position: 'absolute', right: 6.5, top: 6.5 },
  splitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, width: '100%', maxWidth: MAX_W + 24, alignSelf: 'center' },
  // The name pill is centred on the screen itself, whatever the buttons beside it are
  splitCenter: { position: 'absolute', left: 72, right: 72, bottom: 0, alignItems: 'center' },
  roundGlass: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.95), 0px 10px 24px -10px rgba(90,30,20,0.30), 0px 2px 6px rgba(80,30,20,0.06)' },
  roundInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  namePill: { height: 52, maxWidth: '100%', borderRadius: 26, borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.95), 0px 10px 24px -10px rgba(90,30,20,0.30), 0px 2px 6px rgba(80,30,20,0.06)' },
  namePillRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 10, paddingRight: 16 },
  namePillText: { fontFamily: font.heavy, fontSize: 16, color: brand.ink, letterSpacing: -0.2, flexShrink: 1 },
  barRowGlass: { paddingVertical: 8, paddingLeft: 8, paddingRight: 8 },
  // Glass: the logo straight on the page wash, no white circle behind it (user, Dec 8)
  logoGlass: { backgroundColor: 'transparent' },
  barIconGlass: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.6)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.9), 0px 4px 10px -4px rgba(90,30,20,0.18)' },

  pillsWrap: { backgroundColor: brand.surface, borderBottomWidth: 1, borderBottomColor: brand.line },
  pillsInline: { marginHorizontal: -12, marginTop: -4 },
  pillGlass: { borderWidth: 1, borderColor: glass.edge, backgroundColor: 'rgba(255,255,255,0.72)', height: 42, boxShadow: glass.shadowSoft },
  pillGlassOn: { borderColor: 'transparent', boxShadow: glass.glow },
  pills: { gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5, borderColor: brand.line, backgroundColor: brand.surface, overflow: 'hidden' },
  pillOn: { borderColor: brand.accent },
  // Minimal: plain words, the open one on a light grey block (website Segmented)
  pillMinimal: { borderWidth: 0, borderRadius: 8, height: 38, paddingHorizontal: 14, backgroundColor: 'transparent' },
  pillMinimalOn: { backgroundColor: brand.pill },
  pillText: { fontFamily: font.bold, fontSize: 14.5, color: brand.ink },

  column: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: isMinimal ? 16 : 12, ...(isGlass ? { paddingTop: 8 } : null) },

  avatar: { backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarTeam: { backgroundColor: brand.ink },
  avatarText: { fontFamily: font.heavy, color: brand.ink },

  banner: { borderRadius: isGlass ? 24 : 20, ...(isGlass ? { boxShadow: glass.glow } : null), padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, overflow: 'hidden', minHeight: 112 },
  bannerBean: { position: 'absolute', width: 130, height: 130, right: -24, top: -30, opacity: 0.1, transform: [{ rotate: '22deg' }] },
  bannerKicker: { fontFamily: font.heavy, fontSize: 11, letterSpacing: 1.3, color: 'rgba(255,255,255,0.7)' },
  bannerTitle: { fontFamily: font.heavy, fontSize: 20, lineHeight: 25, color: '#fff' },
  bannerSub: { fontFamily: font.medium, fontSize: 13.5, lineHeight: 19, color: 'rgba(255,255,255,0.82)' },
  bannerCta: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginTop: 6 },
  bannerCtaText: { fontFamily: font.heavy, fontSize: 13, color: brand.ink },
  bannerIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },

  heading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  headingTick: { width: 4, height: 18, borderRadius: 2, backgroundColor: brand.ink },
  headingText: { flex: 1, fontFamily: isMinimal ? font.bold : font.heavy, fontSize: isGlass ? 19 : 17, color: brand.ink },
  headingLink: { fontFamily: font.bold, fontSize: 14, color: brand.accent },
});
