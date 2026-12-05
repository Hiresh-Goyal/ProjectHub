import type { TaskStatus } from '@/api/types';

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses `YYYY-MM-DD` as a LOCAL date (new Date('2026-11-15') would be UTC and can shift a day). */
export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = DATE_ONLY.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toDateOnly(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Whole calendar days from `from` to `to` (positive when `to` is later). DST-safe. */
export function daysBetween(from: Date, to: Date) {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86_400_000);
}

/** Accepts `YYYY-MM-DD` or the backend's zone-less LocalDateTime (`2026-10-28T10:15:30.1234`). */
function toDate(value: string): Date | null {
  const dateOnly = parseDateOnly(value);
  if (dateOnly) return dateOnly;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(value: string | null | undefined, withYear?: boolean) {
  if (!value) return '';
  const date = toDate(value);
  if (!date) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    ...(withYear ?? !sameYear ? { year: 'numeric' } : {}),
  }).format(date);
}

export function formatLongDate(value: string | null | undefined) {
  if (!value) return '';
  const date = toDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(date);
}

export type DueKind = 'none' | 'overdue' | 'today' | 'soon' | 'later' | 'done';

export interface DueInfo {
  kind: DueKind;
  /** Days from today to the due date. Negative when overdue. */
  days: number | null;
  /** Short label for chips, e.g. "Overdue 3d", "Today", "Nov 15". */
  label: string;
  /** Longer phrasing for tooltips and detail views. */
  long: string;
}

/**
 * Overdue is computed from the real due date vs. today in the viewer's time zone.
 * A completed task is never reported as overdue.
 */
export function dueInfo(dueDate: string | null | undefined, status: TaskStatus, now: Date = new Date()): DueInfo {
  const due = parseDateOnly(dueDate);
  if (!due) return { kind: 'none', days: null, label: 'No due date', long: 'No due date' };

  const days = daysBetween(startOfDay(now), due);
  const dateLabel = formatDate(dueDate!);

  if (status === 'COMPLETED') return { kind: 'done', days, label: dateLabel, long: `Was due ${formatLongDate(dueDate)}` };
  if (days < 0) {
    const n = Math.abs(days);
    return { kind: 'overdue', days, label: `Overdue ${n}d`, long: `Overdue by ${n} ${n === 1 ? 'day' : 'days'} (due ${formatLongDate(dueDate)})` };
  }
  if (days === 0) return { kind: 'today', days, label: 'Due today', long: 'Due today' };
  if (days === 1) return { kind: 'soon', days, label: 'Tomorrow', long: 'Due tomorrow' };
  if (days <= 7) return { kind: 'soon', days, label: `In ${days}d`, long: `Due in ${days} days (${formatLongDate(dueDate)})` };
  return { kind: 'later', days, label: dateLabel, long: `Due ${formatLongDate(dueDate)}` };
}

export function greeting(now: Date = new Date()) {
  const hour = now.getHours();
  if (hour < 5) return 'Working late';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function firstName(name: string | null | undefined) {
  return (name ?? '').trim().split(/\s+/)[0] ?? '';
}
