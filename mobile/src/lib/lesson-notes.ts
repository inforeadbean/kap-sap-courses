import { File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Timestamped personal notes per lesson (the website's lib/lesson-notes.ts). Kept on this phone in a small JSON file
 * per lesson (the browser build uses localStorage). With the API they move to GET/POST /lessons/{id}/notes so they
 * follow the student across devices.
 */
export type Note = { id: string; t: number; text: string; at: number };

const KEY = (lessonId: number) => `rb-notes-${lessonId}.json`;

async function read(lessonId: number): Promise<Note[]> {
  try {
    let raw: string | null = null;
    if (Platform.OS === 'web') raw = globalThis.localStorage?.getItem(KEY(lessonId)) ?? null;
    else {
      const f = new File(Paths.document, KEY(lessonId));
      raw = f.exists ? await f.text() : null;
    }
    const list = raw ? (JSON.parse(raw) as Note[]) : [];
    return Array.isArray(list) ? list.sort((a, b) => a.t - b.t) : [];
  } catch {
    return [];
  }
}

async function write(lessonId: number, notes: Note[]) {
  const raw = JSON.stringify(notes);
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY(lessonId), raw);
    else {
      const f = new File(Paths.document, KEY(lessonId));
      if (!f.exists) f.create();
      await f.write(raw);
    }
  } catch {
    /* storage refused: the notes just are not kept */
  }
}

export function useLessonNotes(lessonId: number) {
  const [notes, setNotes] = useState<Note[]>([]);

  useEffect(() => {
    let alive = true;
    void read(lessonId).then((n) => alive && setNotes(n));
    return () => {
      alive = false;
    };
  }, [lessonId]);

  const add = useCallback(
    (t: number, text: string) => {
      setNotes((old) => {
        const next = [...old, { id: `${Date.now()}`, t: Math.floor(t), text: text.trim(), at: Date.now() }].sort((a, b) => a.t - b.t);
        void write(lessonId, next);
        return next;
      });
    },
    [lessonId],
  );

  const remove = useCallback(
    (id: string) => {
      setNotes((old) => {
        const next = old.filter((n) => n.id !== id);
        void write(lessonId, next);
        return next;
      });
    },
    [lessonId],
  );

  return { notes, add, remove };
}
