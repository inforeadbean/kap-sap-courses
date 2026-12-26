"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Ban, Check, CheckCircle2, Clock, Lock, MessageCircle, Phone, RotateCcw, X, XCircle, type LucideIcon } from "lucide-react";
import { decideCourseRequest } from "@/lib/actions/admin-crud";
import type { BatchSummary, CourseRequestRow, CourseRequestStatus } from "@/lib/types";
import { cn, fmtDate, fmtTime } from "@/lib/utils";
import { FormError, FormFooter, Modal, Select, TextArea, useAdminAction } from "./crud";
import { Avatar, Empty, MoreRows, Page, PageHeader, SearchInput, Tabs, adminBtn, adminBtnSecondary, fadeUp } from "./ui";

type Tab = "pending" | "approved" | "closed" | "all";
type Decision = "approved" | "rejected" | "revoked";
type BatchChoice = Pick<BatchSummary, "id" | "name" | "programTitle" | "seats" | "seatsTaken" | "status">;

const inTab = (r: CourseRequestRow, t: Tab) => t === "all" || (t === "closed" ? r.status === "rejected" || r.status === "revoked" : r.status === t);

const statusUi: Record<CourseRequestStatus, { label: string; icon: LucideIcon; cls: string }> = {
  pending: { label: "Waiting", icon: Clock, cls: "bg-amber-50 text-amber-900 ring-amber-700/15" },
  approved: { label: "Approved", icon: CheckCircle2, cls: "bg-emerald-50 text-emerald-800 ring-emerald-700/15" },
  rejected: { label: "Not approved", icon: XCircle, cls: "bg-surface-2 text-fg-muted ring-line" },
  revoked: { label: "Access removed", icon: Lock, cls: "bg-surface-2 text-fg-muted ring-line" },
};

/** Admin → Course requests: students asking for a locked course. Approve opens the course for them at once. */
export function RequestsView({ rows, batches, canDecide }: { rows: CourseRequestRow[]; batches: BatchChoice[]; canDecide: boolean }) {
  const count = (t: Tab) => rows.filter((r) => inTab(r, t)).length;
  const [tab, setTab] = useState<Tab>("pending");
  const [q, setQ] = useState("");
  const STEP = 25;
  const [limit, setLimit] = useState(STEP);
  const [deciding, setDeciding] = useState<{ row: CourseRequestRow; to: Decision } | null>(null);
  const needle = q.trim().toLowerCase();
  const shown = rows.filter((r) => inTab(r, tab) && (!needle || `${r.student.name} ${r.student.phone} ${r.student.email} ${r.student.city} ${r.course.title}`.toLowerCase().includes(needle)));

  return (
    <Page>
      <PageHeader title="Course requests" sub="Students ask here for a locked course. Approve, and the course opens for them straight away on the website and in the app." />
      <motion.div variants={fadeUp} className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          id="requests"
          value={tab}
          onChange={(t) => {
            setTab(t);
            setLimit(STEP);
          }}
          options={[
            { value: "pending", label: "Waiting", count: count("pending") },
            { value: "approved", label: "Approved", count: count("approved") },
            { value: "closed", label: "Not approved", count: count("closed") },
            { value: "all", label: "All", count: count("all") },
          ]}
        />
        <SearchInput
          value={q}
          onChange={(v) => {
            setQ(v);
            setLimit(STEP);
          }}
          placeholder="Search name, phone or course…"
        />
      </motion.div>

      <motion.ul variants={fadeUp} className="space-y-3">
        <AnimatePresence initial={false} mode="popLayout">
          {shown.slice(0, limit).map((r) => (
            <RequestCard key={r.id} r={r} canDecide={canDecide} onDecide={(to) => setDeciding({ row: r, to })} />
          ))}
        </AnimatePresence>
      </motion.ul>
      {shown.length === 0 && (
        <motion.div variants={fadeUp} className="rounded-xl border border-line bg-surface p-5">
          <Empty>{needle ? "Nothing matches this search." : tab === "pending" ? "No one is waiting. New requests show here." : "Nothing here yet."}</Empty>
        </motion.div>
      )}
      <MoreRows shown={limit} total={shown.length} step={STEP} onChange={setLimit} />
      {deciding && <DecideModal key={`${deciding.row.id}-${deciding.to}`} {...deciding} batches={batches} onClose={() => setDeciding(null)} />}
    </Page>
  );
}

