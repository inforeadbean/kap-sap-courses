"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, Eye, FileText, Loader2, Pencil, PlayCircle, Trash2, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelLessonUpload, deleteLesson, finishLessonUpload, startLessonUpload, updateLessonDetails } from "@/lib/actions/lessons";
import type { Course, Lesson, ProgramModule } from "@/lib/types";
import { cn, secondsLabel } from "@/lib/utils";
import { ConfirmDelete, Field, FormError, Modal, NumberInput, Select, TextInput } from "./crud";
import { Page, fadeUp } from "./ui";

/**
 * Admin → Course content. Pick a course, then add lessons to its parts by uploading the video (an MP4, such as
 * the Sunday Zoom recording), edit a lesson (title, week, part, free preview, a new video) or delete it.
 * The video goes to Laravel in 8 MB pieces through app/admin/upload/[id]/route.ts, so a 13 GB file works with
 * the server's default limits; a dropped piece is retried and the upload carries on where it stopped.
 */

type Upload = { label: string; moduleId: number; lessonId?: number; sent: number; size: number; startedAt: number; at: number };
type Draft = { moduleId: number; lessonId?: number; file: File | null; title: string; week: number; isPreview: boolean };

class Fatal extends Error {}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const mb = (n: number) => (n >= 1_073_741_824 ? `${(n / 1_073_741_824).toFixed(2)} GB` : `${(n / 1_048_576).toFixed(n > 100 * 1_048_576 ? 0 : 1)} MB`);

/** "13.10 GB, making it smaller…" or "1.30 GB (was 13.10 GB)" for a video uploaded here. */
function sizeLabel(l: Lesson) {
  if (!l.videoBytes) return "";
  if (l.shrink === "pending" || l.shrink === "running") return ` · ${mb(l.videoBytes)}, making it smaller…`;
  return ` · ${mb(l.videoBytes)}${l.shrink === "done" && l.uploadedBytes ? ` (was ${mb(l.uploadedBytes)})` : ""}`;
}

/** Length of a local video file in whole seconds (0 = the browser could not read it). */
function videoLength(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    const done = (n: number) => {
      URL.revokeObjectURL(url);
      resolve(n);
    };
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? Math.ceil(v.duration) : 0);
    v.onerror = () => done(0);
    v.src = url;
  });
}

async function sendPieces(file: File, uploadId: string, chunkSize: number, onSent: (n: number) => void, signal: AbortSignal) {
  let offset = 0;
  while (offset < file.size) {
    for (let tries = 1; ; tries++) {
      try {
        const res = await fetch(`/admin/upload/${uploadId}?offset=${offset}`, {
          method: "PUT",
          body: file.slice(offset, offset + chunkSize),
          headers: { "Content-Type": "application/octet-stream" },
          signal,
        });
        const json = (await res.json().catch(() => ({}))) as { data?: { received: number }; received?: number; message?: string };
        if (res.ok && json.data) offset = json.data.received;
        else if (res.status === 409 && typeof json.received === "number") offset = json.received;
        else if (res.status >= 400 && res.status < 500) throw new Fatal(json.message ?? `Upload failed (${res.status}).`);
        else throw new Error(json.message ?? `Upload failed (${res.status}).`);
        break;
      } catch (e) {
        if (signal.aborted || e instanceof Fatal || tries >= 6) throw e;
        await sleep(1500 * tries); // a network hiccup: wait and send the same piece again
      }
    }
    onSent(offset);
  }
}

