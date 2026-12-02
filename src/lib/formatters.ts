import { Granularity } from '../types/portfolio';

const CURRENCY_INT = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

const CURRENCY_DEC = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INT_FMT = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

export function formatMWK(value: number, decimals = false): string {
  if (!Number.isFinite(value)) return 'MWK 0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  return `${sign}MWK ${decimals ? CURRENCY_DEC.format(abs) : CURRENCY_INT.format(Math.round(abs))}`;
}

export function formatCompactMWK(value: number): string {
  if (!Number.isFinite(value)) return 'MWK 0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${sign}MWK ${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}MWK ${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}MWK ${(abs / 1_000).toFixed(1)}K`;
  return `${sign}MWK ${Math.round(abs)}`;
}

export function formatInt(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return INT_FMT.format(Math.round(value));
}

export function formatPct(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0.0%';
  return `${value.toFixed(decimals)}%`;
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function normalizeSpace(value: string): string {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getPeriodKeyAndLabel(isoDate: string, granularity: Granularity): { key: string; label: string } | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);

  if (granularity === 'Daily') {
    return { key: isoDate, label: formatDateShort(isoDate) };
  }
  if (granularity === 'Weekly') {
    // ISO week start (Monday)
    const dt = new Date(Date.UTC(year, month - 1, day));
    const dow = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() - dow + 1);
    const wy = dt.getUTCFullYear();
    const wm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const wd = String(dt.getUTCDate()).padStart(2, '0');
    const weekStart = `${wy}-${wm}-${wd}`;
    return { key: weekStart, label: `Wk ${formatDateShort(weekStart)}` };
  }
  if (granularity === 'Monthly') {
    const dt = new Date(Date.UTC(year, month - 1, 1));
    return {
      key: `${yStr}-${mStr}`,
      label: dt.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
    };
  }
  if (granularity === 'Quarterly') {
    const q = Math.floor((month - 1) / 3) + 1;
    return { key: `${yStr}-Q${q}`, label: `Q${q} ${yStr}` };
  }
  return { key: yStr, label: yStr };
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
