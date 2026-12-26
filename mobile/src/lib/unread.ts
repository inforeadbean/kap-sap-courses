import { useFocusEffect } from 'expo-router';
import { useCallback, useSyncExternalStore } from 'react';

import { api } from './api';
import { useAuth } from './auth';

/** New notifications since the bell was last opened. One number for every bell in the app. */
let count = 0;
/** Goes up whenever the number is set, so a slow answer cannot bring back an old one. */
let version = 0;
const listeners = new Set<() => void>();

function set(n: number) {
  version++;
  if (n === count) return;
  count = n;
  listeners.forEach((l) => l());
}

export async function refreshUnread(token: string | null | undefined) {
  if (!token) return set(0);
  const mine = version;
  const res = await api<{ count: number }>('/my/notices/unread', { token }).catch(() => null);
  if (res && mine === version) set(res.count);
}

/** The student has the list open: nothing is new any more. */
export async function markNoticesSeen(token: string | null | undefined) {
  set(0);
  if (token) await api('/my/notices/seen', { method: 'POST', token }).catch(() => undefined);
}

/** For a bell: the number, read again whenever its screen comes into view. */
export function useUnread(): number {
  const { session } = useAuth();
  const token = session?.token;
  useFocusEffect(
    useCallback(() => {
      void refreshUnread(token);
    }, [token]),
  );
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => count,
    () => 0,
  );
}
