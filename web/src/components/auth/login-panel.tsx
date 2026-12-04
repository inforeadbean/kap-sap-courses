"use client";

import { KeyRound, Smartphone } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { AuthForm } from "./auth-form";
import { PasswordLoginForm } from "./password-login-form";

type Method = "otp" | "password";
const METHODS: { id: Method; label: string; icon: typeof Smartphone }[] = [
  { id: "otp", label: "OTP login", icon: Smartphone },
  { id: "password", label: "Password login", icon: KeyRound },
];

/** The student sign-in: switch between a one-time code and the username + password the team created. */
export function LoginPanel({ googleClientId }: { googleClientId?: string }) {
  const [method, setMethod] = useState<Method>("otp");
  return (
    <div className="w-full max-w-[420px]">
      <div role="tablist" aria-label="How do you want to sign in?" className="mb-8 grid grid-cols-2 gap-1 rounded-2xl bg-cream-100 p-1">
        {METHODS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={method === id}
            onClick={() => setMethod(id)}
            className={cn(
              "flex h-11 items-center justify-center gap-2 rounded-xl px-2 text-[13px] font-medium transition-colors sm:text-sm",
              method === id ? "bg-white text-ink-900 shadow-sm" : "text-ink-400 hover:text-ink-900",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>
      {method === "otp" ? <AuthForm mode="login" googleClientId={googleClientId} /> : <PasswordLoginForm />}
    </div>
  );
}
