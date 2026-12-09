export const NPD_DAILY_REPORT_STORAGE_KEY = 'salespro_npd_daily_report_v1';
export const NPD_DAILY_REPORT_UPDATED_EVENT = 'salespro:npd_daily_report_updated';

export const DEFAULT_NPD_REPORT_HEADER = 'REPORT barenbliss cushion ruby red';
export const DEFAULT_SELL_IN_UNIT_PRICE = 135920;
export const DEFAULT_SELL_OUT_UNIT_PRICE = 169900;

export interface NpdManualSummary {
  reportTitle: string;
  activeDate: string; // YYYY-MM-DD
  sellInUnitPrice: number;
  sellOutUnitPrice: number;
  targetSellInValue: number;
  targetSellInPcs: number;
  todaySellInValue: number;
  todaySellInPcs: number;
  monthSellInValue: number;
  monthSellInPcs: number;
  targetSellOutValue: number;
  targetSellOutPcs: number;
  todaySellOutValue: number;
  todaySellOutPcs: number;
  monthSellOutValue: number;
  monthSellOutPcs: number;
  notes: string;
}

export interface NpdDailyEntry {
  id: string;
  date: string; // YYYY-MM-DD
  sellInValue: number;
  sellInPcs: number;
  sellOutValue: number;
  sellOutPcs: number;
  notes?: string;
  updatedAt?: string;
}

export interface NpdDailyReportState {
  summary: NpdManualSummary;
  dailyEntries: NpdDailyEntry[];
}

export interface NpdDailyComputedRow extends NpdDailyEntry {
  weekNumber: number;
  weekLabel: string;
  monthKey: string;
  sellInDailyGrowthPct: number | null;
  sellOutDailyGrowthPct: number | null;
  sellInWeeklyGrowthPct: number | null;
  sellOutWeeklyGrowthPct: number | null;
  sellInDailyQtyDelta: number | null;
  sellOutDailyQtyDelta: number | null;
}

export interface NpdWeeklyGrowthRow {
  weekKey: string;
  weekLabel: string;
  dateRangeLabel: string;
  dayCount: number;
  sellInValue: number;
  sellInPcs: number;
  sellOutValue: number;
  sellOutPcs: number;
  sellInWeeklyGrowthPct: number | null;
  sellOutWeeklyGrowthPct: number | null;
  sellInPcsWeeklyGrowthPct: number | null;
  sellOutPcsWeeklyGrowthPct: number | null;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultNpdManualSummary(): NpdManualSummary {
  return {
    reportTitle: DEFAULT_NPD_REPORT_HEADER,
    activeDate: getTodayIsoDate(),
    sellInUnitPrice: DEFAULT_SELL_IN_UNIT_PRICE,
    sellOutUnitPrice: DEFAULT_SELL_OUT_UNIT_PRICE,
    targetSellInValue: 0,
    targetSellInPcs: 0,
    todaySellInValue: 0,
    todaySellInPcs: 0,
    monthSellInValue: 0,
    monthSellInPcs: 0,
    targetSellOutValue: 0,
    targetSellOutPcs: 0,
    todaySellOutValue: 0,
    todaySellOutPcs: 0,
    monthSellOutValue: 0,
    monthSellOutPcs: 0,
    notes: '',
  };
}

export function createDefaultNpdDailyReportState(): NpdDailyReportState {
  return {
    summary: createDefaultNpdManualSummary(),
    dailyEntries: [],
  };
}

function toSafeNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function calcAutoPcsFromValue(value: number, unitPrice: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) return 0;
  return Math.round(value / unitPrice);
}

export function calcAutoValueFromPcs(pcs: number, unitPrice: number): number {
  if (!Number.isFinite(pcs) || pcs <= 0) return 0;
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) return 0;
  return Math.round(pcs * unitPrice);
}