export function CoursesView({ courses }: { courses: Course[] }) {
  const router = useRouter();
  const [slug, setSlug] = useState(courses[0]?.slug ?? "");
  const [bySlug, setBySlug] = useState<Record<string, ProgramModule[]>>(() => Object.fromEntries(courses.map((c) => [c.slug, c.modules])));
  const course = courses.find((c) => c.slug === slug) ?? courses[0];
  const modules = (course && bySlug[course.slug]) ?? [];
  const [open, setOpen] = useState<number | null>(modules[0]?.id ?? null);
  const [upload, setUpload] = useState<Upload | null>(null);
  const abort = useRef<AbortController | null>(null);
  const uploadId = useRef<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Lesson | null>(null);
  const [pending, start] = useTransition();
  const weeks = Math.max(1, ...modules.map((m) => m.weekTo ?? 1));
  const isProgram = course?.kind === "program";

  const totalLessons = modules.reduce((n, m) => n + m.lessons.length, 0);
  const totalSec = modules.reduce((n, m) => n + m.lessons.reduce((a, l) => a + l.durationSec, 0), 0);

  // Closing the tab mid-upload loses the upload: ask first.
  useEffect(() => {
    if (!upload) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [upload]);

  const setModules = (ms: ProgramModule[]) => {
    setBySlug((b) => ({ ...b, [course.slug]: ms }));
    router.refresh();
  };

  const newLesson = (m: ProgramModule) => {
    setFormError(null);
    setDraft({ moduleId: m.id, file: null, title: "", week: m.weekFrom ?? 1, isPreview: false });
  };
  const editLesson = (l: Lesson) => {
    setFormError(null);
    setDraft({ moduleId: l.moduleId, lessonId: l.id, file: null, title: l.title, week: l.week ?? modules.find((m) => m.id === l.moduleId)?.weekFrom ?? 1, isPreview: l.isPreview });
  };

  const runUpload = async (d: Draft, file: File) => {
    const durationSec = await videoLength(file);
    if (!durationSec) return setFormError("This video can't be read here. Upload an MP4 file (Zoom recordings are MP4).");
    const begun = await startLessonUpload({
      ...(d.lessonId ? { lessonId: d.lessonId } : { moduleId: d.moduleId, title: d.title.trim(), week: isProgram ? d.week : null, isPreview: d.isPreview }),
      fileName: file.name,
      size: file.size,
      durationSec,
    });
    if (!begun.ok) return setFormError(begun.error);

    setDraft(null);
    setOpen(d.moduleId);
    const ctrl = new AbortController();
    abort.current = ctrl;
    uploadId.current = begun.data.uploadId;
    const label = d.lessonId ? `New video for “${d.title}”` : d.title.trim();
    setUpload({ label, moduleId: d.moduleId, lessonId: d.lessonId, sent: 0, size: file.size, startedAt: Date.now(), at: Date.now() });
    try {
      await sendPieces(file, begun.data.uploadId, begun.data.chunkSize, (sent) => setUpload((u) => (u ? { ...u, sent, at: Date.now() } : u)), ctrl.signal);
      const done = await finishLessonUpload(begun.data.uploadId);
      if (!done.ok) throw new Fatal(done.error);
      setModules(done.data);
      toast.success(d.lessonId ? "Video replaced" : "Lesson added", { description: "Students can watch it now (when its week has opened). The server makes the file smaller in the background." });
    } catch (e) {
      if (!ctrl.signal.aborted) {
        toast.error(e instanceof Error ? e.message : "Upload failed.", { description: "Nothing was changed for students. Try again." });
        await cancelLessonUpload(begun.data.uploadId);
      }
    } finally {
      setUpload(null);
      abort.current = null;
      uploadId.current = null;
    }
  };

  const save = () => {
    if (!draft) return;
    const d = draft;
    if (d.title.trim().length < 3) return setFormError("Give the lesson a title (3+ letters).");
    if (isProgram && (!Number.isInteger(d.week) || d.week < 1 || d.week > weeks)) return setFormError(`The week must be between 1 and ${weeks}.`);
    if (!d.lessonId && !d.file) return setFormError("Choose the video file.");
    setFormError(null);
    start(async () => {
      if (d.lessonId) {
        const r = await updateLessonDetails(d.lessonId, { title: d.title.trim(), week: isProgram ? d.week : null, isPreview: d.isPreview, moduleId: d.moduleId });
        if (!r.ok) return setFormError(r.error);
        setModules(r.data);
        if (!d.file) {
          setDraft(null);
          return void toast.success("Lesson saved");
        }
      }
      await runUpload(d, d.file!);
    });
  };

  const cancelUpload = async () => {
    abort.current?.abort();
    if (uploadId.current) await cancelLessonUpload(uploadId.current);
    toast("Upload cancelled", { description: "Nothing was changed for students." });
  };

  const remove = () => {
    if (!removing) return;
    start(async () => {
      const r = await deleteLesson(removing.id);
      if (!r.ok) return void toast.error(r.error);
      setModules(r.data);
      setRemoving(null);
      toast.success("Lesson deleted");
    });
  };

  if (!course) return null;
  const pct = upload ? Math.min(100, (upload.sent / upload.size) * 100) : 0;
  const speed = upload && upload.sent > 0 ? upload.sent / Math.max(1, (upload.at - upload.startedAt) / 1000) : 0;
  const left = upload && speed > 0 ? Math.round((upload.size - upload.sent) / speed) : 0;

  return (
    <Page>
      <motion.div variants={fadeUp} className="border-t border-line pt-8">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-fg">Course content</h2>
        <p className="mt-1 text-sm text-fg-muted">
          {course.title} · {modules.length} parts · {totalLessons} lessons · {secondsLabel(totalSec)} of video
        </p>
      </motion.div>

      {courses.length > 1 && (
        <motion.div variants={fadeUp} role="group" aria-label="Course" className="flex flex-wrap gap-2">
          {courses.map((c) => (
            <button
              key={c.slug}
              onClick={() => {
                setSlug(c.slug);
                setOpen(bySlug[c.slug]?.[0]?.id ?? null);
              }}
              aria-pressed={c.slug === course.slug}
              disabled={!!upload}
              className={cn("min-h-10 rounded-lg border px-4 text-sm font-medium transition-colors disabled:opacity-50", c.slug === course.slug ? "border-bean-600 bg-bean-600 text-white" : "border-line text-fg hover:bg-surface-2")}
            >
              {c.title}
            </button>
          ))}
        </motion.div>
      )}

      <motion.p variants={fadeUp} className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-fg-muted">
        Upload each class as an MP4 file, up to 20 GB (the Zoom recording works, no zip needed). After the upload the server makes the video smaller by itself and removes the big file. {isProgram ? "A lesson opens for a batch in its week; a free preview is open to everyone." : "Lessons of a self-paced course are open as soon as they are added."} Keep this tab open while a video uploads.
      </motion.p>

      {upload && (
        <motion.div variants={fadeUp} role="status" className="flex items-center gap-4 rounded-xl border border-line bg-surface p-4">
          <UploadCloud className="size-6 shrink-0 animate-pulse text-bean-600" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-fg">Uploading: {upload.label}</div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
              <motion.div animate={{ width: `${pct}%` }} className="h-full rounded-full bg-bean-600" />
            </div>
            <div className="mt-1.5 text-xs tabular-nums text-fg-muted">
              {mb(upload.sent)} of {mb(upload.size)} · {Math.floor(pct)}%{left > 0 && ` · about ${left > 90 ? `${Math.round(left / 60)} min` : `${left} s`} left`}
              {pct >= 100 && " · saving…"}
            </div>
          </div>
          <Button variant="outline" onClick={cancelUpload} disabled={pct >= 100}>
            <X /> Cancel
          </Button>
        </motion.div>
      )}

      <div className="space-y-3">
        {modules.map((m, mi) => {
          const isOpen = open === m.id;
          return (
            <motion.section key={m.id} variants={fadeUp} className="overflow-hidden rounded-xl border border-line bg-surface">
              <div className="flex items-center gap-4 p-5">
                <button onClick={() => setOpen(isOpen ? null : m.id)} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-sm font-semibold text-fg-muted">{mi + 1}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-display text-base font-semibold text-fg">{m.title}</span>
                    <span className="block truncate text-xs text-fg-muted">
                      {isProgram && m.weekFrom ? (m.weekFrom === m.weekTo ? `Week ${m.weekFrom} · ` : `Weeks ${m.weekFrom}–${m.weekTo} · `) : ""}
                      {m.lessons.length} {m.lessons.length === 1 ? "lesson" : "lessons"}
                    </span>
                  </span>
                  <ChevronDown className={cn("ml-auto size-5 shrink-0 text-fg-muted transition-transform", isOpen && "rotate-180")} />
                </button>
                <button onClick={() => newLesson(m)} disabled={!!upload} className="hidden items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-sm font-medium text-fg hover:bg-surface-2 disabled:opacity-50 sm:inline-flex">
                  <UploadCloud className="size-4 text-fg-muted" /> Add lesson
                </button>
              </div>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.35 }} className="overflow-hidden border-t border-line">
                    {m.lessons.length === 0 && <p className="px-5 py-4 text-sm text-fg-muted">No lessons yet. Students see “Lessons coming soon”.</p>}
                    <ul className="divide-y divide-line">
                      {m.lessons.map((l, li) => (
                        <LessonRow key={l.id} l={l} n={li + 1} showWeek={isProgram} busy={!!upload || pending} onEdit={() => editLesson(l)} onDelete={() => setRemoving(l)} />
                      ))}
                    </ul>
                    <button onClick={() => newLesson(m)} disabled={!!upload} className="flex w-full items-center justify-center gap-2 border-t border-dashed border-line-strong py-4 text-sm font-medium text-bean-600 transition-colors hover:bg-bean-50/50 disabled:opacity-50">
                      <UploadCloud className="size-4" /> Add a lesson to {m.title}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          );
        })}
      </div>

      <Modal
        open={!!draft}
        onClose={() => !pending && setDraft(null)}
        title={draft?.lessonId ? "Edit lesson" : "Add a lesson"}
        sub={draft?.lessonId ? "Change the details, or choose a new video to replace the old one." : "Choose the class video, then give it a title."}
        footer={
          <>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={save} disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              {draft?.lessonId ? (draft.file ? "Save and upload" : "Save") : "Upload"}
            </Button>
          </>
        }
      >
        {draft && (
          <div className="space-y-4">
            <Field label={draft.lessonId ? "New video" : "Video"} hint={draft.lessonId ? "optional" : "MP4"}>
              <input
                type="file"
                accept="video/mp4,video/quicktime,.mp4,.m4v,.mov"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setDraft((d) => (d ? { ...d, file: f, title: d.title || (f ? f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() : "") } : d));
                }}
                className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-sm file:font-medium"
              />
              {draft.file && <span className="mt-1 block text-xs font-normal text-fg-muted">{mb(draft.file.size)}</span>}
              {draft.lessonId && draft.file && <span className="mt-1 block text-xs font-normal text-amber-700">Students who watched this lesson start it again.</span>}
            </Field>
            <TextInput label="Title" value={draft.title} onChange={(title) => setDraft((d) => (d ? { ...d, title } : d))} maxLength={160} placeholder="Class 2: Hospital kitchens" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Part" value={draft.moduleId} onChange={(moduleId) => setDraft((d) => (d ? { ...d, moduleId, week: d.lessonId ? d.week : (modules.find((x) => x.id === moduleId)?.weekFrom ?? d.week) } : d))} options={modules.map((x) => ({ value: x.id, label: x.title }))} />
              {isProgram && <NumberInput label="Week" hint={`1 to ${weeks}`} value={draft.week} onChange={(week) => setDraft((d) => (d ? { ...d, week } : d))} min={1} max={weeks} />}
            </div>
            <label className="flex min-h-11 items-center gap-3 text-sm text-fg">
              <input type="checkbox" checked={draft.isPreview} onChange={(e) => setDraft((d) => (d ? { ...d, isPreview: e.target.checked } : d))} className="size-5 accent-bean-600" />
              Free preview <span className="text-fg-muted">(open to everyone, before their week)</span>
            </label>
            <FormError error={formError} />
          </div>
        )}
      </Modal>

      <ConfirmDelete
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        pending={pending}
        title="Delete this lesson?"
        body={
          <>
            <span className="font-medium text-fg">{removing?.title}</span> and its video are removed, with every student’s progress on it. This can’t be undone.
          </>
        }
      />
    </Page>
  );
}

