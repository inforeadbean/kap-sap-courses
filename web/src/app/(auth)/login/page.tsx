import type { Metadata } from "next";
import { LoginPanel } from "@/components/auth/login-panel";
import { AuthLayout } from "@/components/auth/auth-layout";

export const metadata: Metadata = { title: { absolute: "Sign in · Kitchen Auto Pilot" }, robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthLayout>
      <LoginPanel googleClientId={process.env.GOOGLE_CLIENT_ID || undefined} />
    </AuthLayout>
  );
}
