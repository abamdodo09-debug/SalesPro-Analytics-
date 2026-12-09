import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calculator,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  DEFAULT_NPD_REPORT_HEADER,
  DEFAULT_SELL_IN_UNIT_PRICE,
  DEFAULT_SELL_OUT_UNIT_PRICE,
  NpdDailyEntry,
  NpdDailyReportState,
  NpdManualSummary,
  calcAutoPcsFromValue,
  calcAutoValueFromPcs,
  computeNpdDailyRows,
  computeNpdWeeklyRows,
  createDefaultNpdDailyReportState,
  deriveSummaryFromDailyEntries,
  formatCompactDateId,
  formatShortDateId,
  loadNpdDailyReportState,
  saveNpdDailyReportState,
} from '../services/npdDailyReportService';
import { formatNumber, formatRupiah } from '../utils/analytics';
import { formatCompactIdr } from './ExecutiveDashboardWidgets';
import cushionRubyRedHdImg from '../assets/images/cushion_ruby_red_hd_1796197977358.jpg';

type ChartViewMode = 'daily' | 'weekly';
type ChartUnitMode = 'value' | 'pcs';
type ManualChannelFilter = 'sell_in' | 'sell_out';

function formatGrowthBadge(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return '—';
  const rounded = Math.round(pct * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1).replace('.', ',')}%`;
}

function parseNumericInput(raw: string): number {
  const cleaned = raw.replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

function calcAchievementPct(actual: number, target: number): number {
  if (!Number.isFinite(target) || target <= 0) return 0;
  return Math.round((actual / target) * 1000) / 10;
}

function calcNullableAchievementPct(
  actualVal: number,
  targetVal: number,
  actualPcs: number,
  targetPcs: number
): number | null {
  if (Number.isFinite(targetVal) && targetVal > 0) {
    return Math.round((actualVal / targetVal) * 1000) / 10;
  }
  if (Number.isFinite(targetPcs) && targetPcs > 0) {
    return Math.round((actualPcs / targetPcs) * 1000) / 10;
  }
  return null;
}

function formatPctBadge(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return '—';
  return `${pct.toFixed(1).replace('.', ',')}%`;
}

function ceilDailyTarget(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(Math.round(value * 1e6) / 1e6);
}

function formatDailyTargetPcs(pcs: number): string {
  if (!Number.isFinite(pcs) || pcs <= 0) return '0';
  return formatNumber(ceilDailyTarget(pcs));
}

const NumericEditField: React.FC<{
  label: string;
  value: number;
  unitLabel: 'Rp' | 'Pcs';
  accentClass?: string;
  helperText?: string;
  onChange: (val: number) => void;
}> = React.memo(({ label, value, unitLabel, accentClass = 'text-white', helperText, onChange }) => {
  return (
    <div className="bg-[#0D131F] border border-[#243147] focus-within:border-[#FF6B00] rounded-lg px-3 py-2 flex flex-col gap-1 transition-colors">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
          {label}
        </label>
        <span className="text-[10px] font-mono font-bold text-slate-400">{unitLabel}</span>
      </div>
      <div className="flex items-center gap-1.5">
        {unitLabel === 'Rp' && (
          <span className="text-xs font-mono font-bold text-slate-500 select-none">Rp</span>
        )}
        <input
          type="number"
          min={0}
          step={1}
          value={value === 0 ? '' : value}
          placeholder="0"
          onChange={(e) => onChange(parseNumericInput(e.target.value))}
          className={`w-full bg-transparent font-mono tabular-nums text-sm font-black outline-none ${accentClass}`}
        />
        {unitLabel === 'Pcs' && (
          <span className="text-[11px] font-mono font-semibold text-slate-400 select-none">
            pcs
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums text-slate-400">
        <span>{unitLabel === 'Rp' ? formatRupiah(value) : `${formatNumber(value)} pcs`}</span>
        {helperText && (
          <span className="font-sans text-[10px] text-slate-500 truncate">{helperText}</span>
        )}
      </div>
    </div>
  );
});

export const ExecutiveDashboardNpdReportPanel: React.FC = React.memo(() => {
  const [reportState, setReportState] = useState<NpdDailyReportState>(() =>
    loadNpdDailyReportState()
  );
  const [formChannel, setFormChannel] = useState<ManualChannelFilter>('sell_in');
  const [showManualForm, setShowManualForm] = useState(true);
  const [isEditingHeader, setIsEditingHeader] = useState(false);
  const [headerDraft, setHeaderDraft] = useState<string>(
    reportState.summary.reportTitle || DEFAULT_NPD_REPORT_HEADER
  );
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [chartViewMode, setChartViewMode] = useState<ChartViewMode>('daily');
  const [chartUnitMode, setChartUnitMode] = useState<ChartUnitMode>('value');
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);

  // Add new daily row inline state
  const [isAddingRow, setIsAddingRow] = useState(false);
  const [newRowDraft, setNewRowDraft] = useState<{
    date: string;
    sellInValue: number;
    sellInPcs: number;
    sellOutValue: number;
    sellOutPcs: number;
    notes: string;
  }>({
    date: reportState.summary.activeDate,
    sellInValue: 0,
    sellInPcs: 0,
    sellOutValue: 0,
    sellOutPcs: 0,
    notes: '',
  });

  // Inline edit existing daily row state
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [rowDraft, setRowDraft] = useState<{
    date: string;
    sellInValue: number;
    sellInPcs: number;
    sellOutValue: number;
    sellOutPcs: number;
    notes: string;
  } | null>(null);

  const s = reportState.summary;
  const sellInUnitPrice = s.sellInUnitPrice > 0 ? s.sellInUnitPrice : DEFAULT_SELL_IN_UNIT_PRICE;
  const sellOutUnitPrice =
    s.sellOutUnitPrice > 0 ? s.sellOutUnitPrice : DEFAULT_SELL_OUT_UNIT_PRICE;

  const persistState = (next: NpdDailyReportState, notice?: string) => {
    setReportState(next);
    saveNpdDailyReportState(next);
    if (notice) {
      setSaveNotice(notice);
      setTimeout(() => setSaveNotice(null), 2400);
    }
  };

  const updateSummaryField = <K extends keyof NpdManualSummary>(
    key: K,
    value: NpdManualSummary[K]
  ) => {
    const next: NpdDailyReportState = {
      ...reportState,
      summary: {
        ...reportState.summary,
        [key]: value,
      },
    };
    persistState(next);
  };

  const getOtherMonthDaysTotals = (channel: ManualChannelFilter, activeDate: string) => {
    const monthPrefix = (activeDate || '').slice(0, 7);
    let val = 0;
    let pcs = 0;
    for (let i = 0; i < reportState.dailyEntries.length; i++) {
      const row = reportState.dailyEntries[i];
      if (row.date === activeDate) continue;
      if (monthPrefix && !row.date.startsWith(monthPrefix)) continue;
      if (channel === 'sell_in') {
        val += row.sellInValue;
        pcs += row.sellInPcs;
      } else {
        val += row.sellOutValue;
        pcs += row.sellOutPcs;
      }
    }
    return { val, pcs };
  };

  const applyTodayAndMaybeMonth = (
    channel: ManualChannelFilter,
    nextTodayVal: number,
    nextTodayPcs: number
  ): Partial<NpdManualSummary> => {
    const other = getOtherMonthDaysTotals(channel, s.activeDate);
    if (channel === 'sell_in') {
      const shouldSyncMonth =
        (s.monthSellInValue === 0 && s.monthSellInPcs === 0) ||
        s.monthSellInValue === other.val ||
        s.monthSellInPcs === other.pcs ||
        s.monthSellInValue === other.val + s.todaySellInValue ||
        s.monthSellInPcs === other.pcs + s.todaySellInPcs;

      return shouldSyncMonth
        ? {
            todaySellInValue: nextTodayVal,
            todaySellInPcs: nextTodayPcs,
            monthSellInValue: other.val + nextTodayVal,
            monthSellInPcs: other.pcs + nextTodayPcs,
          }
        : {
            todaySellInValue: nextTodayVal,
            todaySellInPcs: nextTodayPcs,
          };
    }

    const shouldSyncMonth =
      (s.monthSellOutValue === 0 && s.monthSellOutPcs === 0) ||
      s.monthSellOutValue === other.val ||
      s.monthSellOutPcs === other.pcs ||
      s.monthSellOutValue === other.val + s.todaySellOutValue ||
      s.monthSellOutPcs === other.pcs + s.todaySellOutPcs;

    return shouldSyncMonth
      ? {
          todaySellOutValue: nextTodayVal,
          todaySellOutPcs: nextTodayPcs,
          monthSellOutValue: other.val + nextTodayVal,
          monthSellOutPcs: other.pcs + nextTodayPcs,
        }
      : {
          todaySellOutValue: nextTodayVal,
          todaySellOutPcs: nextTodayPcs,
        };
  };

  const updateSummaryValueWithAutoPcs = (
    channel: ManualChannelFilter,
    tier: 'target' | 'today' | 'month',
    nextValue: number
  ) => {
    const price = channel === 'sell_in' ? sellInUnitPrice : sellOutUnitPrice;
    const autoPcs = calcAutoPcsFromValue(nextValue, price);

    const patch: Partial<NpdManualSummary> =
      tier === 'today'
        ? applyTodayAndMaybeMonth(channel, nextValue, autoPcs)
        : channel === 'sell_in'
        ? tier === 'target'
          ? { targetSellInValue: nextValue, targetSellInPcs: autoPcs }
          : { monthSellInValue: nextValue, monthSellInPcs: autoPcs }
        : tier === 'target'
        ? { targetSellOutValue: nextValue, targetSellOutPcs: autoPcs }
        : { monthSellOutValue: nextValue, monthSellOutPcs: autoPcs };

    persistState({
      ...reportState,
      summary: {
        ...reportState.summary,
        ...patch,
      },
    });
  };

  const updateSummaryPcsWithAutoValue = (
    channel: ManualChannelFilter,
    tier: 'target' | 'today' | 'month',
    nextPcs: number
  ) => {
    const price = channel === 'sell_in' ? sellInUnitPrice : sellOutUnitPrice;
    const autoValue = calcAutoValueFromPcs(nextPcs, price);

    const patch: Partial<NpdManualSummary> =
      tier === 'today'
        ? applyTodayAndMaybeMonth(channel, autoValue, nextPcs)
        : channel === 'sell_in'
        ? tier === 'target'
          ? { targetSellInValue: autoValue, targetSellInPcs: nextPcs }
          : { monthSellInValue: autoValue, monthSellInPcs: nextPcs }
        : tier === 'target'
        ? { targetSellOutValue: autoValue, targetSellOutPcs: nextPcs }
        : { monthSellOutValue: autoValue, monthSellOutPcs: nextPcs };

    persistState({
      ...reportState,
      summary: {
        ...reportState.summary,
        ...patch,
      },
    });
  };

  const handleUpdateUnitPrice = (channel: ManualChannelFilter, nextPrice: number) => {
    const effectivePrice =
      nextPrice > 0
        ? nextPrice
        : channel === 'sell_in'
        ? DEFAULT_SELL_IN_UNIT_PRICE
        : DEFAULT_SELL_OUT_UNIT_PRICE;

    if (channel === 'sell_in') {
      persistState({
        ...reportState,
        summary: {
          ...reportState.summary,
          sellInUnitPrice: effectivePrice,
          targetSellInPcs: calcAutoPcsFromValue(s.targetSellInValue, effectivePrice),
          todaySellInPcs: calcAutoPcsFromValue(s.todaySellInValue, effectivePrice),
          monthSellInPcs: calcAutoPcsFromValue(s.monthSellInValue, effectivePrice),
        },
      });
    } else {
      persistState({
        ...reportState,
        summary: {
          ...reportState.summary,
          sellOutUnitPrice: effectivePrice,
          targetSellOutPcs: calcAutoPcsFromValue(s.targetSellOutValue, effectivePrice),
          todaySellOutPcs: calcAutoPcsFromValue(s.todaySellOutValue, effectivePrice),
          monthSellOutPcs: calcAutoPcsFromValue(s.monthSellOutValue, effectivePrice),
        },
      });
    }
  };

  const handleSaveHeaderTitle = () => {
    const cleanTitle = headerDraft.trim() || DEFAULT_NPD_REPORT_HEADER;
    setHeaderDraft(cleanTitle);
    setIsEditingHeader(false);
    persistState(
      {
        ...reportState,
        summary: {
          ...reportState.summary,
          reportTitle: cleanTitle,
        },
      },
      'Judul report diperbarui'
    );
  };

  const syncSummaryFromEntries = (
    baseSummary: NpdManualSummary,
    entries: NpdDailyEntry[]
  ): NpdManualSummary => {
    const derived = deriveSummaryFromDailyEntries(entries);
    if (!derived) return baseSummary;
    return {
      ...baseSummary,
      activeDate: derived.latestDate,
      todaySellInValue: derived.todaySellInValue,
      todaySellInPcs: derived.todaySellInPcs,
      todaySellOutValue: derived.todaySellOutValue,
      todaySellOutPcs: derived.todaySellOutPcs,
      monthSellInValue: derived.monthSellInValue,
      monthSellInPcs: derived.monthSellInPcs,
      monthSellOutValue: derived.monthSellOutValue,
      monthSellOutPcs: derived.monthSellOutPcs,
    };
  };

  const handleLogTodayToDailyTable = () => {
    const targetDate = s.activeDate || new Date().toISOString().slice(0, 10);
    const existingIdx = reportState.dailyEntries.findIndex((e) => e.date === targetDate);
    const nowIso = new Date().toISOString();

    const resolvedTodayInPcs =
      s.todaySellInPcs > 0
        ? s.todaySellInPcs
        : calcAutoPcsFromValue(s.todaySellInValue, sellInUnitPrice);
    const resolvedTodayOutPcs =
      s.todaySellOutPcs > 0
        ? s.todaySellOutPcs
        : calcAutoPcsFromValue(s.todaySellOutValue, sellOutUnitPrice);

    let nextEntries: NpdDailyEntry[];
    if (existingIdx >= 0) {
      nextEntries = reportState.dailyEntries.map((row, idx) =>
        idx === existingIdx
          ? {
              ...row,
              sellInValue: s.todaySellInValue,
              sellInPcs: resolvedTodayInPcs,
              sellOutValue: s.todaySellOutValue,
              sellOutPcs: resolvedTodayOutPcs,
              notes: s.notes || row.notes || '',
              updatedAt: nowIso,
            }
          : row
      );
    } else {
      nextEntries = [
        ...reportState.dailyEntries,
        {
          id: `npd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          date: targetDate,
          sellInValue: s.todaySellInValue,
          sellInPcs: resolvedTodayInPcs,
          sellOutValue: s.todaySellOutValue,
          sellOutPcs: resolvedTodayOutPcs,
          notes: s.notes || '',
          updatedAt: nowIso,
        },
      ];
    }

    persistState(
      {
        summary: syncSummaryFromEntries(reportState.summary, nextEntries),
        dailyEntries: nextEntries,
      },
      `Data tanggal ${formatShortDateId(targetDate)} disimpan & Bulan Ini disinkronkan`
    );
  };

  const handleSyncMonthFromDaily = () => {
    const derived = deriveSummaryFromDailyEntries(reportState.dailyEntries);
    if (!derived) return;

    persistState(
      {
        ...reportState,
        summary: syncSummaryFromEntries(reportState.summary, reportState.dailyEntries),
      },
      'Hari Ini (tgl terakhir) & Bulan Ini (tgl 1–akhir) disinkronkan'
    );
  };

  const handleAddDailyRow = () => {
    if (!newRowDraft.date) return;
    const nowIso = new Date().toISOString();
    const existingIdx = reportState.dailyEntries.findIndex((e) => e.date === newRowDraft.date);

    let nextEntries: NpdDailyEntry[];
    if (existingIdx >= 0) {
      nextEntries = reportState.dailyEntries.map((row, idx) =>
        idx === existingIdx
          ? {
              ...row,
              sellInValue: newRowDraft.sellInValue,
              sellInPcs: newRowDraft.sellInPcs,
              sellOutValue: newRowDraft.sellOutValue,
              sellOutPcs: newRowDraft.sellOutPcs,
              notes: newRowDraft.notes,
              updatedAt: nowIso,
            }
          : row
      );
    } else {
      nextEntries = [
        ...reportState.dailyEntries,
        {
          id: `npd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          date: newRowDraft.date,
          sellInValue: newRowDraft.sellInValue,
          sellInPcs: newRowDraft.sellInPcs,
          sellOutValue: newRowDraft.sellOutValue,
          sellOutPcs: newRowDraft.sellOutPcs,
          notes: newRowDraft.notes,
          updatedAt: nowIso,
        },
      ];
    }

    persistState(
      {
        summary: syncSummaryFromEntries(reportState.summary, nextEntries),
        dailyEntries: nextEntries,
      },
      `Baris tanggal ${formatShortDateId(newRowDraft.date)} ditambahkan`
    );
    setIsAddingRow(false);
  };

  const handleStartEditRow = (row: NpdDailyEntry) => {
    setEditingRowId(row.id);
    setRowDraft({
      date: row.date,
      sellInValue: row.sellInValue,
      sellInPcs: row.sellInPcs,
      sellOutValue: row.sellOutValue,
      sellOutPcs: row.sellOutPcs,
      notes: row.notes || '',
    });
  };

  const handleSaveEditRow = () => {
    if (!editingRowId || !rowDraft) return;
    const nextEntries = reportState.dailyEntries.map((r) =>
      r.id === editingRowId
        ? {
            ...r,
            date: rowDraft.date || r.date,
            sellInValue: rowDraft.sellInValue,
            sellInPcs: rowDraft.sellInPcs,
            sellOutValue: rowDraft.sellOutValue,
            sellOutPcs: rowDraft.sellOutPcs,
            notes: rowDraft.notes,
            updatedAt: new Date().toISOString(),
          }
        : r
    );
    persistState(
      {
        summary: syncSummaryFromEntries(reportState.summary, nextEntries),
        dailyEntries: nextEntries,
      },
      'Baris harian diperbarui'
    );
    setEditingRowId(null);
    setRowDraft(null);
  };

  const handleDeleteRow = (id: string) => {
    const nextEntries = reportState.dailyEntries.filter((r) => r.id !== id);
    persistState(
      {
        summary: syncSummaryFromEntries(reportState.summary, nextEntries),
        dailyEntries: nextEntries,
      },
      'Baris harian dihapus'
    );
  };

  const handleResetAll = () => {
    const fresh = createDefaultNpdDailyReportState();
    setHeaderDraft(fresh.summary.reportTitle);
    setIsEditingHeader(false);
    setEditingRowId(null);
    setRowDraft(null);
    persistState(fresh, 'Form manual NPD direset');
  };

  const computedDaily = useMemo(
    () => computeNpdDailyRows(reportState.dailyEntries),
    [reportState.dailyEntries]
  );
  const computedWeekly = useMemo(
    () => computeNpdWeeklyRows(reportState.dailyEntries),
    [reportState.dailyEntries]
  );

  // Totals for Rincian Harian bottom summary
  const dailyTotals = useMemo(() => {
    let sellInValue = 0;
    let sellInPcs = 0;
    let sellOutValue = 0;
    let sellOutPcs = 0;
    for (let i = 0; i < computedDaily.length; i++) {
      sellInValue += computedDaily[i].sellInValue;
      sellInPcs += computedDaily[i].sellInPcs;
      sellOutValue += computedDaily[i].sellOutValue;
      sellOutPcs += computedDaily[i].sellOutPcs;
    }
    return { sellInValue, sellInPcs, sellOutValue, sellOutPcs };
  }, [computedDaily]);

  const latestDaily = computedDaily[computedDaily.length - 1] || null;
  const latestWeekly = computedWeekly[computedWeekly.length - 1] || null;

  // Showcase & Ringkasan otomatis dari Rincian Harian:
  // - Hari Ini = tanggal report terakhir
  // - Bulan Ini = tanggal 1 sampai tanggal akhir di bulan report terakhir
  const derivedDailySummary = useMemo(
    () => deriveSummaryFromDailyEntries(reportState.dailyEntries),
    [reportState.dailyEntries]
  );

  const showcaseReportDate = derivedDailySummary?.latestDate || s.activeDate;
  const showcaseTodaySellInValue = derivedDailySummary
    ? derivedDailySummary.todaySellInValue
    : s.todaySellInValue;
  const showcaseTodaySellInPcs = derivedDailySummary
    ? derivedDailySummary.todaySellInPcs
    : s.todaySellInPcs;
  const showcaseMonthSellInValue = derivedDailySummary
    ? derivedDailySummary.monthSellInValue
    : s.monthSellInValue;
  const showcaseMonthSellInPcs = derivedDailySummary
    ? derivedDailySummary.monthSellInPcs
    : s.monthSellInPcs;

  const showcaseTodaySellOutValue = derivedDailySummary
    ? derivedDailySummary.todaySellOutValue
    : s.todaySellOutValue;
  const showcaseTodaySellOutPcs = derivedDailySummary
    ? derivedDailySummary.todaySellOutPcs
    : s.todaySellOutPcs;
  const showcaseMonthSellOutValue = derivedDailySummary
    ? derivedDailySummary.monthSellOutValue
    : s.monthSellOutValue;
  const showcaseMonthSellOutPcs = derivedDailySummary
    ? derivedDailySummary.monthSellOutPcs
    : s.monthSellOutPcs;

  const showcaseSellInValAchPct =
    s.targetSellInValue > 0
      ? calcAchievementPct(showcaseMonthSellInValue, s.targetSellInValue)
      : calcAchievementPct(showcaseMonthSellInPcs, s.targetSellInPcs);
  const showcaseSellInPcsAchPct = calcAchievementPct(showcaseMonthSellInPcs, s.targetSellInPcs);
  const showcaseSellOutValAchPct =
    s.targetSellOutValue > 0
      ? calcAchievementPct(showcaseMonthSellOutValue, s.targetSellOutValue)
      : calcAchievementPct(showcaseMonthSellOutPcs, s.targetSellOutPcs);
  const showcaseSellOutPcsAchPct = calcAchievementPct(showcaseMonthSellOutPcs, s.targetSellOutPcs);

  const sellInValAchPct = calcAchievementPct(s.monthSellInValue, s.targetSellInValue);
  const sellInPcsAchPct = calcAchievementPct(s.monthSellInPcs, s.targetSellInPcs);
  const sellOutValAchPct = calcAchievementPct(s.monthSellOutValue, s.targetSellOutValue);
  const sellOutPcsAchPct = calcAchievementPct(s.monthSellOutPcs, s.targetSellOutPcs);

  // Target Harian otomatis: Target Bulanan ÷ 30 Hari (jika ada koma dibulatkan ke atas)
  const dailyTargetInValRaw = s.targetSellInValue > 0 ? ceilDailyTarget(s.targetSellInValue / 30) : 0;
  const dailyTargetInPcsRaw = s.targetSellInPcs > 0 ? ceilDailyTarget(s.targetSellInPcs / 30) : 0;
  const dailyTargetOutValRaw = s.targetSellOutValue > 0 ? ceilDailyTarget(s.targetSellOutValue / 30) : 0;
  const dailyTargetOutPcsRaw = s.targetSellOutPcs > 0 ? ceilDailyTarget(s.targetSellOutPcs / 30) : 0;

  const dailyTargetInValDisplay = dailyTargetInValRaw;
  const dailyTargetOutValDisplay = dailyTargetOutValRaw;

  const recordedDaysCount = computedDaily.length;
  const periodTargetInVal = dailyTargetInValRaw * recordedDaysCount;
  const periodTargetInPcs = dailyTargetInPcsRaw * recordedDaysCount;
  const periodTargetOutVal = dailyTargetOutValRaw * recordedDaysCount;
  const periodTargetOutPcs = dailyTargetOutPcsRaw * recordedDaysCount;

  const totalDailyAchInPct = calcNullableAchievementPct(
    dailyTotals.sellInValue,
    periodTargetInVal,
    dailyTotals.sellInPcs,
    periodTargetInPcs
  );
  const totalDailyAchOutPct = calcNullableAchievementPct(
    dailyTotals.sellOutValue,
    periodTargetOutVal,
    dailyTotals.sellOutPcs,
    periodTargetOutPcs
  );

  // Active channel derived values for unified form
  const isSellIn = formChannel === 'sell_in';
  const activeUnitPrice = isSellIn ? sellInUnitPrice : sellOutUnitPrice;
  const activeDefaultUnitPrice = isSellIn ? DEFAULT_SELL_IN_UNIT_PRICE : DEFAULT_SELL_OUT_UNIT_PRICE;
  const activeTargetVal = isSellIn ? s.targetSellInValue : s.targetSellOutValue;
  const activeTargetPcs = isSellIn ? s.targetSellInPcs : s.targetSellOutPcs;
  const activeTodayVal = isSellIn ? s.todaySellInValue : s.todaySellOutValue;
  const activeTodayPcs = isSellIn ? s.todaySellInPcs : s.todaySellOutPcs;
  const activeMonthVal = isSellIn ? s.monthSellInValue : s.monthSellOutValue;
  const activeMonthPcs = isSellIn ? s.monthSellInPcs : s.monthSellOutPcs;
  const activeValAchPct = isSellIn ? sellInValAchPct : sellOutValAchPct;
  const activePcsAchPct = isSellIn ? sellInPcsAchPct : sellOutPcsAchPct;
  const activeRingkasanMonthVal = isSellIn ? showcaseMonthSellInValue : showcaseMonthSellOutValue;
  const activeRingkasanMonthPcs = isSellIn ? showcaseMonthSellInPcs : showcaseMonthSellOutPcs;
  const activeRingkasanValAchPct = isSellIn ? showcaseSellInValAchPct : showcaseSellOutValAchPct;
  const activeRingkasanPcsAchPct = isSellIn ? showcaseSellInPcsAchPct : showcaseSellOutPcsAchPct;

  const chartPoints = useMemo(() => {
    if (chartViewMode === 'weekly') {
      return computedWeekly.map((w) => ({
        key: w.weekKey,
        label: w.weekLabel.replace(/\s*\(.*\)/, ''),
        subLabel: w.dateRangeLabel,
        sellIn: chartUnitMode === 'value' ? w.sellInValue : w.sellInPcs,
        sellOut: chartUnitMode === 'value' ? w.sellOutValue : w.sellOutPcs,
        sellInValue: w.sellInValue,
        sellInPcs: w.sellInPcs,
        sellOutValue: w.sellOutValue,
        sellOutPcs: w.sellOutPcs,
        dailyGrowthIn: null as number | null,
        dailyGrowthOut: null as number | null,
        weeklyGrowthIn:
          chartUnitMode === 'value' ? w.sellInWeeklyGrowthPct : w.sellInPcsWeeklyGrowthPct,
        weeklyGrowthOut:
          chartUnitMode === 'value' ? w.sellOutWeeklyGrowthPct : w.sellOutPcsWeeklyGrowthPct,
      }));
    }

    return computedDaily.map((d) => ({
      key: d.id,
      label: formatCompactDateId(d.date),
      subLabel: `${formatShortDateId(d.date)} · ${d.weekLabel}`,
      sellIn: chartUnitMode === 'value' ? d.sellInValue : d.sellInPcs,
      sellOut: chartUnitMode === 'value' ? d.sellOutValue : d.sellOutPcs,
      sellInValue: d.sellInValue,
      sellInPcs: d.sellInPcs,
      sellOutValue: d.sellOutValue,
      sellOutPcs: d.sellOutPcs,
      dailyGrowthIn: d.sellInDailyGrowthPct,
      dailyGrowthOut: d.sellOutDailyGrowthPct,
      weeklyGrowthIn: d.sellInWeeklyGrowthPct,
      weeklyGrowthOut: d.sellOutWeeklyGrowthPct,
    }));
  }, [chartUnitMode, chartViewMode, computedDaily, computedWeekly]);

  const maxChartVal = useMemo(() => {
    let maxV = 1;
    for (let i = 0; i < chartPoints.length; i++) {
      if (chartPoints[i].sellIn > maxV) maxV = chartPoints[i].sellIn;
      if (chartPoints[i].sellOut > maxV) maxV = chartPoints[i].sellOut;
    }
    return maxV;
  }, [chartPoints]);

  const activePoint =
    hoveredChartIdx !== null && chartPoints[hoveredChartIdx]
      ? chartPoints[hoveredChartIdx]
      : chartPoints[chartPoints.length - 1] || null;

  return (
    <div className="flex-1 flex flex-col gap-3">
      {/* HEADER: REPORT barenbliss cushion ruby red (EDITABLE) */}
      <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          {isEditingHeader ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={headerDraft}
                onChange={(e) => setHeaderDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveHeaderTitle();
                  if (e.key === 'Escape') {
                    setHeaderDraft(s.reportTitle);
                    setIsEditingHeader(false);
                  }
                }}
                className="bg-[#0D131F] border border-[#FF6B00] rounded-lg px-3 py-1.5 text-sm sm:text-base font-extrabold text-white outline-none min-w-[260px] flex-1 max-w-xl"
                autoFocus
              />
              <button
                type="button"
                onClick={handleSaveHeaderTitle}
                className="px-3 py-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#EA580C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Simpan Judul</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setHeaderDraft(s.reportTitle);
                  setIsEditingHeader(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#192234] border border-[#2A3952] text-slate-300 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-black tracking-wide text-white">
                {s.reportTitle || DEFAULT_NPD_REPORT_HEADER}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setHeaderDraft(s.reportTitle || DEFAULT_NPD_REPORT_HEADER);
                  setIsEditingHeader(true);
                }}
                title="Edit nama header report"
                className="p-1.5 rounded-md bg-[#182235] hover:bg-[#22304A] border border-[#2A3952] text-slate-300 hover:text-white cursor-pointer transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              {saveNotice && (
                <span className="text-[11px] font-bold text-emerald-400">{saveNotice}</span>
              )}
            </div>
          )}
          <p className="text-xs text-slate-400 mt-0.5">
            Report Daily NPD · Input Nominal Value, Pcs Otomatis Terhitung &amp; Rincian Growth Harian / Mingguan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-[#0D131F] border border-[#243147] rounded-lg px-2.5 py-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-[#FF6B00]" />
            <span className="text-slate-400 font-semibold">Tanggal Report:</span>
            <input
              type="date"
              value={s.activeDate}
              onChange={(e) => updateSummaryField('activeDate', e.target.value)}
              className="bg-transparent font-mono font-bold text-white outline-none cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={handleLogTodayToDailyTable}
            className="px-3 py-2 rounded-lg bg-[#FF6B00] hover:bg-[#EA580C] text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Simpan ke Rincian Harian</span>
          </button>

          <button
            type="button"
            data-capture-hide="true"
            onClick={() => setShowManualForm((prev) => !prev)}
            className="px-3 py-2 rounded-lg bg-[#182235] hover:bg-[#22304A] border border-[#2A3952] text-cyan-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            {showManualForm ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-slate-300" />
                <span>Sembunyikan Form</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-cyan-300" />
                <span>Tampilkan Form</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleResetAll}
            title="Reset semua form dan rincian NPD ke kosong"
            className="px-3 py-2 rounded-lg bg-[#192234] hover:bg-rose-500/20 border border-[#2A3952] hover:border-rose-500/40 text-slate-200 hover:text-rose-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* SATU FORM DATA MANUAL RAPI DENGAN FILTER SELL IN / SELL OUT & AUTO-PCS (BISA DISEMBUNYIKAN / DITAMPILKAN) */}
      <div
        data-capture-hide={!showManualForm ? 'true' : undefined}
        className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col gap-3"
      >
        {/* Form Top Bar: Channel Filter + Harga 1 Pcs Formula + Sembunyikan/Tampilkan */}
        <div
          className={`flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 ${
            showManualForm ? 'pb-2.5 border-b border-[#1E293B]' : ''
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Form Data Manual NPD (Auto-Hitung Value &amp; Pcs)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {showManualForm
                  ? 'Pilih Sell In / Sell Out lalu isi Value atau Pcs — keduanya otomatis saling menghitung (Hari Ini juga otomatis update Bulan Ini)'
                  : 'Form sedang disembunyikan — klik Tampilkan Form untuk mengisi atau mengedit data manual'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {showManualForm && (
              <>
                {/* Filter Sell In / Sell Out */}
                <div className="flex items-center gap-1 p-1 bg-[#0D131F] border border-[#243147] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setFormChannel('sell_in')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      isSellIn
                        ? 'bg-[#FF6B00] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Sell In
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormChannel('sell_out')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      !isSellIn
                        ? 'bg-[#00D2FF] text-[#0A0E17]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Sell Out
                  </button>
                </div>

                {/* Editable Harga / 1 Pcs */}
                <div className="flex items-center gap-1.5 bg-[#0D131F] border border-[#243147] focus-within:border-[#FF6B00] rounded-lg px-2.5 py-1 text-xs">
                  <Calculator className={`w-3.5 h-3.5 shrink-0 ${isSellIn ? 'text-[#FF6B00]' : 'text-[#00D2FF]'}`} />
                  <span className="text-[11px] text-slate-400 font-semibold whitespace-nowrap">
                    Harga 1 Pcs {isSellIn ? 'Sell In' : 'Sell Out'}:
                  </span>
                  <span className="font-mono text-slate-500 font-bold">Rp</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={activeUnitPrice}
                    onChange={(e) =>
                      handleUpdateUnitPrice(formChannel, parseNumericInput(e.target.value))
                    }
                    className="w-20 bg-transparent font-mono tabular-nums font-black text-white outline-none text-right"
                  />
                  {activeUnitPrice !== activeDefaultUnitPrice && (
                    <button
                      type="button"
                      onClick={() => handleUpdateUnitPrice(formChannel, activeDefaultUnitPrice)}
                      title={`Kembalikan ke default Rp ${formatNumber(activeDefaultUnitPrice)}`}
                      className="text-[10px] font-bold text-amber-300 hover:text-white cursor-pointer px-1"
                    >
                      Default
                    </button>
                  )}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowManualForm((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                showManualForm
                  ? 'bg-[#182235] hover:bg-[#22304A] border-[#2A3952] text-slate-200'
                  : 'bg-[#FF6B00] hover:bg-[#EA580C] border-[#FF6B00] text-white'
              }`}
            >
              {showManualForm ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Sembunyikan</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Tampilkan Form</span>
                </>
              )}
            </button>
          </div>
        </div>

        {showManualForm && (
          <>

        {/* Clean 3-Row Single Form (Target, Hari Ini, Bulan Ini) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {/* Kolom 1: Target */}
          <div className="bg-[#0B111C] border border-[#1E293B] rounded-xl p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between px-0.5">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider ${isSellIn ? 'text-amber-300' : 'text-cyan-200'}`}>
                1. Target {isSellIn ? 'Sell In' : 'Sell Out'}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                × / ÷ {formatNumber(activeUnitPrice)}
              </span>
            </div>
            <NumericEditField
              label={`Target ${isSellIn ? 'Sell In' : 'Sell Out'} (Value)`}
              unitLabel="Rp"
              value={activeTargetVal}
              accentClass={isSellIn ? 'text-amber-300' : 'text-cyan-200'}
              helperText="Auto ↔ Pcs"
              onChange={(v) => updateSummaryValueWithAutoPcs(formChannel, 'target', v)}
            />
            <NumericEditField
              label={`Target ${isSellIn ? 'Sell In' : 'Sell Out'} (Pcs)`}
              unitLabel="Pcs"
              value={activeTargetPcs}
              accentClass={isSellIn ? 'text-amber-200' : 'text-cyan-100'}
              helperText={`Auto × Rp ${formatNumber(activeUnitPrice)}`}
              onChange={(v) => updateSummaryPcsWithAutoValue(formChannel, 'target', v)}
            />
          </div>

          {/* Kolom 2: Hari Ini */}
          <div className="bg-[#0B111C] border border-[#1E293B] rounded-xl p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between px-0.5">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider ${isSellIn ? 'text-[#FF6B00]' : 'text-[#00D2FF]'}`}>
                2. {isSellIn ? 'Sell In' : 'Sell Out'} Hari Ini
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {formatShortDateId(s.activeDate)}
              </span>
            </div>
            <NumericEditField
              label={`${isSellIn ? 'Sell In' : 'Sell Out'} Hari Ini (Value)`}
              unitLabel="Rp"
              value={activeTodayVal}
              accentClass={isSellIn ? 'text-[#FF6B00]' : 'text-[#00D2FF]'}
              helperText="Auto ↔ Pcs"
              onChange={(v) => updateSummaryValueWithAutoPcs(formChannel, 'today', v)}
            />
            <NumericEditField
              label={`${isSellIn ? 'Sell In' : 'Sell Out'} Hari Ini (Pcs)`}
              unitLabel="Pcs"
              value={activeTodayPcs}
              accentClass={isSellIn ? 'text-orange-300' : 'text-cyan-300'}
              helperText={`Auto × Rp ${formatNumber(activeUnitPrice)}`}
              onChange={(v) => updateSummaryPcsWithAutoValue(formChannel, 'today', v)}
            />
          </div>

          {/* Kolom 3: Bulan Ini */}
          <div className="bg-[#0B111C] border border-[#1E293B] rounded-xl p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-white">
                3. {isSellIn ? 'Sell In' : 'Sell Out'} Bulan Ini
              </span>
              <span className={`text-[10.5px] font-mono font-black ${isSellIn ? 'text-[#FF6B00]' : 'text-[#00D2FF]'}`}>
                Achv {activeValAchPct}%
              </span>
            </div>
            <NumericEditField
              label={`${isSellIn ? 'Sell In' : 'Sell Out'} Bulan Ini (Value)`}
              unitLabel="Rp"
              value={activeMonthVal}
              accentClass="text-white"
              helperText="Auto ↔ Pcs"
              onChange={(v) => updateSummaryValueWithAutoPcs(formChannel, 'month', v)}
            />
            <NumericEditField
              label={`${isSellIn ? 'Sell In' : 'Sell Out'} Bulan Ini (Pcs)`}
              unitLabel="Pcs"
              value={activeMonthPcs}
              accentClass="text-slate-100"
              helperText={`Auto × Rp ${formatNumber(activeUnitPrice)}`}
              onChange={(v) => updateSummaryPcsWithAutoValue(formChannel, 'month', v)}
            />
          </div>
        </div>

        {/* Active Channel Progress + Compact Comparison Strip (Sell In vs Sell Out) */}
        <div className="space-y-2.5 pt-1">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="font-sans text-slate-400">
                Progress Target {isSellIn ? 'Sell In' : 'Sell Out'} (Value &amp; Pcs)
              </span>
              <span className="font-bold text-slate-200">
                {formatCompactIdr(activeRingkasanMonthVal)} / {formatCompactIdr(activeTargetVal)} ({activeRingkasanValAchPct}% Val) ·{' '}
                {formatNumber(activeRingkasanMonthPcs)} / {formatNumber(activeTargetPcs)} pcs ({activeRingkasanPcsAchPct}% Pcs)
              </span>
            </div>
            <div className="w-full h-2 bg-[#1B2436] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  isSellIn
                    ? 'bg-gradient-to-r from-[#EA580C] to-[#FF8533]'
                    : 'bg-gradient-to-r from-cyan-600 to-[#00D2FF]'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, activeRingkasanValAchPct))}%` }}
              />
            </div>
          </div>

          {/* 2-Card Compact Live Summary Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 font-mono tabular-nums">
            <button
              type="button"
              onClick={() => setFormChannel('sell_in')}
              className={`text-left rounded-lg px-3 py-2 border transition-colors cursor-pointer ${
                isSellIn
                  ? 'bg-[#FF6B00]/10 border-[#FF6B00]/60'
                  : 'bg-[#0D131F] border-[#1E293B] hover:border-[#2E3E5A]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-sans text-[11px] mb-1">
                <span className="font-extrabold uppercase text-[#FF6B00]">
                  Ringkasan Sell In (Rp {formatNumber(sellInUnitPrice)}/pcs)
                </span>
                <span className="font-mono font-bold text-amber-300">
                  Achv {showcaseSellInValAchPct}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <div className="font-sans text-[10px] text-slate-400">Target</div>
                  <div className="font-bold text-white">{formatCompactIdr(s.targetSellInValue)}</div>
                  <div className="text-[10px] text-slate-400">{formatNumber(s.targetSellInPcs)} pcs</div>
                </div>
                <div>
                  <div className="font-sans text-[10px] text-slate-400">
                    Hari Ini{derivedDailySummary ? ` (${formatCompactDateId(showcaseReportDate)})` : ''}
                  </div>
                  <div className="font-bold text-[#FF6B00]">{formatCompactIdr(showcaseTodaySellInValue)}</div>
                  <div className="text-[10px] text-slate-400">{formatNumber(showcaseTodaySellInPcs)} pcs</div>
                </div>
                <div>
                  <div className="font-sans text-[10px] text-slate-400">
                    Bulan Ini{derivedDailySummary ? ` (01–${showcaseReportDate.slice(8, 10)})` : ''}
                  </div>
                  <div className="font-bold text-amber-300">{formatCompactIdr(showcaseMonthSellInValue)}</div>
                  <div className="text-[10px] text-slate-400">{formatNumber(showcaseMonthSellInPcs)} pcs</div>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormChannel('sell_out')}
              className={`text-left rounded-lg px-3 py-2 border transition-colors cursor-pointer ${
                !isSellIn
                  ? 'bg-[#00D2FF]/10 border-[#00D2FF]/60'
                  : 'bg-[#0D131F] border-[#1E293B] hover:border-[#2E3E5A]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-sans text-[11px] mb-1">
                <span className="font-extrabold uppercase text-[#00D2FF]">
                  Ringkasan Sell Out (Rp {formatNumber(sellOutUnitPrice)}/pcs)
                </span>
                <span className="font-mono font-bold text-cyan-200">
                  Achv {showcaseSellOutValAchPct}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <div className="font-sans text-[10px] text-slate-400">Target</div>
                  <div className="font-bold text-white">{formatCompactIdr(s.targetSellOutValue)}</div>
                  <div className="text-[10px] text-slate-400">{formatNumber(s.targetSellOutPcs)} pcs</div>
                </div>
                <div>
                  <div className="font-sans text-[10px] text-slate-400">
                    Hari Ini{derivedDailySummary ? ` (${formatCompactDateId(showcaseReportDate)})` : ''}
                  </div>
                  <div className="font-bold text-[#00D2FF]">{formatCompactIdr(showcaseTodaySellOutValue)}</div>
                  <div className="text-[10px] text-slate-400">{formatNumber(showcaseTodaySellOutPcs)} pcs</div>
                </div>
                <div>
                  <div className="font-sans text-[10px] text-slate-400">
                    Bulan Ini{derivedDailySummary ? ` (01–${showcaseReportDate.slice(8, 10)})` : ''}
                  </div>
                  <div className="font-bold text-cyan-300">{formatCompactIdr(showcaseMonthSellOutValue)}</div>
                  <div className="text-[10px] text-slate-400">{formatNumber(showcaseMonthSellOutPcs)} pcs</div>
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Catatan Report & Sync Bulan Ini */}
        <div className="pt-2 border-t border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400 whitespace-nowrap">
              Catatan Report:
            </span>
            <input
              type="text"
              value={s.notes}
              onChange={(e) => updateSummaryField('notes', e.target.value)}
              placeholder="Tulis catatan harian / promo / stok NPD barenbliss cushion ruby red..."
              className="w-full bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none"
            />
          </div>
          {reportState.dailyEntries.length > 0 && (
            <button
              type="button"
              onClick={handleSyncMonthFromDaily}
              className="px-3 py-1.5 rounded-lg bg-[#192234] hover:bg-[#233049] border border-[#2A3952] text-cyan-200 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              Hitung Bulan Ini dari Rincian Harian
            </button>
          )}
        </div>
          </>
        )}
      </div>

      {/* 4 GROWTH KPI SUMMARY CARDS (GROWTH HARIAN & GROWTH MINGGUAN) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 font-mono tabular-nums">
        <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between gap-2 font-sans">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF6B00]">
              Growth Harian Sell In
            </span>
            {latestDaily && (latestDaily.sellInDailyGrowthPct ?? 0) < 0 ? (
              <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
          </div>
          <div
            className={`text-lg font-black ${
              latestDaily?.sellInDailyGrowthPct === null || !latestDaily
                ? 'text-slate-400'
                : latestDaily.sellInDailyGrowthPct >= 0
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {latestDaily ? formatGrowthBadge(latestDaily.sellInDailyGrowthPct) : '—'}
          </div>
          <div className="font-sans text-[11px] text-slate-400">
            {latestDaily
              ? `Terakhir: ${formatShortDateId(latestDaily.date)} (${formatCompactIdr(
                  latestDaily.sellInValue
                )} · ${formatNumber(latestDaily.sellInPcs)} pcs)`
              : 'Belum ada pembanding harian'}
          </div>
        </div>

        <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between gap-2 font-sans">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#00D2FF]">
              Growth Harian Sell Out
            </span>
            {latestDaily && (latestDaily.sellOutDailyGrowthPct ?? 0) < 0 ? (
              <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
          </div>
          <div
            className={`text-lg font-black ${
              latestDaily?.sellOutDailyGrowthPct === null || !latestDaily
                ? 'text-slate-400'
                : latestDaily.sellOutDailyGrowthPct >= 0
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {latestDaily ? formatGrowthBadge(latestDaily.sellOutDailyGrowthPct) : '—'}
          </div>
          <div className="font-sans text-[11px] text-slate-400">
            {latestDaily
              ? `Terakhir: ${formatShortDateId(latestDaily.date)} (${formatCompactIdr(
                  latestDaily.sellOutValue
                )} · ${formatNumber(latestDaily.sellOutPcs)} pcs)`
              : 'Belum ada pembanding harian'}
          </div>
        </div>

        <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between gap-2 font-sans">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Growth Mingguan Sell In
            </span>
            {latestWeekly && (latestWeekly.sellInWeeklyGrowthPct ?? 0) < 0 ? (
              <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
          </div>
          <div
            className={`text-lg font-black ${
              latestWeekly?.sellInWeeklyGrowthPct === null || !latestWeekly
                ? 'text-slate-400'
                : latestWeekly.sellInWeeklyGrowthPct >= 0
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {latestWeekly ? formatGrowthBadge(latestWeekly.sellInWeeklyGrowthPct) : '—'}
          </div>
          <div className="font-sans text-[11px] text-slate-400">
            {latestWeekly
              ? `${latestWeekly.weekLabel} (${formatCompactIdr(latestWeekly.sellInValue)} · ${formatNumber(
                  latestWeekly.sellInPcs
                )} pcs)`
              : 'Belum ada pembanding mingguan'}
          </div>
        </div>

        <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between gap-2 font-sans">
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">
              Growth Mingguan Sell Out
            </span>
            {latestWeekly && (latestWeekly.sellOutWeeklyGrowthPct ?? 0) < 0 ? (
              <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
          </div>
          <div
            className={`text-lg font-black ${
              latestWeekly?.sellOutWeeklyGrowthPct === null || !latestWeekly
                ? 'text-slate-400'
                : latestWeekly.sellOutWeeklyGrowthPct >= 0
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {latestWeekly ? formatGrowthBadge(latestWeekly.sellOutWeeklyGrowthPct) : '—'}
          </div>
          <div className="font-sans text-[11px] text-slate-400">
            {latestWeekly
              ? `${latestWeekly.weekLabel} (${formatCompactIdr(latestWeekly.sellOutValue)} · ${formatNumber(
                  latestWeekly.sellOutPcs
                )} pcs)`
              : 'Belum ada pembanding mingguan'}
          </div>
        </div>
      </div>

      {/* GRAFIK HARIAN & MINGGUAN + GROWTH HARIAN & MINGGUAN */}
      <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col gap-3">
        {/* ULTRA-HD PRODUCT IMAGE HEADER DI ATAS GRAFIK HARIAN */}
        <div className="bg-gradient-to-r from-[#1C1221] via-[#141A29] to-[#0D131F] border border-pink-500/25 rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row items-center gap-4">
          <div className="bg-white rounded-xl p-1.5 border border-pink-300/60 shadow-lg shrink-0">
            <img
              src={cushionRubyRedHdImg}
              alt={s.reportTitle || DEFAULT_NPD_REPORT_HEADER}
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="sync"
              className="w-36 sm:w-40 aspect-[3/4] object-contain rounded-lg block"
            />
          </div>

          <div className="flex-1 min-w-0 flex flex-col gap-2 text-center sm:text-left">
            <div>
              <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-pink-300">
                NPD Product Visual Showcase
              </div>
              <h3 className="text-base sm:text-lg font-black tracking-wide text-white mt-0.5">
                {s.reportTitle || DEFAULT_NPD_REPORT_HEADER}
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                {derivedDailySummary
                  ? `Periode Laporan: ${formatShortDateId(derivedDailySummary.monthStartDate)} – ${formatShortDateId(
                      showcaseReportDate
                    )} · Report Terakhir: ${formatShortDateId(showcaseReportDate)}`
                  : `Periode Laporan: ${formatShortDateId(s.activeDate)} · Performa Harian & Mingguan (Sell In & Sell Out)`}
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1 font-mono tabular-nums text-left">
              <div className="bg-[#0A0E17]/80 border border-[#243147] rounded-lg px-2.5 py-2">
                <div className="flex items-center justify-between gap-1 font-sans text-[10px] font-bold uppercase text-[#FF6B00]">
                  <span>Sell In Hari Ini</span>
                  <span className="font-mono text-[9.5px] text-slate-400">
                    {formatCompactDateId(showcaseReportDate)}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-black text-white mt-0.5">
                  {formatRupiah(showcaseTodaySellInValue)}
                </div>
                <div className="text-[10.5px] text-amber-300">
                  {formatNumber(showcaseTodaySellInPcs)} pcs
                </div>
              </div>

              <div className="bg-[#0A0E17]/80 border border-[#243147] rounded-lg px-2.5 py-2">
                <div className="flex items-center justify-between gap-1 font-sans text-[10px] font-bold uppercase text-amber-300">
                  <span>Sell In Bulan Ini</span>
                  {derivedDailySummary && (
                    <span className="font-mono text-[9.5px] text-slate-400">
                      01–{showcaseReportDate.slice(8, 10)}/{showcaseReportDate.slice(5, 7)}
                    </span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-black text-white mt-0.5">
                  {formatRupiah(showcaseMonthSellInValue)}
                </div>
                <div className="text-[10.5px] text-slate-300">
                  {formatNumber(showcaseMonthSellInPcs)} pcs · {showcaseSellInValAchPct}%
                </div>
              </div>

              <div className="bg-[#0A0E17]/80 border border-[#243147] rounded-lg px-2.5 py-2">
                <div className="flex items-center justify-between gap-1 font-sans text-[10px] font-bold uppercase text-[#00D2FF]">
                  <span>Sell Out Hari Ini</span>
                  <span className="font-mono text-[9.5px] text-slate-400">
                    {formatCompactDateId(showcaseReportDate)}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-black text-white mt-0.5">
                  {formatRupiah(showcaseTodaySellOutValue)}
                </div>
                <div className="text-[10.5px] text-cyan-300">
                  {formatNumber(showcaseTodaySellOutPcs)} pcs
                </div>
              </div>

              <div className="bg-[#0A0E17]/80 border border-[#243147] rounded-lg px-2.5 py-2">
                <div className="flex items-center justify-between gap-1 font-sans text-[10px] font-bold uppercase text-cyan-200">
                  <span>Sell Out Bulan Ini</span>
                  {derivedDailySummary && (
                    <span className="font-mono text-[9.5px] text-slate-400">
                      01–{showcaseReportDate.slice(8, 10)}/{showcaseReportDate.slice(5, 7)}
                    </span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-black text-white mt-0.5">
                  {formatRupiah(showcaseMonthSellOutValue)}
                </div>
                <div className="text-[10.5px] text-slate-300">
                  {formatNumber(showcaseMonthSellOutPcs)} pcs · {showcaseSellOutValAchPct}%
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#1E293B]">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-lg bg-[#FF6B00]/15 border border-[#FF6B00]/30 text-[#FF6B00] shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Grafik {chartViewMode === 'daily' ? 'Harian' : 'Mingguan'} — {s.reportTitle}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Perbandingan Sell In &amp; Sell Out beserta Growth Harian (DoD) dan Growth Mingguan (WoW)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#0D131F] border border-[#243147] rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setChartViewMode('daily');
                  setHoveredChartIdx(null);
                }}
                className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  chartViewMode === 'daily'
                    ? 'bg-[#FF6B00] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Grafik Harian
              </button>
              <button
                type="button"
                onClick={() => {
                  setChartViewMode('weekly');
                  setHoveredChartIdx(null);
                }}
                className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  chartViewMode === 'weekly'
                    ? 'bg-[#FF6B00] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Grafik Mingguan
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#0D131F] border border-[#243147] rounded-lg">
              <button
                type="button"
                onClick={() => setChartUnitMode('value')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  chartUnitMode === 'value'
                    ? 'bg-[#00D2FF] text-[#0A0E17]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Value (Rp)
              </button>
              <button
                type="button"
                onClick={() => setChartUnitMode('pcs')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  chartUnitMode === 'pcs'
                    ? 'bg-[#00D2FF] text-[#0A0E17]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Qty (Pcs)
              </button>
            </div>
          </div>
        </div>

        {chartPoints.length === 0 ? (
          <div className="py-8 text-center flex flex-col items-center gap-2.5">
            <p className="text-xs text-slate-300 font-semibold">
              Belum ada data harian tersimpan untuk ditampilkan di grafik.
            </p>
            <p className="text-[11px] text-slate-400 max-w-md">
              Isi angka Sell In &amp; Sell Out Hari Ini pada form manual di atas lalu klik{' '}
              <span className="text-[#FF6B00] font-bold">Simpan ke Rincian Harian</span> atau klik{' '}
              <span className="text-cyan-300 font-bold">Tambah Baris Harian</span> di bawah.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {activePoint && (
              <div className="bg-[#0D131F] border border-[#243147] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
                <div className="font-sans">
                  <span className="font-extrabold text-white">{activePoint.subLabel}</span>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <span>
                    <span className="font-sans text-slate-400 mr-1">Sell In:</span>
                    <span className="font-bold text-[#FF6B00]">
                      {formatRupiah(activePoint.sellInValue)}
                    </span>
                    <span className="text-slate-400 ml-1">
                      ({formatNumber(activePoint.sellInPcs)} pcs)
                    </span>
                  </span>
                  <span>
                    <span className="font-sans text-slate-400 mr-1">Sell Out:</span>
                    <span className="font-bold text-[#00D2FF]">
                      {formatRupiah(activePoint.sellOutValue)}
                    </span>
                    <span className="text-slate-400 ml-1">
                      ({formatNumber(activePoint.sellOutPcs)} pcs)
                    </span>
                  </span>
                  {chartViewMode === 'daily' && (
                    <span>
                      <span className="font-sans text-slate-400 mr-1">Growth Harian:</span>
                      <span
                        className={`font-bold ${
                          (activePoint.dailyGrowthIn ?? 0) >= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        In {formatGrowthBadge(activePoint.dailyGrowthIn)}
                      </span>
                      <span className="text-slate-500 mx-1">/</span>
                      <span
                        className={`font-bold ${
                          (activePoint.dailyGrowthOut ?? 0) >= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        Out {formatGrowthBadge(activePoint.dailyGrowthOut)}
                      </span>
                    </span>
                  )}
                  <span>
                    <span className="font-sans text-slate-400 mr-1">Growth Mingguan:</span>
                    <span
                      className={`font-bold ${
                        (activePoint.weeklyGrowthIn ?? 0) >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      In {formatGrowthBadge(activePoint.weeklyGrowthIn)}
                    </span>
                    <span className="text-slate-500 mx-1">/</span>
                    <span
                      className={`font-bold ${
                        (activePoint.weeklyGrowthOut ?? 0) >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      Out {formatGrowthBadge(activePoint.weeklyGrowthOut)}
                    </span>
                  </span>
                </div>
              </div>
            )}

            <div className="overflow-x-auto pb-1">
              <div className="min-w-[540px] flex items-end gap-2 h-52 px-2 pt-6 pb-2 bg-[#0D131F] border border-[#1E293B] rounded-xl">
                {chartPoints.map((pt, idx) => {
                  const inHeight =
                    pt.sellIn > 0 ? Math.max(8, Math.round((pt.sellIn / maxChartVal) * 140)) : 4;
                  const outHeight =
                    pt.sellOut > 0 ? Math.max(8, Math.round((pt.sellOut / maxChartVal) * 140)) : 4;
                  const isHighlighted =
                    hoveredChartIdx === idx ||
                    (hoveredChartIdx === null && idx === chartPoints.length - 1);

                  return (
                    <button
                      key={pt.key}
                      type="button"
                      onMouseEnter={() => setHoveredChartIdx(idx)}
                      onFocus={() => setHoveredChartIdx(idx)}
                      className={`flex-1 min-w-[44px] flex flex-col items-center justify-end gap-1 rounded-lg px-1 py-1.5 transition-colors cursor-pointer ${
                        isHighlighted ? 'bg-[#172236]' : 'hover:bg-[#131C2D]'
                      }`}
                    >
                      <div className="w-full flex items-end justify-center gap-1.5 h-36">
                        <div
                          style={{ height: `${inHeight}px` }}
                          title={`Sell In ${pt.subLabel}: ${
                            chartUnitMode === 'value'
                              ? formatRupiah(pt.sellInValue)
                              : `${formatNumber(pt.sellInPcs)} pcs`
                          }`}
                          className={`w-3.5 sm:w-4 rounded-t-sm transition-all ${
                            pt.sellIn > 0 ? 'bg-[#FF6B00]' : 'bg-slate-700/50'
                          }`}
                        />
                        <div
                          style={{ height: `${outHeight}px` }}
                          title={`Sell Out ${pt.subLabel}: ${
                            chartUnitMode === 'value'
                              ? formatRupiah(pt.sellOutValue)
                              : `${formatNumber(pt.sellOutPcs)} pcs`
                          }`}
                          className={`w-3.5 sm:w-4 rounded-t-sm transition-all ${
                            pt.sellOut > 0 ? 'bg-[#00D2FF]' : 'bg-slate-700/50'
                          }`}
                        />
                      </div>
                      <span className="text-[10px] font-mono tabular-nums font-bold text-slate-200 whitespace-nowrap">
                        {pt.label}
                      </span>
                      <span
                        className={`text-[9.5px] font-mono tabular-nums font-bold whitespace-nowrap ${
                          (chartViewMode === 'daily' ? pt.dailyGrowthOut : pt.weeklyGrowthOut) ===
                          null
                            ? 'text-slate-500'
                            : (chartViewMode === 'daily'
                                ? pt.dailyGrowthOut!
                                : pt.weeklyGrowthOut!) >= 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {formatGrowthBadge(
                          chartViewMode === 'daily' ? pt.dailyGrowthOut : pt.weeklyGrowthOut
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#FF6B00]" />
                Sell In
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#00D2FF]" />
                Sell Out
              </span>
              <span>
                Label % di bawah tanggal/minggu menunjukkan Growth Sell Out (
                {chartViewMode === 'daily' ? 'Harian / DoD' : 'Mingguan / WoW'}). Arahkan kursor ke batang grafik untuk detail lengkap.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* RINGKASAN GROWTH MINGGUAN */}
      {computedWeekly.length > 0 && (
        <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1E293B]">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Rekapitulasi Growth Mingguan ({computedWeekly.length} Minggu)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Akumulasi mingguan Sell In &amp; Sell Out beserta Growth Mingguan (WoW %)
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="text-[10.5px] uppercase text-slate-400 border-b border-[#1E293B]">
                  <th className="py-2 pr-3">Minggu</th>
                  <th className="py-2 px-2.5">Rentang Tanggal</th>
                  <th className="py-2 px-2.5 text-right text-[#FF6B00]">Sell In (Value)</th>
                  <th className="py-2 px-2.5 text-right text-[#FF6B00]">Sell In (Pcs)</th>
                  <th className="py-2 px-2.5 text-right">Growth Mingguan In</th>
                  <th className="py-2 px-2.5 text-right text-[#00D2FF]">Sell Out (Value)</th>
                  <th className="py-2 px-2.5 text-right text-[#00D2FF]">Sell Out (Pcs)</th>
                  <th className="py-2 pl-2.5 text-right">Growth Mingguan Out</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2334] font-mono tabular-nums">
                {computedWeekly.map((w) => (
                  <tr key={w.weekKey} className="hover:bg-[#172033]">
                    <td className="py-2 pr-3 font-sans font-bold text-white whitespace-nowrap">
                      {w.weekLabel}
                    </td>
                    <td className="py-2 px-2.5 text-slate-300 whitespace-nowrap">
                      {w.dateRangeLabel} ({w.dayCount} hari)
                    </td>
                    <td className="py-2 px-2.5 text-right font-bold text-amber-300 whitespace-nowrap">
                      {formatRupiah(w.sellInValue)}
                    </td>
                    <td className="py-2 px-2.5 text-right text-slate-200 whitespace-nowrap">
                      {formatNumber(w.sellInPcs)} pcs
                    </td>
                    <td
                      className={`py-2 px-2.5 text-right font-bold whitespace-nowrap ${
                        w.sellInWeeklyGrowthPct === null
                          ? 'text-slate-500'
                          : w.sellInWeeklyGrowthPct >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {formatGrowthBadge(w.sellInWeeklyGrowthPct)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-bold text-cyan-300 whitespace-nowrap">
                      {formatRupiah(w.sellOutValue)}
                    </td>
                    <td className="py-2 px-2.5 text-right text-slate-200 whitespace-nowrap">
                      {formatNumber(w.sellOutPcs)} pcs
                    </td>
                    <td
                      className={`py-2 pl-2.5 text-right font-bold whitespace-nowrap ${
                        w.sellOutWeeklyGrowthPct === null
                          ? 'text-slate-500'
                          : w.sellOutWeeklyGrowthPct >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {formatGrowthBadge(w.sellOutWeeklyGrowthPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TABEL RINCIAN HARIAN (EDITABLE + TARGET HARIAN ÷ 30 + ACHIEVEMENT % + GROWTH HARIAN & MINGGUAN + TOTAL VALUE & PCS DI BAWAH) */}
      <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1E293B]">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
              Rincian Harian — Growth Harian &amp; Growth Mingguan (Bisa Diedit)
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
              {formatNumber(computedDaily.length)} hari tercatat · Target Harian otomatis = Target Bulanan ÷ 30 hari (bulat ke atas)
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setNewRowDraft({
                date: s.activeDate || new Date().toISOString().slice(0, 10),
                sellInValue: 0,
                sellInPcs: 0,
                sellOutValue: 0,
                sellOutPcs: 0,
                notes: '',
              });
              setIsAddingRow((prev) => !prev);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#EA580C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Baris Harian</span>
          </button>
        </div>

        {/* Info Strip Target Harian Otomatis (Target Bulanan ÷ 30 Hari) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 font-mono tabular-nums">
          <div className="bg-[#0D131F] border border-[#243147] rounded-lg px-3 py-2 flex items-center justify-between gap-3">
            <div className="font-sans">
              <div className="text-[10.5px] font-extrabold uppercase text-[#FF6B00]">
                Target Harian Sell In (÷ 30 Hari)
              </div>
              <div className="text-[10.5px] text-slate-400">
                Dari Target Bulanan {formatCompactIdr(s.targetSellInValue)} ({formatNumber(s.targetSellInPcs)} pcs)
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-black text-amber-300">
                {dailyTargetInValDisplay > 0 ? formatRupiah(dailyTargetInValDisplay) : '—'}
              </div>
              <div className="text-[10.5px] text-slate-300">
                {dailyTargetInPcsRaw > 0 ? `${formatDailyTargetPcs(dailyTargetInPcsRaw)} pcs / hari` : 'Target 0'}
              </div>
            </div>
          </div>

          <div className="bg-[#0D131F] border border-[#243147] rounded-lg px-3 py-2 flex items-center justify-between gap-3">
            <div className="font-sans">
              <div className="text-[10.5px] font-extrabold uppercase text-[#00D2FF]">
                Target Harian Sell Out (÷ 30 Hari)
              </div>
              <div className="text-[10.5px] text-slate-400">
                Dari Target Bulanan {formatCompactIdr(s.targetSellOutValue)} ({formatNumber(s.targetSellOutPcs)} pcs)
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-black text-cyan-300">
                {dailyTargetOutValDisplay > 0 ? formatRupiah(dailyTargetOutValDisplay) : '—'}
              </div>
              <div className="text-[10.5px] text-slate-300">
                {dailyTargetOutPcsRaw > 0 ? `${formatDailyTargetPcs(dailyTargetOutPcsRaw)} pcs / hari` : 'Target 0'}
              </div>
            </div>
          </div>
        </div>

        {/* Inline Add New Daily Row Form (Auto-Pcs Enabled) */}
        {isAddingRow && (
          <div className="bg-[#0D131F] border border-[#FF6B00]/50 rounded-xl p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#FF6B00] uppercase">
                Tambah / Perbarui Data Harian (Isi Value → Pcs Otomatis)
              </span>
              <button
                type="button"
                onClick={() => setIsAddingRow(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 text-xs">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-slate-400">Tanggal</label>
                <input
                  type="date"
                  value={newRowDraft.date}
                  onChange={(e) => setNewRowDraft((d) => ({ ...d, date: e.target.value }))}
                  className="bg-[#121926] border border-[#243147] rounded-lg px-2.5 py-1.5 font-mono text-white outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-[#FF6B00]">
                  Sell In Value (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={newRowDraft.sellInValue || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const val = parseNumericInput(e.target.value);
                    setNewRowDraft((d) => ({
                      ...d,
                      sellInValue: val,
                      sellInPcs: calcAutoPcsFromValue(val, sellInUnitPrice),
                    }));
                  }}
                  className="bg-[#121926] border border-[#243147] rounded-lg px-2.5 py-1.5 font-mono text-white outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-amber-300">
                  Sell In (Pcs Auto)
                </label>
                <input
                  type="number"
                  min={0}
                  value={newRowDraft.sellInPcs || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const pcs = parseNumericInput(e.target.value);
                    setNewRowDraft((d) => ({
                      ...d,
                      sellInPcs: pcs,
                      sellInValue: calcAutoValueFromPcs(pcs, sellInUnitPrice),
                    }));
                  }}
                  className="bg-[#121926] border border-[#243147] rounded-lg px-2.5 py-1.5 font-mono text-amber-200 outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-[#00D2FF]">
                  Sell Out Value (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={newRowDraft.sellOutValue || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const val = parseNumericInput(e.target.value);
                    setNewRowDraft((d) => ({
                      ...d,
                      sellOutValue: val,
                      sellOutPcs: calcAutoPcsFromValue(val, sellOutUnitPrice),
                    }));
                  }}
                  className="bg-[#121926] border border-[#243147] rounded-lg px-2.5 py-1.5 font-mono text-white outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-cyan-200">
                  Sell Out (Pcs Auto)
                </label>
                <input
                  type="number"
                  min={0}
                  value={newRowDraft.sellOutPcs || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const pcs = parseNumericInput(e.target.value);
                    setNewRowDraft((d) => ({
                      ...d,
                      sellOutPcs: pcs,
                      sellOutValue: calcAutoValueFromPcs(pcs, sellOutUnitPrice),
                    }));
                  }}
                  className="bg-[#121926] border border-[#243147] rounded-lg px-2.5 py-1.5 font-mono text-cyan-200 outline-none focus:border-[#FF6B00]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-slate-400">Catatan</label>
                <input
                  type="text"
                  value={newRowDraft.notes}
                  placeholder="Opsional..."
                  onChange={(e) => setNewRowDraft((d) => ({ ...d, notes: e.target.value }))}
                  className="bg-[#121926] border border-[#243147] rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#FF6B00]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddingRow(false)}
                className="px-3 py-1.5 rounded-lg bg-[#192234] border border-[#2A3952] text-xs font-bold text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleAddDailyRow}
                className="px-3.5 py-1.5 rounded-lg bg-[#FF6B00] hover:bg-[#EA580C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Simpan Baris</span>
              </button>
            </div>
          </div>
        )}

        {computedDaily.length === 0 ? (
          <div className="py-8 text-center flex flex-col items-center gap-2">
            <p className="text-xs font-semibold text-slate-300">
              Belum ada rincian harian yang dicatat.
            </p>
            <p className="text-[11px] text-slate-400">
              Klik <span className="text-[#FF6B00] font-bold">Simpan ke Rincian Harian</span> atau{' '}
              <span className="text-white font-bold">Tambah Baris Harian</span> untuk mulai melacak Growth Harian &amp; Growth Mingguan.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-auto max-h-[520px]">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-[#121926] z-10">
                  <tr className="text-[10.5px] uppercase text-slate-400 border-b border-[#1E293B]">
                    <th className="py-2.5 pr-2 text-center w-8">No</th>
                    <th className="py-2.5 pr-3 whitespace-nowrap">Tanggal · Minggu</th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap text-amber-200">
                      Target Harian In
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap text-[#FF6B00]">
                      Sell In (Rp / Pcs)
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap text-amber-300">
                      Achv In
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">
                      Growth Harian In
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">
                      Growth Mingguan In
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap text-cyan-200">
                      Target Harian Out
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap text-[#00D2FF]">
                      Sell Out (Rp / Pcs)
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap text-cyan-300">
                      Achv Out
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">
                      Growth Harian Out
                    </th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">
                      Growth Mingguan Out
                    </th>
                    <th className="py-2.5 px-2">Catatan</th>
                    <th className="py-2.5 pl-2 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2334] font-mono tabular-nums">
                  {[...computedDaily].reverse().map((row, idx) => {
                    const isEditing = editingRowId === row.id && rowDraft !== null;
                    const rowAchIn = calcNullableAchievementPct(
                      row.sellInValue,
                      dailyTargetInValRaw,
                      row.sellInPcs,
                      dailyTargetInPcsRaw
                    );
                    const rowAchOut = calcNullableAchievementPct(
                      row.sellOutValue,
                      dailyTargetOutValRaw,
                      row.sellOutPcs,
                      dailyTargetOutPcsRaw
                    );

                    if (isEditing && rowDraft) {
                      const draftAchIn = calcNullableAchievementPct(
                        rowDraft.sellInValue,
                        dailyTargetInValRaw,
                        rowDraft.sellInPcs,
                        dailyTargetInPcsRaw
                      );
                      const draftAchOut = calcNullableAchievementPct(
                        rowDraft.sellOutValue,
                        dailyTargetOutValRaw,
                        rowDraft.sellOutPcs,
                        dailyTargetOutPcsRaw
                      );

                      return (
                        <tr key={row.id} className="bg-[#162033]">
                          <td className="py-2 pr-2 text-center text-slate-400">{idx + 1}</td>
                          <td className="py-2 pr-2">
                            <input
                              type="date"
                              value={rowDraft.date}
                              onChange={(e) =>
                                setRowDraft((d) => (d ? { ...d, date: e.target.value } : d))
                              }
                              className="bg-[#0D131F] border border-[#334563] rounded px-2 py-1 text-xs text-white outline-none"
                            />
                          </td>
                          <td className="py-2 px-2 text-right whitespace-nowrap text-slate-300">
                            <div>{dailyTargetInValDisplay > 0 ? formatRupiah(dailyTargetInValDisplay) : '—'}</div>
                            <div className="text-[10px] text-slate-400">
                              {dailyTargetInPcsRaw > 0 ? `${formatDailyTargetPcs(dailyTargetInPcsRaw)} pcs` : ''}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right">
                            <div className="flex flex-col gap-1 items-end">
                              <input
                                type="number"
                                min={0}
                                value={rowDraft.sellInValue}
                                onChange={(e) => {
                                  const val = parseNumericInput(e.target.value);
                                  setRowDraft((d) =>
                                    d
                                      ? {
                                          ...d,
                                          sellInValue: val,
                                          sellInPcs: calcAutoPcsFromValue(val, sellInUnitPrice),
                                        }
                                      : d
                                  );
                                }}
                                className="w-28 bg-[#0D131F] border border-[#334563] rounded px-2 py-1 text-right text-xs text-[#FF6B00] outline-none"
                              />
                              <input
                                type="number"
                                min={0}
                                value={rowDraft.sellInPcs}
                                onChange={(e) => {
                                  const pcs = parseNumericInput(e.target.value);
                                  setRowDraft((d) =>
                                    d
                                      ? {
                                          ...d,
                                          sellInPcs: pcs,
                                          sellInValue: calcAutoValueFromPcs(pcs, sellInUnitPrice),
                                        }
                                      : d
                                  );
                                }}
                                className="w-20 bg-[#0D131F] border border-[#334563] rounded px-2 py-0.5 text-right text-[11px] text-amber-300 outline-none"
                              />
                            </div>
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-bold whitespace-nowrap ${
                              draftAchIn === null
                                ? 'text-slate-500'
                                : draftAchIn >= 100
                                ? 'text-emerald-400'
                                : draftAchIn >= 75
                                ? 'text-amber-300'
                                : 'text-rose-400'
                            }`}
                          >
                            {formatPctBadge(draftAchIn)}
                          </td>
                          <td colSpan={2} className="py-2 px-2 text-center font-sans text-slate-400">
                            Auto-hitung saat simpan
                          </td>
                          <td className="py-2 px-2 text-right whitespace-nowrap text-slate-300">
                            <div>{dailyTargetOutValDisplay > 0 ? formatRupiah(dailyTargetOutValDisplay) : '—'}</div>
                            <div className="text-[10px] text-slate-400">
                              {dailyTargetOutPcsRaw > 0 ? `${formatDailyTargetPcs(dailyTargetOutPcsRaw)} pcs` : ''}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right">
                            <div className="flex flex-col gap-1 items-end">
                              <input
                                type="number"
                                min={0}
                                value={rowDraft.sellOutValue}
                                onChange={(e) => {
                                  const val = parseNumericInput(e.target.value);
                                  setRowDraft((d) =>
                                    d
                                      ? {
                                          ...d,
                                          sellOutValue: val,
                                          sellOutPcs: calcAutoPcsFromValue(val, sellOutUnitPrice),
                                        }
                                      : d
                                  );
                                }}
                                className="w-28 bg-[#0D131F] border border-[#334563] rounded px-2 py-1 text-right text-xs text-[#00D2FF] outline-none"
                              />
                              <input
                                type="number"
                                min={0}
                                value={rowDraft.sellOutPcs}
                                onChange={(e) => {
                                  const pcs = parseNumericInput(e.target.value);
                                  setRowDraft((d) =>
                                    d
                                      ? {
                                          ...d,
                                          sellOutPcs: pcs,
                                          sellOutValue: calcAutoValueFromPcs(pcs, sellOutUnitPrice),
                                        }
                                      : d
                                  );
                                }}
                                className="w-20 bg-[#0D131F] border border-[#334563] rounded px-2 py-0.5 text-right text-[11px] text-cyan-200 outline-none"
                              />
                            </div>
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-bold whitespace-nowrap ${
                              draftAchOut === null
                                ? 'text-slate-500'
                                : draftAchOut >= 100
                                ? 'text-emerald-400'
                                : draftAchOut >= 75
                                ? 'text-amber-300'
                                : 'text-rose-400'
                            }`}
                          >
                            {formatPctBadge(draftAchOut)}
                          </td>
                          <td colSpan={2} className="py-2 px-2 text-center font-sans text-slate-400">
                            Auto-hitung saat simpan
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={rowDraft.notes}
                              onChange={(e) =>
                                setRowDraft((d) => (d ? { ...d, notes: e.target.value } : d))
                              }
                              className="w-full min-w-[110px] bg-[#0D131F] border border-[#334563] rounded px-2 py-1 text-xs font-sans text-white outline-none"
                            />
                          </td>
                          <td className="py-2 pl-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={handleSaveEditRow}
                                title="Simpan baris"
                                className="p-1.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRowId(null);
                                  setRowDraft(null);
                                }}
                                title="Batal edit"
                                className="p-1.5 rounded bg-slate-700/40 text-slate-300 hover:bg-slate-700 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={row.id} className="hover:bg-[#172033] transition-colors">
                        <td className="py-2.5 pr-2 text-center font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <div className="font-bold text-white">{formatShortDateId(row.date)}</div>
                          <div className="font-sans text-[10.5px] text-slate-400">
                            {row.weekLabel}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          <div className="text-slate-200 font-semibold">
                            {dailyTargetInValDisplay > 0 ? formatRupiah(dailyTargetInValDisplay) : '—'}
                          </div>
                          <div className="text-[10.5px] text-slate-400">
                            {dailyTargetInPcsRaw > 0 ? `${formatDailyTargetPcs(dailyTargetInPcsRaw)} pcs` : '—'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          <div className="font-bold text-amber-300">
                            {formatRupiah(row.sellInValue)}
                          </div>
                          <div className="text-[10.5px] text-slate-400">
                            {formatNumber(row.sellInPcs)} pcs
                          </div>
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-extrabold whitespace-nowrap ${
                            rowAchIn === null
                              ? 'text-slate-500'
                              : rowAchIn >= 100
                              ? 'text-emerald-400'
                              : rowAchIn >= 75
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatPctBadge(rowAchIn)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-bold whitespace-nowrap ${
                            row.sellInDailyGrowthPct === null
                              ? 'text-slate-500'
                              : row.sellInDailyGrowthPct >= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatGrowthBadge(row.sellInDailyGrowthPct)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-bold whitespace-nowrap ${
                            row.sellInWeeklyGrowthPct === null
                              ? 'text-slate-500'
                              : row.sellInWeeklyGrowthPct >= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatGrowthBadge(row.sellInWeeklyGrowthPct)}
                        </td>
                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          <div className="text-slate-200 font-semibold">
                            {dailyTargetOutValDisplay > 0 ? formatRupiah(dailyTargetOutValDisplay) : '—'}
                          </div>
                          <div className="text-[10.5px] text-slate-400">
                            {dailyTargetOutPcsRaw > 0 ? `${formatDailyTargetPcs(dailyTargetOutPcsRaw)} pcs` : '—'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          <div className="font-bold text-cyan-300">
                            {formatRupiah(row.sellOutValue)}
                          </div>
                          <div className="text-[10.5px] text-slate-400">
                            {formatNumber(row.sellOutPcs)} pcs
                          </div>
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-extrabold whitespace-nowrap ${
                            rowAchOut === null
                              ? 'text-slate-500'
                              : rowAchOut >= 100
                              ? 'text-emerald-400'
                              : rowAchOut >= 75
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatPctBadge(rowAchOut)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-bold whitespace-nowrap ${
                            row.sellOutDailyGrowthPct === null
                              ? 'text-slate-500'
                              : row.sellOutDailyGrowthPct >= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatGrowthBadge(row.sellOutDailyGrowthPct)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-bold whitespace-nowrap ${
                            row.sellOutWeeklyGrowthPct === null
                              ? 'text-slate-500'
                              : row.sellOutWeeklyGrowthPct >= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatGrowthBadge(row.sellOutWeeklyGrowthPct)}
                        </td>
                        <td className="py-2.5 px-2 font-sans text-slate-300 max-w-[160px] truncate">
                          {row.notes || '—'}
                        </td>
                        <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditRow(row)}
                              title="Edit baris ini"
                              className="p-1.5 rounded bg-[#192234] hover:bg-[#233049] border border-[#2A3952] text-slate-300 hover:text-white cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(row.id)}
                              title="Hapus baris ini"
                              className="p-1.5 rounded bg-[#192234] hover:bg-rose-500/20 border border-[#2A3952] hover:border-rose-500/40 text-slate-400 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="sticky bottom-0 bg-[#0D131F] z-10 border-t-2 border-[#2D3E5D] font-mono tabular-nums">
                  <tr>
                    <td
                      colSpan={2}
                      className="py-2.5 pr-3 font-sans text-[11px] font-black uppercase tracking-wider text-white whitespace-nowrap"
                    >
                      TOTAL ({formatNumber(computedDaily.length)} Hari)
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">
                      <div className="font-bold text-slate-200">
                        {periodTargetInVal > 0 ? formatRupiah(Math.round(periodTargetInVal)) : '—'}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {periodTargetInPcs > 0 ? `${formatDailyTargetPcs(periodTargetInPcs)} pcs` : '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">
                      <div className="font-black text-[#FF6B00]">
                        {formatRupiah(dailyTotals.sellInValue)}
                      </div>
                      <div className="text-[11px] font-bold text-amber-200">
                        {formatNumber(dailyTotals.sellInPcs)} pcs
                      </div>
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-black whitespace-nowrap ${
                        totalDailyAchInPct === null
                          ? 'text-slate-500'
                          : totalDailyAchInPct >= 100
                          ? 'text-emerald-400'
                          : totalDailyAchInPct >= 75
                          ? 'text-amber-300'
                          : 'text-rose-400'
                      }`}
                    >
                      {formatPctBadge(totalDailyAchInPct)}
                    </td>
                    <td colSpan={2} className="py-2.5 px-2 text-right font-sans text-[10.5px] text-slate-400">
                      Total Sell In ({formatNumber(computedDaily.length)}h)
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">
                      <div className="font-bold text-slate-200">
                        {periodTargetOutVal > 0 ? formatRupiah(Math.round(periodTargetOutVal)) : '—'}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {periodTargetOutPcs > 0 ? `${formatDailyTargetPcs(periodTargetOutPcs)} pcs` : '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">
                      <div className="font-black text-[#00D2FF]">
                        {formatRupiah(dailyTotals.sellOutValue)}
                      </div>
                      <div className="text-[11px] font-bold text-cyan-200">
                        {formatNumber(dailyTotals.sellOutPcs)} pcs
                      </div>
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-black whitespace-nowrap ${
                        totalDailyAchOutPct === null
                          ? 'text-slate-500'
                          : totalDailyAchOutPct >= 100
                          ? 'text-emerald-400'
                          : totalDailyAchOutPct >= 75
                          ? 'text-amber-300'
                          : 'text-rose-400'
                      }`}
                    >
                      {formatPctBadge(totalDailyAchOutPct)}
                    </td>
                    <td colSpan={4} className="py-2.5 px-2 text-right font-sans text-[10.5px] text-slate-400">
                      Total Sell Out ({formatNumber(computedDaily.length)}h)
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Bottom Summary Cards Total Value & Pcs Rincian Harian + Target Harian & Achv */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#1E293B] font-mono tabular-nums">
              <div className="bg-[#0D131F] border border-[#FF6B00]/30 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="font-sans">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#FF6B00]">
                    Total Sell In (Rincian Harian)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {formatNumber(computedDaily.length)} hari · Target/hari{' '}
                    {dailyTargetInValDisplay > 0 ? formatCompactIdr(dailyTargetInValDisplay) : '—'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-amber-300">
                    {formatRupiah(dailyTotals.sellInValue)}
                  </div>
                  <div className="text-xs font-bold text-white">
                    {formatNumber(dailyTotals.sellInPcs)} pcs
                    {totalDailyAchInPct !== null && (
                      <span
                        className={`ml-1.5 ${
                          totalDailyAchInPct >= 100
                            ? 'text-emerald-400'
                            : totalDailyAchInPct >= 75
                            ? 'text-amber-300'
                            : 'text-rose-400'
                        }`}
                      >
                        · Achv {formatPctBadge(totalDailyAchInPct)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-[#0D131F] border border-[#00D2FF]/30 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="font-sans">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#00D2FF]">
                    Total Sell Out (Rincian Harian)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {formatNumber(computedDaily.length)} hari · Target/hari{' '}
                    {dailyTargetOutValDisplay > 0 ? formatCompactIdr(dailyTargetOutValDisplay) : '—'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-cyan-300">
                    {formatRupiah(dailyTotals.sellOutValue)}
                  </div>
                  <div className="text-xs font-bold text-white">
                    {formatNumber(dailyTotals.sellOutPcs)} pcs
                    {totalDailyAchOutPct !== null && (
                      <span
                        className={`ml-1.5 ${
                          totalDailyAchOutPct >= 100
                            ? 'text-emerald-400'
                            : totalDailyAchOutPct >= 75
                            ? 'text-amber-300'
                            : 'text-rose-400'
                        }`}
                      >
                        · Achv {formatPctBadge(totalDailyAchOutPct)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
});