export function loadNpdDailyReportState(): NpdDailyReportState {
  const fallback = createDefaultNpdDailyReportState();
  try {
    const raw = localStorage.getItem(NPD_DAILY_REPORT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<NpdDailyReportState>;
    const rawSummary: Partial<NpdManualSummary> = parsed?.summary ?? {};
    const parsedInPrice = toSafeNumber(rawSummary.sellInUnitPrice);
    const parsedOutPrice = toSafeNumber(rawSummary.sellOutUnitPrice);
    const summary: NpdManualSummary = {
      reportTitle:
        typeof rawSummary.reportTitle === 'string' && rawSummary.reportTitle.trim()
          ? rawSummary.reportTitle
          : DEFAULT_NPD_REPORT_HEADER,
      activeDate:
        typeof rawSummary.activeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawSummary.activeDate)
          ? rawSummary.activeDate
          : getTodayIsoDate(),
      sellInUnitPrice: parsedInPrice > 0 ? parsedInPrice : DEFAULT_SELL_IN_UNIT_PRICE,
      sellOutUnitPrice: parsedOutPrice > 0 ? parsedOutPrice : DEFAULT_SELL_OUT_UNIT_PRICE,
      targetSellInValue: toSafeNumber(rawSummary.targetSellInValue),
      targetSellInPcs: toSafeNumber(rawSummary.targetSellInPcs),
      todaySellInValue: toSafeNumber(rawSummary.todaySellInValue),
      todaySellInPcs: toSafeNumber(rawSummary.todaySellInPcs),
      monthSellInValue: toSafeNumber(rawSummary.monthSellInValue),
      monthSellInPcs: toSafeNumber(rawSummary.monthSellInPcs),
      targetSellOutValue: toSafeNumber(rawSummary.targetSellOutValue),
      targetSellOutPcs: toSafeNumber(rawSummary.targetSellOutPcs),
      todaySellOutValue: toSafeNumber(rawSummary.todaySellOutValue),
      todaySellOutPcs: toSafeNumber(rawSummary.todaySellOutPcs),
      monthSellOutValue: toSafeNumber(rawSummary.monthSellOutValue),
      monthSellOutPcs: toSafeNumber(rawSummary.monthSellOutPcs),
      notes: typeof rawSummary.notes === 'string' ? rawSummary.notes : '',
    };

    const dailyEntries: NpdDailyEntry[] = Array.isArray(parsed?.dailyEntries)
      ? parsed.dailyEntries
          .filter(
            (row): row is NpdDailyEntry =>
              Boolean(row && typeof row.id === 'string' && typeof row.date === 'string')
          )
          .map((row) => ({
            id: row.id,
            date: row.date,
            sellInValue: toSafeNumber(row.sellInValue),
            sellInPcs: toSafeNumber(row.sellInPcs),
            sellOutValue: toSafeNumber(row.sellOutValue),
            sellOutPcs: toSafeNumber(row.sellOutPcs),
            notes: typeof row.notes === 'string' ? row.notes : '',
            updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : undefined,
          }))
      : [];

    return { summary, dailyEntries };
  } catch {
    return fallback;
  }
}

export function saveNpdDailyReportState(state: NpdDailyReportState): void {
  try {
    localStorage.setItem(NPD_DAILY_REPORT_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event(NPD_DAILY_REPORT_UPDATED_EVENT));
  } catch (err) {
    console.warn('Gagal menyimpan Report Daily NPD ke localStorage', err);
  }
}

