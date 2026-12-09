import { Icon, type IconName } from '@/components/icon';
import { router } from 'expo-router';
import { Children, isValidElement, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LinearGradient } from 'expo-linear-gradient';

import { Backdrop, GradFill } from '@/components/glass';
import { SplitBar } from '@/components/kap';
import { LiquidTabs } from '@/components/liquid-tabs';
import { BeanParty, LiquidRefreshIndicator, useLiquidRefresh } from '@/components/liquid-refresh';
import { GestureDetector, ScrollView as GHScrollView } from 'react-native-gesture-handler';
import ReAnimated from 'react-native-reanimated';
import { brand, cardSurface, font, glass, iconTone, isGlass, isMinimal, isRoyal } from '@/lib/brand';
import { openHelp } from '@/lib/notify';

/** Widest the content gets. Keeps tablets and the browser preview from stretching cards edge to edge. */
const MAX_W = 640;
/**
 * Room under the content of a tab screen. Ocean: the tab bar floats over the page, so leave its height.
 * Royal: the tab bar sits below the page, so only a normal gap is needed.
 */
export const TAB_SPACE = isRoyal ? 28 : 104;

/**
 * A page. Royal Purple (Look 19): a purple gradient band with round bottom corners holds the small top line,
 * Help, the big title, the line under it and, with `band`, extra content such as the next class (Home) or
 * the profile (More). Ocean Blue (Look 9): the same parts on the plain page, no band.
 * The content follows in a centred column. Stack screens (`back`) get a back link. Pull to refresh with `onRefresh`.
 */
export function Screen({
  title,
  subtitle,
  onRefresh,
  back,
  right,
  keyboard,
  kicker,
  band,
  children,
}: {
  title: string;
  subtitle?: string;
  onRefresh?: () => void | Promise<void>;
  back?: boolean | string;
  /** Replaces the Help button on the top row */
  right?: ReactNode;
  keyboard?: boolean;
  /** Small line on the top row, e.g. "Namaste, Demo" or today's date */
  kicker?: string;
  /** Royal only: shown inside the purple band under the title */
  band?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const onBand = isRoyal;
  const fg = onBand ? brand.onDark : brand.ink;
  // Glass screens with Back use the floating SplitBar (Back · app name · bell) instead of the Back / Help row
  const split = isGlass && !!back;
  const [splitH, setSplitH] = useState(insets.top + 64);
  // Glass: the liquid-glass pull to refresh instead of the phone's spinner
  const lr = useLiquidRefresh(isGlass ? onRefresh : undefined);
  const head = (
    <View style={[styles.headInner, { paddingTop: split ? splitH + 6 : insets.top + 12 }]}>
      {split ? null : (
      <View style={styles.topRow}>
        {back ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.back} hitSlop={8}>
            <Icon name="chevron-back" size={18} color={fg} />
            <Text style={[styles.backText, { color: fg }]}>{typeof back === 'string' ? back : 'Back'}</Text>
          </Pressable>
        ) : (
          <Text style={[styles.kicker, { color: fg }]} numberOfLines={1}>
            {kicker ?? todayLine()}
          </Text>
        )}
        {right ?? <HelpPill onDark={onBand} />}
      </View>
      )}
      <Text style={[styles.title, { color: fg }]} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={[styles.subtitle, onBand && { color: brand.onDarkMuted }]}>{subtitle}</Text> : null}
      {onBand && band ? <View style={{ marginTop: 16 }}>{band}</View> : null}
    </View>
  );
  const body = (
    // The pull-to-refresh pan runs together with the scroll view (GestureDetector + simultaneousWith)
    <GestureDetector gesture={lr.gesture}>
    <View style={{ flex: 1 }} collapsable={false}>
    <GHScrollView
      simultaneousWith={lr.gesture}
      contentContainerStyle={[styles.scroll, { paddingBottom: back ? 32 + insets.bottom : isRoyal ? TAB_SPACE : TAB_SPACE + insets.bottom }]}
      keyboardShouldPersistTaps="handled"
      onScroll={lr.onScroll}
      scrollEventThrottle={16}
      bounces={!lr.enabled}
      overScrollMode={lr.enabled ? 'never' : undefined}
      refreshControl={
        onRefresh && !lr.enabled ? <RefreshControl refreshing={false} onRefresh={() => void onRefresh()} tintColor={onBand ? '#fff' : brand.accent} colors={[brand.accent]} progressViewOffset={insets.top} /> : undefined
      }
    >
      <ReAnimated.View style={lr.contentStyle} {...lr.webTouch}>
      {onBand ? (
        <View style={styles.band}>
          <LinearGradient colors={brand.band} locations={[0, 0.6, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {head}
        </View>
      ) : (
        head
      )}
      <View style={[styles.column, onBand && { paddingTop: 16 }]}>{children}</View>
      </ReAnimated.View>
    </GHScrollView>
    </View>
    </GestureDetector>
  );

  return (
    <View style={styles.safe}>
      <Backdrop />
      {keyboard ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
      <LiquidRefreshIndicator state={lr} top={split ? splitH : insets.top + 8} />
      <BeanParty partyKey={lr.partyKey} originY={(split ? splitH : insets.top + 8) + 120} />
      {split ? <SplitBar onHeight={setSplitH} /> : null}
    </View>
  );
}

/** "Mon, 23 Nov" in Indian time, the default top-row line. */
function todayLine() {
  return new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}

/** The top of a tab page under the app bar (the website's Minimal PageHeader): a big title, one help line, an optional action. */
export function PageTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <View style={styles.pageTitle}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.pageTitleText} accessibilityRole="header">
          {title}
        </Text>
        {sub ? <Text style={styles.pageTitleSub}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** White "Help" pill on the top row of every page: call or WhatsApp the team (or ask a question until the number is set). */
export function HelpPill({ onDark }: { onDark?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Help" onPress={openHelp} hitSlop={6} style={({ pressed }) => [styles.help, onDark && styles.helpOnDark, pressed && { opacity: 0.8 }]}>
      <Icon name="call-outline" size={15} color={onDark ? '#fff' : brand.ink} />
      <Text style={[styles.helpText, onDark && { color: '#fff' }]}>Help</Text>
    </Pressable>
  );
}

/** See-through panel for content inside the Royal band (next class on Home). */
export function BandPanel({ children }: { children: ReactNode }) {
  return <View style={styles.bandPanel}>{children}</View>;
}

export function Card({ children, style, dark, onPress, flush }: { children: ReactNode; style?: ViewStyle; dark?: boolean; onPress?: () => void; flush?: boolean }) {
  const content = [styles.card, dark && styles.cardDark, flush && styles.cardFlush, style];
  if (onPress)
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [...content, pressed && { opacity: 0.88 }]}>
        {children}
      </Pressable>
    );
  return <View style={content}>{children}</View>;
}