function LessonRow({ l, n, showWeek, busy, onEdit, onDelete }: { l: Lesson; n: number; showWeek: boolean; busy: boolean; onEdit: () => void; onDelete: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line text-fg-muted">{l.type === "pdf" ? <FileText className="size-4" /> : <PlayCircle className="size-4" />}</span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-fg">
          {n}. {l.title}
        </div>
        <div className="text-xs text-fg-muted">
          {showWeek && l.week ? `Week ${l.week} · ` : ""}
          {l.type === "pdf" ? "PDF" : l.durationSec > 0 ? secondsLabel(l.durationSec) : "No video yet"}
          {sizeLabel(l)}
        </div>
      </div>
      {l.isPreview && (
        <span className="inline-flex items-center gap-1 rounded-lg bg-gold-400/25 px-2 py-0.5 text-[10px] font-medium text-amber-800">
          <Eye className="size-3" /> Free preview
        </span>
      )}
      <div className="flex items-center gap-1">
        <button onClick={onEdit} disabled={busy} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-fg hover:bg-surface-2 disabled:opacity-50">
          <Pencil className="size-4 text-fg-muted" /> Edit
        </button>
        <button onClick={onDelete} disabled={busy} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-bean-700 hover:bg-bean-50 disabled:opacity-50">
          <Trash2 className="size-4" /> Delete
        </button>
      </div>
    </li>
  );
}
