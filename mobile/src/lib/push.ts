import { isRunningInExpoGo } from 'expo';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { api } from './api';
import { noticeHref } from './notice-link';
import { refreshUnread } from './unread';

/**
 * Phone notifications (Android, Firebase). The server sends every notice that shows under the bell to the phones
 * registered here. Expo Go and the browser have no push, so the package is only loaded in a real build.
 */
type Expo = typeof import('expo-notifications');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const N: Expo | null = Platform.OS === 'android' && !isRunningInExpoGo() ? (require('expo-notifications') as Expo) : null;

// Show it even while the app is open
N?.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let phone: string | null = null;

async function register(token: string) {
  if (!N) return;
  try {
    // Android 13+ asks for permission only once a channel exists. The channel owns the sound and Android never
    // changes it afterwards: a new sound needs a new channel id (here, app.json and Laravel App\Services\Push).
    await N.setNotificationChannelAsync('kap_news', {
      name: 'KAP',
      importance: N.AndroidImportance.MAX,
      sound: 'kap_notify.wav',
      vibrationPattern: [0, 90, 70, 160],
      enableLights: true,
      lightColor: '#e3262f',
    });
    let { granted, canAskAgain } = await N.getPermissionsAsync();
    if (!granted && canAskAgain) ({ granted } = await N.requestPermissionsAsync());
    if (!granted) return;
    const { data } = await N.getDevicePushTokenAsync();
    phone = String(data);
    await api('/my/push-token', { method: 'POST', token, body: JSON.stringify({ token: phone, platform: 'android' }) });
  } catch (e) {
    // No Google services on this phone, no network, or a build without google-services.json: the bell still works.
    if (__DEV__) console.warn('Push is not set up:', e);
  }
}

/** Signing out: this phone stops getting that person's notifications (also when the server cannot be reached). */
export async function forgetPhone(token: string) {
  if (!N || !phone) return;
  const old = phone;
  phone = null;
  await Promise.allSettled([api('/my/push-token', { method: 'DELETE', token, body: JSON.stringify({ token: old }) }), N.unregisterForNotificationsAsync()]);
}

type Response = import('expo-notifications').NotificationResponse;

function open(response: Response) {
  const data = response.notification.request.content.data as { link?: unknown } | undefined;
  router.push(noticeHref(typeof data?.link === 'string' ? data.link : null) ?? '/notices');
}

/** Runs once someone is signed in and past the entrance (`token` null before that). */
export function usePush(token: string | null) {
  useEffect(() => {
    if (!token) return;
    void register(token);
    void refreshUnread(token);
    const back = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refreshUnread(token);
    });
    if (!N) return () => back.remove();

    // The app was opened by a tap on a notification
    const first = N.getLastNotificationResponse();
    if (first) {
      N.clearLastNotificationResponse();
      open(first);
    }
    const tapped = N.addNotificationResponseReceivedListener((r) => {
      N.clearLastNotificationResponse();
      open(r);
    });
    const arrived = N.addNotificationReceivedListener(() => void refreshUnread(token));
    const renewed = N.addPushTokenListener(() => void register(token));
    return () => {
      back.remove();
      tapped.remove();
      arrived.remove();
      renewed.remove();
    };
  }, [token]);
}
