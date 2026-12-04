"use client";

import Link from "next/link";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLayoutEffect, useState, useTransition } from "react";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, User as UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SuccessCheck } from "@/components/marketing/apply-form";
import { passwordLogin } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";
import { EASE } from "@/components/motion/primitives";

/** Username + password sign-in for students whose account the team created. */
export function PasswordLoginForm() {
  const router = useRouter();
  const redirectTo = useSearchParams().get("redirect");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [scope, animate] = useAnimate<HTMLFormElement>();
  const [pending, start] = useTransition();

  // Next keeps a visited page alive but hidden (Activity). When it is hidden (after sign-in, or on leaving
  // it), clear the password and the "Welcome" screen, so after logging out the form shows again.
  useLayoutEffect(
    () => () => {
      setPassword("");
      setShow(false);
      setError(null);
      setDone(null);
    },
    [],
  );

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await passwordLogin({ username, password, remember, redirectTo });
      if (!res.ok) {
        setError(res.error);
        if (scope.current) animate(scope.current, { x: [0, -10, 10, -6, 6, 0] }, { duration: 0.45 });
        return;
      }
      setDone(res.data.firstName);
      setTimeout(() => router.replace(res.data.redirectTo), 1000);
    });

  const field = "h-14 w-full rounded-2xl border bg-white pl-12 text-[15px] text-ink-900 outline-none transition-all duration-300 placeholder:text-ink-300 focus:border-bean-500 focus:ring-4 focus:ring-bean-500/10";

  return (
    <AnimatePresence mode="wait" initial={false}>
      {done === null ? (
        <motion.form
          key="form"
          ref={scope}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.45, ease: EASE }}
          onSubmit={(e) => {
            e.preventDefault();
            if (username && password && !pending) submit();
          }}
        >
          <h1 className="font-display text-4xl font-bold tracking-tight text-ink-900">Welcome back</h1>
          <p className="mt-2 text-ink-400">Sign in with the username and password our team gave you</p>

          <label htmlFor="pw-username" className="mt-10 block text-sm font-medium text-ink-700">
            Username
          </label>
          <div className="group relative mt-2">
            <UserIcon className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-300 transition-colors group-focus-within:text-bean-500" />
            <input
              id="pw-username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(null); }}
              placeholder="your.username"
              className={cn(field, "pr-4", error ? "border-bean-500" : "border-ink-100")}
            />
          </div>

          <label htmlFor="pw-password" className="mt-4 block text-sm font-medium text-ink-700">
            Password
          </label>
          <div className="group relative mt-2">
            <Lock className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-300 transition-colors group-focus-within:text-bean-500" />
            <input
              id="pw-password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(null); }}
              placeholder="••••••••"
              className={cn(field, "pr-12", error ? "border-bean-500" : "border-ink-100")}
            />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-ink-400 hover:bg-cream-100 hover:text-ink-900" aria-label={show ? "Hide password" : "Show password"}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>

          <AnimatePresence>
            {error && (
              <motion.p role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="pt-3 text-sm text-bean-600">
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          <label className="mt-5 flex w-fit cursor-pointer select-none items-center gap-2.5 text-sm text-ink-700">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-bean-600" />
            Remember me
          </label>

          <Button type="submit" size="lg" disabled={!username || !password || pending} className="mt-8 w-full shadow-none hover:shadow-none [&_[data-sheen]]:hidden">
            {pending ? <Loader2 className="animate-spin" /> : null}
            {pending ? "Signing in…" : "Sign in"}
            {!pending && <ArrowRight className="transition-transform group-hover/btn:translate-x-1" />}
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-400">
            <Lock className="size-3.5" aria-hidden />
            Forgot your password? Ask our team to reset it.
          </p>

          <div className="mt-8 border-t border-ink-100" />
          <p className="mt-6 text-center text-sm text-ink-400">
            New here?{" "}
            <Link href="/register" className="font-medium text-bean-600 underline-offset-4 hover:underline">
              Create an account
            </Link>
          </p>
          <p className="mt-3 text-center text-xs text-ink-300">
            Team member?{" "}
            <Link href="/admin/login" className="text-ink-500 underline-offset-4 hover:text-ink-900 hover:underline">
              Admin login
            </Link>
          </p>
        </motion.form>
      ) : (
        <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-10 text-center">
          <SuccessCheck />
          <h1 className="font-display mt-8 text-3xl font-bold tracking-tight text-ink-900">Welcome{done ? `, ${done}` : ""}!</h1>
          <p className="mt-2 text-ink-400">Taking you to your academy…</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
