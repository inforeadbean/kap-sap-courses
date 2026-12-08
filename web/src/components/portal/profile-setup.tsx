"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, BadgeCheck, Camera, Check, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/i18n";
import { removePhoto, saveDetails, uploadPhoto } from "@/lib/actions/profile";
import { PHOTO_MAX_PX, STATES, type Details, type DetailsErrors } from "@/lib/profile";
import type { Lang } from "@/lib/i18n/dict";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { btnPrimary, btnSecondary } from "./ui";

/** Shrinks the picked photo in the browser (longest side PHOTO_MAX_PX, JPEG) so uploads stay small on slow phones. */
async function shrink(file: File): Promise<File> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, PHOTO_MAX_PX / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff"; // transparent PNGs get a white back, not black
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.86));
  if (!blob) throw new Error("no blob");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

const digits = (p: string | null | undefined) => (p ?? "").replace(/\D/g, "").slice(-10);

/**
 * "Complete your profile" after the first sign-in (step 1 details, step 2 photo with Skip), and the same form
 * as "Edit my details" from My profile (`edit`: both on one page, Save goes back to My profile).
 */
export function ProfileSetup({ user: initial, edit }: { user: User; edit: boolean }) {
  const { t, lang, setLang } = useT();
  const T = t.setup;
  const router = useRouter();
  const reduce = useReducedMotion();
  const [user, setUser] = useState(initial);
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<Details>({
    name: initial.name ?? "",
    phone: digits(initial.phone),
    email: initial.email ?? "",
    city: initial.city ?? "",
    state: (STATES as readonly string[]).includes(initial.state ?? "") ? (initial.state as Details["state"]) : ("" as Details["state"]),
    lang: initial.lang ?? lang,
  });
  const [errors, setErrors] = useState<DetailsErrors>({});
  const [saving, startSave] = useTransition();

  /** Dictionary keys become the student's language; sentences from the server are shown as they are. */
  const say = (k?: string) => (k && k in T ? (T[k as keyof typeof T] as string) : k);
  const set = <K extends keyof Details>(k: K, v: Details[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const pickLang = (l: Lang) => {
    set("lang", l);
    if (l !== lang) setLang(l); // the whole page switches right away
  };

  const done = () => {
    router.replace(edit ? "/student/profile" : "/student");
    router.refresh();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startSave(async () => {
      const res = await saveDetails(form);
      if (!res.ok) {
        setErrors(res.fields ?? {});
        toast.error(say(res.error));
        const first = Object.keys(res.fields ?? {})[0];
        if (first) document.getElementById(`f-${first}`)?.focus();
        return;
      }
      setUser(res.user);
      toast.success(T.saved);
      if (edit) done();
      else setStep(2);
    });
  };

  const slide = reduce ? {} : { initial: { opacity: 0, x: 24 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -24 }, transition: { duration: 0.25 } };

  return (
    <div className="mx-auto w-full max-w-xl">
      {!edit && (
        <div className="mb-5 flex items-center gap-3" aria-label={T.step(step, 2)}>
          <span className="text-sm font-semibold text-fg-muted">{T.step(step, 2)}</span>
          <span className="flex flex-1 gap-1.5">
            {[1, 2].map((n) => (
              <span key={n} className={cn("h-1.5 flex-1 rounded-full transition-colors", n <= step ? "bg-bean-600" : "bg-ink-900/10")} />
            ))}
          </span>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {step === 1 ? (
          <motion.form key="details" {...slide} onSubmit={submit} noValidate className="rounded-2xl border border-line bg-surface p-5 sm:p-8">
            <h1 className="font-display text-[1.6rem] font-extrabold leading-tight tracking-[-0.02em] text-fg sm:text-[2rem]">{edit ? T.editTitle : T.title}</h1>
            <p className="mt-1.5 text-[15px] leading-snug text-fg-muted">{edit ? T.editSub : T.sub}</p>

            {edit && <PhotoPicker user={user} onChange={setUser} className="mt-6" />}

            <div className="mt-6 space-y-5">
              <Field id="name" label={T.name} hint={T.nameHint} error={say(errors.name)}>
                <input id="f-name" aria-invalid={!!errors.name} value={form.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" maxLength={80} className={inputCls(!!errors.name)} />
              </Field>

              <Field id="phone" label={T.phone} hint={user.phoneVerified ? undefined : T.phoneHint} error={say(errors.phone)} locked={user.phoneVerified ? T.verified : undefined}>
                <div className="relative">
                  <span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 z-10 flex items-center text-base font-medium text-fg-muted">+91</span>
                  <input
                    id="f-phone" aria-invalid={!!errors.phone}
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value.replace(/[^\d ]/g, "").slice(0, 12))}
                    readOnly={user.phoneVerified}
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="98765 43210"
                    className={cn(inputCls(!!errors.phone), "pl-14", user.phoneVerified && "bg-surface-2 text-fg-muted")}
                  />
                </div>
              </Field>

              <Field id="email" label={T.email} hint={user.emailVerified ? undefined : T.emailHint} error={say(errors.email)} locked={user.emailVerified ? T.verified : undefined}>
                <input id="f-email" aria-invalid={!!errors.email} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} readOnly={user.emailVerified} autoComplete="email" inputMode="email" placeholder="you@example.com" className={cn(inputCls(!!errors.email), user.emailVerified && "bg-surface-2 text-fg-muted")} />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="city" label={T.city} error={say(errors.city)}>
                  <input id="f-city" aria-invalid={!!errors.city} value={form.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" maxLength={60} placeholder={T.cityPh} className={inputCls(!!errors.city)} />
                </Field>
                <Field id="state" label={T.state} error={say(errors.state)}>
                  <select id="f-state" aria-invalid={!!errors.state} value={form.state} onChange={(e) => set("state", e.target.value as Details["state"])} autoComplete="address-level1" className={cn(inputCls(!!errors.state), "appearance-none bg-[length:18px] bg-[right_14px_center] bg-no-repeat pr-10", !form.state && "text-ink-400")} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23777' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}>
                    <option value="" disabled>
                      {T.statePick}
                    </option>
                    {STATES.map((s) => (
                      <option key={s} value={s} className="text-fg">
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <fieldset>
                <legend className="text-[15px] font-semibold text-fg">{T.lang}</legend>
                <p className="mt-0.5 text-sm text-fg-muted">{T.langHint}</p>
                <div role="radiogroup" aria-label={T.lang} className="mt-2.5 grid grid-cols-2 gap-3">
                  {(
                    [
                      ["en", "English", "Aa"],
                      ["hi", "हिंदी", "अ"],
                    ] as const
                  ).map(([l, label, mark]) => {
                    const on = form.lang === l;
                    return (
                      <button
                        key={l}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        lang={l === "hi" ? "hi" : "en"}
                        onClick={() => pickLang(l)}
                        className={cn(
                          "relative flex min-h-16 items-center gap-3 rounded-xl border-2 px-4 text-left transition-colors",
                          on ? "border-bean-600 bg-bean-600/[0.06]" : "border-line bg-surface hover:border-line-strong",
                        )}
                      >
                        <span className={cn("font-display grid size-10 shrink-0 place-items-center rounded-lg text-lg font-bold", on ? "bg-bean-600 text-white" : "bg-surface-2 text-fg-muted")}>{mark}</span>
                        <span className="text-[17px] font-semibold text-fg">{label}</span>
                        {on && <Check aria-hidden className="ml-auto size-5 text-bean-600" strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              {edit && (
                <button type="button" onClick={() => router.back()} className={btnSecondary}>
                  {T.cancel}
                </button>
              )}
              <button type="submit" data-variant="primary" disabled={saving} className={cn(btnPrimary, "min-h-13 w-full text-[17px] sm:w-auto")}>
                {saving ? <Loader2 className="size-5 animate-spin" /> : null}
                {saving ? T.saving : edit ? T.save : T.continue}
                {!saving && !edit && <ArrowRight className="size-5" />}
              </button>
            </div>
          </motion.form>
        ) : (
          <motion.section key="photo" {...slide} className="rounded-2xl border border-line bg-surface p-5 text-center sm:p-8">
            <h1 className="font-display text-[1.6rem] font-extrabold leading-tight tracking-[-0.02em] text-fg sm:text-[2rem]">{T.photoTitle}</h1>
            <p className="mx-auto mt-1.5 max-w-md text-[15px] leading-snug text-fg-muted">{T.photoSub}</p>
            <PhotoPicker user={user} onChange={setUser} big className="mt-7" />
            <div className="mt-8 flex flex-col gap-3">
              {user.avatar ? (
                <button type="button" data-variant="primary" onClick={done} className={cn(btnPrimary, "min-h-13 w-full text-[17px]")}>
                  {T.finish} <ArrowRight className="size-5" />
                </button>
              ) : (
                <button type="button" onClick={done} className={cn(btnSecondary, "min-h-13 w-full text-[17px]")}>
                  {T.skip}
                </button>
              )}
              <button type="button" onClick={() => setStep(1)} className="mx-auto inline-flex min-h-11 items-center gap-1.5 px-3 text-[15px] font-medium text-fg-muted hover:text-fg">
                <ArrowLeft className="size-4" /> {T.back}
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

const inputCls = (bad: boolean) =>
  cn(
    "min-h-12 w-full rounded-xl border bg-surface px-4 text-base text-fg outline-none transition-colors placeholder:text-ink-300 focus-within:border-bean-600 focus:border-bean-600 focus-within:ring-2 focus:ring-2 focus-within:ring-bean-600/20 focus:ring-bean-600/20",
    bad ? "border-bean-600" : "border-line-strong",
  );

function Field({ id, label, hint, error, locked, children }: { id: string; label: string; hint?: string; error?: string; locked?: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <label htmlFor={`f-${id}`} className="text-[15px] font-semibold text-fg">
          {label}
        </label>
        {locked && (
          <span className="inline-flex items-center gap-1 text-[13px] font-medium text-emerald-700">
            <BadgeCheck className="size-4" /> {locked}
          </span>
        )}
      </div>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-sm font-medium text-bean-700">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-fg-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/** Round preview + Choose / Change / Remove. Uploads as soon as a photo is picked. */
function PhotoPicker({ user, onChange, big = false, className }: { user: User; onChange: (u: User) => void; big?: boolean; className?: string }) {
  const { t } = useT();
  const T = t.setup;
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [busy, start] = useTransition();
  const say = (k: string) => (k in T ? (T[k as keyof typeof T] as string) : k);

  const pick = (file: File | undefined) => {
    if (!file) return;
    start(async () => {
      let small: File;
      try {
        small = await shrink(file);
      } catch {
        toast.error(T.errPhotoRead);
        return;
      }
      const fd = new FormData();
      fd.set("photo", small);
      const res = await uploadPhoto(fd);
      if (!res.ok) return void toast.error(say(res.error));
      onChange(res.user);
      toast.success(T.photoSaved);
    });
  };
  const remove = () =>
    start(async () => {
      const res = await removePhoto();
      if (!res.ok) return void toast.error(say(res.error));
      onChange(res.user);
    });

  return (
    <div className={cn(big ? "flex flex-col items-center gap-5" : "flex items-center gap-4", className)}>
      <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label={user.avatar ? T.change : T.choose} className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bean-600 focus-visible:ring-offset-2">
        <Avatar name={user.name} src={user.avatar} className={cn("border-4 border-white shadow-[0_10px_26px_-12px_rgb(0_0_0/0.35)]", big ? "size-40" : "size-20")} textClassName={cn("bg-bean-600/10 font-display font-extrabold text-bean-600", big ? "text-5xl" : "text-2xl")} />
        <span className={cn("absolute grid place-items-center rounded-full border-2 border-white bg-bean-600 text-white shadow", big ? "bottom-1 right-1 size-11" : "-bottom-0.5 -right-0.5 size-8")}>
          {busy ? <Loader2 className={cn("animate-spin", big ? "size-5" : "size-4")} /> : <Camera className={big ? "size-5" : "size-4"} />}
        </span>
      </button>
      <div className={cn("flex gap-2", big ? "flex-wrap justify-center" : "flex-col items-start sm:flex-row")}>
        <label htmlFor={inputId} className={cn(btnSecondary, "min-h-11 cursor-pointer px-4 text-[15px]", busy && "pointer-events-none opacity-60")}>
          <Camera className="size-[18px]" /> {busy ? T.uploading : user.avatar ? T.change : T.choose}
        </label>
        {user.avatar && !busy && (
          <button type="button" onClick={remove} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[15px] font-medium text-fg-muted hover:text-bean-700">
            <Trash2 className="size-[18px]" /> {T.remove}
          </button>
        )}
      </div>
      <input ref={input} id={inputId} type="file" accept="image/*" className="sr-only" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
    </div>
  );
}
