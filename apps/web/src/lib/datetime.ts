const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const shortDateFormatter = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const compactDayFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatEventDateTime(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return isoUtc;
  }
  return dateTimeFormatter.format(date);
}

export function formatShortDate(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return isoUtc;
  }
  return shortDateFormatter.format(date);
}

export function formatCompactDay(date: Date): string {
  return compactDayFormatter.format(date);
}

export function toYmdFromDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseYmdToLocalDate(ymd: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day, 0, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return undefined;
  }
  return date;
}

export function startOfLocalDayIso(ymdOrLocal: string): string | null {
  const ymdDate = parseYmdToLocalDate(ymdOrLocal);
  if (ymdDate) {
    return ymdDate.toISOString();
  }
  return toUtcIsoFromLocal(ymdOrLocal);
}

export function endOfLocalDayIso(ymdOrLocal: string): string | null {
  const ymdDate = parseYmdToLocalDate(ymdOrLocal);
  if (ymdDate) {
    ymdDate.setHours(23, 59, 59, 999);
    return ymdDate.toISOString();
  }
  return toUtcIsoFromLocal(ymdOrLocal);
}

export function toUtcIsoFromLocal(localValue: string): string | null {
  if (!localValue) {
    return null;
  }
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString();
}

export function toLocalInputFromUtc(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function getLocalTimezoneLabel(): string {
  const offsetMinutes = -new Date().getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  const offsetStr = `UTC${sign}${hours}:${String(minutes).padStart(2, '0')}`;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz ? `${tz} (${offsetStr})` : offsetStr;
  } catch {
    return offsetStr;
  }
}
