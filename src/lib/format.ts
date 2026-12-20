export function formatNaira(kobo: number, symbol = "₦"): string {
  const naira = Math.round(Number(kobo || 0)) / 100;
  const formatted = naira.toLocaleString("en-NG", {
    minimumFractionDigits: naira % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${symbol}${formatted}`;
}

export function nairaToKobo(amountNaira: number): number {
  return Math.round(Number(amountNaira || 0) * 100);
}

export function koboToNaira(kobo: number): number {
  return Math.round(Number(kobo || 0)) / 100;
}

export function formatLagosDateTime(dateInput: Date | string | number, timezone = "Africa/Lagos"): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: timezone,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export function formatLagosDate(dateInput: Date | string | number, timezone = "Africa/Lagos"): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: timezone,
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

/**
 * Computes UTC boundaries for an Africa/Lagos (UTC+1, no DST) calendar day or range.
 */
export function getLagosDayRange(daysBack = 0): { start: Date; end: Date } {
  const lagosOffsetMs = 60 * 60 * 1000;
  const nowLagos = new Date(Date.now() + lagosOffsetMs);
  const startOfTodayLagosUtc = Date.UTC(
    nowLagos.getUTCFullYear(),
    nowLagos.getUTCMonth(),
    nowLagos.getUTCDate() - daysBack,
    0,
    0,
    0,
    0,
  ) - lagosOffsetMs;
  const endOfTodayLagosUtc = Date.UTC(
    nowLagos.getUTCFullYear(),
    nowLagos.getUTCMonth(),
    nowLagos.getUTCDate(),
    23,
    59,
    59,
    999,
  ) - lagosOffsetMs;
  return { start: new Date(startOfTodayLagosUtc), end: new Date(endOfTodayLagosUtc) };
}

export function parseDateRangeParams(from?: string | null, to?: string | null): { start: Date; end: Date } {
  const lagosOffsetMs = 60 * 60 * 1000;
  const fallback = getLagosDayRange(29);
  let start = fallback.start;
  let end = fallback.end;

  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
    const [y, m, d] = from.split("-").map(Number);
    start = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - lagosOffsetMs);
  }
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    const [y, m, d] = to.split("-").map(Number);
    end = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - lagosOffsetMs);
  }
  return { start, end };
}

export function toLagosYmd(dateInput: Date | string | number): string {
  const d = new Date(dateInput);
  const lagos = new Date(d.getTime() + 60 * 60 * 1000);
  return lagos.toISOString().slice(0, 10);
}
