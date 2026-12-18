const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDayAndDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

/** "4h 20m", "35m", "2d" — a compact duration for inline use. */
export function formatDuration(durationMs: number): string {
  const total = Math.max(0, durationMs);

  if (total < MINUTE_MS) {
    return "just now";
  }
  if (total < HOUR_MS) {
    return `${Math.round(total / MINUTE_MS)}m`;
  }
  if (total < DAY_MS) {
    const hours = Math.floor(total / HOUR_MS);
    const minutes = Math.round((total % HOUR_MS) / MINUTE_MS);
    return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
  }

  const days = Math.floor(total / DAY_MS);
  return days === 1 ? "1 day" : `${days} days`;
}

/** "20m ago", "in 2h". */
export function formatRelative(timestamp: number, now = Date.now()): string {
  const delta = timestamp - now;
  if (Math.abs(delta) < MINUTE_MS) {
    return "now";
  }
  return delta < 0
    ? `${formatDuration(-delta)} ago`
    : `in ${formatDuration(delta)}`;
}

export function isSameDay(left: number, right: number): boolean {
  const a = new Date(left);
  const b = new Date(right);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isToday(timestamp: number, now = Date.now()): boolean {
  return isSameDay(timestamp, now);
}

export function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Value for an `<input type="datetime-local">`, in local time. */
export function toDateTimeLocalValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function fromDateTimeLocalValue(value: string): number | undefined {
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : undefined;
}
