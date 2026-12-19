import { APP_CONFIG } from '../config/app';

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/**
 * Parse dates in DD/MM/YYYY, MM/YYYY, or MMM YYYY format.
 * For month-only dates, `asEndOfMonth` sets day to last day of month (ideal for Exp dates).
 */
export function parseLabelDate(input: string, asEndOfMonth = false): Date | null {
  const clean = (input || '').trim();
  if (!clean) return null;

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = clean.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]) - 1;
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    if (month < 0 || month > 11 || day < 1 || day > 31) return null;
    const d = new Date(year, month, day);
    if (d.getMonth() !== month) return null;
    return d;
  }

  // MM/YYYY or MM-YYYY or MM/YY
  const my = clean.match(/^(\d{1,2})[./-](\d{2,4})$/);
  if (my) {
    const month = Number(my[1]) - 1;
    let year = Number(my[2]);
    if (year < 100) year += 2000;
    if (month < 0 || month > 11) return null;
    return asEndOfMonth ? new Date(year, month + 1, 0, 23, 59, 59) : new Date(year, month, 1);
  }

  // MMM YYYY or MMM-YYYY or MMMM YYYY
  const mmmY = clean.match(/^([A-Za-z]{3,9})[\s.,/-]+(\d{2,4})$/);
  if (mmmY) {
    const key = (mmmY[1] ?? '').toLowerCase().slice(0, 4);
    const shortKey = key.slice(0, 3);
    const month = MONTH_MAP[key] ?? MONTH_MAP[shortKey];
    let year = Number(mmmY[2]);
    if (year < 100) year += 2000;
    if (month === undefined) return null;
    return asEndOfMonth ? new Date(year, month + 1, 0, 23, 59, 59) : new Date(year, month, 1);
  }

  return null;
}

export type ExpiryState = 'expired' | 'expiring-soon' | 'valid' | 'unknown';

export interface ExpiryInfo {
  state: ExpiryState;
  label: string;
  daysRemaining?: number;
}

export function getExpiryInfo(expDateStr: string, now: Date = new Date()): ExpiryInfo {
  const exp = parseLabelDate(expDateStr, true);
  if (!exp) return { state: 'unknown', label: 'Date not set' };

  const diffMs = exp.getTime() - now.getTime();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (days < 0) {
    return {
      state: 'expired',
      label: `Expired (${Math.abs(days)}d ago)`,
      daysRemaining: days,
    };
  }
  if (days <= APP_CONFIG.expiringSoonDays) {
    return {
      state: 'expiring-soon',
      label: `Expiring in ${days}d`,
      daysRemaining: days,
    };
  }
  return {
    state: 'valid',
    label: `Exp ${expDateStr}`,
    daysRemaining: days,
  };
}

export function validateMfgPrecedesExp(mfgDateStr: string, expDateStr: string): string | null {
  const mfg = parseLabelDate(mfgDateStr, false);
  const exp = parseLabelDate(expDateStr, true);
  if (!mfg || !exp) return null;
  if (mfg.getTime() > exp.getTime()) {
    return 'Manufacturing date is after the expiry date — please verify both dates on the strip.';
  }
  return null;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

