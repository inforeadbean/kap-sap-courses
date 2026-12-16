import { Icon, type IconName } from '@/components/icon';
import { Backdrop, BtnFill } from '@/components/glass';
import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import { HelpPill } from '@/components/ui';
import { ApiError, parseIdentifier } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { brand, cardSurface, font, glass, glassBtn, isGlass, isMinimal, isRoyal } from '@/lib/brand';
import { SITE_URL, SUPPORT_PHONE } from '@/lib/config';
import { storage } from '@/lib/storage';

const LAST_KEY = 'rb_last_identifier';
const RESEND_SECONDS = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Login and register in one screen: a centred white card on the light page with the Redbean logo, the details
 * step and then the six code boxes, with "Step 1 of 2" under the card. Login has two ways, like the website:
 * OTP login (a code on WhatsApp or email) and Password login (the username and password our team created in
 * Admin → Students).
 */
export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { requestOtp, verifyOtp, passwordLogin } = useAuth();
  const isRegister = mode === 'register';
  const [method, setMethod] = useState<'otp' | 'password'>('otp');
  const usePassword = !isRegister && method === 'password';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [step, setStep] = useState<'identify' | 'verify'>('identify');
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [remember, setRemember] = useState(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  const parsed = parseIdentifier(identifier);
  const isPhone = parsed?.kind === 'phone';
  const valid = isRegister ? name.trim().length >= 2 && EMAIL_RE.test(email.trim()) && isPhone : !!parsed;
  const registerInfo = isRegister ? { name: name.trim(), email: email.trim().toLowerCase() } : undefined;

  useEffect(() => {
    if (isRegister) return;
    storage.get(LAST_KEY).then((v) => v && setIdentifier(v));
  }, [isRegister]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function send() {
    if (!parsed || !valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await requestOtp(parsed.value, registerInfo);
      if (!isRegister) await (remember ? storage.set(LAST_KEY, identifier.trim()) : storage.remove(LAST_KEY));
      setCode('');
      setResendIn(RESEND_SECONDS);
      setStep('verify');
    } catch (e) {
      setError(friendly(e, 'send'));
    } finally {
      setBusy(false);
    }
  }

  async function verify(c: string) {
    if (!parsed || busy) return;
    setBusy(true);
    setError(null);
    try {
      await verifyOtp(parsed.value, c, { register: registerInfo, remember });
      // The router moves to the app by itself once the session is set.
    } catch (e) {
      setError(friendly(e, 'verify'));
      setCode('');
      setBusy(false);
    }
  }

  async function signInWithPassword() {
    if (!username.trim() || !password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await passwordLogin(username, password, { remember });
      // The router moves to the app by itself once the session is set.
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? 'Too many tries. Please wait a minute and try again.' : friendly(e, 'send'));
      setBusy(false);
    }
  }

  const switchMethod = (m: 'otp' | 'password') => {
    setMethod(m);
    setError(null);
  };

  const onCode = (v: string) => {
    const c = v.replace(/\D/g, '').slice(0, 6);
    setCode(c);
    setError(null);
    if (c.length === 6) void verify(c);
  };

  const back = () => {
    if (step === 'verify') {
      setStep('identify');
      setCode('');
      setError(null);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/welcome');
  };

  return (
    <SafeAreaView style={styles.safe} edges={isRoyal ? ['bottom'] : ['top', 'bottom']}>
      <Backdrop />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {isRoyal ? <PhotoTop step={step} onBack={back} /> : null}
          <View style={[styles.column, isRoyal && styles.sheet]}>
            <View style={[styles.topRow, isRoyal && { display: 'none' }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={step === 'verify' ? 'Back to your details' : 'Back to About the app'}
                onPress={back}
                style={({ pressed }) => [styles.back, pressed && { opacity: 0.7 }]}
                hitSlop={8}
              >
                <Icon name="chevron-back" size={18} color={brand.ink} />
                <Text style={styles.backText}>{step === 'verify' ? 'Back' : 'About the app'}</Text>
              </Pressable>
              {/* Signed out, Help can only call or WhatsApp, so it shows once the helpline number is set */}
              {SUPPORT_PHONE ? <HelpPill /> : null}
            </View>

            {/* Glass: who and what, above the card (like the website login): MD Sir, the app name, the two courses */}
            {isGlass && step === 'identify' ? <LoginHero /> : null}

            <View style={[styles.card, isRoyal && styles.cardSheet]}>
              {isRoyal || (isGlass && step === 'identify') ? null : (
                <View style={styles.mark}>
                  <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={styles.markImg} accessibilityLabel="Red Bean Hospitality" />
                </View>
              )}

              {!isRegister && step === 'identify' ? (
                <View style={styles.methods} accessibilityRole="tablist" accessibilityLabel="How do you want to sign in?">
                  {(
                    [
                      ['otp', 'OTP login', 'phone-portrait-outline'],
                      ['password', 'Password login', 'key-outline'],
                    ] as const
                  ).map(([id, label, icon]) => {
                    const on = method === id;
                    return (
                      <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => switchMethod(id)} style={[styles.method, on && styles.methodOn]}>
                        <Icon name={icon} size={16} color={on ? brand.ink : brand.muted} />
                        <Text style={[styles.methodText, on && { color: brand.ink }]} numberOfLines={1}>
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {usePassword ? (
                <>
                  <Text style={styles.h1} accessibilityRole="header">
                    Welcome back
                  </Text>
                  <Text style={styles.sub}>Sign in with the username and password our team gave you.</Text>

                  <View style={{ gap: 14, marginTop: 18, alignSelf: 'stretch' }}>
                    <IconField
                      label="Username"
                      icon="person-outline"
                      value={username}
                      onChangeText={(v) => { setUsername(v); setError(null); }}
                      placeholder="your.username"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="username"
                      textContentType="username"
                      error={!!error}
                      returnKeyType="next"
                    />
                    <IconField
                      label="Password"
                      icon="lock-closed-outline"
                      value={password}
                      onChangeText={(v) => { setPassword(v); setError(null); }}
                      placeholder="••••••••"
                      secureTextEntry={!showPw}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="current-password"
                      textContentType="password"
                      error={!!error}
                      onSubmitEditing={signInWithPassword}
                      right={
                        <Pressable accessibilityRole="button" accessibilityLabel={showPw ? 'Hide password' : 'Show password'} onPress={() => setShowPw((v) => !v)} hitSlop={8} style={styles.eye}>
                          <Icon name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={brand.muted} />
                        </Pressable>
                      }
                    />
                  </View>

                  {error ? <Text style={styles.error}>{error}</Text> : null}

                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: remember }} onPress={() => setRemember((r) => !r)} style={styles.remember}>
                    <View style={[styles.check, remember && styles.checkOn]}>{remember ? <Icon name="checkmark" size={14} color="#fff" /> : null}</View>
                    <Text style={styles.rememberText}>Remember me</Text>
                  </Pressable>

                  <PrimaryButton label="Sign in" icon="arrow-forward" busy={busy} disabled={!username.trim() || !password} onPress={signInWithPassword} />

                  <View style={styles.note}>
                    <Icon name="lock-closed-outline" size={14} color={brand.muted} />
                    <Text style={styles.noteText}>No username yet? Use OTP login, or ask our team.</Text>
                  </View>
                </>
              ) : step === 'identify' ? (
                <>
                  <Text style={styles.h1} accessibilityRole="header">
                    {isRegister ? 'Create your account' : 'Welcome back'}
                  </Text>
                  <Text style={styles.sub}>{isRegister ? 'Join Kitchen Auto Pilot. We will check your WhatsApp number with a code.' : 'Sign in with your WhatsApp number or email.'}</Text>

                  <View style={{ gap: 14, marginTop: 18, alignSelf: 'stretch' }}>
                    {isRegister ? (
                      <>
                        <IconField label="Full name" icon="person-outline" value={name} onChangeText={(v) => { setName(v); setError(null); }} placeholder="Your full name" autoComplete="name" />
                        <IconField label="Email" icon="mail-outline" value={email} onChangeText={(v) => { setEmail(v); setError(null); }} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
                      </>
                    ) : null}
                    <IconField
                      label={isRegister ? 'WhatsApp number' : 'WhatsApp number or email'}
                      icon={isPhone || isRegister ? 'call-outline' : 'mail-outline'}
                      value={identifier}
                      onChangeText={(v) => { setIdentifier(v); setError(null); }}
                      placeholder={isRegister ? '98765 43210' : 'you@example.com or 98765 43210'}
                      autoCapitalize="none"
                      keyboardType={isRegister ? 'phone-pad' : 'email-address'}
                      autoComplete={isRegister ? 'tel' : 'username'}
                      error={!!error}
                      badge={parsed ? (isPhone ? 'WhatsApp' : 'Email') : undefined}
                      onSubmitEditing={send}
                    />
                  </View>

                  {error ? <Text style={styles.error}>{error}</Text> : null}

                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: remember }} onPress={() => setRemember((r) => !r)} style={styles.remember}>
                    <View style={[styles.check, remember && styles.checkOn]}>{remember ? <Icon name="checkmark" size={14} color="#fff" /> : null}</View>
                    <Text style={styles.rememberText}>Remember me</Text>
                  </Pressable>

                  <PrimaryButton label={isRegister ? 'Send code' : 'Get code'} icon={isPhone || isRegister ? 'logo-whatsapp' : 'mail-outline'} busy={busy} disabled={!valid} onPress={send} />

                  <View style={styles.note}>
                    <Icon name="lock-closed-outline" size={14} color={brand.muted} />
                    <Text style={styles.noteText}>No password. We send a 6 digit code.</Text>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.h1} accessibilityRole="header">
                    Enter your code
                  </Text>
                  <Text style={styles.sub}>
                    We sent a 6 digit code {isPhone ? 'on WhatsApp' : 'by email'} to {mask(parsed?.value ?? '')}.
                  </Text>

                  <CodeBoxes code={code} onChange={onCode} error={!!error} />
                  {__DEV__ ? <Text style={styles.devHint}>Demo mode: the code is 123456 for student accounts.</Text> : null}
                  {error ? <Text style={styles.error}>{error}</Text> : null}

                  <Pressable accessibilityRole="button" disabled={resendIn > 0 || busy} onPress={send} style={styles.textButton}>
                    <Text style={[styles.resend, resendIn > 0 && { color: brand.muted, fontFamily: font.medium }]}>
                      {resendIn > 0 ? `Resend code in 0:${String(resendIn).padStart(2, '0')}` : 'Send the code again'}
                    </Text>
                  </Pressable>
                  <PrimaryButton label="Verify and sign in" busy={busy} disabled={code.length !== 6} onPress={() => verify(code)} />
                  <Pressable accessibilityRole="button" onPress={back} style={styles.textButton}>
                    <Text style={styles.link}>Change {isRegister || isPhone ? 'number' : 'email'}</Text>
                  </Pressable>
                </>
              )}
            </View>

            {usePassword ? null : <Text style={styles.stepLine}>{step === 'identify' ? `Step 1 of 2 · ${isRegister ? 'your details' : 'your number'}` : 'Step 2 of 2 · code step'}</Text>}

            {step === 'identify' ? (
              <Text style={styles.switch}>
                {isRegister ? 'Already have an account? ' : 'New here? '}
                <Link href={isRegister ? '/login' : '/register'} style={styles.link}>
                  {isRegister ? 'Sign in' : 'Create an account'}
                </Link>
              </Text>
            ) : null}

            <Text style={styles.terms}>
              By continuing you agree to the Kitchen Auto Pilot{' '}
              <Text accessibilityRole="link" style={styles.termsLink} onPress={() => void Linking.openURL(`${SITE_URL}/terms`)}>
                terms
              </Text>{' '}
              and{' '}
              <Text accessibilityRole="link" style={styles.termsLink} onPress={() => void Linking.openURL(`${SITE_URL}/privacy`)}>
                privacy policy
              </Text>
              .
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * Royal Purple login top (Look 19 "photo"): the team photo under a dark wash, back link and Help on top,
 * the Redbean name, proof line and the promise at the bottom. The form sheet slides up over its lower edge.
 */
function PhotoTop({ step, onBack }: { step: 'identify' | 'verify'; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.photo, { paddingTop: insets.top + 10 }]}>
      <Image source={require('../../assets/brand/community-group.webp')} contentFit="cover" style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(8,6,8,0.6)', 'rgba(8,6,8,0.1)', `rgba(${brand.rgb.ink},0.88)`]} locations={[0, 0.38, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.photoInner}>
        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={step === 'verify' ? 'Back to your details' : 'Back to About the app'}
            onPress={onBack}
            style={({ pressed }) => [styles.back, pressed && { opacity: 0.7 }]}
            hitSlop={8}
          >
            <Icon name="chevron-back" size={18} color="#fff" />
            <Text style={[styles.backText, { color: '#fff' }]}>{step === 'verify' ? 'Back' : 'About the app'}</Text>
          </Pressable>
          {SUPPORT_PHONE ? <HelpPill onDark /> : null}
        </View>
        <View style={{ gap: 6 }}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Image source={require('../../assets/brand/redbean-logo-white.png')} contentFit="contain" style={{ width: 56, height: 46 }} accessibilityLabel="Red Bean Hospitality" />
            </View>
            <Text style={styles.brandName}>Kitchen Auto Pilot</Text>
          </View>
          <Text style={styles.photoKicker}>20+ years · 350+ success stories</Text>
          <Text style={styles.photoTitle} accessibilityRole="header">
            Win your first food contract
          </Text>
        </View>
      </View>
    </View>
  );
}

function IconField({ label, icon, badge, error, right, ...props }: TextInputProps & { label: string; icon: IconName; badge?: string; error?: boolean; right?: React.ReactNode }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.field, focus && styles.fieldFocus, error && styles.fieldError]}>
        <Icon name={icon} size={20} color={focus ? brand.accent : error ? brand.bad : brand.muted} />
        <TextInput
          placeholderTextColor={brand.placeholder}
          {...props}
          onFocus={(e) => {
            setFocus(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocus(false);
            props.onBlur?.(e);
          }}
          style={styles.fieldInput}
        />
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
        {right}
      </View>
    </View>
  );
}

/** Six boxes backed by one invisible input, so paste and SMS autofill just work. */
function CodeBoxes({ code, onChange, error }: { code: string; onChange: (v: string) => void; error: boolean }) {
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.focus(), 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel="Enter the 6 digit code" style={styles.boxes}>
      {Array.from({ length: 6 }, (_, i) => {
        const active = i === Math.min(code.length, 5);
        return (
          <View key={i} style={[styles.box, active && styles.boxActive, error && styles.fieldError]}>
            <Text style={styles.boxText}>{code[i] ?? ''}</Text>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={code}
        onChangeText={onChange}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={6}
        caretHidden
        autoFocus
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

function PrimaryButton({ label, icon, busy, disabled, onPress }: { label: string; icon?: IconName; busy?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={onPress} style={({ pressed }) => [styles.primary, (disabled || busy) && { opacity: 0.45 }, pressed && { opacity: 0.85 }]}>
      <BtnFill />
      {busy ? <ActivityIndicator color="#fff" /> : icon ? <Icon name={icon} size={19} color="#fff" /> : null}
      {!busy ? <Text style={styles.primaryText}>{label}</Text> : null}
    </Pressable>
  );
}

function mask(v: string) {
  if (v.includes('@')) {
    const [u, d] = v.split('@');
    return `${u.slice(0, 2)}${'•'.repeat(Math.max(1, u.length - 2))}@${d}`;
  }
  return `${v.slice(0, 3)} ${v.slice(3, 5)}••• ••${v.slice(-3)}`;
}

function friendly(e: unknown, phase: 'send' | 'verify') {
  if (e instanceof ApiError) {
    if (e.status === 404) return 'No account found. Please create an account first.';
    if (e.status === 409) return 'An account already exists. Please sign in.';
    if (e.status === 429) return phase === 'verify' ? 'Too many wrong tries. Ask for a new code.' : 'Please wait a little before asking for another code.';
    if (phase === 'verify' && (e.status === 422 || e.status === 400)) return 'That code is not right or has expired.';
    if (e.fieldErrors) return Object.values(e.fieldErrors)[0]?.[0] ?? e.message;
    return e.message;
  }
  return 'Something went wrong. Please try again.';
}

/** Glass login top: MD Sir in a glass ring with the logo badge, the app name, his title, and the two courses. */
function LoginHero() {
  return (
    <View style={styles.hero}>
      <View>
        <View style={styles.heroRing}>
          <Image source={require('../../assets/photos/md-bobby-singh.webp')} contentFit="cover" contentPosition="top" style={styles.heroPhoto} accessibilityLabel="Bobby Singh" />
        </View>
        <View style={styles.heroLogo}>
          <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={{ width: 34, height: 34 }} accessibilityLabel="Red Bean Hospitality" />
        </View>
      </View>
      <Text style={styles.heroTitle}>Kitchen Auto Pilot</Text>
      <Text style={styles.heroSub}>with Bobby Singh · MD, Red Bean Hospitality</Text>
      <View style={styles.heroCourses}>
        {(
          [
            [require('../../assets/photos/course-kap.webp'), 'Kitchen Auto Pilot'],
            [require('../../assets/photos/course-sap.webp'), 'Sales Auto Pilot'],
          ] as const
        ).map(([src, name]) => (
          <View key={name} style={styles.heroCourse}>
            <Image source={src} contentFit="cover" style={styles.heroCourseImg} />
            <Text style={styles.heroCourseText} numberOfLines={1}>
              {name}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: brand.bg },
  scroll: { flexGrow: 1, alignItems: 'center' },
  column: { width: '100%', maxWidth: 460, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, paddingRight: 8 },
  backText: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },

  card: isMinimal
    ? { ...cardSurface, ...(isGlass ? { borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.66)' } : null), paddingHorizontal: 20, paddingVertical: 24, alignItems: 'center', marginTop: 8 }
    : {
        backgroundColor: brand.surface,
        borderRadius: 20,
        paddingHorizontal: 20,
        paddingVertical: 24,
        alignItems: 'center',
        marginTop: 8,
        shadowColor: brand.ink,
        shadowOpacity: 0.1,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
        elevation: 4,
      },
  // OTP login / Password login switch (website login-panel)
  methods: { flexDirection: 'row', alignSelf: 'stretch', gap: 4, padding: 4, borderRadius: isGlass ? 16 : isMinimal ? 10 : 14, backgroundColor: brand.track, marginBottom: 18 },
  method: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: isGlass ? 12 : isMinimal ? 7 : 10, paddingHorizontal: 6 },
  methodOn: isGlass ? { backgroundColor: '#fff', boxShadow: glass.shadowSoft } : { backgroundColor: brand.surface, shadowColor: brand.ink, shadowOpacity: 0.1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  methodText: { fontFamily: font.medium, fontSize: 14.5, color: brand.muted },
  eye: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  // Royal: photo top + form sheet
  photo: { minHeight: 300, justifyContent: 'flex-end', paddingBottom: 46 },
  photoInner: { flex: 1, width: '100%', maxWidth: 460, alignSelf: 'center', paddingHorizontal: 18, justifyContent: 'space-between', gap: 40 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 6 },
  brandMark: { alignItems: 'center', justifyContent: 'center' },
  brandName: { fontFamily: font.bold, fontSize: 16, color: '#fff' },
  photoKicker: { fontFamily: font.bold, fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  photoTitle: { fontFamily: font.heavy, fontSize: 30, lineHeight: 35, color: '#fff', letterSpacing: -0.4 },
  sheet: { maxWidth: '100%', marginTop: -28, backgroundColor: brand.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10 },
  cardSheet: { backgroundColor: 'transparent', shadowOpacity: 0, elevation: 0, marginTop: 0, paddingTop: 10, alignItems: 'stretch', width: '100%', maxWidth: 440, alignSelf: 'center' },
  hero: { alignItems: 'center', gap: 4, marginTop: 2 },
  heroRing: { width: 112, height: 112, borderRadius: 56, padding: 5, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', boxShadow: '0px 14px 30px -14px rgba(227,38,47,0.55), inset 0px 1px 0px #fff' },
  heroPhoto: { width: '100%', height: '100%', borderRadius: 52, backgroundColor: brand.tint },
  heroLogo: { position: 'absolute', right: -4, bottom: -2, width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 6px 14px -6px rgba(90,30,20,0.35)' },
  heroTitle: { marginTop: 12, fontFamily: font.heavy, fontSize: 26, lineHeight: 31, color: brand.ink, letterSpacing: -0.4 },
  heroSub: { fontFamily: font.medium, fontSize: 13.5, color: brand.muted, textAlign: 'center' },
  heroCourses: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center' },
  heroCourse: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 38, paddingLeft: 4, paddingRight: 12, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.78)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', boxShadow: glass.shadowSoft },
  heroCourseImg: { width: 30, height: 30, borderRadius: 15 },
  heroCourseText: { fontFamily: font.bold, fontSize: 13, color: brand.ink },
  mark: { width: 84, height: 72, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  markImg: { width: 62, height: 52 },
  h1: { fontFamily: font.heavy, fontSize: 26, lineHeight: 32, color: brand.ink, letterSpacing: -0.4, textAlign: 'center' },
  sub: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: brand.muted, marginTop: 6, textAlign: 'center' },
  label: { fontFamily: font.bold, fontSize: 15, color: brand.ink },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, borderRadius: isGlass ? 16 : isMinimal ? 8 : 12, borderWidth: isMinimal ? 1 : 1.5, borderColor: isGlass ? glass.edge : brand.line, backgroundColor: isGlass ? 'rgba(255,255,255,0.85)' : brand.surface, paddingHorizontal: 14, ...(isGlass ? { boxShadow: glass.shadowSoft } : null) },
  fieldFocus: { borderColor: brand.accent, borderWidth: 2 },
  fieldError: { borderColor: brand.bad, backgroundColor: '#fff8f8' },
  fieldInput: { flex: 1, fontFamily: font.medium, fontSize: 17, color: brand.ink, paddingVertical: 12, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  badge: { backgroundColor: brand.tint, borderRadius: isMinimal ? 6 : 99, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { fontFamily: font.bold, color: isMinimal ? brand.ink : brand.accentDark, fontSize: 12 },
  error: { fontFamily: font.medium, color: brand.bad, fontSize: 15, marginTop: 10, alignSelf: 'stretch' },
  remember: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginTop: 6, alignSelf: 'flex-start' },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: brand.lineStrong, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: brand.accent, borderColor: brand.accent },
  rememberText: { fontFamily: font.medium, fontSize: 16, color: brand.ink },
  primary: { flexDirection: 'row', gap: 8, minHeight: isMinimal ? 50 : 54, borderRadius: isMinimal ? 8 : 12, backgroundColor: brand.accent, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', marginTop: 4, ...glassBtn },
  primaryText: { fontFamily: font.bold, color: '#fff', fontSize: 17 },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14 },
  noteText: { fontFamily: font.medium, fontSize: 13.5, color: brand.muted },
  stepLine: { fontFamily: font.medium, textAlign: 'center', fontSize: 14, color: brand.muted },
  switch: { fontFamily: font.regular, textAlign: 'center', fontSize: 16, color: brand.muted },
  link: { fontFamily: font.bold, color: brand.accent, fontSize: 16 },
  resend: { fontFamily: font.bold, color: brand.accent, fontSize: 15 },
  textButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  termsLink: { fontFamily: font.bold, color: brand.muted, textDecorationLine: 'underline' },
  terms: { fontFamily: font.regular, textAlign: 'center', fontSize: 12.5, lineHeight: 18, color: brand.placeholder, paddingHorizontal: 16 },
  boxes: { flexDirection: 'row', justifyContent: 'space-between', gap: 7, marginTop: 20, alignSelf: 'stretch' },
  box: { flex: 1, aspectRatio: 0.85, maxWidth: 56, borderRadius: isGlass ? 14 : isMinimal ? 8 : 12, borderWidth: isMinimal ? 1 : 1.5, borderColor: isGlass ? glass.edge : brand.line, alignItems: 'center', justifyContent: 'center', backgroundColor: isGlass ? 'rgba(255,255,255,0.85)' : brand.surface, ...(isGlass ? { boxShadow: glass.shadowSoft } : null) },
  boxActive: { borderColor: brand.accent, borderWidth: 2.5 },
  boxText: { fontFamily: font.heavy, fontSize: 24, color: brand.ink },
  hiddenInput: { position: 'absolute', opacity: 0.01, width: '100%', height: '100%' },
  devHint: { fontFamily: font.medium, fontSize: 14, color: brand.muted, marginTop: 12, textAlign: 'center' },
});
