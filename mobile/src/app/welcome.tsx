import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, BtnFill } from '@/components/glass';
import { Icon, type IconName } from '@/components/icon';
import { SocialButtons } from '@/components/social-buttons';
import { brand, font, glassBtn } from '@/lib/brand';
import { FEATURES } from '@/lib/features';

const MAX_W = 640;

const STATS = [
  { value: '20+', label: 'Years in\ncontract food' },
  { value: '350+', label: 'Success\nstories' },
  { value: '4', label: 'Sectors\nwe serve' },
  { value: '52', label: 'Weeks of\nlive training' },
];

const SECTORS = [
  { name: 'Corporate', detail: 'Office cafeterias', photo: require('../../assets/photos/sector-corporate.webp') },
  { name: 'Hospitals', detail: 'Patient and staff meals', photo: require('../../assets/photos/sector-hospitals.webp') },
  { name: 'Institutions', detail: 'Schools and colleges', photo: require('../../assets/photos/sector-institutions.webp') },
  { name: 'Industries', detail: 'Factory canteens', photo: require('../../assets/photos/sector-industries.webp') },
];

/** The two courses in the app. */
const PILLARS = [
  { letter: 'K', name: 'Kitchen Auto Pilot', detail: '52 Sundays of live classes and video lessons: set up a kitchen that runs itself.' },
  { letter: 'S', name: 'Sales Auto Pilot', detail: 'At your own pace: find, pitch and close food contracts.' },
];

const IN_APP: { icon: IconName; title: string; detail: string }[] = [
  ...(FEATURES.live ? [{ icon: 'videocam' as IconName, title: 'Live classes', detail: 'Join from your phone. Recorded for later.' }] : []),
  { icon: 'play-circle', title: 'Video lessons', detail: 'Watch at your pace. We remember where you stopped.' },
  ...(FEATURES.homework ? [{ icon: 'document-text' as IconName, title: 'Homework', detail: 'Send your work and get feedback from the coach.' }] : []),
  { icon: 'chatbubbles-outline', title: 'Ask a question', detail: 'Get answers from MD Sir and the coaches.' },
  { icon: 'ribbon', title: 'Certificate', detail: 'Finish the course and get a certificate with QR check.' },
];

const AWARDS = [
  require('../../assets/photos/award-1.webp'),
  require('../../assets/photos/award-2.webp'),
  require('../../assets/photos/award-3.webp'),
];

