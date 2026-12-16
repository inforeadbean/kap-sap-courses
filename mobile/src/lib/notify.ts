import { Alert, Linking, Platform } from 'react-native';
import { router } from 'expo-router';

import { api, ApiError } from './api';
import { SUPPORT_PHONE } from './config';
import type { ClassSession } from './types';

/** A simple message that works on phones and in the browser preview. */
export function notify(title: string, message: string) {
  if (Platform.OS === 'web') globalThis.alert?.(`${title}\n${message}`);
  else Alert.alert(title, message);
}

/** Yes / No question. Resolves true on yes. */
export function confirm(title: string, message: string, yes = 'Yes', opts: { no?: string; destructive?: boolean } = {}): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${title}\n${message}`) ?? false);
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: opts.no ?? 'No', style: 'cancel', onPress: () => resolve(false) },
        { text: yes, style: opts.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

/** Ask the server for the join link (it checks the 10 minute window) and open it. */
export async function joinClass(session: ClassSession, token: string | undefined): Promise<void> {
  try {
    const res = await api<{ join_url: string }>(`/sessions/${session.id}/join`, { method: 'POST', token });
    await Linking.openURL(res.join_url);
  } catch (e) {
    notify('Cannot join yet', e instanceof ApiError ? e.message : 'Please try again.');
  }
}

/**
 * The Help button on every page. Calls or WhatsApps the Redbean team once EXPO_PUBLIC_SUPPORT_PHONE is set;
 * until then it opens Ask a question, so a stuck student always reaches a person.
 */
export function openHelp() {
  const phone = SUPPORT_PHONE;
  if (!phone) {
    router.push('/doubts');
    return;
  }
  if (Platform.OS === 'web') {
    void Linking.openURL(`https://wa.me/${phone}`);
    return;
  }
  Alert.alert('Need help?', 'Talk to our team.', [
    { text: 'Call', onPress: () => void Linking.openURL(`tel:+${phone}`) },
    { text: 'WhatsApp', onPress: () => void Linking.openURL(`https://wa.me/${phone}`) },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