function RequestCard({ r, canDecide, onDecide }: { r: CourseRequestRow; canDecide: boolean; onDecide: (to: Decision) => void }) {
  const ui = statusUi[r.status];
  const s = r.student;
  const wa = s.phone.replace(/\D/g, "");
  const place = [s.city, s.state].filter(Boolean).join(", ");
  return (
    <motion.li layout="position" exit={{ opacity: 0 }} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Avatar name={s.name} src={s.avatar} className="size-11 text-sm" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-medium text-fg">{s.name}</span>
              <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset", ui.cls)}>
                <ui.icon className="size-3" /> {ui.label}
              </span>
            </div>
            <div className="mt-0.5 break-words text-sm text-fg-muted">{[s.phone, s.email, place].filter(Boolean).join(" · ") || "Profile not filled yet"}</div>
            <div className="mt-2 text-[15px] text-fg">
              Wants <b className="font-semibold">{r.course.title}</b>
              <span className="text-sm text-fg-muted">
                {" "}
                · {fmtDate(r.requestedAt)}, {fmtTime(r.requestedAt)}
              </span>
            </div>
            {r.note && <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-sm text-fg">“{r.note}”</p>}
            {r.decidedAt && (
              <p className="mt-2 text-xs text-fg-muted">
                {ui.label}
                {r.decidedBy ? ` by ${r.decidedBy}` : ""} on {fmtDate(r.decidedAt)}
                {r.status === "approved" && r.batchName ? ` · in ${r.batchName}` : ""}
                {r.reply ? ` · “${r.reply}”` : ""}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 lg:justify-end">
          {wa && (
            <>
              <a href={`tel:+${wa}`} aria-label={`Call ${s.name}`} className={cn(adminBtnSecondary, "px-3")}>
                <Phone className="size-4" /> Call
              </a>
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${s.name}`} className={cn(adminBtnSecondary, "px-3")}>
                <MessageCircle className="size-4" /> WhatsApp
              </a>
            </>
          )}
          {canDecide && r.status === "pending" && (
            <button onClick={() => onDecide("rejected")} className={adminBtnSecondary}>
              <X className="size-4" /> Reject
            </button>
          )}
          {canDecide && r.status === "approved" && (
            <button onClick={() => onDecide("revoked")} className={adminBtnSecondary}>
              <Ban className="size-4" /> Remove access
            </button>
          )}
          {canDecide && r.status !== "approved" && (
            <button onClick={() => onDecide("approved")} className={adminBtn}>
              {r.status === "pending" ? <Check className="size-4" /> : <RotateCcw className="size-4" />} Approve
            </button>
          )}
        </div>
      </div>
    </motion.li>
  );
}

function DecideModal({ row, to, batches, onClose }: { row: CourseRequestRow; to: Decision; batches: BatchChoice[]; onClose: () => void }) {
  const act = useAdminAction();
  const [reply, setReply] = useState("");
  const [batchId, setBatchId] = useState(0);
  const name = row.student.name;
  const choices = to === "approved" && row.course.kind === "program" ? batches.filter((b) => b.programTitle === row.course.title && b.status !== "completed") : [];
  const words = {
    approved: { title: `Open ${row.course.title} for ${name}?`, save: "Approve", ok: `${row.course.title} is open for ${name}` },
    rejected: { title: `Reject ${name}’s request?`, save: "Reject", ok: "Request rejected" },
    revoked: { title: `Remove ${name}’s access?`, save: "Remove access", ok: `${row.course.title} is locked for ${name}` },
  }[to];

  return (
    <Modal
      open
      onClose={onClose}
      title={words.title}
      footer={<FormFooter onCancel={onClose} pending={act.pending} saveLabel={words.save} onSave={() => act.run(() => decideCourseRequest(row.id, { status: to, reply, batchId: batchId || null }), words.ok, onClose)} />}
    >
      <div className="space-y-4">
        <p className="text-sm text-fg-muted">
          {to === "approved" && "All its lessons open for this student at once. You can remove the access later."}
          {to === "rejected" && "The course stays locked. The student sees your message and can ask again."}
          {to === "revoked" && "The course locks again for this student, and an active seat in one of its batches is cancelled. Their progress is kept."}
        </p>
        {choices.length > 0 && (
          <Select
            label="Batch"
            hint="only needed for live Zoom classes"
            value={batchId}
            onChange={setBatchId}
            options={[{ value: 0, label: "No batch, lessons only" }, ...choices.map((b) => ({ value: b.id, label: `${b.name} (${Math.max(0, b.seats - b.seatsTaken)} seats left)` }))]}
          />
        )}
        {to === "rejected" && <TextArea label="Message to the student" hint="optional" value={reply} onChange={setReply} maxLength={500} />}
      </div>
      <FormError error={act.error} />
    </Modal>
  );
}