/** First page for anyone not signed in: who Red Bean Hospitality is, what the academy teaches, then sign in. */
export default function Welcome() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const colW = Math.min(width, MAX_W);
  const heroH = Math.max(430, Math.min(colW * 1.18, 520));
  const tileW = (colW - 20 * 2 - 12) / 2;

  // Light status bar over the dark hero photo while this page is on screen
  const focused = useIsFocused();

  return (
    <View style={styles.root}>
      <Backdrop />
      {focused ? <StatusBar style="light" /> : null}
      <ScrollView contentContainerStyle={{ paddingBottom: 132 + insets.bottom }} showsVerticalScrollIndicator={false}>
        {/* Hero: team photo, logo badge, name and promise */}
        <View style={[styles.hero, { height: heroH + insets.top }]}>
          <Image source={require('../../assets/brand/community-group.webp')} contentFit="cover" style={StyleSheet.absoluteFill} />
          <LinearGradient
            colors={[`rgba(${brand.rgb.ink},0.55)`, `rgba(${brand.rgb.ink},0.25)`, `rgba(${brand.rgb.mid},0.82)`, `rgba(${brand.rgb.accent},0.96)`]}
            locations={[0, 0.3, 0.72, 1]}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView edges={['top']} style={styles.heroInner}>
            <View style={[styles.column, { flex: 1 }]}>
              <View style={styles.heroTop}>
                <View style={styles.logoBadge}>
                  <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={{ width: 92, height: 76 }} />
                </View>
                <Pressable accessibilityRole="button" onPress={() => router.push('/login')} style={({ pressed }) => [styles.signInChip, pressed && { opacity: 0.8 }]} hitSlop={6}>
                  <Text style={styles.signInChipText}>Sign in</Text>
                </Pressable>
              </View>

              <View style={{ flex: 1 }} />

              <View style={styles.badge}>
                <Icon name="checkmark-circle" size={16} color="#fff" />
                <Text style={styles.badgeText}>Shark Tank India alumnus</Text>
              </View>
              <Text style={styles.heroTitle}>Kitchen{'\n'}Auto Pilot</Text>
              <Text style={styles.heroMotto}>WITH BOBBY SINGH</Text>
              <Text style={styles.heroLine}>
                Learn to set up, run and grow canteen contracts with Bobby Singh, India&apos;s coach for contract food entrepreneurs.
              </Text>
            </View>
          </SafeAreaView>
        </View>

        <View style={styles.column}>
          {/* Numbers card, pulled up over the hero */}
          <View style={styles.stats}>
            {STATS.map((s, i) => (
              <View key={s.value} style={[styles.stat, i > 0 && styles.statDivider]}>
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>

          <Block kicker="About" title="Learn from someone who runs kitchens every day">
            <Text style={styles.body}>
              Mr. Bobby Singh, Managing Director of Red Bean Hospitality, has spent more than 20 years running kitchens and
              canteens for companies, hospitals, colleges and factories, and has helped over 350 food business owners grow.
            </Text>
            <Text style={[styles.body, { marginTop: 10 }]}>
              Kitchen Auto Pilot shares that experience with you: how to set up and run a kitchen, pass food safety
              checks, control cost, manage staff and stock, and win new clients.
            </Text>
          </Block>

          <Block kicker="Where you can work" title="Four sectors">
            <View style={styles.grid}>
              {SECTORS.map((s) => (
                <View key={s.name} style={[styles.sector, { width: tileW, height: tileW * 1.05 }]}>
                  <Image source={s.photo} contentFit="cover" style={StyleSheet.absoluteFill} />
                  <LinearGradient colors={[`rgba(${brand.rgb.ink},0)`, `rgba(${brand.rgb.ink},0.78)`]} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
                  <View style={styles.sectorText}>
                    <Text style={styles.sectorName}>{s.name}</Text>
                    <Text style={styles.sectorDetail}>{s.detail}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Block>

          {/* Our two courses */}
          <View style={styles.program}>
            <Image source={require('../../assets/brand/redbean-mark.png')} contentFit="contain" tintColor="#fff" style={styles.programBean} />
            <Text style={styles.programKicker}>OUR COURSES</Text>
            <Text style={styles.programTitle}>Kitchen Auto Pilot and Sales Auto Pilot</Text>
            <Text style={styles.programLine}>Weekly live classes, recorded lessons, mentorship from MD Sir and a certificate at the end.</Text>
            <View style={styles.pillars}>
              {PILLARS.map((p) => (
                <View key={p.name} style={styles.pillar}>
                  <View style={styles.pillarLetter}>
                    <Text style={styles.pillarLetterText}>{p.letter}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pillarName}>{p.name}</Text>
                    <Text style={styles.pillarDetail}>{p.detail}</Text>
                  </View>
                </View>
              ))}
            </View>
            <View style={styles.programFacts}>
              {['2 courses', 'Video lessons', 'Certificate'].map((f) => (
                <View key={f} style={styles.fact}>
                  <Text style={styles.factText}>{f}</Text>
                </View>
              ))}
            </View>
          </View>

          <Block kicker="Your coach" title="Mr. Bobby Singh">
            <View style={styles.coach}>
              <View style={styles.coachAvatar}>
                <Text style={styles.coachInitials}>BS</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.coachRole}>Managing Director, Red Bean Hospitality</Text>
                <Text style={styles.coachDetail}>Business coach for contract food owners. 20+ years, 350+ success stories, seen on Shark Tank India.</Text>
              </View>
            </View>
          </Block>

          <Block kicker="In this app" title="Everything for your course in one place">
            <View style={styles.list}>
              {IN_APP.map((f, i) => (
                <View key={f.title} style={[styles.listRow, i > 0 && styles.listDivider]}>
                  <View style={styles.listIcon}>
                    <Icon name={f.icon} size={22} color={brand.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listTitle}>{f.title}</Text>
                    <Text style={styles.listDetail}>{f.detail}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Block>

          <Block kicker="Recognition" title="Awards and moments">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 4 }}>
              {AWARDS.map((a, i) => (
                <Image key={i} source={a} contentFit="cover" style={styles.award} />
              ))}
            </ScrollView>
          </Block>

          <Block kicker="Stay in touch" title="Follow us">
            <SocialButtons />
          </Block>

          <Text style={styles.footer}>© {new Date().getFullYear()} Kitchen Auto Pilot</Text>
        </View>
      </ScrollView>

      {/* Sticky actions */}
      <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
        <View style={[styles.column, styles.barInner]}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/register')} style={({ pressed }) => [styles.btn, styles.btnQuiet, pressed && { opacity: 0.85 }]}>
            <Text style={[styles.btnText, { color: brand.ink }]}>Create account</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/login')} style={({ pressed }) => [styles.btn, styles.btnPrimary, pressed && { opacity: 0.85 }]}>
            <BtnFill />
            <Text style={[styles.btnText, { color: '#fff' }]}>Sign in</Text>
            <Icon name="arrow-forward" size={18} color="#fff" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Block({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <View style={styles.block}>
      <Text style={styles.kicker}>{kicker.toUpperCase()}</Text>
      <Text style={styles.blockTitle}>{title}</Text>
      <View style={{ marginTop: 14 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.bg },
  column: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 20 },

  hero: { overflow: 'hidden', backgroundColor: brand.ink },
  heroInner: { flex: 1, paddingBottom: 64 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12 },
  logoBadge: {
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  signInChip: { minHeight: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', justifyContent: 'center' },
  signInChipText: { fontFamily: font.bold, color: '#fff', fontSize: 16 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 12 },
  badgeText: { fontFamily: font.semi, color: '#fff', fontSize: 14 },
  heroTitle: { fontFamily: font.heavy, color: '#fff', fontSize: 40, lineHeight: 44 , letterSpacing: -0.8 },
  heroMotto: { fontFamily: font.bold, color: brand.highlightSoft, fontSize: 13 , letterSpacing: 3, marginTop: 8 },
  heroLine: { fontFamily: font.regular, color: 'rgba(255,255,255,0.92)', fontSize: 17, lineHeight: 25, marginTop: 12 },

  stats: {
    flexDirection: 'row',
    marginTop: -40,
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: brand.line,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 2 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: brand.line },
  statValue: { fontFamily: font.heavy, fontSize: 22 , color: brand.accent },
  statLabel: { fontFamily: font.regular, fontSize: 12, lineHeight: 15, color: brand.muted, textAlign: 'center', marginTop: 4 },

  block: { marginTop: 32 },
  kicker: { fontFamily: font.bold, fontSize: 13 , letterSpacing: 1.5, color: brand.accent },
  blockTitle: { fontFamily: font.heavy, fontSize: 23, lineHeight: 29 , color: brand.ink, marginTop: 4, letterSpacing: -0.3 },
  body: { fontFamily: font.regular, fontSize: 17, lineHeight: 26, color: brand.ink },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  sector: { borderRadius: 18, overflow: 'hidden', backgroundColor: brand.line },
  sectorText: { position: 'absolute', left: 12, right: 12, bottom: 12 },
  sectorName: { fontFamily: font.bold, color: '#fff', fontSize: 18 },
  sectorDetail: { fontFamily: font.regular, color: 'rgba(255,255,255,0.88)', fontSize: 13, marginTop: 2 },

  program: { marginTop: 32, backgroundColor: brand.ink, borderRadius: 24, padding: 22, overflow: 'hidden' },
  programBean: { position: 'absolute', width: 170, height: 170, right: -40, top: -30, opacity: 0.08, transform: [{ rotate: '20deg' }] },
  programKicker: { fontFamily: font.bold, color: brand.highlightSoft, fontSize: 13 , letterSpacing: 1.5 },
  programTitle: { fontFamily: font.heavy, color: '#fff', fontSize: 25, lineHeight: 31 , marginTop: 6, letterSpacing: -0.3 },
  programLine: { fontFamily: font.regular, color: 'rgba(255,255,255,0.8)', fontSize: 16, lineHeight: 24, marginTop: 8 },
  pillars: { marginTop: 18, gap: 12 },
  pillar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pillarLetter: { width: 44, height: 44, borderRadius: 14, backgroundColor: brand.accent, alignItems: 'center', justifyContent: 'center' },
  pillarLetterText: { fontFamily: font.heavy, color: '#fff', fontSize: 20 },
  pillarName: { fontFamily: font.bold, color: '#fff', fontSize: 17 },
  pillarDetail: { fontFamily: font.regular, color: 'rgba(255,255,255,0.72)', fontSize: 14, lineHeight: 20 },
  programFacts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  fact: { borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 12, paddingVertical: 6 },
  factText: { fontFamily: font.semi, color: '#fff', fontSize: 14 },

  coach: { flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: '#fff', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: brand.line },
  coachAvatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: brand.accent },
  coachInitials: { fontFamily: font.heavy, color: brand.accent, fontSize: 20 },
  coachRole: { fontFamily: font.bold, fontSize: 16 , color: brand.ink },
  coachDetail: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: brand.muted, marginTop: 4 },

  list: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: brand.line, paddingHorizontal: 16 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  listDivider: { borderTopWidth: 1, borderTopColor: brand.line },
  listIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center' },
  listTitle: { fontFamily: font.bold, fontSize: 17 , color: brand.ink },
  listDetail: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: brand.muted, marginTop: 2 },

  award: { width: 220, height: 150, borderRadius: 16, backgroundColor: brand.line },

  footer: { fontFamily: font.regular, textAlign: 'center', color: brand.muted, fontSize: 14, marginTop: 32 },

  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, backgroundColor: `${brand.bg}f7`, borderTopWidth: 1, borderTopColor: brand.line },
  barInner: { flexDirection: 'row', gap: 12 },
  btn: { flex: 1, minHeight: 54, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnPrimary: { backgroundColor: brand.accent, ...glassBtn },
  btnQuiet: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: brand.line },
  btnText: { fontFamily: font.bold, fontSize: 17 },
});
