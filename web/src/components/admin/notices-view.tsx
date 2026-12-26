"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { BellOff, Megaphone, Pin } from "lucide-react";
import { deleteNotice, sendNotice } from "@/lib/actions/admin-crud";
import type { AdminNotice } from "@/lib/types";
import { fmtDate, fmtTime } from "@/lib/utils";
import { AddButton, ConfirmDelete, FormError, FormFooter, Modal, RowActions, Select, TextArea, TextInput, useAdminAction } from "./crud";
import { Empty, MoreRows, Page, PageHeader, fadeUp } from "./ui";

type BatchChoice = { id: number; name: string };
const STEP = 25;

/** Admin → Notifications: write to every student or one batch. Approvals, answers and classes send their own. */
export function NoticesAdmin({ items, pushReady, canSend, batches }: { items: AdminNotice[]; pushReady: boolean; canSend: boolean; batches: BatchChoice[] }) {
  const [writing, setWriting] = useState(false);
  const [removing, setRemoving] = useState<AdminNotice | null>(null);
  const [limit, setLimit] = useState(STEP);
  const { pending, run } = useAdminAction();
  return (
    <Page>
      <PageHeader
        title="Notifications"
        sub="Write to your students. Approved requests, answers, new lessons and live classes send a notification on their own."
        actions={canSend ? <AddButton onClick={() => setWriting(true)}>New notification</AddButton> : undefined}
      />
      {!pushReady && (
        <motion.p variants={fadeUp} className="flex items-start gap-2.5 rounded-xl border border-line bg-surface p-4 text-sm text-fg">
          <BellOff className="mt-0.5 size-4 shrink-0 text-fg-muted" />
          Phone push is not set up yet. Students see notifications under the bell on the website and in the app.
        </motion.p>
      )}
      <motion.ul variants={fadeUp} className="space-y-3">
        {items.slice(0, limit).map((a) => (
          <li key={a.id} className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-start sm:p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 text-fg">{a.pinned ? <Pin className="size-4" /> : <Megaphone className="size-4" />}</span>
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-medium text-fg">{a.title}</h2>
              <p className="mt-1 whitespace-pre-line break-words text-sm text-fg-muted">{a.body}</p>
              <p className="mt-2 text-xs text-fg-muted">
                To {a.batchName ?? "every student"} · {fmtDate(a.createdAt)}, {fmtTime(a.createdAt)}
                {a.pinned ? " · Kept on top" : ""}
              </p>
            </div>
            {canSend && <RowActions onDelete={() => setRemoving(a)} />}
          </li>
        ))}
      </motion.ul>
      {items.length === 0 && (
        <motion.div variants={fadeUp} className="rounded-xl border border-line bg-surface p-5">
          <Empty>You have not written a notification yet.</Empty>
        </motion.div>
      )}
      <MoreRows shown={limit} total={items.length} step={STEP} onChange={setLimit} />
      {writing && <WriteModal batches={batches} pushReady={pushReady} onClose={() => setWriting(false)} />}
      <ConfirmDelete
        open={!!removing}
        onClose={() => setRemoving(null)}
        pending={pending}
        title="Delete this notification?"
        body="Students will not see it under the bell any more. A phone that already showed it keeps it until it is swiped away."
        onConfirm={() => removing && run(() => deleteNotice(removing.id), "Notification deleted", () => setRemoving(null))}
      />
    </Page>
  );
}

function WriteModal({ batches, pushReady, onClose }: { batches: BatchChoice[]; pushReady: boolean; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [batchId, setBatchId] = useState(0);
  const [pinned, setPinned] = useState(false);
  const { pending, error, run } = useAdminAction();
  return (
    <Modal
      open
      onClose={onClose}
      title="New notification"
      sub={pushReady ? "It goes to the students' phones straight away and stays under the bell." : "It shows under the bell on the website and in the app."}
      footer={<FormFooter onCancel={onClose} pending={pending} saveLabel="Send" onSave={() => run(() => sendNotice({ title, body, batchId: batchId || null, pinned }), "Notification sent", onClose)} />}
    >
      <div className="grid gap-4">
        <Select label="Send to" value={batchId} onChange={setBatchId} options={[{ value: 0, label: "Every student" }, ...batches.map((b) => ({ value: b.id, label: b.name }))]} />
        <TextInput label="Title" value={title} onChange={setTitle} maxLength={120} placeholder="Sunday class starts at 11 am" />
        <TextArea label="Message" value={body} onChange={setBody} rows={5} maxLength={2000} />
        <label className="flex items-center gap-3 text-sm text-fg">
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="size-5 accent-bean-600" />
          Keep it on top of the list
        </label>
      </div>
      <FormError error={error} />
    </Modal>
  );
}
