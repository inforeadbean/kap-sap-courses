"use client";

import Link from "next/link";
import { Bar, PlayBadge } from "./ui";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, FileText, Layers, Loader2, Lock, Maximize, Minimize, Pause, Play, RotateCcw, SkipBack, Trophy, Volume1, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { useFmt, useT } from "@/components/i18n";
import type { Course, Lesson } from "@/lib/types";
import { readMaxWatched, readProgress, saveProgress, useProgressVersion, withLocalProgress } from "@/lib/lesson-progress";
import { cn } from "@/lib/utils";
import { LessonTabs } from "./lesson-tabs";
import type { LessonQuestion } from "@/lib/api/data-learning";

/*
 * Easy-to-use lesson player for older / non-tech students:
 * one big "Play lesson" button, plain words, large labelled controls, progress that saves itself.
 *
 * No skipping ahead: until a lesson is finished, the student can only move within what they have
 * already watched (going back is fine). The bar shows a "You stopped here" line and shades the
 * watched part. The same rule is checked on `seeking`, so native fullscreen controls (iOS) can't
 * jump ahead either. The backend must enforce it too (progress heartbeats can't jump forward).
 */

const EASE = [0.16, 1, 0.3, 1] as const;
const NEXT_COUNTDOWN = 8;
const SEEK_SLACK = 1.5; // seconds of tolerance for timer jitter
const DONE_AT = 0.9; // fraction watched that counts as finished

type Props = { course: Course; lesson: Lesson; prev: Lesson | null; next: Lesson | null; questions?: LessonQuestion[] };

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const bigBtn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bean-600 focus-visible:ring-offset-2";
const HIDE_AFTER = 2600; // ms without mouse movement before the controls fade while playing

