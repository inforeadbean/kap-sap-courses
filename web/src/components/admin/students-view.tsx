"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { Mail, MessageCircle, Pencil, Plus, Trash2, X, ChevronRight } from "lucide-react";
import { deleteStudent, enrollSignup, saveStudent, type EnrollInput, type StudentInput } from "@/lib/actions/admin-crud";
import { AddButton, ConfirmDelete, FormError, FormFooter, Modal, NumberInput, Select, TextInput, useAdminAction } from "./crud";
import type { SignupRow, StudentRow } from "@/lib/types";
import { FEATURES } from "@/lib/features";
import { cn, fmtDate, formatINR } from "@/lib/utils";
import { Avatar, Bar, Empty, Page, PageHeader, SearchInput, Tabs, fadeUp, MoreRows } from "./ui";

type BatchOption = { name: string; price: number };

const LANG_LABEL = { en: "English", hi: "हिंदी" } as const;
const place = (r: { city?: string; state?: string }) => [r.city, r.state].filter(Boolean).join(", ");

export function StudentsView({ students, signups, batchOptions, serverNow }: { students: StudentRow[]; signups: SignupRow[]; batchOptions: BatchOption[]; serverNow: number }) {
  const [view, setView] = useState<"enrolled" | "signups">("enrolled");
  const [editing, setEditing] = useState<StudentRow | "new" | null>(null);
  const [removing, setRemoving] = useState<StudentRow | null>(null);
  const del = useAdminAction();
  const batches = useMemo(() => [...new Set(students.map((s) => s.batchName))], [students]);
  const [batch, setBatch] = useState<string>("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<StudentRow | null>(null);
  const STEP = 25;
  const [limit, setLimit] = useState(STEP);

  const shown = students.filter((s) => (batch === "all" || s.batchName === batch) && (!q || `${s.name} ${s.email} ${s.phone} ${s.city ?? ""} ${s.state ?? ""}`.toLowerCase().includes(q.toLowerCase())));

  const payState = (s: StudentRow) => {
    if (s.paid >= s.total) return { label: "Paid in full", cls: "text-emerald-700" };
    if (s.nextDue && +new Date(s.nextDue) < serverNow) return { label: `Overdue ${fmtDate(s.nextDue)}`, cls: "text-bean-600 font-medium" };
    return { label: s.nextDue ? `Next due ${fmtDate(s.nextDue)}` : "—", cls: "text-fg-muted" };
  };

  return (
    <Page>
      <PageHeader title="Students" sub={`${students.length} enrolled across ${batches.length} batches · ${signups.length} new sign-ups`} actions={<AddButton onClick={() => setEditing("new")}>Add student</AddButton>} />
      <motion.div variants={fadeUp}>
        <Tabs
          id="student-view"
          value={view}
          onChange={setView}
          options={[
            { value: "enrolled", label: "In a batch", count: students.length },
            { value: "signups", label: "New sign-ups", count: signups.length },
          ]}
        />
      </motion.div>
      {view === "signups" ? (
        <SignupsList rows={signups} batchOptions={batchOptions} />
      ) : (
      <>
      <motion.div variants={fadeUp} className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs id="batch" value={batch} onChange={(v) => { setBatch(v); setLimit(STEP); }} options={[{ value: "all", label: "All batches", count: students.length }, ...batches.map((b) => ({ value: b, label: b.split(" · ")[0]!, count: students.filter((s) => s.batchName === b).length }))]} />
        <SearchInput value={q} onChange={(v) => { setQ(v); setLimit(STEP); }} placeholder="Search students…" />
      </motion.div>

      {/* Phones: one simple row per student (tap to open). From tablet width up: the full table. */}
      {shown.length > 0 && (
        <motion.ul variants={fadeUp} className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface md:hidden">
          {shown.slice(0, limit).map((s) => (
            <li key={s.id}>
              <button onClick={() => setSel(s)} className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/60", s.status === "cancelled" && "opacity-50")}>
                <Avatar name={s.name} src={s.avatar} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-fg">{s.name}</span>
                  <span className="block truncate text-xs capitalize text-fg-muted">
                    {s.batchName.split(" · ")[0]} · {s.status}
                    {s.city ? ` · ${s.city}` : ""}
                  </span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <Bar value={s.progressPct} />
                    <span className="w-9 shrink-0 text-right text-xs tabular-nums text-fg-muted">{s.progressPct}%</span>
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-fg-muted" />
              </button>
            </li>
          ))}
        </motion.ul>
      )}
      <motion.div variants={fadeUp} className={cn("overflow-x-auto rounded-xl border border-line bg-surface", shown.length > 0 && "hidden md:block")}>
        {shown.length === 0 ? (
          <div className="p-5">
            <Empty>{students.length === 0 ? "No students yet. Create a batch first, then press Add student." : "No students match this batch or search."}</Empty>
          </div>
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-fg-muted">
                <th className="px-5 py-3 font-medium">Student</th>
                <th className="px-3 py-3 font-medium">Batch</th>
                <th className="px-3 py-3 font-medium">City</th>
                <th className="w-36 px-3 py-3 font-medium">Progress</th>
                {FEATURES.attendance && <th className="px-3 py-3 font-medium">Attendance</th>}
                {FEATURES.fees && <th className="px-5 py-3 font-medium">Fees</th>}
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.slice(0, limit).map((s, i) => {
                const pay = payState(s);
                return (
                  <motion.tr
                    key={s.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i, 12) * 0.03 }}
                    onClick={() => setSel(s)}
                    className={cn("cursor-pointer transition-colors hover:bg-surface-2/60", s.status === "cancelled" && "opacity-50")}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={s.name} src={s.avatar} />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-fg">{s.name}</div>
                          <div className="truncate text-xs text-fg-muted">{s.phone}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-fg-muted">
                      {s.batchName.split(" · ")[0]}
                      <span className="ml-1.5 text-[11px] capitalize">· {s.status}</span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="truncate text-fg">{s.city || "—"}</div>
                      <div className="truncate text-xs text-fg-muted">
                        {s.state}
                        {s.lang ? `${s.state ? " · " : ""}${LANG_LABEL[s.lang]}` : ""}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <Bar value={s.progressPct} />
                        <span className="w-9 text-right text-xs tabular-nums text-fg-muted">{s.progressPct}%</span>
                      </div>
                    </td>
                    {FEATURES.attendance && <td className={cn("px-3 py-3 tabular-nums", s.attendancePct < 75 ? "font-medium text-bean-600" : "text-fg")}>{s.attendancePct}%</td>}
                    {FEATURES.fees && (
                    <td className="px-5 py-3">
                      <div className="tabular-nums text-fg">
                        {formatINR(s.paid)} <span className="text-xs text-fg-muted">/ {formatINR(s.total)}</span>
                      </div>
                      <div className={cn("text-xs", pay.cls)}>{pay.label}</div>
                    </td>
                    )}
                    <td className="px-5 py-3 text-right">
                      <span className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => setEditing(s)} className="grid size-9 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg" aria-label={"Edit " + s.name} title="Edit">
                          <Pencil className="size-4" />
                        </button>
                        <button onClick={() => setRemoving(s)} className="grid size-9 place-items-center rounded-lg text-fg-muted hover:bg-bean-50 hover:text-bean-700" aria-label={"Remove " + s.name} title="Remove">
                          <Trash2 className="size-4" />
                        </button>
                      </span>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        )}
      </motion.div>
      <MoreRows shown={limit} total={shown.length} step={STEP} onChange={setLimit} />
      </>
      )}

      <AnimatePresence>
        {sel && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSel(null)} className="fixed inset-0 z-50 bg-ink-950/30" />
            <motion.aside role="dialog" aria-modal aria-label={sel.name} initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 34 }} className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-surface shadow-2xl">
              <div className="flex items-start gap-4 border-b border-line p-6">
                <Avatar name={sel.name} src={sel.avatar} className="size-12 text-base" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display truncate text-xl font-semibold text-fg">{sel.name}</h2>
                  <p className="text-sm text-fg-muted">{sel.batchName}</p>
                </div>
                <button onClick={() => setSel(null)} className="grid size-9 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg" aria-label="Close">
                  <X className="size-4" />
                </button>
              </div>
              <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm" data-lenis-prevent>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    ["Progress", `${sel.progressPct}%`],
                    ...(FEATURES.attendance ? [["Attendance", `${sel.attendancePct}%`]] : []),
                    ...(FEATURES.fees ? [["Paid", formatINR(sel.paid)], ["Balance", formatINR(sel.total - sel.paid)]] : []),
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-surface-2 p-4">
                      <div className="text-xs text-fg-muted">{k}</div>
                      <div className="font-display mt-1 text-xl font-semibold text-fg">{v}</div>
                    </div>
                  ))}
                </div>
                <dl className="space-y-3">
                  {[
                    ["Email", sel.email],
                    ["Phone", sel.phone],
                    ["City", place(sel) || "—"],
                    ["Language", sel.lang ? LANG_LABEL[sel.lang] : "—"],
                    ["Enrolled", fmtDate(sel.joinedAt)],
                    ["Status", sel.status],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 border-b border-line pb-3">
                      <dt className="text-fg-muted">{k}</dt>
                      <dd className={cn("truncate text-fg", k === "Status" && "capitalize")}>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-line p-5">
                <Link href={`/admin/students/${sel.id}`} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-ink-900 text-sm font-semibold text-white hover:bg-ink-700">
                  View full profile & analytics
                </Link>
                <a href={`https://wa.me/${sel.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-700">
                  <MessageCircle className="size-4" /> WhatsApp
                </a>
                <a href={`mailto:${sel.email}`} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-line-strong text-sm font-medium text-fg hover:bg-surface-2">
                  <Mail className="size-4" /> Email
                </a>
                <button
                  onClick={() => {
                    setEditing(sel);
                    setSel(null);
                  }}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-line-strong text-sm font-medium text-fg hover:bg-surface-2"
                >
                  <Pencil className="size-4" /> Edit
                </button>
                <button
                  onClick={() => {
                    setRemoving(sel);
                    setSel(null);
                  }}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-line-strong text-sm font-medium text-fg-muted hover:border-bean-200 hover:bg-bean-50 hover:text-bean-700"
                >
                  <Trash2 className="size-4" /> Remove
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <StudentForm key={editing === "new" ? "new" : (editing?.id ?? "none")} student={editing} batchOptions={batchOptions} onClose={() => setEditing(null)} />
      <ConfirmDelete
        open={!!removing}
        onClose={() => setRemoving(null)}
        pending={del.pending}
        error={del.error}
        title="Remove this student?"
        confirmLabel="Remove student"
        body={
          <>
            <b>{removing?.name}</b> loses access to the portal and is removed from <b>{removing?.batchName}</b>. Their payment records stay in Payments. To pause access instead, edit them and set the status to Cancelled.
          </>
        }
        onConfirm={() => {
          const s = removing!;
          del.run(() => deleteStudent(s.id), s.name + " removed", () => setRemoving(null));
        }}
      />
    </Page>
  );
}

/** Accounts made by students themselves (Google or WhatsApp sign-up), not in a batch yet. */
function SignupsList({ rows, batchOptions }: { rows: SignupRow[]; batchOptions: BatchOption[] }) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState<SignupRow | null>(null);
  const STEP = 25;
  const [limit, setLimit] = useState(STEP);
  const shown = rows.filter((r) => !q || `${r.name} ${r.email} ${r.phone} ${r.city} ${r.state}`.toLowerCase().includes(q.toLowerCase()));
  const done = rows.filter((r) => r.profileComplete).length;

  return (
    <>
      <motion.div variants={fadeUp} className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm text-fg-muted">
          People who made an account on the website or app and are not in a batch yet. {done} of {rows.length} filled their profile.
        </p>
        <SearchInput value={q} onChange={(v) => { setQ(v); setLimit(STEP); }} placeholder="Search sign-ups…" />
      </motion.div>
      {shown.length === 0 ? (
        <motion.div variants={fadeUp} className="rounded-xl border border-line bg-surface p-5">
          <Empty>{rows.length === 0 ? "No new sign-ups yet. Students who register on the website or app show here." : "No sign-ups match this search."}</Empty>
        </motion.div>
      ) : (
        <motion.ul variants={fadeUp} className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {shown.slice(0, limit).map((r) => {
            const wa = r.phone.replace(/\D/g, "");
            return (
              <li key={r.id} className={cn("flex flex-col gap-3 rounded-xl border border-line bg-surface p-4", !r.isActive && "opacity-50")}>
                <div className="flex items-start gap-3">
                  <Avatar name={r.name} src={r.avatar} className="size-12 text-sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-fg">{r.name}</div>
                    <div className="truncate text-xs text-fg-muted">Signed up {fmtDate(r.joinedAt)}</div>
                  </div>
                  <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold", r.profileComplete ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
                    {r.profileComplete ? "Profile done" : "Not filled yet"}
                  </span>
                </div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
                  <dt className="text-fg-muted">Phone</dt>
                  <dd className="truncate text-fg">{r.phone || "—"}</dd>
                  <dt className="text-fg-muted">Email</dt>
                  <dd className="truncate text-fg" title={r.email}>{r.email || "—"}</dd>
                  <dt className="text-fg-muted">City</dt>
                  <dd className="truncate text-fg">{place(r) || "—"}</dd>
                  <dt className="text-fg-muted">Language</dt>
                  <dd className="truncate text-fg">{r.lang ? LANG_LABEL[r.lang] : "—"}</dd>
                  <dt className="text-fg-muted">Courses</dt>
                  <dd className="text-fg">{r.courses.join(", ") || "None open yet"}</dd>
                </dl>
                <div className="mt-auto flex flex-wrap gap-2">
                  <button onClick={() => setAdding(r)} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-bean-600 text-sm font-semibold text-white hover:bg-bean-700">
                    <Plus className="size-4" /> Add to batch
                  </button>
                  {wa && (
                    <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-medium text-white hover:bg-emerald-700">
                      <MessageCircle className="size-4" /> WhatsApp
                    </a>
                  )}
                  {r.email && (
                    <a href={`mailto:${r.email}`} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-line-strong text-sm font-medium text-fg hover:bg-surface-2">
                      <Mail className="size-4" /> Email
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </motion.ul>
      )}
      <MoreRows shown={limit} total={shown.length} step={STEP} onChange={setLimit} />
      <EnrollForm key={adding?.id ?? "none"} signup={adding} batchOptions={batchOptions} onClose={() => setAdding(null)} />
    </>
  );
}

/** "Add to batch" for a new sign-up: batch, status and fee. Their account, sign-in and profile stay as they are. */
function EnrollForm({ signup, batchOptions, onClose }: { signup: SignupRow | null; batchOptions: BatchOption[]; onClose: () => void }) {
  const first = batchOptions[0];
  const [f, setF] = useState<EnrollInput>({ batchName: first?.name ?? "", status: "active", total: first ? Math.round(first.price * 1.18) : 0 });
  const act = useAdminAction();
  const save = () => signup && act.run(() => enrollSignup(signup.id, f), `${signup.name} added to ${f.batchName.split(" · ")[0]}`, onClose);
  return (
    <Modal
      open={!!signup}
      onClose={onClose}
      title="Add to batch"
      sub={signup ? `${signup.name} keeps their own login and profile. They will see the course as soon as you save.` : undefined}
      footer={<FormFooter onCancel={onClose} onSave={save} pending={act.pending} saveLabel="Add to batch" />}
    >
      {batchOptions.length === 0 ? (
        <Empty>No batch yet. Create one in Programs & batches first.</Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Batch"
            value={f.batchName}
            onChange={(v) => {
              const b = batchOptions.find((x) => x.name === v);
              setF((x) => ({ ...x, batchName: v, total: b ? Math.round(b.price * 1.18) : x.total }));
            }}
            options={batchOptions.map((b) => ({ value: b.name, label: b.name }))}
            className="sm:col-span-2"
          />
          <Select label="Status" value={f.status} onChange={(v) => setF((x) => ({ ...x, status: v }))} options={(["pending", "active", "completed", "cancelled"] as const).map((s) => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) }))} />
          {FEATURES.fees && <NumberInput label="Total fee (₹)" hint="incl. GST" value={f.total} onChange={(v) => setF((x) => ({ ...x, total: v }))} min={0} />}
          <FormError error={act.error} />
        </div>
      )}
    </Modal>
  );
}

function StudentForm({ student, batchOptions, onClose }: { student: StudentRow | "new" | null; batchOptions: BatchOption[]; onClose: () => void }) {
  const editing = student && student !== "new" ? student : null;
  const names = [...new Set([...(editing ? [editing.batchName] : []), ...batchOptions.map((b) => b.name)])];
  const [f, setF] = useState<StudentInput>(() => ({
    name: editing?.name ?? "",
    email: editing?.email ?? "",
    phone: editing?.phone ?? "",
    username: editing?.username ?? "",
    password: "",
    batchName: editing?.batchName ?? batchOptions[0]?.name ?? "",
    status: editing?.status ?? "active",
    total: editing?.total ?? Math.round((batchOptions[0]?.price ?? 0) * 1.18),
  }));
  const set =
    <K extends keyof StudentInput>(k: K) =>
    (v: StudentInput[K]) =>
      setF((x) => ({ ...x, [k]: v }));
  const act = useAdminAction();
  const save = () => act.run(() => saveStudent(editing?.id ?? null, f), editing ? "Student updated" : "Student added", onClose);
  return (
    <Modal
      open={!!student}
      onClose={onClose}
      title={editing ? "Edit " + editing.name : "Add a student"}
      sub={editing ? undefined : "They can log in with an OTP on this phone or email. Add a username and password if you want them to log in without one."}
      footer={<FormFooter onCancel={onClose} onSave={save} pending={act.pending} saveLabel={editing ? "Save changes" : "Add student"} />}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextInput label="Full name" value={f.name} onChange={set("name")} className="sm:col-span-2" autoComplete="off" />
        <TextInput label="Phone / WhatsApp" value={f.phone} onChange={set("phone")} inputMode="tel" placeholder="98765 43210" />
        <TextInput label="Email" value={f.email} onChange={set("email")} type="email" />
        <TextInput label="Username (optional)" value={f.username ?? ""} onChange={set("username")} placeholder="e.g. ritu.sharma" autoComplete="off" autoCapitalize="none" />
        <TextInput label={editing?.username ? "New password (blank = keep)" : "Password (optional)"} value={f.password ?? ""} onChange={set("password")} placeholder="At least 6 characters" autoComplete="new-password" />
        <Select
          label="Batch"
          value={f.batchName}
          onChange={(v) => {
            const b = batchOptions.find((x) => x.name === v);
            setF((x) => ({ ...x, batchName: v, total: !editing && b ? Math.round(b.price * 1.18) : x.total }));
          }}
          options={names.map((n) => ({ value: n, label: n }))}
        />
        <Select label="Status" value={f.status} onChange={set("status")} options={(["pending", "active", "completed", "cancelled"] as const).map((s) => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) }))} />
        {FEATURES.fees && <NumberInput label="Total fee (₹)" hint="incl. GST" value={f.total} onChange={set("total")} min={0} className="sm:col-span-2" />}
      </div>
      <FormError error={act.error} />
    </Modal>
  );
}
