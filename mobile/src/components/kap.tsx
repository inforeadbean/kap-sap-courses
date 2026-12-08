import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Backdrop, GradFill } from '@/components/glass';
import { brand, font, glass, isGlass, isMinimal } from '@/lib/brand';
import { initials } from '@/lib/community';
import { useT } from '@/lib/i18n';

/** Room under tab-screen content so the bottom menu (and its raised Live classes button) never covers a card. */
export const KAP_TAB_SPACE = 96;
const MAX_W = 640;

/**
 * The red-black gradient top bar of every main tab: the logo and app name on the left, the notices bell on the
 * right. `back` adds a Back button before the logo (for stack screens that reuse it).
 */
/** `hello` (Home): the student's initials and a welcome line take the place of the logo and app name. */
export type Hello = { kicker: string; name: string };

export function AppBar({ title, back, hello }: { title?: string; back?: boolean; hello?: Hello }) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  return (
    <View style={[styles.bar, isMinimal && styles.barMinimal, isGlass && styles.barGlass, { paddingTop: insets.top + 8 }]}>
      {isMinimal ? null : <LinearGradient colors={brand.band} locations={[0, 0.62, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
      <View style={styles.barRow}>
        {hello ? (
          <View style={styles.brandRow}>
            <View style={styles.helloAvatar}>
              {isGlass ? <GradFill /> : null}
              <Text style={styles.helloInitials}>{initials(hello.name)}</Text>
            </View>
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
          <BarIcon icon="notifications-outline" label={t.home.announcements} onPress={() => router.push('/notices')} />
        </View>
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
      <AppBar back={back} hello={hello} />
      {pills ? <View style={[styles.pillsWrap, isGlass && styles.pillsGlass]}>{pills}</View> : null}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.column, { paddingBottom: KAP_TAB_SPACE + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={brand.accent} colors={[brand.accent]} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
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
  helloAvatar: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: brand.accent, borderWidth: 2, borderColor: '#fff', boxShadow: isGlass ? glass.glow : undefined },
  helloInitials: { fontFamily: font.heavy, fontSize: 17, color: '#fff' },
  helloKicker: { fontFamily: font.medium, fontSize: 13.5, color: brand.accent },
  helloName: { fontFamily: font.heavy, fontSize: 19, color: brand.ink, letterSpacing: -0.2 },
  barIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  barIconMinimal: { borderRadius: 8, backgroundColor: 'transparent', borderWidth: 1, borderColor: brand.line },
  // Glass: the bar is see-through over the page wash; logo and bell sit on white glass tiles
  barGlass: { backgroundColor: 'transparent', borderBottomWidth: 0, paddingBottom: 6 },
  // Glass: the logo straight on the page wash, no white circle behind it (user, Dec 8)
  logoGlass: { backgroundColor: 'transparent' },
  barIconGlass: { width: 46, height: 46, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.75)', borderColor: glass.edge, boxShadow: glass.shadowSoft },

  pillsWrap: { backgroundColor: brand.surface, borderBottomWidth: 1, borderBottomColor: brand.line },
  pillsGlass: { backgroundColor: 'transparent', borderBottomWidth: 0 },
  pillGlass: { borderWidth: 1, borderColor: glass.edge, backgroundColor: 'rgba(255,255,255,0.72)', height: 42, boxShadow: glass.shadowSoft },
  pillGlassOn: { borderColor: 'transparent', boxShadow: glass.glow },
  pills: { gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5, borderColor: brand.line, backgroundColor: brand.surface, overflow: 'hidden' },
  pillOn: { borderColor: brand.accent },
  // Minimal: plain words, the open one on a light grey block (website Segmented)
  pillMinimal: { borderWidth: 0, borderRadius: 8, height: 38, paddingHorizontal: 14, backgroundColor: 'transparent' },
  pillMinimalOn: { backgroundColor: brand.pill },
  pillText: { fontFamily: font.bold, fontSize: 14.5, color: brand.ink },

  column: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: isMinimal ? 16 : 12, gap: isGlass ? 16 : isMinimal ? 14 : 12, ...(isGlass ? { paddingTop: 8 } : null) },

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
