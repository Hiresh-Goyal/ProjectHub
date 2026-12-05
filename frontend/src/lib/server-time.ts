import { SERVER_TIME_ZONE } from './env';

/**
 * The backend's moments (`createdAt`, `updatedAt`) are Java `LocalDateTime` values: text such as
 * `2026-11-28T10:15:30.123456` with no zone. Handing that to `new Date()` would read it in the
 * viewer's own zone, which is wrong for everyone not in the server's zone. Here it is read as a
 * wall-clock time in the server's zone (see `SERVER_TIME_ZONE`) and turned into one true instant.
 */

const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

const formatters = new Map<string, Intl.DateTimeFormat | null>();

function formatterFor(timeZone: string): Intl.DateTimeFormat | null {
  if (formatters.has(timeZone)) return formatters.get(timeZone) ?? null;
  let formatter: Intl.DateTimeFormat | null = null;
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    // An unknown zone name: fall back to UTC rather than break every timestamp.
    formatter = null;
  }
  formatters.set(timeZone, formatter);
  return formatter;
}

/** How far the wall clock in `timeZone` is ahead of UTC at the instant `at` (epoch ms), in ms. */
function zoneOffset(at: number, timeZone: string): number {
  const formatter = formatterFor(timeZone);
  if (!formatter) return 0;
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(new Date(at))) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  const wall = Date.UTC(parts.year ?? 1970, (parts.month ?? 1) - 1, parts.day ?? 1, parts.hour ?? 0, parts.minute ?? 0, parts.second ?? 0);
  return wall - Math.floor(at / 1000) * 1000;
}

/** Epoch milliseconds for a time shown on a wall clock in `timeZone`, or null if it is not a real time. */
export function zonedWallTimeToEpoch(
  wall: { year: number; month: number; day: number; hour: number; minute: number; second: number; millisecond: number },
  timeZone: string,
): number | null {
  const { year, month, day, hour, minute, second, millisecond } = wall;
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
  const probe = new Date(asUtc);
  // Date.UTC rolls 31 February over into March; a real timestamp never does.
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  // The zone's offset depends on the instant, and the instant depends on the offset: two passes settle
  // it, including across a daylight-saving change.
  let epoch = asUtc - zoneOffset(asUtc, timeZone);
  epoch = asUtc - zoneOffset(epoch, timeZone);
  return epoch;
}

/**
 * Reads a backend timestamp as epoch milliseconds, or null when it cannot be read. A value that does
 * carry its own offset (`Z`, `+05:30`) is trusted as written.
 */
export function parseServerDateTime(value: string | null | undefined, timeZone: string = SERVER_TIME_ZONE): number | null {
  if (!value) return null;
  const match = LOCAL_DATE_TIME.exec(value.trim());
  if (!match) return null;
  const [, y, mo, d, h, mi, s, fraction, zone] = match;
  if (zone) {
    const parsed = Date.parse(value.trim().replace(' ', 'T'));
    return Number.isNaN(parsed) ? null : parsed;
  }
  return zonedWallTimeToEpoch(
    {
      year: Number(y),
      month: Number(mo),
      day: Number(d),
      hour: Number(h),
      minute: Number(mi),
      second: Number(s ?? 0),
      millisecond: fraction ? Math.floor(Number(`0.${fraction}`) * 1000) : 0,
    },
    timeZone,
  );
}

/** "just now", "5 minutes ago", "3 hours ago", "yesterday", then a date. `at` is epoch ms. */
export function formatRelativeTime(at: number | null, now: number = Date.now()): string {
  if (at === null) return '';
  const seconds = Math.round((now - at) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: new Date(at).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' }).format(new Date(at));
}

/** A clock time like "3:42 PM" (in the viewer's zone) for a message timestamp. */
export function formatClockTime(at: number | null): string {
  if (at === null) return '';
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(at));
}
