/** Data vinda de API externa: valor ausente ou inválido vira null em vez de "Invalid Date". */
export function parseDate(value: string | number | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const DATE_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

export function formatDate(date: Date | null): string {
  return date ? DATE_FORMAT.format(date) : "—";
}

export function hoursBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / 3_600_000;
}

const DATE_TIME_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

export function formatDateTime(date: Date | null): string {
  return date ? DATE_TIME_FORMAT.format(date) : "—";
}

/** Dias inteiros desde a publicação, no calendário de Brasília (0 = hoje). */
export function daysSince(date: Date, now: Date): number {
  const day = (value: Date) => Math.floor(new Date(DAY_KEY.format(value)).getTime() / 86_400_000);
  return Math.max(0, day(now) - day(date));
}

export function formatAge(days: number): string {
  if (days === 0) return "hoje";
  return days === 1 ? "há 1 dia" : `há ${days} dias`;
}

const DAY_KEY = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "America/Sao_Paulo",
});
