import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, Field, Screen, SearchBox } from '@/components/ui';
import { ApiError, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { brand, cardSurface, font } from '@/lib/brand';
import { useT, type Lang } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import { isEmail, STATES, tenDigits } from '@/lib/profile';
import { useUpload, useWrite } from '@/lib/use-api';

type Form = { name: string; phone: string; email: string; city: string; state: string; lang: Lang };
type Errors = Partial<Record<keyof Form, string>>;

/**
 * "Complete your profile", the same as the website: asked once after the first sign-in while details are missing
 * (step 1 name, WhatsApp number, email, city, state, language; step 2 a photo with Skip), and reused as
 * "Edit my details" from My profile (`?edit=1`: both on one screen).
 */
export default function CompleteProfile() {
  const { t, lang, setLang } = useT();
  const T = t.setup;
  const { session, updateUser } = useAuth();
  const me = session?.user;
  const edit = useLocalSearchParams<{ edit?: string }>().edit === '1' && !me?.needsProfile;
  const write = useWrite();
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<Form>({
    name: me?.name ?? '',
    phone: (me?.phone ?? '').replace(/\D/g, '').slice(-10),
    email: me?.email ?? '',
    city: me?.city ?? '',
    state: me?.state ?? '',
    lang: me?.lang ?? lang,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [statesOpen, setStatesOpen] = useState(false);

  if (!me) return null;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const pickLang = (l: Lang) => {
    set('lang', l);
    setLang(l); // the whole app switches right away
  };
  const done = () => (edit ? router.back() : router.replace('/'));

  async function save() {
    const next: Errors = {};
    if (form.name.trim().length < 2) next.name = T.errName;
    if (!me!.phoneVerified && !tenDigits(form.phone)) next.phone = T.errPhone;
    if (!me!.emailVerified && !isEmail(form.email)) next.email = T.errEmail;
    if (form.city.trim().length < 2) next.city = T.errCity;
    if (!(STATES as readonly string[]).includes(form.state)) next.state = T.errState;
    setErrors(next);
    if (Object.keys(next).length) return notify(T.errCheck, Object.values(next)[0] ?? '');

    setBusy(true);
    try {
      const user = await write<User>('/my/details', 'PUT', {
        name: form.name.trim(),
        // A proven sign-in is kept as it is (the server refuses to swap it here).
        phone: me!.phoneVerified && me!.phone ? me!.phone : `+91${tenDigits(form.phone)}`,
        email: me!.emailVerified && me!.email ? me!.email : form.email.trim().toLowerCase(),
        city: form.city.trim(),
        state: form.state,
        lang: form.lang,
      });
      updateUser(user);
      notify(T.saved, '');
      if (edit) done();
      else setStep(2);
    } catch (e) {
      if (e instanceof ApiError && e.status === 422 && e.fieldErrors) {
        const f: Errors = {};
        for (const k of ['name', 'phone', 'email', 'city', 'state', 'lang'] as const) if (e.fieldErrors[k]?.[0]) f[k] = e.fieldErrors[k][0];
        setErrors(f);
        notify(T.errCheck, Object.values(f)[0] ?? e.message);
      } else notify(T.errSave, e instanceof ApiError ? e.message : '');
    } finally {
      setBusy(false);
    }
  }

  if (step === 2) {
    return (
      <Screen title={T.photoTitle} subtitle={T.photoSub} kicker={T.step(2, 2)}>
        <View style={[styles.card, { alignItems: 'center', gap: 22, paddingVertical: 28 }]}>
          <PhotoPicker user={me} onChange={updateUser} big />
        </View>
        {me.avatar ? <Button label={T.finish} icon="arrow-forward" onPress={done} /> : <Button label={T.skip} variant="quiet" onPress={done} />}
        <Pressable accessibilityRole="button" onPress={() => setStep(1)} style={styles.backLink} hitSlop={8}>
          <Icon name="chevron-back" size={16} color={brand.muted} />
          <Text style={styles.backText}>{T.back}</Text>
        </Pressable>
      </Screen>
    );
  }

  return (
    <Screen title={edit ? T.editTitle : T.title} subtitle={edit ? T.editSub : T.sub} kicker={edit ? undefined : T.step(1, 2)} back={edit ? T.back : undefined} keyboard>
      {edit ? (
        <View style={styles.card}>
          <PhotoPicker user={me} onChange={updateUser} />
        </View>
      ) : null}

      <View style={[styles.card, { gap: 18 }]}>
        <View style={{ gap: 6 }}>
          <Field label={T.name} value={form.name} onChangeText={(v) => set('name', v)} autoComplete="name" textContentType="name" maxLength={80} error={errors.name} />
          {!errors.name ? <Text style={styles.hint}>{T.nameHint}</Text> : null}
        </View>

        <View style={{ gap: 6 }}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>{T.phone}</Text>
            {me.phoneVerified ? <Verified label={T.verified} /> : null}
          </View>
          <View style={[styles.phoneBox, me.phoneVerified && styles.locked, !!errors.phone && { borderColor: brand.bad }]}>
            <Text style={styles.prefix}>+91</Text>
            <TextInput
              value={form.phone}
              onChangeText={(v) => set('phone', v.replace(/[^\d ]/g, '').slice(0, 12))}
              editable={!me.phoneVerified}
              keyboardType="phone-pad"
              autoComplete="tel"
              placeholder="98765 43210"
              placeholderTextColor={brand.placeholder}
              accessibilityLabel={T.phone}
              style={[styles.phoneInput, me.phoneVerified && { color: brand.muted }]}
            />
          </View>
          {errors.phone ? <Text style={styles.error}>{errors.phone}</Text> : !me.phoneVerified ? <Text style={styles.hint}>{T.phoneHint}</Text> : null}
        </View>

        <View style={{ gap: 6 }}>
          {me.emailVerified ? (
            <>
              <View style={styles.labelRow}>
                <Text style={styles.label}>{T.email}</Text>
                <Verified label={T.verified} />
              </View>
              <View style={[styles.phoneBox, styles.locked]}>
                <Text style={[styles.phoneInput, { color: brand.muted, paddingLeft: 14 }]} numberOfLines={1}>
                  {form.email}
                </Text>
              </View>
            </>
          ) : (
            <>
              <Field label={T.email} value={form.email} onChangeText={(v) => set('email', v)} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="you@example.com" error={errors.email} />
              {!errors.email ? <Text style={styles.hint}>{T.emailHint}</Text> : null}
            </>
          )}
        </View>

        <Field label={T.city} value={form.city} onChangeText={(v) => set('city', v)} autoComplete="postal-address-locality" placeholder={T.cityPh} maxLength={60} error={errors.city} />

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{T.state}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`${T.state}: ${form.state || T.statePick}`} onPress={() => setStatesOpen(true)} style={[styles.phoneBox, { paddingHorizontal: 14 }, !!errors.state && { borderColor: brand.bad }]}>
            <Text style={[styles.select, !form.state && { color: brand.placeholder }]} numberOfLines={1}>
              {form.state || T.statePick}
            </Text>
            <Icon name="chevron-down" size={18} color={brand.muted} />
          </Pressable>
          {errors.state ? <Text style={styles.error}>{errors.state}</Text> : null}
        </View>

        <View style={{ gap: 4 }}>
          <Text style={styles.label}>{T.lang}</Text>
          <Text style={styles.hint}>{T.langHint}</Text>
          <View style={styles.langRow} accessibilityRole="radiogroup">
            {(
              [
                ['en', 'English', 'Aa'],
                ['hi', 'हिंदी', 'अ'],
              ] as const
            ).map(([l, label, mark]) => {
              const on = form.lang === l;
              return (
                <Pressable key={l} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => pickLang(l)} style={[styles.langBtn, on && styles.langOn]}>
                  <View style={[styles.langMark, on && { backgroundColor: brand.accent }]}>
                    <Text style={[styles.langMarkText, on && { color: '#fff' }]}>{mark}</Text>
                  </View>
                  <Text style={styles.langText}>{label}</Text>
                  {on ? <Icon name="checkmark" size={18} color={brand.accent} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <Button label={busy ? T.saving : edit ? T.save : T.continue} icon={edit ? undefined : 'arrow-forward'} busy={busy} onPress={save} />
      {edit ? <Button label={T.cancel} variant="quiet" onPress={() => router.back()} /> : null}

      <StatePicker open={statesOpen} value={form.state} title={T.statePick} onClose={() => setStatesOpen(false)} onPick={(s) => (set('state', s), setStatesOpen(false))} />
    </Screen>
  );
}

function Verified({ label }: { label: string }) {
  return (
    <View style={styles.verified}>
      <Icon name="shield-checkmark-outline" size={14} color={brand.ok} />
      <Text style={styles.verifiedText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Round photo (or initials) with Choose / Take / Remove. Uploads as soon as a photo is picked. */
function PhotoPicker({ user, onChange, big }: { user: User; onChange: (u: User) => void; big?: boolean }) {
  const { t } = useT();
  const T = t.setup;
  const upload = useUpload();
  const write = useWrite();
  const [busy, setBusy] = useState(false);
  const size = big ? 150 : 84;

  async function pick(camera: boolean) {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true };
    if (!perm.granted) return notify(T.errPhotoRead, '');
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = res.canceled ? null : res.assets[0];
    if (!a) return;
    setBusy(true);
    try {
      const form = new FormData();
      if (Platform.OS === 'web') {
        const blob = await (await fetch(a.uri)).blob();
        form.append('photo', blob, a.fileName ?? 'photo.jpg');
      } else {
        // React Native sends { uri, name, type } as a file part.
        form.append('photo', { uri: a.uri, name: a.fileName ?? 'photo.jpg', type: a.mimeType ?? 'image/jpeg' } as unknown as Blob);
      }
      onChange(await upload<User>('/my/photo', form));
      notify(T.photoSaved, '');
    } catch (e) {
      notify(T.errSave, e instanceof ApiError ? (e.fieldErrors?.photo?.[0] ?? e.message) : '');
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      onChange(await write<User>('/my/photo', 'DELETE'));
    } catch {
      notify(T.errSave, '');
    } finally {
      setBusy(false);
    }
  }

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <View style={big ? { alignItems: 'center', gap: 18 } : { flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <View style={[styles.photo, { width: size, height: size, borderRadius: size / 2 }]}>
        {user.avatar ? <Image source={{ uri: user.avatar }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Text style={[styles.photoInitials, { fontSize: big ? 46 : 26 }]}>{initials}</Text>}
        {busy ? (
          <View style={styles.photoBusy}>
            <ActivityIndicator color="#fff" />
          </View>
        ) : null}
      </View>
      <View style={[{ gap: 10 }, big ? { width: '100%' } : { flex: 1 }]}>
        <Button small={!big} variant="quiet" icon="image-outline" label={user.avatar ? T.change : T.choose} disabled={busy} onPress={() => void pick(false)} />
        {Platform.OS !== 'web' ? <Button small={!big} variant="quiet" icon="camera-outline" label={t.app.takePhoto} disabled={busy} onPress={() => void pick(true)} /> : null}
        {user.avatar ? (
          <Pressable accessibilityRole="button" onPress={() => void remove()} disabled={busy} style={styles.removeBtn} hitSlop={6}>
            <Icon name="trash-outline" size={16} color={brand.muted} />
            <Text style={styles.backText}>{T.remove}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** Full-screen list of states with a search box (React Native has no built-in drop-down). */
function StatePicker({ open, value, title, onClose, onPick }: { open: boolean; value: string; title: string; onClose: () => void; onPick: (s: string) => void }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const list = useMemo(() => STATES.filter((s) => s.toLowerCase().includes(q.trim().toLowerCase())), [q]);
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[styles.sheet, { paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 12, paddingBottom: insets.bottom }]}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t.setup.cancel} onPress={onClose} hitSlop={10} style={styles.close}>
            <Icon name="close" size={22} color={brand.ink} />
          </Pressable>
        </View>
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          <SearchBox value={q} onChange={setQ} placeholder={title} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
          {list.map((s) => {
            const on = s === value;
            return (
              <Pressable key={s} accessibilityRole="button" onPress={() => onPick(s)} style={({ pressed }) => [styles.stateRow, on && styles.stateOn, pressed && { opacity: 0.7 }]}>
                <Text style={[styles.stateText, on && { color: brand.accent, fontFamily: font.bold }]}>{s}</Text>
                {on ? <Icon name="checkmark" size={18} color={brand.accent} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { ...cardSurface, padding: 18, marginBottom: 14 },
  label: { fontFamily: font.bold, fontSize: 15, color: brand.ink },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  hint: { fontFamily: font.regular, fontSize: 13.5, color: brand.muted, lineHeight: 19 },
  error: { fontFamily: font.medium, fontSize: 13.5, color: brand.bad },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  verifiedText: { fontFamily: font.medium, fontSize: 12.5, color: brand.ok, flexShrink: 1 },
  phoneBox: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: brand.line, backgroundColor: 'rgba(255,255,255,0.9)', flexDirection: 'row', alignItems: 'center' },
  locked: { backgroundColor: 'rgba(80,40,30,0.05)' },
  prefix: { fontFamily: font.medium, fontSize: 16, color: brand.muted, paddingLeft: 14, paddingRight: 8 },
  phoneInput: { flex: 1, minHeight: 50, fontFamily: font.regular, fontSize: 16, color: brand.ink, paddingRight: 14, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  select: { flex: 1, fontFamily: font.regular, fontSize: 16, color: brand.ink },
  langRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  langBtn: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 2, borderColor: brand.line, backgroundColor: 'rgba(255,255,255,0.9)' },
  langOn: { borderColor: brand.accent, backgroundColor: brand.tint },
  langMark: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(80,40,30,0.06)' },
  langMarkText: { fontFamily: font.bold, fontSize: 17, color: brand.muted },
  langText: { flex: 1, fontFamily: font.bold, fontSize: 16, color: brand.ink },
  backLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 14, minHeight: 44 },
  backText: { fontFamily: font.medium, fontSize: 15, color: brand.muted },
  removeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40 },
  photo: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: brand.tint, borderWidth: 3, borderColor: '#fff' },
  photoInitials: { fontFamily: font.bold, color: brand.accent },
  photoBusy: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  sheet: { flex: 1, backgroundColor: brand.bg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12 },
  sheetTitle: { fontFamily: font.bold, fontSize: 20, color: brand.ink },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stateRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, borderRadius: 12 },
  stateOn: { backgroundColor: brand.tint },
  stateText: { fontFamily: font.regular, fontSize: 16, color: brand.ink },
});
