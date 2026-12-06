const pad2 = (n: number): string => String(n).padStart(2, '0');

export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayDateString(now: Date = new Date()): string {
  return toLocalDateString(now);
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function parseLocalDateTime(dateStr: string, timeStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

export function addMonths(dateStr: string, months: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetMonthIndex = m - 1 + months;
  const targetDate = new Date(y, targetMonthIndex, 1);
  const daysInTargetMonth = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth() + 1,
    0,
  ).getDate();
  targetDate.setDate(Math.min(d, daysInTargetMonth));
  return toLocalDateString(targetDate);
}

/**
 * Pure calendar day difference (to - from) using UTC midnight to avoid DST 23h/25h skew.
 */
export function diffCalendarDays(fromDateStr: string, toDateStr: string): number {
  const [y1, m1, d1] = fromDateStr.split('-').map(Number);
  const [y2, m2, d2] = toDateStr.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / 86_400_000);
}

export function getWeekday(dateStr: string): number {
  return parseLocalDate(dateStr).getDay(); // 0=Sun..6=Sat
}

/** Returns Monday (YYYY-MM-DD) of the week containing `dateStr`. */
export function getMondayOfWeek(dateStr: string): string {
  const day = getWeekday(dateStr);
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return addDays(dateStr, diffToMonday);
}

/** Returns 7 YYYY-MM-DD strings from Monday to Sunday. */
export function getWeekDates(mondayStr: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(mondayStr, i));
}

/** Returns 42 YYYY-MM-DD strings for a Monday-first calendar grid. */
export function getMonthGridDates(year: number, monthIndex: number): string[] {
  const firstOfMonth = `${year}-${pad2(monthIndex + 1)}-01`;
  const startMonday = getMondayOfWeek(firstOfMonth);
  return Array.from({ length: 42 }, (_, i) => addDays(startMonday, i));
}

export function formatTimeDisplay(timeStr: string): string {
  const [hh, mm] = timeStr.split(':').map(Number);
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${pad2(mm)} ${period}`;
}

export function formatTimeRange(startTime: string, endTime?: string): string {
  if (!endTime) return formatTimeDisplay(startTime);
  return `${formatTimeDisplay(startTime)} – ${formatTimeDisplay(endTime)}`;
}

export function formatDateHeading(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatWeekdayShort(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString(undefined, { weekday: 'short' });
}

export function formatRelativeDay(dateStr: string, todayStr: string): string {
  const diff = diffCalendarDays(todayStr, dateStr);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatShortDate(dateStr);
}

export function formatOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'At scheduled time';
  if (offsetMinutes < 60) return `${offsetMinutes} min before`;
  const hours = Math.floor(offsetMinutes / 60);
  const mins = offsetMinutes % 60;
  if (mins === 0) return `${hours} ${hours === 1 ? 'hour' : 'hours'} before`;
  return `${hours}h ${mins}m before`;
}

export const WEEKDAY_LABELS_MON_FIRST: { day: number; short: string; label: string }[] = [
  { day: 1, short: 'M', label: 'Mon' },
  { day: 2, short: 'T', label: 'Tue' },
  { day: 3, short: 'W', label: 'Wed' },
  { day: 4, short: 'T', label: 'Thu' },
  { day: 5, short: 'F', label: 'Fri' },
  { day: 6, short: 'S', label: 'Sat' },
  { day: 0, short: 'S', label: 'Sun' },
];