function getWeekOfMonthFromIso(isoDate: string): {
  monthKey: string;
  weekNumber: number;
  weekKey: string;
  weekLabel: string;
} {
  const parts = isoDate.split('-');
  if (parts.length !== 3) {
    return {
      monthKey: 'UNKNOWN',
      weekNumber: 1,
      weekKey: 'UNKNOWN-W1',
      weekLabel: 'Minggu 1',
    };
  }
  const monthKey = `${parts[0]}-${parts[1]}`;
  const day = Math.max(1, Math.min(31, Number(parts[2]) || 1));
  const weekNumber = Math.min(5, Math.ceil(day / 7));
  return {
    monthKey,
    weekNumber,
    weekKey: `${monthKey}-W${weekNumber}`,
    weekLabel: `Minggu ${weekNumber}`,
  };
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function calcGrowthPct(curr: number, prev: number): number | null {
  if (!Number.isFinite(prev) || prev <= 0) return null;
  return Math.round(((curr - prev) / prev) * 1000) / 10;
}

export function formatShortDateId(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatCompactDateId(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function computeNpdWeeklyRows(entries: NpdDailyEntry[]): NpdWeeklyGrowthRow[] {
  if (entries.length === 0) return [];
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  const bucketMap = new Map<
    string,
    {
      weekKey: string;
      weekLabel: string;
      minDate: string;
      maxDate: string;
      dayCount: number;
      sellInValue: number;
      sellInPcs: number;
      sellOutValue: number;
      sellOutPcs: number;
    }
  >();

  for (let i = 0; i < sorted.length; i++) {
    const row = sorted[i];
    const wInfo = getWeekOfMonthFromIso(row.date);
    const existing = bucketMap.get(wInfo.weekKey);
    if (!existing) {
      bucketMap.set(wInfo.weekKey, {
        weekKey: wInfo.weekKey,
        weekLabel: `${wInfo.weekLabel} (${wInfo.monthKey})`,
        minDate: row.date,
        maxDate: row.date,
        dayCount: 1,
        sellInValue: row.sellInValue,
        sellInPcs: row.sellInPcs,
        sellOutValue: row.sellOutValue,
        sellOutPcs: row.sellOutPcs,
      });
    } else {
      if (row.date < existing.minDate) existing.minDate = row.date;
      if (row.date > existing.maxDate) existing.maxDate = row.date;
      existing.dayCount += 1;
      existing.sellInValue += row.sellInValue;
      existing.sellInPcs += row.sellInPcs;
      existing.sellOutValue += row.sellOutValue;
      existing.sellOutPcs += row.sellOutPcs;
    }
  }

  const orderedWeeks = Array.from(bucketMap.values()).sort((a, b) =>
    a.weekKey.localeCompare(b.weekKey)
  );

  return orderedWeeks.map((w, idx) => {
    const prev = idx > 0 ? orderedWeeks[idx - 1] : null;
    const rangeLabel =
      w.minDate === w.maxDate
        ? formatShortDateId(w.minDate)
        : `${formatCompactDateId(w.minDate)}–${formatCompactDateId(w.maxDate)}`;

    return {
      weekKey: w.weekKey,
      weekLabel: w.weekLabel,
      dateRangeLabel: rangeLabel,
      dayCount: w.dayCount,
      sellInValue: w.sellInValue,
      sellInPcs: w.sellInPcs,
      sellOutValue: w.sellOutValue,
      sellOutPcs: w.sellOutPcs,
      sellInWeeklyGrowthPct: prev ? calcGrowthPct(w.sellInValue, prev.sellInValue) : null,
      sellOutWeeklyGrowthPct: prev ? calcGrowthPct(w.sellOutValue, prev.sellOutValue) : null,
      sellInPcsWeeklyGrowthPct: prev ? calcGrowthPct(w.sellInPcs, prev.sellInPcs) : null,
      sellOutPcsWeeklyGrowthPct: prev ? calcGrowthPct(w.sellOutPcs, prev.sellOutPcs) : null,
    };
  });
}

export function computeNpdDailyRows(entries: NpdDailyEntry[]): NpdDailyComputedRow[] {
  if (entries.length === 0) return [];
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const byDate = new Map<string, NpdDailyEntry>();
  for (let i = 0; i < sorted.length; i++) {
    byDate.set(sorted[i].date, sorted[i]);
  }

  const weeklyRows = computeNpdWeeklyRows(sorted);
  const weekTotalsMap = new Map<string, NpdWeeklyGrowthRow>();
  weeklyRows.forEach((w) => weekTotalsMap.set(w.weekKey, w));

  // Build week average lookup so even days without an exact -7d match have clear WoW baseline
  const weekAvgMap = new Map<string, { avgSellIn: number; avgSellOut: number }>();
  weeklyRows.forEach((w) => {
    weekAvgMap.set(w.weekKey, {
      avgSellIn: w.dayCount > 0 ? w.sellInValue / w.dayCount : 0,
      avgSellOut: w.dayCount > 0 ? w.sellOutValue / w.dayCount : 0,
    });
  });

  const weekKeyOrder = weeklyRows.map((w) => w.weekKey);

  return sorted.map((row, idx) => {
    const prevRow = idx > 0 ? sorted[idx - 1] : null;
    const wInfo = getWeekOfMonthFromIso(row.date);
    const sameDayLastWeekIso = addDaysIso(row.date, -7);
    const sameDayLastWeek = sameDayLastWeekIso ? byDate.get(sameDayLastWeekIso) : undefined;

    let sellInWeeklyGrowthPct: number | null = null;
    let sellOutWeeklyGrowthPct: number | null = null;

    if (sameDayLastWeek) {
      sellInWeeklyGrowthPct = calcGrowthPct(row.sellInValue, sameDayLastWeek.sellInValue);
      sellOutWeeklyGrowthPct = calcGrowthPct(row.sellOutValue, sameDayLastWeek.sellOutValue);
    } else {
      const wIdx = weekKeyOrder.indexOf(wInfo.weekKey);
      if (wIdx > 0) {
        const prevWeekAvg = weekAvgMap.get(weekKeyOrder[wIdx - 1]);
        if (prevWeekAvg) {
          sellInWeeklyGrowthPct = calcGrowthPct(row.sellInValue, prevWeekAvg.avgSellIn);
          sellOutWeeklyGrowthPct = calcGrowthPct(row.sellOutValue, prevWeekAvg.avgSellOut);
        }
      }
    }

    return {
      ...row,
      weekNumber: wInfo.weekNumber,
      weekLabel: wInfo.weekLabel,
      monthKey: wInfo.monthKey,
      sellInDailyGrowthPct: prevRow ? calcGrowthPct(row.sellInValue, prevRow.sellInValue) : null,
      sellOutDailyGrowthPct: prevRow ? calcGrowthPct(row.sellOutValue, prevRow.sellOutValue) : null,
      sellInWeeklyGrowthPct,
      sellOutWeeklyGrowthPct,
      sellInDailyQtyDelta: prevRow ? row.sellInPcs - prevRow.sellInPcs : null,
      sellOutDailyQtyDelta: prevRow ? row.sellOutPcs - prevRow.sellOutPcs : null,
    };
  });
}

export interface NpdDerivedMonthSummary {
  hasEntries: boolean;
  latestDate: string;
  monthPrefix: string;
  monthStartDate: string;
  monthEndDate: string;
  monthDaysCount: number;
  todaySellInValue: number;
  todaySellInPcs: number;
  todaySellOutValue: number;
  todaySellOutPcs: number;
  monthSellInValue: number;
  monthSellInPcs: number;
  monthSellOutValue: number;
  monthSellOutPcs: number;
}

/**
 * Menghitung ringkasan otomatis dari Rincian Harian:
 * - Hari Ini (Sell In & Sell Out): diambil dari tanggal report terakhir.
 * - Bulan Ini (Sell In & Sell Out): diakumulasi dari tanggal 1 sampai tanggal akhir di bulan report terakhir.
 */
export function deriveSummaryFromDailyEntries(
  entries: NpdDailyEntry[]
): NpdDerivedMonthSummary | null {
  if (!entries || entries.length === 0) return null;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const latestRow = sorted[sorted.length - 1];
  const monthPrefix = latestRow.date.slice(0, 7);
  const startIso = `${monthPrefix}-01`;
  const endIso = `${monthPrefix}-31`;

  const monthRows = sorted.filter((row) => row.date >= startIso && row.date <= endIso);
  const pool = monthRows.length > 0 ? monthRows : [latestRow];

  let monthSellInValue = 0;
  let monthSellInPcs = 0;
  let monthSellOutValue = 0;
  let monthSellOutPcs = 0;

  for (let i = 0; i < pool.length; i++) {
    monthSellInValue += pool[i].sellInValue;
    monthSellInPcs += pool[i].sellInPcs;
    monthSellOutValue += pool[i].sellOutValue;
    monthSellOutPcs += pool[i].sellOutPcs;
  }

  return {
    hasEntries: true,
    latestDate: latestRow.date,
    monthPrefix,
    monthStartDate: startIso,
    monthEndDate: latestRow.date,
    monthDaysCount: pool.length,
    todaySellInValue: latestRow.sellInValue,
    todaySellInPcs: latestRow.sellInPcs,
    todaySellOutValue: latestRow.sellOutValue,
    todaySellOutPcs: latestRow.sellOutPcs,
    monthSellInValue,
    monthSellInPcs,
    monthSellOutValue,
    monthSellOutPcs,
  };
}

