"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { googleLogin } from "@/lib/actions/auth";

type Credential = { credential?: string };
type GoogleId = {
  initialize: (o: { client_id: string; callback: (r: Credential) => void; ux_mode?: "popup"; use_fedcm_for_prompt?: boolean }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SRC = "https://accounts.google.com/gsi/client";

/** The four-colour Google "G", as Google's brand rules ask. */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * "Continue with Google" for creating an account and for signing in. With a client id it shows Google's own
 * button (a popup, nothing leaves this page); the ID token goes to our server, which checks it with Google.
 * Without one it shows the same-looking button that explains Google sign-in is not switched on yet.
 */
export function GoogleButton({ clientId, redirectTo, onDone, onError }: { clientId?: string; redirectTo: string | null; onDone: (to: string, first: string) => void; onError: (m: string | null) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [pending, start] = useTransition();
  const cb = useRef<(r: Credential) => void>(() => {});

  // Google calls the callback given at initialize(); keep it pointing at the latest props (set after render).
  useLayoutEffect(() => {
    cb.current = (r) => {
      if (!r.credential) return onError("Google sign-in was cancelled.");
      const credential = r.credential;
      start(async () => {
        onError(null);
        const res = await googleLogin({ credential, redirectTo });
        if (!res.ok) return onError(res.error);
        onDone(res.data.redirectTo, res.data.firstName);
      });
    };
  });

  useEffect(() => {
    if (!clientId || !holder.current) return;
    const el = holder.current;
    const draw = () => {
      const id = window.google?.accounts.id;
      if (!id) return;
      id.initialize({ client_id: clientId, callback: (r) => cb.current(r), ux_mode: "popup" });
      el.innerHTML = "";
      id.renderButton(el, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "pill", logo_alignment: "left", width: Math.min(400, Math.max(240, el.clientWidth)) });
      setReady(true);
    };
    if (window.google?.accounts.id) return draw();
    let s = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    if (!s) {
      s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", draw);
    return () => s.removeEventListener("load", draw);
  }, [clientId]);

  const fallback = "flex h-12 w-full items-center justify-center gap-3 rounded-full border border-ink-200 bg-white px-4 text-[15px] font-semibold text-ink-900 transition-colors hover:bg-cream-100";

  if (!clientId) {
    return (
      <button type="button" onClick={() => onError("Google sign-in is not available yet. Please use your WhatsApp number.")} className={fallback}>
        <GoogleG /> Continue with Google
      </button>
    );
  }
  return (
    <div className="relative">
      {/* Shown until Google's own button has loaded */}
      {!ready && (
        <div className={fallback} aria-hidden>
          <GoogleG /> Continue with Google
        </div>
      )}
      <div ref={holder} className={ready ? "flex min-h-12 justify-center" : "absolute inset-0 opacity-0"} />
      {pending && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-full bg-white/90 text-sm font-medium text-ink-700" role="status">
          <Loader2 className="size-4 animate-spin" /> Signing you in…
        </div>
      )}
    </div>
  );
}