export function LessonPlayer({ course, lesson, prev, next, questions = [] }: Props) {
  const { t } = useT();
  const { fmtDate } = useFmt();
  const P = t.player;
  const router = useRouter();
  const reduce = useReducedMotion();
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const lastSave = useRef(0);
  const maxRef = useRef(0); // furthest point reached by normal playback
  const lastWarn = useRef(0);

  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [resumeAt, setResumeAt] = useState<number | null>(null);
  const [stoppedAt, setStoppedAt] = useState<number | null>(null); // the "You stopped here" line
  const [time, setTime] = useState(0);
  const [maxWatched, setMaxWatched] = useState(0);
  const [duration, setDuration] = useState(lesson.durationSec);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  const [volume, setVolume] = useState(1);
  const [uiAwake, setUiAwake] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [hover, setHover] = useState<number | null>(null); // seconds under the mouse on the bar
  const [flash, setFlash] = useState<{ k: number; icon: "play" | "pause" | "back" } | null>(null);
  const hideTimer = useRef<number | undefined>(undefined);
  const hydrated = useProgressVersion() > 0;

  const all = course.modules.flatMap((m) => m.lessons).map((l) => withLocalProgress(l, hydrated));
  const position = all.findIndex((l) => l.id === lesson.id) + 1;
  const doneCount = all.filter((l) => l.completed).length;
  const current = all.find((l) => l.id === lesson.id) ?? lesson;
  const nextOpen = next && !next.locked ? next : null;
  // A finished lesson can be watched freely; otherwise skipping ahead is blocked.
  const free = current.completed;

  const units = P.units;
  const lengthLabel = (sec: number) => {
    if (sec < 60) return `${sec} ${units.sec}`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h) return `${h} ${units.hr} ${m} ${units.min}`;
    return s ? `${m} ${units.min} ${s} ${units.sec}` : `${m} ${units.min}`;
  };

  // Where to resume + how far they're allowed to go. Also covers metadata that loaded before React attached.
  const onMeta = () => {
    const v = video.current;
    if (!v || !Number.isFinite(v.duration)) return;
    setDuration(v.duration);
    const saved = readProgress(lesson.id);
    const from = saved && !saved.done ? saved.t : !lesson.completed ? lesson.watchedSec : 0;
    const max = Math.min(v.duration, Math.max(readMaxWatched(lesson.id), lesson.watchedSec, from));
    maxRef.current = max;
    setMaxWatched(max);
    setResumeAt(from > 3 && from < v.duration - 5 ? from : null);
    setStoppedAt(from > 3 && from < v.duration - 1 ? from : null);
  };
  useEffect(() => {
    if ((video.current?.readyState ?? 0) >= 1) onMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  // Auto-play the next lesson after a visible countdown, which the student can stop.
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      if (nextOpen) router.push(`/student/learn/${nextOpen.id}`);
      return;
    }
    const tm = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(tm);
  }, [countdown, nextOpen, router]);

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  /** Show the controls, then let them fade after a quiet moment (only while playing). */
  const wake = () => {
    setUiAwake(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setUiAwake(false), HIDE_AFTER);
  };
  const showUi = !playing || uiAwake || scrubbing || hover !== null;
  const pulse = (icon: "play" | "pause" | "back") => !reduce && setFlash({ k: Date.now(), icon });

  const warnNoSkip = () => {
    if (Date.now() - lastWarn.current < 2500) return;
    lastWarn.current = Date.now();
    toast(P.noSkip);
  };

  /** Single gate for every position change. */
  const seekTo = (target: number) => {
    const v = video.current;
    if (!v) return;
    const limit = free ? v.duration : maxRef.current;
    if (target > limit + SEEK_SLACK) {
      warnNoSkip();
      target = limit;
    }
    v.currentTime = Math.max(0, target);
    setTime(v.currentTime);
  };

  /** Jump from a note: goes through the same no-skip gate, then plays. */
  const jumpTo = (target: number) => {
    const v = video.current;
    if (!v) return;
    setStarted(true);
    setEnded(false);
    seekTo(target);
    void v.play();
    frame.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const start = (fromStart = false) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = !fromStart && resumeAt ? resumeAt : 0;
    setStarted(true);
    setEnded(false);
    void v.play();
    // The start button goes away, so hand keyboard focus to the player (Space, arrows, M, F keep working).
    frame.current?.focus({ preventScroll: true });
  };

  const togglePlay = (mark = false) => {
    const v = video.current;
    if (!v) return;
    if (mark) pulse(v.paused ? "play" : "pause");
    if (v.paused) void v.play();
    else v.pause();
  };

  const back10 = () => {
    seekTo((video.current?.currentTime ?? time) - 10);
    pulse("back");
    wake();
  };

  const toggleMute = () => {
    const v = video.current;
    if (!v) return;
    if (v.muted || v.volume === 0) {
      v.muted = false;
      if (v.volume === 0) v.volume = 0.6;
    } else v.muted = true;
  };

  const changeVolume = (x: number) => {
    const v = video.current;
    if (!v) return;
    v.volume = x;
    v.muted = x === 0;
  };

  /** Mouse: a click plays or pauses. Touch: a tap shows or hides the controls (the big middle buttons do the rest). */
  const onSurface = (e: React.PointerEvent) => {
    if (!started || ended) return;
    frame.current?.focus({ preventScroll: true });
    if (e.pointerType === "mouse") {
      if (e.button !== 0) return;
      togglePlay(true);
      wake();
    } else if (showUi && playing) setUiAwake(false);
    else wake();
  };

  /** Keys while the player has focus: Space/K play-pause, Left/J 10 s back, Right/L 10 s ahead (inside what was watched), M sound, F full screen. */
  const onKeys = (e: React.KeyboardEvent) => {
    if (!started || ended) return;
    const el = e.target as HTMLElement;
    if (el.tagName === "INPUT") return;
    const k = e.key.toLowerCase();
    if ((k === " " || k === "enter") && el.tagName === "BUTTON") return;
    if (k === " " || k === "k") togglePlay(true);
    else if (k === "arrowleft" || k === "j") back10();
    else if (k === "arrowright" || k === "l") seekTo((video.current?.currentTime ?? time) + 10);
    else if (k === "m") toggleMute();
    else if (k === "f") fullscreen();
    else return;
    e.preventDefault();
    wake();
  };

  const onTime = () => {
    const v = video.current;
    if (!v) return;
    setTime(v.currentTime);
    // Only normal playback moves the "watched up to" point forward (small steps, never a jump).
    if (v.currentTime > maxRef.current && v.currentTime - maxRef.current < 3) {
      maxRef.current = v.currentTime;
      setMaxWatched(v.currentTime);
    }
    if (Math.abs(v.currentTime - lastSave.current) < 5) return;
    lastSave.current = v.currentTime;
    saveProgress(lesson.id, v.currentTime, maxRef.current / v.duration >= DONE_AT, maxRef.current);
  };

  /** Safety net: catches seeks from native fullscreen controls, keyboard, media keys. */
  const onSeeking = () => {
    const v = video.current;
    if (!v || free) return;
    if (v.currentTime > maxRef.current + SEEK_SLACK) {
      v.currentTime = maxRef.current;
      warnNoSkip();
    }
  };

  const onEnded = () => {
    const v = video.current;
    // Reaching the end is only "finished" if they actually watched to here.
    if (v && !free && maxRef.current < v.duration * DONE_AT) return;
    saveProgress(lesson.id, v?.duration ?? lesson.durationSec, true, v?.duration);
    setEnded(true);
    setPlaying(false);
    if (nextOpen && !reduce) setCountdown(NEXT_COUNTDOWN);
  };

  const fullscreen = () => {
    const f = frame.current;
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (f?.requestFullscreen) return void f.requestFullscreen().catch(() => v?.webkitEnterFullscreen?.());
    v?.webkitEnterFullscreen?.(); // iPhone: native fullscreen; onSeeking still blocks skipping
  };

  const pct = (s: number) => (duration ? Math.min(100, (s / duration) * 100) : 0);
  const fromPointer = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * duration;
  };
  const canMark = free || maxWatched / (duration || 1) >= DONE_AT;
  const watchedPct = lesson.durationSec ? Math.min(100, Math.round((maxWatched / lesson.durationSec) * 100)) : 0;
  const part = course.modules.find((m) => m.id === lesson.moduleId)?.title;

  const markDone = () => {
    if (!canMark) return void toast(P.markDoneHint);
    saveProgress(lesson.id, lesson.durationSec, true, lesson.durationSec);
    toast.success(P.marked);
  };

  return (
    <div className="space-y-6 text-base">
      <Link href={`/student/learn?course=${course.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl pr-3 font-medium text-fg-muted transition-colors hover:text-fg">
        <ArrowLeft className="size-5" /> {P.back}
      </Link>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {/* Player: the video fills the frame; minimal controls float over it and fade away while it plays */}
          <div
            ref={frame}
            tabIndex={-1}
            onKeyDown={onKeys}
            onPointerMove={(e) => e.pointerType === "mouse" && started && wake()}
            onMouseLeave={() => playing && !scrubbing && setUiAwake(false)}
            className={cn("group/player relative isolate overflow-hidden bg-black outline-none", full ? "flex h-full w-full items-center" : "rounded-2xl shadow-[0_24px_48px_-24px_rgb(40_10_10/0.55),0_2px_8px_rgb(0_0_0/0.12)]", started && !showUi && "cursor-none")}
          >
            {lesson.locked ? (
              <Placeholder icon={<Lock className="size-6" />} title={P.notOpenTitle} body={P.notOpenBody} />
            ) : lesson.type === "pdf" ? (
              <Placeholder icon={<FileText className="size-6" />} title={P.pdfTitle} body={P.pdfBody}>
                <button onClick={() => toast(P.downloadSoon)} className={cn(bigBtn, "mt-5 bg-white text-ink-950 hover:bg-white/90")}>
                  {P.download}
                </button>
              </Placeholder>
            ) : !lesson.videoSrc ? (
              <Placeholder icon={<Loader2 className="size-6 animate-spin" />} title={P.preparingTitle} body={P.preparingBody} />
            ) : (
              <>
                <video
                  key={lesson.id}
                  ref={video}
                  src={lesson.videoSrc}
                  poster={lesson.posterSrc ?? undefined}
                  playsInline
                  preload="metadata"
                  controlsList="nodownload noplaybackrate"
                  disablePictureInPicture
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerUp={onSurface}
                  onDoubleClick={() => started && !ended && fullscreen()}
                  onLoadedMetadata={onMeta}
                  onTimeUpdate={onTime}
                  onSeeking={onSeeking}
                  onWaiting={() => setBuffering(true)}
                  onPlaying={() => setBuffering(false)}
                  onCanPlay={() => setBuffering(false)}
                  onPlay={() => {
                    setStarted(true);
                    setPlaying(true);
                    setEnded(false);
                    setCountdown(null);
                    wake();
                  }}
                  onPause={() => {
                    setPlaying(false);
                    setUiAwake(true);
                    saveProgress(lesson.id, video.current?.currentTime ?? 0, false, maxRef.current);
                  }}
                  onVolumeChange={() => {
                    const v = video.current;
                    if (!v) return;
                    setMuted(v.muted || v.volume === 0);
                    setVolume(v.volume);
                  }}
                  onEnded={onEnded}
                  className={cn("block w-full bg-black", full ? "h-full object-contain" : "aspect-video")}
                />

                {/* Waiting for the next slice of video */}
                {started && buffering && playing && (
                  <div className="pointer-events-none absolute inset-0 z-[4] grid place-items-center">
                    <Loader2 className="size-10 animate-spin text-white/90" strokeWidth={1.75} aria-label={P.loading} />
                  </div>
                )}

                {/* A quick play / pause mark in the middle when the video is clicked or a key is pressed */}
                <div className="pointer-events-none absolute inset-0 z-[6] grid place-items-center">
                  <AnimatePresence>
                    {flash && (
                      <motion.span
                        key={flash.k}
                        initial={{ opacity: 0.95, scale: 0.8 }}
                        animate={{ opacity: 0, scale: 1.25 }}
                        transition={{ duration: 0.6, ease: EASE }}
                        onAnimationComplete={() => setFlash(null)}
                        className="grid size-16 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm"
                      >
                        {flash.icon === "play" ? <Play className="size-7 translate-x-[8%] fill-current" strokeWidth={0} /> : flash.icon === "pause" ? <Pause className="size-7 fill-current" strokeWidth={0} /> : <Back10 />}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>

                {/* Full screen: the lesson name on top, like the bottom controls it fades while the video plays */}
                {full && started && (
                  <div className={cn("pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/75 to-transparent px-6 pb-16 pt-5 text-white transition-opacity duration-300", showUi ? "opacity-100" : "opacity-0")}>
                    <div className="text-sm text-white/70">{course.title} · {t.learn.lessonOf(position, all.length)}</div>
                    <div className="mt-0.5 text-lg font-semibold">{lesson.title}</div>
                  </div>
                )}

                {/* Phones and tablets: big round buttons in the middle (tap the video to show or hide them) */}
                {started && !ended && (
                  <div className={cn("pointer-events-none absolute inset-0 z-[7] hidden items-center justify-center gap-8 bg-black/25 pointer-coarse:flex", !showUi && "invisible")}>
                    <button type="button" onClick={back10} aria-label={P.back10} className="pointer-events-auto grid size-12 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm active:scale-95">
                      <Back10 />
                    </button>
                    <button type="button" onClick={() => togglePlay()} aria-label={playing ? P.pause : P.resume} className="pointer-events-auto grid size-16 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm active:scale-95">
                      {playing ? <Pause className="size-7 fill-current" strokeWidth={0} /> : <Play className="size-7 translate-x-[8%] fill-current" strokeWidth={0} />}
                    </button>
                    <span className="size-12" aria-hidden />
                  </div>
                )}

                {/* Start screen: one big play button, nothing else to learn */}
                {!started && (
                  <div className="absolute inset-0 z-10">
                    <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />
                    <button type="button" onClick={() => start()} className="group absolute inset-0 flex flex-col items-center justify-center gap-4 text-white focus-visible:outline-none">
                      <span className="relative">
                        {!reduce && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-white/20 [animation-duration:2.4s]" />}
                        <PlayBadge size="lg" className="group-focus-visible:ring-white/60" />
                      </span>
                      <span className="rounded-full bg-black/40 px-4 py-1.5 text-[15px] font-semibold backdrop-blur-sm">{resumeAt ? P.continueFrom(mmss(resumeAt)) : P.play}</span>
                    </button>
                    {resumeAt !== null && (
                      <button type="button" onClick={() => start(true)} className="absolute bottom-3 left-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-black/40 px-3.5 text-sm font-medium text-white/90 backdrop-blur-sm transition-colors hover:bg-black/60 hover:text-white sm:bottom-4 sm:left-4">
                        <RotateCcw className="size-4" /> {P.fromStart}
                      </button>
                    )}
                    <span className="pointer-events-none absolute bottom-3 right-3 rounded-md bg-black/60 px-2 py-1 text-xs font-semibold tabular-nums text-white sm:bottom-4 sm:right-4">{mmss(duration)}</span>
                  </div>
                )}

                <AnimatePresence>
                  {ended && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 grid place-items-center overflow-y-auto bg-black/80 p-4 text-center text-white backdrop-blur-sm">
                      <div className="w-full max-w-md">
                        <span className="mx-auto grid size-11 place-items-center rounded-full bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-400/30 sm:size-14">
                          <Check className="size-5 sm:size-6" strokeWidth={2.5} />
                        </span>
                        <div className="mt-2 text-lg font-semibold sm:mt-3 sm:text-2xl">{P.wellDone}</div>
                        {nextOpen && (
                          <p className="mt-1 hidden text-[15px] text-white/65 sm:block">
                            {P.nextTitle(nextOpen.title)}
                            {countdown !== null && countdown > 0 && P.startsIn(countdown)}
                          </p>
                        )}
                        <div className="mt-3 flex flex-col gap-2 sm:mt-6 sm:flex-row sm:justify-center">
                          {nextOpen && (
                            <Link href={`/student/learn/${nextOpen.id}`} className={cn(bigBtn, "relative overflow-hidden bg-white text-ink-950 hover:bg-white/90")}>
                              {P.nextLesson} <ArrowRight className="size-5" />
                              {countdown !== null && (
                                <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-black/10">
                                  <span className="block h-full bg-bean-600 transition-[width] duration-1000 ease-linear" style={{ width: `${((NEXT_COUNTDOWN - countdown) / NEXT_COUNTDOWN) * 100}%` }} />
                                </span>
                              )}
                            </Link>
                          )}
                          {countdown !== null ? (
                            <button onClick={() => setCountdown(null)} className={cn(bigBtn, "border border-white/25 text-white hover:bg-white/10")}>
                              {P.stay}
                            </button>
                          ) : (
                            <button onClick={() => start(true)} className={cn(bigBtn, "border border-white/25 text-white hover:bg-white/10")}>
                              <RotateCcw className="size-5" /> {P.again}
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Controls: a thin bar and a single row of quiet icons, each with its name on hover */}
                {started && (
                  <div className={cn("absolute inset-x-0 bottom-0 z-10 transition-opacity duration-300", showUi ? "opacity-100" : "pointer-events-none opacity-0")}>
                    <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
                    <div className="relative px-2 pb-1.5 sm:px-4 sm:pb-2.5">
                      <div
                        ref={bar}
                        role="slider"
                        tabIndex={0}
                        aria-label={P.position}
                        aria-valuemin={0}
                        aria-valuemax={Math.floor(duration)}
                        aria-valuenow={Math.floor(time)}
                        aria-valuetext={`${mmss(time)} / ${mmss(duration)}. ${P.watchedUpTo(mmss(maxWatched))}`}
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setScrubbing(true);
                          seekTo(fromPointer(e.clientX));
                        }}
                        onPointerMove={(e) => {
                          const s = fromPointer(e.clientX);
                          if (e.pointerType === "mouse") setHover(s);
                          if (scrubbing) seekTo(s);
                        }}
                        onPointerUp={() => setScrubbing(false)}
                        onPointerCancel={() => setScrubbing(false)}
                        onPointerLeave={() => setHover(null)}
                        className="group/bar relative mx-2 cursor-pointer touch-none py-2.5 focus-visible:outline-none"
                      >
                        <div className="relative h-1 rounded-full bg-white/20 transition-[height] duration-150 group-hover/bar:h-1.5 group-focus-visible/bar:h-1.5 pointer-coarse:h-1.5">
                          {/* the part they may move in (all of it once the lesson is done) */}
                          <div className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${free ? 100 : pct(maxWatched)}%` }} />
                          <div className="absolute inset-y-0 left-0 rounded-full bg-bean-500" style={{ width: `${pct(time)}%` }} />
                          {/* "You stopped here" mark: a small gold tick; its name shows while paused */}
                          {stoppedAt !== null && (
                            <div className="absolute top-1/2 h-3 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-400" style={{ left: `${pct(stoppedAt)}%` }}>
                              {!playing && hover === null && (
                                <span className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-gold-400 px-2 py-0.5 text-[11px] font-semibold text-ink-950">{P.stoppedHere}</span>
                              )}
                            </div>
                          )}
                          <div
                            className={cn("absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_4px_rgb(255_255_255/0.18)] transition-transform duration-150 group-hover/bar:scale-100 group-focus-visible/bar:scale-100 pointer-coarse:scale-100", scrubbing ? "scale-110" : "scale-0")}
                            style={{ left: `${pct(time)}%` }}
                          />
                        </div>
                        {/* time under the pointer; past the watched part it says it is not open yet */}
                        {hover !== null && (
                          <span className="pointer-events-none absolute bottom-full mb-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-black/85 px-2 py-1 text-xs font-semibold tabular-nums text-white" style={{ left: `${pct(hover)}%` }}>
                            {!free && hover > maxWatched + SEEK_SLACK ? (
                              <span className="inline-flex items-center gap-1 font-medium">
                                <Lock className="size-3" /> {P.notWatched}
                              </span>
                            ) : (
                              mmss(hover)
                            )}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 sm:gap-1">
                        <IconBtn label={playing ? P.pause : P.resume} onClick={() => togglePlay()} align="left" className="pointer-coarse:hidden">
                          {playing ? <Pause className="size-[22px] fill-current" strokeWidth={0} /> : <Play className="size-[22px] translate-x-[8%] fill-current" strokeWidth={0} />}
                        </IconBtn>
                        <IconBtn label={P.back10} onClick={back10} className="pointer-coarse:hidden">
                          <Back10 />
                        </IconBtn>
                        <div className="group/vol flex items-center">
                          <IconBtn label={muted ? P.soundOn : P.soundOff} onClick={toggleMute}>
                            {muted ? <VolumeX className="size-[22px]" strokeWidth={1.75} /> : volume < 0.5 ? <Volume1 className="size-[22px]" strokeWidth={1.75} /> : <Volume2 className="size-[22px]" strokeWidth={1.75} />}
                          </IconBtn>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={muted ? 0 : volume}
                            onChange={(e) => changeVolume(Number(e.target.value))}
                            aria-label={P.volume}
                            className="h-1 w-0 cursor-pointer opacity-0 accent-white transition-all duration-200 focus-visible:w-20 focus-visible:opacity-100 group-hover/vol:w-20 group-hover/vol:opacity-100 pointer-coarse:hidden"
                          />
                        </div>
                        <span className="ml-1.5 whitespace-nowrap text-[13px] font-medium tabular-nums text-white sm:ml-2.5 sm:text-sm">
                          {mmss(time)} <span className="text-white/55">/ {mmss(duration)}</span>
                        </span>
                        <span className="ml-auto" />
                        <IconBtn label={full ? P.exitFullscreen : P.fullscreen} onClick={fullscreen} align="right">
                          {full ? <Minimize className="size-[21px]" strokeWidth={1.75} /> : <Maximize className="size-[21px]" strokeWidth={1.75} />}
                        </IconBtn>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* About this lesson (Dec 8, same as the app): where it sits, its name, length and state, and the one
              action that matters, with the previous lesson beside it */}
          <section className="space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap gap-2">
              <span className="max-w-full truncate rounded-full bg-bean-600/10 px-3 py-1 text-[13px] font-semibold text-bean-600">{course.title}</span>
              <span className="rounded-full bg-surface-2 px-3 py-1 text-[13px] font-semibold text-fg-muted">{t.learn.lessonOf(position, all.length)}</span>
            </div>
            <h1 className="font-display text-[1.45rem] font-extrabold leading-tight tracking-[-0.02em] text-fg sm:text-[1.75rem]">{lesson.title}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted">
              <span className="inline-flex items-center gap-1.5">
                {lesson.type === "pdf" ? <FileText className="size-4" /> : <Clock className="size-4" />}
                {lesson.type === "pdf" ? P.notes : lengthLabel(lesson.durationSec)}
              </span>
              {part && (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Layers className="size-4 shrink-0" /> <span className="truncate">{part}</span>
                </span>
              )}
              {lesson.locked && <Lock className="size-4" />}
            </div>

            {lesson.type !== "pdf" && !current.completed && !lesson.locked && (
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-fg-muted">{maxWatched > 0 ? P.watchedUpTo(mmss(maxWatched)) : P.autosave}</span>
                  <span className="font-semibold tabular-nums text-fg">{watchedPct}%</span>
                </div>
                <Bar pct={watchedPct} />
              </div>
            )}

            {!lesson.locked && (
              <div className="flex gap-3">
                <button
                  onClick={markDone}
                  disabled={current.completed}
                  aria-disabled={!canMark}
                  className={cn(
                    bigBtn,
                    "flex-1",
                    current.completed ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-700/15" : canMark ? "bg-bean-600 text-white hover:bg-bean-700" : "border border-line-strong bg-surface-2 text-fg-muted",
                  )}
                >
                  <CheckCircle2 className="size-5" /> {current.completed ? P.done : P.markDone}
                </button>
                {prev && !prev.locked && (
                  <Link href={`/student/learn/${prev.id}`} aria-label={`${P.prevLesson}: ${prev.title}`} title={`${P.prevLesson}: ${prev.title}`} className="grid min-h-12 w-14 shrink-0 place-items-center rounded-xl border border-line-strong bg-surface text-fg transition-colors hover:bg-surface-2">
                    <SkipBack className="size-5" />
                  </Link>
                )}
              </div>
            )}
            {!current.completed && !canMark && lesson.type !== "pdf" && !lesson.locked && <p className="text-sm text-fg-muted">{P.markDoneHint}</p>}
          </section>

          {/* Up next: the next lesson as one big card (or the way back when this was the last one) */}
          {!lesson.locked &&
            (next ? (
              nextOpen ? (
                <Link href={`/student/learn/${nextOpen.id}`} className="rb-hero group relative isolate flex items-center gap-4 overflow-hidden rounded-[22px] border border-white/35 p-5 text-white shadow-[0_14px_30px_-14px_rgb(var(--accent-rgb)/0.6)] sm:p-6">
                  <UpNextBody next={next} n={position + 1} total={all.length} label={t.home.upNext} length={next.type === "pdf" ? P.notes : lengthLabel(next.durationSec)} open />
                </Link>
              ) : (
                <button onClick={() => toast(t.learn.lockedToast)} className="rb-hero relative isolate flex w-full items-center gap-4 overflow-hidden rounded-[22px] border border-white/35 p-5 text-left text-white opacity-90 sm:p-6">
                  <UpNextBody next={next} n={position + 1} total={all.length} label={t.home.upNext} length={next.type === "pdf" ? P.notes : lengthLabel(next.durationSec)} open={false} />
                </button>
              )
            ) : (
              <Link href={`/student/learn?course=${course.slug}`} className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface px-5 transition-colors hover:bg-surface-2">
                <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Trophy className="size-5" />
                </span>
                <span className="flex-1 font-semibold text-fg">{P.back}</span>
                <ArrowRight className="size-5 text-fg-muted" />
              </Link>
            ))}

          {!lesson.locked && (
            <LessonTabs
              lesson={lesson}
              partLabel={course.modules.find((m) => m.id === lesson.moduleId)?.title ?? course.title}
              lengthLabel={lesson.type === "pdf" ? P.notes : lengthLabel(lesson.durationSec)}
              questions={questions}
              time={time}
              onSeek={jumpTo}
            />
          )}
        </div>

        {/* Lesson list */}
        <aside className="min-w-0 xl:sticky xl:top-24 xl:h-fit">
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="border-b border-line p-5">
              <h2 className="text-base font-semibold text-fg">{P.listTitle}</h2>
              <div className="mt-1 flex items-center justify-between text-sm text-fg-muted">
                <span>{P.doneOf(doneCount, all.length)}</span>
                <span className="font-semibold tabular-nums text-fg">{all.length ? Math.round((doneCount / all.length) * 100) : 0}%</span>
              </div>
              <Bar pct={all.length ? (doneCount / all.length) * 100 : 0} className="mt-2" />
            </div>
            <ol className="max-h-[70vh] overflow-y-auto overscroll-contain">
              {course.modules.map((m) => (
                <li key={m.id}>
                  {course.modules.length > 1 && (
                    <div className="flex items-baseline justify-between gap-3 border-b border-line bg-surface-2/70 px-5 py-2.5 text-sm">
                      <span className="font-semibold text-fg">{m.title}</span>
                      <span className="shrink-0 text-fg-muted">{t.learn.partMeta(m.lessons.length, lengthLabel(m.lessons.reduce((a, l) => a + l.durationSec, 0)))}</span>
                    </div>
                  )}
                  <ol>
                    {m.lessons.map((raw) => {
                      const l = withLocalProgress(raw, hydrated);
                      const n = all.findIndex((x) => x.id === l.id) + 1;
                      const active = l.id === lesson.id;
                      const status = active ? P.stPlaying : l.completed ? P.stDone : l.locked ? (l.releaseAt ? t.tabs.opensOn(fmtDate(l.releaseAt)) : P.stLocked) : l.watchedSec > 0 ? P.stStarted : l.type === "pdf" ? P.stNotes : mmss(l.durationSec);
                      const body = (
                        <>
                          <span
                            className={cn(
                              "grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium",
                              active ? "bg-bean-600 text-white" : l.completed ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20" : l.locked ? "text-fg-muted" : "text-fg-muted ring-1 ring-line-strong",
                            )}
                          >
                            {l.completed && !active ? <Check className="size-3.5" strokeWidth={3} /> : l.locked ? <Lock className="size-3.5" /> : n}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={cn("block text-[15px] leading-snug text-fg", active && "font-semibold")}>{l.title}</span>
                            <span className={cn("mt-0.5 block text-sm", active ? "font-medium text-bean-700" : l.completed ? "text-emerald-700" : "text-fg-muted")}>{status}</span>
                          </span>
                        </>
                      );
                      const cls = cn("flex w-full items-center gap-3 px-5 py-3 text-left", active ? "bg-surface-2" : "hover:bg-surface-2/60", l.locked && "opacity-60");
                      return (
                        <li key={l.id} className="border-b border-line last:border-b-0">
                          {l.locked ? (
                            <button onClick={() => toast(t.learn.lockedToast)} className={cls}>
                              {body}
                            </button>
                          ) : (
                            <Link href={`/student/learn/${l.id}`} aria-current={active ? "page" : undefined} className={cls}>
                              {body}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** The inside of the red "Up next" card: kicker, next title, length, and a white round play (or lock) button. */
function UpNextBody({ next, n, total, label, length, open }: { next: Lesson; n: number; total: number; label: string; length: string; open: boolean }) {
  const { t } = useT();
  return (
    <>
      <span aria-hidden className="absolute -right-8 -top-12 -z-10 size-36 rounded-full border border-white/25 bg-white/10" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold uppercase tracking-[0.08em] text-white/85">
          {label} · {t.learn.lessonOf(n, total)}
        </span>
        <span className="font-display mt-1 block text-lg font-extrabold leading-snug sm:text-xl">{next.title}</span>
        <span className="mt-0.5 block text-sm text-white/85">{length}</span>
      </span>
      <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-bean-600 shadow-[0_6px_16px_-6px_rgb(0_0_0/0.35)] transition-transform group-hover:scale-105">
        {open ? <Play className="ml-0.5 size-6 fill-current" /> : <Lock className="size-5" />}
      </span>
    </>
  );
}

function Placeholder({ icon, title, body, children }: { icon: React.ReactNode; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="grid aspect-video w-full place-items-center bg-[radial-gradient(ellipse_at_center,#1c1c22_0%,#0b0b0f_70%)] p-6 text-center text-white">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="max-w-sm">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-white/[0.08] text-white/85 ring-1 ring-white/10">{icon}</span>
        <div className="mt-3 text-lg font-semibold sm:text-xl">{title}</div>
        <p className="mt-1 text-sm text-white/70 sm:text-base">{body}</p>
        {children}
      </motion.div>
    </div>
  );
}

/** One quiet round control; its name shows above it on hover or keyboard focus (and is read out by screen readers). */
function IconBtn({ label, onClick, children, align = "center", className }: { label: string; onClick: () => void; children: React.ReactNode; align?: "left" | "center" | "right"; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn("group/tip relative grid size-11 shrink-0 place-items-center rounded-full text-white/90 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:size-12", className)}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute bottom-full mb-1.5 whitespace-nowrap rounded-md bg-black/85 px-2 py-1 text-xs font-medium text-white opacity-0 transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100 pointer-coarse:hidden",
          align === "left" ? "left-0" : align === "right" ? "right-0" : "left-1/2 -translate-x-1/2",
        )}
      >
        {label}
      </span>
    </button>
  );
}

/** "10 seconds back": the turning arrow with a small 10 inside. */
function Back10() {
  return (
    <span className="relative grid place-items-center">
      <RotateCcw className="size-[23px]" strokeWidth={1.6} />
      <span className="absolute pt-[3px] text-[8.5px] font-bold leading-none">10</span>
    </span>
  );
}
