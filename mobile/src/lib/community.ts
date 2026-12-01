/** Small helpers and the event shape (backend EventController), camelCase. Used by the Home slider and event pages. */

/** "5h", "2d", "12 Nov": how long ago, short. */
export function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)}h`;
  if (mins < 7 * 24 * 60) return `${Math.floor(mins / 1440)}d`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}

/** "1.2K" for counts. */
export function compact(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, '')}K` : String(n);
}

export function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export interface AppEvent {
  id: number;
  title: string;
  subtitle: string | null;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  isOnline: boolean;
  venue: string | null;
  address: string | null;
  city: string | null;
  mapUrl: string | null;
  posterUrl: string | null;
  /** Who leads it: Bobby Singh (MD) unless another speaker is set. The photo is a cut-out, null until uploaded. */
  speakerName: string;
  speakerTitle: string | null;
  speakerPhotoUrl: string | null;
  phones: string[];
  registerUrl: string | null;
  interestedCount: number;
  interested: boolean;
}
