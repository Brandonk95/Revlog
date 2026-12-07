// Formatting helpers. Every number on screen goes through one of these
// and is rendered in the monospace font (className="num").

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const UNITS = {
  mi: { label: 'mi', meter: 'Odometer', decimals: 0 },
  km: { label: 'km', meter: 'Odometer', decimals: 0 },
  hrs: { label: 'hrs', meter: 'Hour meter', decimals: 1 },
};

/** 84212 -> "84,212"; 401.4 (hrs) -> "401.4" */
export function fmtReading(value, unit) {
  if (value == null || value === '' || Number.isNaN(Number(value))) return '—';
  const d = UNITS[unit]?.decimals ?? 0;
  return Number(value).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

/** fmtReading plus the unit: "84,212 mi" */
export function fmtReadingUnit(value, unit) {
  return `${fmtReading(value, unit)} ${unit}`;
}

/** $68.40, or $1,240 when whole=true */
export function fmtMoney(value, whole = false) {
  const n = Number(value) || 0;
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
}

/** Parse "1,234.50" / "$12" style strings. Returns null for empty input. */
export function parseNum(str) {
  if (str == null) return null;
  const cleaned = String(str).replace(/[^0-9.\-]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

// Dates are stored as "YYYY-MM-DD" strings and treated as local dates.
export function parseDate(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO() {
  return toISODate(new Date());
}

/** "Dec 4" this year, "Dec 4, 2025" otherwise */
export function fmtShortDate(iso) {
  const dt = parseDate(iso);
  if (!dt) return '—';
  const base = `${MONTHS[dt.getMonth()]} ${dt.getDate()}`;
  return dt.getFullYear() === new Date().getFullYear() ? base : `${base}, ${dt.getFullYear()}`;
}

/** "Apr 2027" */
export function fmtMonthYear(dateOrIso) {
  const dt = typeof dateOrIso === 'string' ? parseDate(dateOrIso) : dateOrIso;
  if (!dt) return '—';
  return `${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d;
}

export function daysBetween(a, b) {
  const ms = 24 * 60 * 60 * 1000;
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / ms);
}

export function fmtBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function initials(name) {
  return (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}
