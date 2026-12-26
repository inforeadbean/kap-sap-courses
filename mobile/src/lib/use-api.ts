import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { api, ApiError } from './api';
import { useAuth } from './auth';

/** Loads one GET endpoint with the signed-in token. `reload` powers pull to refresh. Pass null to skip. */
export function useApi<T>(path: string | null) {
  const { session, signOut } = useAuth();
  const token = session?.token ?? null;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const alive = useRef(true);
  const loadedPath = useRef<string | null>(null);

  const load = useCallback(async () => {
    if (!token || path === null) return;
    setError(null);
    // First load of this path (including one that starts later, after a null path): show loading, so
    // screens never read an empty result as "nothing there". A refresh of the same path keeps old data on screen.
    if (loadedPath.current !== path) setLoading(true);
    try {
      const res = await api<T>(path, { token });
      if (alive.current) {
        setData(res);
        loadedPath.current = path;
      }
    } catch (e) {
      if (!alive.current) return;
      // A revoked or expired token, or an account our team switched off: back to the login screen.
      if (e instanceof ApiError && (e.status === 401 || (e.status === 403 && /disabled/i.test(e.message)))) {
        void signOut();
        return;
      }
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [path, token, signOut]);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
  }, [load]);

  return { data, setData, error, loading, reload: load };
}

/** Fetch again whenever the screen comes back into view (not on its first showing); the old data stays meanwhile. */
export function useReloadOnFocus(reload: () => Promise<unknown>) {
  const seen = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seen.current) void reload();
      seen.current = true;
    }, [reload]),
  );
}

/** Send a write request with the signed-in token. */
export function useWrite() {
  const { session } = useAuth();
  return useCallback(
    <T,>(path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown) =>
      api<T>(path, { method, token: session?.token, body: body === undefined ? undefined : JSON.stringify(body) }),
    [session?.token],
  );
}

/** Send multipart form data (a post with a photo, a profile photo) with the signed-in token. */
export function useUpload() {
  const { session } = useAuth();
  // No Content-Type header: fetch sets the multipart boundary itself.
  return useCallback(<T,>(path: string, form: FormData) => api<T>(path, { method: 'POST', token: session?.token, body: form as unknown as BodyInit }), [session?.token]);
}