/** Small uppercase label over a block of the page, with an optional link on the right. */
export function SectionTitle({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.section} accessibilityRole="header">
        {typeof children === 'string' && !isMinimal ? children.toUpperCase() : children}
      </Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10} style={styles.sectionAction}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <Icon name="chevron-forward" size={15} color={brand.accent} />
        </Pressable>
      ) : null}
    </View>
  );
}

export type PillTone = 'neutral' | 'good' | 'warn' | 'bad' | 'live' | 'onDark';

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: PillTone }) {
  const t = pillTones[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Text style={[styles.pillText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  variant = 'primary',
  icon,
  busy,
  small,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** primary = blue, quiet = outlined, danger = outlined red text, onDark = see-through white on navy cards */
  variant?: 'primary' | 'quiet' | 'danger' | 'onDark';
  icon?: IconName;
  busy?: boolean;
  small?: boolean;
  style?: ViewStyle;
}) {
  const fg = variant === 'primary' || variant === 'onDark' ? '#fff' : variant === 'danger' ? brand.bad : brand.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        (variant === 'quiet' || variant === 'danger') && styles.buttonQuiet,
        variant === 'onDark' && styles.buttonOnDark,
        pressed && { opacity: 0.85 },
        (disabled || busy) && { opacity: 0.5 },
        style,
      ]}
    >
      {isGlass && variant === 'primary' ? <GradFill /> : null}
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={small ? 17 : 19} color={fg} /> : null}
      <Text style={[styles.buttonText, small && { fontSize: 15 }, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Light blue square with a blue icon, used at the start of rows and tiles. */
export function IconBox({ icon, size = 42, dark }: { icon: IconName; size?: number; dark?: boolean }) {
  return (
    <View style={[styles.iconBox, { width: size, height: size, borderRadius: isGlass ? Math.round(size * 0.32) : isMinimal ? Math.round(size * 0.22) : Math.round(size * 0.27) }, dark && { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
      <Icon name={icon} size={Math.round(size * 0.48)} color={dark ? '#fff' : iconTone} />
    </View>
  );
}

/** A tappable list line: icon box, title, optional detail, a pill or chevron on the right. At least 60 high for big fingers. */
export function Row({ icon, title, detail, onPress, right }: { icon: IconName; title: string; detail?: string; onPress: () => void; right?: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <IconBox icon={icon} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {right ?? <Icon name="chevron-forward" size={19} color={brand.muted} />}
    </Pressable>
  );
}

/** A white card holding rows with a thin line between them. */
export function RowGroup({ children }: { children: ReactNode }) {
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.card, styles.group]}>
      {items.map((c, i) => (
        <View key={i} style={i > 0 ? styles.groupDivider : undefined}>
          {c}
        </View>
      ))}
    </View>
  );
}

/** Two or three options side by side (Coming up / Past). An optional count shows after the word, like the website. */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void }) {
  // Glass: the liquid-glass switch, the same bubble as the bottom menu
  if (isGlass) return <LiquidTabs value={value} options={options} onChange={onChange} equal />;
  return (
    <View style={styles.seg} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[styles.segItem, on && styles.segOn]}>
            <Text style={[styles.segText, on && { color: brand.ink }]} numberOfLines={1}>
              {o.label}
              {o.count !== undefined ? <Text style={styles.segCount}>{`  ${o.count}`}</Text> : null}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Words under a thin line, the open one underlined in red (the website's lesson and course tabs). Scrolls sideways. */
export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  if (isGlass) return <LiquidTabs value={value} options={options} onChange={onChange} />;
  return (
    <View style={styles.tabsWrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }} accessibilityRole="tablist">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[styles.tab, on && styles.tabOn]}>
              <Text style={[styles.tabText, on && { color: brand.ink }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Search field with a magnifier and a clear button (website SearchBox). */
export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <View style={styles.search}>
      <Icon name="search-outline" size={19} color={brand.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={brand.placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={placeholder}
        style={styles.searchInput}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Clear" onPress={() => onChange('')} hitSlop={8}>
          <Icon name="close-circle-outline" size={20} color={brand.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** "Show more" / "Show less" under a long list that shows `step` at a time (website ShowMore). */
export function ShowMore({ shown, total, step, onChange, moreLabel, lessLabel }: { shown: number; total: number; step: number; onChange: (n: number) => void; moreLabel: (n: number) => string; lessLabel: string }) {
  if (total <= step) return null;
  const left = total - shown;
  const more = left > 0;
  return (
    <Pressable accessibilityRole="button" onPress={() => onChange(more ? shown + step : step)} style={({ pressed }) => [styles.showMore, pressed && { opacity: 0.7 }]}>
      <Text style={styles.showMoreText}>{more ? moreLabel(Math.min(step, left)) : lessLabel}</Text>
      <Icon name={more ? 'chevron-down' : 'chevron-up'} size={16} color={brand.ink} />
    </Pressable>
  );
}

/** The one round play button for every video spot (website PlayBadge): white circle, dark triangle, a soft ring. */
export function PlayBadge({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const d = size === 'lg' ? 76 : size === 'sm' ? 44 : 60;
  return (
    <View style={[styles.playRing, { width: d + 14, height: d + 14, borderRadius: (d + 14) / 2 }]}>
      <View style={[styles.playBadge, { width: d, height: d, borderRadius: d / 2 }]}>
        <View style={{ marginLeft: d * 0.07 }}>
          <Icon name="play" size={Math.round(d * 0.42)} color={brand.ink} />
        </View>
      </View>
    </View>
  );
}

/** Round filter chips in a row that scrolls sideways on small phones. */
export function Chips<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[styles.chip, on && styles.chipOn]}>
            {on && isGlass ? <GradFill /> : null}
            <Text style={[styles.chipText, on && { color: '#fff' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Stat({ label, value, dark }: { label: string; value: string; dark?: boolean }) {
  return (
    <View style={[styles.stat, dark && { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
      <Text style={[styles.statValue, dark && { color: '#fff' }]}>{value}</Text>
      <Text style={[styles.statLabel, dark && { color: brand.onDarkMuted }]}>{label}</Text>
    </View>
  );
}

export function Field({ label, error, multiline, ...props }: TextInputProps & { label: string; error?: string | null }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={brand.placeholder}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...props}
        style={[styles.input, multiline && { minHeight: 120, paddingTop: 14 }, !!error && { borderColor: brand.bad }]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function ToggleRow({ title, detail, value, onChange }: { title: string; detail?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {/* activeThumbColor is the web build's name for the "on" knob colour (else it turns teal) */}
      <Switch value={value} onValueChange={onChange} trackColor={{ true: brand.accent, false: brand.lineStrong }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)} accessibilityLabel={title} />
    </View>
  );
}

export function Empty({ icon, title, detail }: { icon: IconName; title: string; detail?: string }) {
  return (
    <View style={styles.empty}>
      <IconBox icon={icon} size={54} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {detail ? <Text style={styles.emptyDetail}>{detail}</Text> : null}
    </View>
  );
}

/** Spinner, an error with retry, or the content. */
export function Async({ loading, error, onRetry, children }: { loading: boolean; error: string | null; onRetry: () => void; children: ReactNode }) {
  if (loading) return <ActivityIndicator color={brand.accent} size="large" style={{ marginTop: 40 }} />;
  if (error)
    return (
      <Card>
        <Text style={styles.error}>{error}</Text>
        <View style={{ height: 8 }} />
        <Button label="Try again" onPress={onRetry} variant="quiet" icon="refresh" />
      </Card>
    );
  return <>{children}</>;
}

/** Thin progress bar. `good` = green (a finished course), `light` = on a dark card. */
export function Bar({ pct, tone, thin }: { pct: number; tone?: 'light' | 'good'; thin?: boolean }) {
  return (
    <View style={[styles.barTrack, tone === 'light' && { backgroundColor: 'rgba(255,255,255,0.16)' }, thin && { height: 4 }]}>
      <View style={[styles.barFill, { width: `${Math.max(0, Math.min(100, pct))}%` }, tone === 'good' && { backgroundColor: brand.ok }, thin && { height: 4 }]}>
        {isGlass && tone !== 'good' ? <GradFill /> : null}
      </View>
    </View>
  );
}

/** Shared text styles so screens stay in step with the kit. */
export const text = StyleSheet.create({
  title: { fontFamily: font.bold, fontSize: 17, lineHeight: 23, color: brand.ink },
  big: { fontFamily: font.heavy, fontSize: 26, lineHeight: 30, color: brand.ink, letterSpacing: -0.3 },
  body: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: brand.muted },
  small: { fontFamily: font.medium, fontSize: 14, lineHeight: 20, color: brand.muted },
  onDark: { color: brand.onDark },
  onDarkMuted: { color: brand.onDarkMuted },
});

const pillTones = {
  neutral: { bg: brand.track, fg: brand.ink },
  good: { bg: brand.okBg, fg: brand.ok },
  warn: { bg: brand.warnBg, fg: brand.warn },
  bad: { bg: brand.badBg, fg: brand.bad },
  live: { bg: brand.accent, fg: '#ffffff' },
  onDark: { bg: 'rgba(255,255,255,0.14)', fg: '#ffffff' },
} as const;

const shadow = {
  shadowColor: brand.ink,
  shadowOpacity: 0.09,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 3,
} as const;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: brand.bg },
  scroll: { flexGrow: 1 },

  // Plain top
  headInner: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 18, paddingBottom: isRoyal ? 22 : 14 },
  band: { overflow: 'hidden', borderBottomLeftRadius: 34, borderBottomRightRadius: 34, backgroundColor: brand.ink },
  bandPanel: { borderRadius: 18, padding: 14, gap: 6, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  helpOnDark: { backgroundColor: 'rgba(255,255,255,0.14)', borderColor: 'transparent' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 40, marginBottom: 12 },
  kicker: { flex: 1, fontFamily: font.semi, fontSize: 14.5, color: brand.ink },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 40, paddingRight: 10 },
  backText: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },
  help: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: isMinimal ? 8 : 999, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line, ...(isGlass ? { borderRadius: 999, borderColor: glass.edge, boxShadow: glass.shadowSoft } : null) },
  helpText: { fontFamily: font.bold, fontSize: 14.5, color: brand.ink },
  title: isMinimal
    ? { fontFamily: font.heavy, fontSize: 26, lineHeight: 32, color: brand.ink, letterSpacing: -0.4 }
    : { fontFamily: font.heavy, fontSize: 29, lineHeight: 35, color: brand.ink, letterSpacing: -0.5 },
  subtitle: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: brand.muted, marginTop: 4 },

  column: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 4, gap: 12 },

  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  section: isMinimal
    ? { flex: 1, fontFamily: font.bold, fontSize: isGlass ? 19 : 17, color: brand.ink }
    : { flex: 1, fontFamily: font.bold, fontSize: 12.5, letterSpacing: 1, color: brand.muted },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 28 },
  sectionActionText: { fontFamily: font.bold, fontSize: 14.5, color: isMinimal && !isGlass ? brand.ink : brand.accent },

  // Royal: outlined cards (thin line, no shadow), radius 20. Ocean: soft shadow cards, radius 18.
  // Minimal (website look): one hairline border, no shadow, 12px corners.
  card: isMinimal
    ? { ...cardSurface, padding: 16, gap: 8 }
    : isRoyal
      ? { backgroundColor: brand.surface, borderRadius: 20, padding: 16, gap: 8, borderWidth: 1, borderColor: brand.line }
      : { backgroundColor: brand.surface, borderRadius: 18, padding: 16, gap: 8, ...shadow },
  cardDark: isRoyal || isMinimal ? { backgroundColor: brand.ink, borderColor: brand.ink } : { backgroundColor: brand.ink, shadowOpacity: 0.18 },
  cardFlush: { padding: 0, overflow: 'hidden' },
  group: { paddingVertical: 2, paddingHorizontal: 14, gap: 0 },
  groupDivider: { borderTopWidth: 1, borderTopColor: brand.line },

  pill: { alignSelf: 'flex-start', borderRadius: isMinimal && !isGlass ? 6 : 999, paddingHorizontal: isMinimal ? 8 : 10, paddingVertical: isMinimal ? 3 : 4 },
  pillText: { fontFamily: isMinimal ? font.medium : font.bold, fontSize: 13 },

  // Minimal: calm 8px rectangles, 48 high (website btnPrimary / btnSecondary)
  button: { flexDirection: 'row', gap: 8, backgroundColor: brand.accent, borderRadius: isMinimal ? 8 : 12, minHeight: isMinimal ? 48 : 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, ...(isGlass ? { borderRadius: 16, minHeight: 52, overflow: 'hidden', boxShadow: glass.glow } : null) },
  buttonSmall: { minHeight: 44, borderRadius: isGlass ? 14 : isMinimal ? 8 : 11, paddingHorizontal: 12, gap: 6 },
  buttonQuiet: isGlass ? { backgroundColor: 'rgba(255,255,255,0.75)', borderWidth: 1, borderColor: glass.edge, boxShadow: glass.shadowSoft } : isMinimal ? { backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.lineStrong } : { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: brand.line },
  buttonOnDark: { backgroundColor: 'rgba(255,255,255,0.14)' },
  buttonText: { fontFamily: font.bold, fontSize: isMinimal ? 16 : 16.5 },

  iconBox: { backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingVertical: 11 },
  rowTitle: { fontFamily: font.bold, fontSize: 16.5, color: brand.ink },
  rowDetail: { fontFamily: font.regular, fontSize: 14, color: brand.muted, marginTop: 1 },

  seg: { flexDirection: 'row', backgroundColor: brand.track, borderRadius: isMinimal ? 10 : 14, padding: 4, gap: 4, ...(isGlass ? { backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: 16, borderWidth: 1, borderColor: glass.edge } : null) },
  segItem: { flex: 1, minHeight: 42, borderRadius: isGlass ? 12 : isMinimal ? 7 : 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segOn: isGlass ? { backgroundColor: '#ffffff', boxShadow: glass.shadowSoft } : { backgroundColor: brand.surface, shadowColor: brand.ink, shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segText: { fontFamily: isMinimal ? font.medium : font.bold, fontSize: 15, color: brand.muted },
  segCount: { fontFamily: font.regular, fontSize: 13, color: brand.muted },
  pageTitle: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 6, paddingBottom: 2 },
  pageTitleText: { fontFamily: font.heavy, fontSize: isGlass ? 28 : 25, lineHeight: 31, color: brand.ink, letterSpacing: -0.4 },
  pageTitleSub: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: brand.muted },
  tabsWrap: isGlass ? { padding: 4, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.5)', borderWidth: 1, borderColor: glass.edge } : { borderBottomWidth: 1, borderBottomColor: brand.line },
  tab: isGlass ? { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 12 } : { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  tabOn: isGlass ? { backgroundColor: '#ffffff', boxShadow: glass.shadowSoft } : { borderBottomColor: brand.accent },
  tabText: { fontFamily: font.medium, fontSize: 15.5, color: brand.muted },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 12, borderRadius: isMinimal ? 8 : 12, borderWidth: 1, borderColor: brand.lineStrong, backgroundColor: brand.surface, ...(isGlass ? { minHeight: 52, paddingHorizontal: 16, borderRadius: 18, borderColor: glass.edge, backgroundColor: 'rgba(255,255,255,0.78)', boxShadow: glass.shadowSoft } : null) },
  searchInput: { flex: 1, fontFamily: font.regular, fontSize: 16, color: brand.ink, paddingVertical: 10, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  showMore: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 46, borderRadius: isMinimal ? 8 : 12, borderWidth: 1, borderColor: brand.line, backgroundColor: brand.surface, ...(isGlass ? { borderRadius: 999, borderColor: glass.edge, boxShadow: glass.shadowSoft } : null) },
  showMoreText: { fontFamily: font.medium, fontSize: 15, color: brand.ink },
  playRing: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.22)' },
  playBadge: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  chip: { height: 38, paddingHorizontal: 15, borderRadius: isMinimal ? 8 : 999, borderWidth: isMinimal ? 1 : 1.5, borderColor: brand.line, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.surface, ...(isGlass ? { borderRadius: 999, borderWidth: 1, borderColor: glass.edge, overflow: 'hidden', boxShadow: glass.shadowSoft } : null) },
  chipOn: isGlass ? { borderColor: 'transparent', boxShadow: glass.glow } : { backgroundColor: brand.ink, borderColor: brand.ink },
  chipText: { fontFamily: font.bold, fontSize: 14.5, color: brand.ink },

  stat: { flex: 1, backgroundColor: isGlass ? 'rgba(255,255,255,0.6)' : brand.bg, borderRadius: isGlass ? 16 : 12, paddingVertical: 11, paddingHorizontal: 8, gap: 1, alignItems: 'center' },
  statValue: { fontFamily: font.heavy, fontSize: 21, color: brand.ink },
  statLabel: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted, textAlign: 'center' },

  fieldLabel: { fontFamily: font.bold, fontSize: 15, color: brand.ink },
  input: { fontFamily: font.medium, backgroundColor: isGlass ? 'rgba(255,255,255,0.8)' : brand.surface, borderColor: isGlass ? glass.edge : isMinimal ? brand.lineStrong : brand.line, borderWidth: isMinimal ? 1 : 1.5, borderRadius: isGlass ? 16 : isMinimal ? 8 : 12, ...(isGlass ? { boxShadow: glass.shadowSoft } : null), paddingHorizontal: 14, minHeight: 54, fontSize: 17, color: brand.ink },
  error: { fontFamily: font.medium, color: brand.bad, fontSize: 15 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 28 },
  emptyTitle: { fontFamily: font.bold, fontSize: 17, color: brand.ink, marginTop: 4 },
  emptyDetail: { fontFamily: font.regular, fontSize: 15, color: brand.muted, textAlign: 'center' },
  barTrack: { height: isMinimal ? 6 : 7, borderRadius: 99, backgroundColor: brand.track, overflow: 'hidden' },
  barFill: { height: isMinimal ? 6 : 7, borderRadius: 99, backgroundColor: brand.accent, overflow: 'hidden' },
});
