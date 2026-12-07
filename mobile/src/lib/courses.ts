import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

import type { Coach, Enrollment, Lesson, ProgramModule } from './types';
import { useApi } from './use-api';

/** A course the student can watch: the enrolled program, or a self-paced course (web/src/lib/types.ts Course). */
export interface Course {
  id: number;
  slug: string;
  title: string;
  tagline: string;
  kind: 'program' | 'short';
  level: string;
  coach: Coach | null;
  modules: ProgramModule[];
  description?: string | null;
  /** A path such as /photos/sector-hospitals.webp (see assetUrl) */
  cover?: string | null;
}

/** Same photos as the website (web/src/lib/course-covers.ts). */
export const PROGRAM_COVER = '/photos/sector-hospitals.webp';
export const DEFAULT_COVER = '/photos/sector-corporate.webp';

/** A course with what the student has done in it (the website's `Mine`). */
export type Mine = {
  course: Course;
  modules: ProgramModule[];
  all: Lesson[];
  done: number;
  totalSec: number;
  pct: number;
  /** The lesson to carry on with: the first open, unfinished one already started, else the first open unfinished one. */
  resume: Lesson | undefined;
};

export function summarize(course: Course): Mine {
  const modules = course.modules;
  const all = modules.flatMap((m) => m.lessons);
  const done = all.filter((l) => l.completed).length;
  return {
    course,
    modules,
    all,
    done,
    totalSec: all.reduce((a, l) => a + l.durationSec, 0),
    pct: all.length ? Math.round((done / all.length) * 100) : 0,
    resume: all.find((l) => !l.completed && !l.locked && l.watchedSec > 0) ?? all.find((l) => !l.completed && !l.locked),
  };
}

/**
 * Everything the student can watch, like the website's getCourses(): the enrolled program first (its lessons unlock
 * by batch week), then the self-paced courses. Reloads quietly whenever the screen comes back into view, so progress
 * made in a lesson shows at once.
 */
export function useMyCourses() {
  const enrollments = useApi<Enrollment[]>('/my/enrollments');
  const e = enrollments.data?.[0];
  const modules = useApi<ProgramModule[]>(e ? `/programs/${e.program.slug}/modules` : null);
  const short = useApi<Course[]>('/my/courses?kind=short');

  const program: Course | null = e
    ? {
        id: e.program.id,
        slug: e.program.slug,
        title: e.program.title,
        tagline: '',
        kind: 'program',
        level: 'Advanced',
        coach: e.batch.coach,
        modules: modules.data ?? [],
        cover: PROGRAM_COVER,
      }
    : null;
  const courses: Course[] = [...(program ? [program] : []), ...(short.data ?? [])];

  const loading = enrollments.loading || short.loading || (!!e && modules.loading);
  const error = enrollments.error ?? short.error ?? modules.error;
  const reloadEnrollments = enrollments.reload;
  const reloadShort = short.reload;
  const reloadModules = modules.reload;
  const reload = useCallback(async () => {
    await Promise.all([reloadEnrollments(), reloadShort(), reloadModules()]);
  }, [reloadEnrollments, reloadShort, reloadModules]);

  // Back from a lesson: fetch again (the old list stays on screen meanwhile). Not on the first focus.
  const seen = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seen.current) void reload();
      seen.current = true;
    }, [reload]),
  );

  return { courses, enrollment: e ?? null, loading, error, reload };
}

/** "3:30", or "2h 25m" from an hour up (website clock()). */
export function clock(sec: number) {
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.round((sec % 3600) / 60);
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

/** Search match on a few fields, any case (website `matches`). */
export function matches(q: string, ...fields: (string | null | undefined)[]) {
  const s = q.trim().toLowerCase();
  return !s || fields.some((f) => f?.toLowerCase().includes(s));
}
