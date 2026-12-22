import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Search,
  Store,
  TrendingDown,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types/dashboard';
import {
  ReviewSkuDropItem,
  ReviewSkuLensData,
  ReviewSkuStoreDropDetail,
  ReviewStoreDropSummary,
} from '../services/executiveDashboardService';
import { formatNumber, formatRupiah } from '../utils/analytics';
import { formatCompactIdr } from './ExecutiveDashboardWidgets';

type ChannelFocusMode = 'all' | 'sell_out' | 'sell_in';
type DropSortMode = 'value_drop' | 'pct_drop' | 'qty_drop';
type StoreSortMode = 'value_drop' | 'pct_drop' | 'sku_count';

function formatPctDelta(pct: number): string {
  if (!Number.isFinite(pct) || pct === 0) return '0,0%';
  const rounded = Math.round(pct * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1).replace('.', ',')}%`;
}

export const ExecutiveDashboardReviewSkuPanel: React.FC<{
  reviewSkuData: ReviewSkuLensData;
  ketFilter: string;
  onNavigateTab: (tab: ActiveTab) => void;
  onSyncGoogleSheet?: () => void;
  isSyncingSheet?: boolean;
  dataSourceType?: 'sample' | 'google_sheet' | 'imported_csv';
}> = React.memo(
  ({
    reviewSkuData,
    ketFilter,
    onNavigateTab,
    onSyncGoogleSheet,
    isSyncingSheet = false,
    dataSourceType = 'sample',
  }) => {
    const normalizedKet = (ketFilter || 'ALL').trim().toUpperCase();

    const [focusMode, setFocusMode] = useState<ChannelFocusMode>(() =>
      normalizedKet === 'SELL OUT'
        ? 'sell_out'
        : normalizedKet === 'SELL IN'
        ? 'sell_in'
        : 'all'
    );
    const [sortMode, setSortMode] = useState<DropSortMode>('value_drop');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const deferredSearchQuery = useDeferredValue(searchQuery);
    const [rowLimit, setRowLimit] = useState<number>(50);

    const [expandedTopKey, setExpandedTopKey] = useState<string | null>(null);
    const [expandedSkuKey, setExpandedSkuKey] = useState<string | null>(null);

    const [storeSearchQuery, setStoreSearchQuery] = useState<string>('');
    const deferredStoreSearchQuery = useDeferredValue(storeSearchQuery);
    const [storeSortMode, setStoreSortMode] = useState<StoreSortMode>('value_drop');
    const [storeRowLimit, setStoreRowLimit] = useState<number>(50);
    const [expandedStoreKey, setExpandedStoreKey] = useState<string | null>(null);

    useEffect(() => {
      if (normalizedKet === 'SELL OUT') {
        setFocusMode('sell_out');
      } else if (normalizedKet === 'SELL IN') {
        setFocusMode('sell_in');
      } else {
        setFocusMode('all');
      }
    }, [normalizedKet]);

    const topSellOutDrop = reviewSkuData.sellOutDroppedSkus[0] || null;
    const topSellInDrop = reviewSkuData.sellInDroppedSkus[0] || null;

    const baseSkuList = useMemo<ReviewSkuDropItem[]>(() => {
      if (focusMode === 'sell_out') return reviewSkuData.sellOutDroppedSkus;
      if (focusMode === 'sell_in') return reviewSkuData.sellInDroppedSkus;
      return reviewSkuData.combinedDroppedSkus;
    }, [focusMode, reviewSkuData]);

    const filteredAndSortedSkus = useMemo(() => {
      const q = deferredSearchQuery.trim().toLowerCase();
      const filtered = q
        ? baseSkuList.filter(
            (item) =>
              item.sku.toLowerCase().includes(q) ||
              item.brand.toLowerCase().includes(q) ||
              item.category.toLowerCase().includes(q) ||
              item.combinedDroppedStores.some((st) =>
                st.storeName.toLowerCase().includes(q)
              )
          )
        : [...baseSkuList];

      filtered.sort((a, b) => {
        if (focusMode === 'sell_out') {
          if (sortMode === 'pct_drop') {
            if (a.sellOutDropPct !== b.sellOutDropPct) return a.sellOutDropPct - b.sellOutDropPct;
            return b.sellOutDrop - a.sellOutDrop;
          }
          if (sortMode === 'qty_drop') {
            const aQtyDrop = a.prevSellOutQty - a.currSellOutQty;
            const bQtyDrop = b.prevSellOutQty - b.currSellOutQty;
            if (bQtyDrop !== aQtyDrop) return bQtyDrop - aQtyDrop;
            return b.sellOutDrop - a.sellOutDrop;
          }
          if (b.sellOutDrop !== a.sellOutDrop) return b.sellOutDrop - a.sellOutDrop;
          return a.sellOutDropPct - b.sellOutDropPct;
        }

        if (focusMode === 'sell_in') {
          if (sortMode === 'pct_drop') {
            if (a.sellInDropPct !== b.sellInDropPct) return a.sellInDropPct - b.sellInDropPct;
            return b.sellInDrop - a.sellInDrop;
          }
          if (sortMode === 'qty_drop') {
            const aQtyDrop = a.prevSellInQty - a.currSellInQty;
            const bQtyDrop = b.prevSellInQty - b.currSellInQty;
            if (bQtyDrop !== aQtyDrop) return bQtyDrop - aQtyDrop;
            return b.sellInDrop - a.sellInDrop;
          }
          if (b.sellInDrop !== a.sellInDrop) return b.sellInDrop - a.sellInDrop;
          return a.sellInDropPct - b.sellInDropPct;
        }

        if (sortMode === 'pct_drop') {
          const aMinPct = Math.min(
            a.sellOutDrop > 0 ? a.sellOutDropPct : 0,
            a.sellInDrop > 0 ? a.sellInDropPct : 0
          );
          const bMinPct = Math.min(
            b.sellOutDrop > 0 ? b.sellOutDropPct : 0,
            b.sellInDrop > 0 ? b.sellInDropPct : 0
          );
          if (aMinPct !== bMinPct) return aMinPct - bMinPct;
          return b.maxChannelDrop - a.maxChannelDrop;
        }
        if (sortMode === 'qty_drop') {
          const aMaxQtyDrop = Math.max(
            Math.max(0, a.prevSellOutQty - a.currSellOutQty),
            Math.max(0, a.prevSellInQty - a.currSellInQty)
          );
          const bMaxQtyDrop = Math.max(
            Math.max(0, b.prevSellOutQty - b.currSellOutQty),
            Math.max(0, b.prevSellInQty - b.currSellInQty)
          );
          if (bMaxQtyDrop !== aMaxQtyDrop) return bMaxQtyDrop - aMaxQtyDrop;
          return b.maxChannelDrop - a.maxChannelDrop;
        }
        if (b.maxChannelDrop !== a.maxChannelDrop) return b.maxChannelDrop - a.maxChannelDrop;
        return b.sellOutDrop + b.sellInDrop - (a.sellOutDrop + a.sellInDrop);
      });

      return filtered;
    }, [baseSkuList, focusMode, deferredSearchQuery, sortMode]);

    const visibleSkus = useMemo(() => {
      if (rowLimit <= 0) return filteredAndSortedSkus;
      return filteredAndSortedSkus.slice(0, rowLimit);
    }, [filteredAndSortedSkus, rowLimit]);

    // TOP 10 Penurunan Sell Out & Sell In Tertinggi
    const top10SellOut = useMemo(
      () => reviewSkuData.sellOutDroppedSkus.slice(0, 10),
      [reviewSkuData.sellOutDroppedSkus]
    );
    const top10SellIn = useMemo(
      () => reviewSkuData.sellInDroppedSkus.slice(0, 10),
      [reviewSkuData.sellInDroppedSkus]
    );

    const maxTop10SellOutDrop = top10SellOut[0]?.sellOutDrop || 1;
    const maxTop10SellInDrop = top10SellIn[0]?.sellInDrop || 1;

    // Dedicated Store-Level Drop List ("Rincian Toko yang Mengalami Penurunan")
    const baseStoreList = useMemo<ReviewStoreDropSummary[]>(() => {
      if (focusMode === 'sell_out') return reviewSkuData.sellOutDroppedStoresList;
      if (focusMode === 'sell_in') return reviewSkuData.sellInDroppedStoresList;
      return reviewSkuData.combinedDroppedStoresList;
    }, [focusMode, reviewSkuData]);

    const filteredAndSortedStores = useMemo(() => {
      const q = deferredStoreSearchQuery.trim().toLowerCase();
      const filtered = q
        ? baseStoreList.filter(
            (st) =>
              st.storeName.toLowerCase().includes(q) ||
              st.region.toLowerCase().includes(q) ||
              st.salesName.toLowerCase().includes(q) ||
              st.baName.toLowerCase().includes(q) ||
              st.droppedSkus.some((sk) => sk.sku.toLowerCase().includes(q))
          )
        : [...baseStoreList];

      filtered.sort((a, b) => {
        if (focusMode === 'sell_out') {
          if (storeSortMode === 'pct_drop') {
            if (a.sellOutDropPct !== b.sellOutDropPct) return a.sellOutDropPct - b.sellOutDropPct;
            return b.sellOutDrop - a.sellOutDrop;
          }
          if (storeSortMode === 'sku_count') {
            if (b.sellOutDroppedSkuCount !== a.sellOutDroppedSkuCount) {
              return b.sellOutDroppedSkuCount - a.sellOutDroppedSkuCount;
            }
            return b.sellOutDrop - a.sellOutDrop;
          }
          return b.sellOutDrop - a.sellOutDrop;
        }
        if (focusMode === 'sell_in') {
          if (storeSortMode === 'pct_drop') {
            if (a.sellInDropPct !== b.sellInDropPct) return a.sellInDropPct - b.sellInDropPct;
            return b.sellInDrop - a.sellInDrop;
          }
          if (storeSortMode === 'sku_count') {
            if (b.sellInDroppedSkuCount !== a.sellInDroppedSkuCount) {
              return b.sellInDroppedSkuCount - a.sellInDroppedSkuCount;
            }
            return b.sellInDrop - a.sellInDrop;
          }
          return b.sellInDrop - a.sellInDrop;
        }
        if (storeSortMode === 'pct_drop') {
          const aMinPct = Math.min(
            a.sellOutDrop > 0 ? a.sellOutDropPct : 0,
            a.sellInDrop > 0 ? a.sellInDropPct : 0
          );
          const bMinPct = Math.min(
            b.sellOutDrop > 0 ? b.sellOutDropPct : 0,
            b.sellInDrop > 0 ? b.sellInDropPct : 0
          );
          if (aMinPct !== bMinPct) return aMinPct - bMinPct;
          return b.maxChannelDrop - a.maxChannelDrop;
        }
        if (storeSortMode === 'sku_count') {
          if (b.droppedSkus.length !== a.droppedSkus.length) {
            return b.droppedSkus.length - a.droppedSkus.length;
          }
          return b.maxChannelDrop - a.maxChannelDrop;
        }
        return b.maxChannelDrop - a.maxChannelDrop;
      });

      return filtered;
    }, [baseStoreList, focusMode, deferredStoreSearchQuery, storeSortMode]);

    const visibleStores = useMemo(() => {
      if (storeRowLimit <= 0) return filteredAndSortedStores;
      return filteredAndSortedStores.slice(0, storeRowLimit);
    }, [filteredAndSortedStores, storeRowLimit]);

    const sourceLabel =
      dataSourceType === 'google_sheet'
        ? 'Google Sheet Terhubung'
        : dataSourceType === 'imported_csv'
        ? 'Impor CSV Terhubung'
        : 'Dataset Lokal (Belum Sync Google Sheet)';

    const renderSkuStoreBreakdown = (
      item: ReviewSkuDropItem,
      channel: 'sell_out' | 'sell_in' | 'all'
    ) => {
      const stores: ReviewSkuStoreDropDetail[] =
        channel === 'sell_out'
          ? item.sellOutDroppedStores
          : channel === 'sell_in'
          ? item.sellInDroppedStores
          : item.combinedDroppedStores;

      if (stores.length === 0) {
        return (
          <p className="text-[11px] text-slate-400 py-2">
            Tidak ada toko individu dengan penurunan pada saluran ini.
          </p>
        );
      }

      return (
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] text-left border-collapse">
            <thead>
              <tr className="text-[10px] uppercase text-slate-400 border-b border-[#243147]">
                <th className="py-1.5 pr-2 text-center w-7">No</th>
                <th className="py-1.5 pr-3">Nama Toko</th>
                <th className="py-1.5 px-2">Area · Sales · BA</th>
                <th className="py-1.5 px-2 text-right whitespace-nowrap">Bulan Lalu</th>
                <th className="py-1.5 px-2 text-right whitespace-nowrap">Bulan Ini</th>
                <th className="py-1.5 px-2 text-right whitespace-nowrap text-rose-300">
                  Penurunan
                </th>
                <th className="py-1.5 px-2 text-right whitespace-nowrap">% Turun</th>
                <th className="py-1.5 pl-2 text-right whitespace-nowrap">Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D283D] font-mono tabular-nums">
              {stores.map((st, sIdx) => {
                const useOut =
                  channel === 'sell_out' ||
                  (channel === 'all' && st.dominantDropChannel === 'SELL OUT');
                const prevV = useOut ? st.prevSellOutVal : st.prevSellInVal;
                const currV = useOut ? st.currSellOutVal : st.currSellInVal;
                const dropV = useOut ? st.sellOutDrop : st.sellInDrop;
                const dropP = useOut ? st.sellOutDropPct : st.sellInDropPct;
                const prevQ = useOut ? st.prevSellOutQty : st.prevSellInQty;
                const currQ = useOut ? st.currSellOutQty : st.currSellInQty;

                return (
                  <tr key={`${st.storeName}-${sIdx}`} className="hover:bg-[#141D2F]">
                    <td className="py-1.5 pr-2 text-center text-slate-400">{sIdx + 1}</td>
                    <td className="py-1.5 pr-3 font-sans font-bold text-slate-100">
                      {st.storeName}
                      {channel === 'all' && (
                        <span
                          className={`ml-1.5 text-[9.5px] font-bold ${
                            useOut ? 'text-[#00D2FF]' : 'text-[#FF6B00]'
                          }`}
                        >
                          {useOut ? 'Sell Out' : 'Sell In'}
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 font-sans text-slate-400">
                      {st.region} · {st.salesName}
                      {st.baName ? ` · BA: ${st.baName}` : ''}
                    </td>
                    <td className="py-1.5 px-2 text-right text-slate-300 whitespace-nowrap">
                      {formatRupiah(prevV)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-slate-200 whitespace-nowrap">
                      {formatRupiah(currV)}
                    </td>
                    <td className="py-1.5 px-2 text-right font-bold text-rose-400 whitespace-nowrap">
                      -{formatRupiah(dropV)}
                    </td>
                    <td className="py-1.5 px-2 text-right font-semibold text-rose-300 whitespace-nowrap">
                      {formatPctDelta(dropP)}
                    </td>
                    <td className="py-1.5 pl-2 text-right text-slate-300 whitespace-nowrap">
                      {formatNumber(prevQ)} → {formatNumber(currQ)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    };

    return (
      <div className="flex-1 flex flex-col gap-3">
        {/* HEADER BAR */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
              Review SKU — Top 10 Penurunan &amp; Rincian Toko
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              <span>{sourceLabel}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {formatNumber(reviewSkuData.totalSourceRows)} baris sheet ({formatNumber(reviewSkuData.scopedRowsCount)} transaksi periode)
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{reviewSkuData.previousPeriodLabel} → {reviewSkuData.currentPeriodLabel}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#121926] border border-[#1F293B] rounded-lg">
              <button
                type="button"
                onClick={() => setFocusMode('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  focusMode === 'all'
                    ? 'bg-[#FF6B00] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Semua ({formatNumber(reviewSkuData.combinedDroppedSkus.length)})
              </button>
              <button
                type="button"
                onClick={() => setFocusMode('sell_out')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  focusMode === 'sell_out'
                    ? 'bg-[#00D2FF] text-[#0A0E17]'
                    : 'text-slate-400 hover:text-cyan-300'
                }`}
              >
                Sell Out Turun ({formatNumber(reviewSkuData.totalSellOutDroppedCount)})
              </button>
              <button
                type="button"
                onClick={() => setFocusMode('sell_in')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  focusMode === 'sell_in'
                    ? 'bg-[#FF6B00] text-white'
                    : 'text-slate-400 hover:text-amber-300'
                }`}
              >
                Sell In Turun ({formatNumber(reviewSkuData.totalSellInDroppedCount)})
              </button>
            </div>

            {onSyncGoogleSheet && (
              <button
                type="button"
                disabled={isSyncingSheet}
                onClick={onSyncGoogleSheet}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#162235] hover:bg-[#1E2E47] border border-cyan-500/35 text-cyan-200 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-cyan-300 ${isSyncingSheet ? 'animate-spin' : ''}`}
                />
                <span>{isSyncingSheet ? 'Menarik Sheet...' : 'Sync Google Sheet'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab('sku')}
              className="px-3.5 py-2 rounded-lg bg-[#192234] hover:bg-[#233049] text-slate-100 border border-[#2A3952] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              Buka Analisa SKU
            </button>
          </div>
        </div>

        {/* 4 KPI SUMMARY CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 font-mono tabular-nums">
          <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-2 font-sans">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#00D2FF]">
                Penurunan Sell Out #1
              </span>
              <ArrowDownRight className="w-4 h-4 text-rose-400 shrink-0" />
            </div>
            {topSellOutDrop ? (
              <>
                <div
                  className="font-sans text-xs font-extrabold text-white truncate"
                  title={topSellOutDrop.sku}
                >
                  {topSellOutDrop.sku}
                </div>
                <div className="text-base font-black text-rose-400 whitespace-nowrap">
                  -{formatRupiah(topSellOutDrop.sellOutDrop)}
                </div>
                <div className="font-sans text-[11px] text-slate-400 truncate">
                  {topSellOutDrop.brand} · {topSellOutDrop.sellOutDroppedStores.length} toko turun ·{' '}
                  <span className="font-mono text-rose-300 font-bold">
                    {formatPctDelta(topSellOutDrop.sellOutDropPct)}
                  </span>
                </div>
              </>
            ) : (
              <div className="font-sans text-xs text-slate-400 py-2">
                Tidak ada SKU Sell Out yang turun
              </div>
            )}
          </div>

          <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-2 font-sans">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Total Drop Sell Out
              </span>
              <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
            </div>
            <div className="text-base font-black text-rose-400 whitespace-nowrap">
              -{formatRupiah(reviewSkuData.totalSellOutDropAmount)}
            </div>
            <div className="font-sans text-[11px] text-slate-400">
              <span className="font-mono font-bold text-white">
                {formatNumber(reviewSkuData.totalSellOutDroppedCount)} SKU
              </span>{' '}
              ·{' '}
              <span className="font-mono font-bold text-cyan-300">
                {formatNumber(reviewSkuData.sellOutDroppedStoresList.length)} Toko
              </span>{' '}
              turun ({formatCompactIdr(reviewSkuData.totalSellOutPrev)} →{' '}
              {formatCompactIdr(reviewSkuData.totalSellOutCurr)})
            </div>
          </div>

          <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-2 font-sans">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF6B00]">
                Penurunan Sell In #1
              </span>
              <ArrowDownRight className="w-4 h-4 text-rose-400 shrink-0" />
            </div>
            {topSellInDrop ? (
              <>
                <div
                  className="font-sans text-xs font-extrabold text-white truncate"
                  title={topSellInDrop.sku}
                >
                  {topSellInDrop.sku}
                </div>
                <div className="text-base font-black text-rose-400 whitespace-nowrap">
                  -{formatRupiah(topSellInDrop.sellInDrop)}
                </div>
                <div className="font-sans text-[11px] text-slate-400 truncate">
                  {topSellInDrop.brand} · {topSellInDrop.sellInDroppedStores.length} toko turun ·{' '}
                  <span className="font-mono text-rose-300 font-bold">
                    {formatPctDelta(topSellInDrop.sellInDropPct)}
                  </span>
                </div>
              </>
            ) : (
              <div className="font-sans text-xs text-slate-400 py-2">
                Tidak ada SKU Sell In yang turun
              </div>
            )}
          </div>

          <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-2 font-sans">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Total Drop Sell In
              </span>
              <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
            </div>
            <div className="text-base font-black text-rose-400 whitespace-nowrap">
              -{formatRupiah(reviewSkuData.totalSellInDropAmount)}
            </div>
            <div className="font-sans text-[11px] text-slate-400">
              <span className="font-mono font-bold text-white">
                {formatNumber(reviewSkuData.totalSellInDroppedCount)} SKU
              </span>{' '}
              ·{' '}
              <span className="font-mono font-bold text-amber-300">
                {formatNumber(reviewSkuData.sellInDroppedStoresList.length)} Toko
              </span>{' '}
              turun ({formatCompactIdr(reviewSkuData.totalSellInPrev)} →{' '}
              {formatCompactIdr(reviewSkuData.totalSellInCurr)})
            </div>
          </div>
        </div>

        {/* TOP 10 PENURUNAN SELL OUT & SELL IN TERTINGGI */}
        {(top10SellOut.length > 0 || top10SellIn.length > 0) && (
          <div
            className={`grid grid-cols-1 ${
              focusMode === 'all' ? 'lg:grid-cols-2' : ''
            } gap-3`}
          >
            {(focusMode === 'all' || focusMode === 'sell_out') && (
              <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1E293B]">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#00D2FF]">
                      Top 10 Penurunan Sell Out Tertinggi
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Klik baris SKU untuk melihat rincian toko yang mengalami penurunan
                    </p>
                  </div>
                  {focusMode === 'all' && top10SellOut.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFocusMode('sell_out')}
                      className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Fokus Sell Out
                    </button>
                  )}
                </div>

                {top10SellOut.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    Semua SKU Sell Out stabil atau meningkat dibanding bulan lalu.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1A2334] text-xs">
                    {top10SellOut.map((item, idx) => {
                      const widthPct = Math.max(
                        6,
                        Math.min(100, Math.round((item.sellOutDrop / maxTop10SellOutDrop) * 100))
                      );
                      const topStore = item.sellOutDroppedStores[0];
                      const rowKey = `top-out-${item.sku}`;
                      const isExpanded = expandedTopKey === rowKey;

                      return (
                        <div key={rowKey} className="py-2 first:pt-0 last:pb-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTopKey((prev) => (prev === rowKey ? null : rowKey))
                            }
                            className="w-full text-left space-y-1 cursor-pointer hover:opacity-95"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <div className="min-w-0 truncate flex items-center gap-1.5">
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                )}
                                <span className="font-mono font-bold text-slate-400">
                                  #{idx + 1}
                                </span>
                                <span className="font-bold text-white truncate" title={item.sku}>
                                  {item.sku}
                                </span>
                                <span className="text-[10.5px] text-slate-400 shrink-0">
                                  · {item.brand}
                                </span>
                              </div>
                              <span className="font-mono tabular-nums font-black text-rose-400 whitespace-nowrap shrink-0">
                                -{formatRupiah(item.sellOutDrop)}{' '}
                                <span className="text-rose-300 font-bold">
                                  ({formatPctDelta(item.sellOutDropPct)})
                                </span>
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-[#1B2436] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-rose-600 to-[#00D2FF] rounded-full"
                                style={{ width: `${widthPct}%` }}
                              />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-400 font-mono tabular-nums">
                              <span>
                                Lalu: {formatCompactIdr(item.prevSellOutVal)} → Ini:{' '}
                                <span className="text-slate-200">
                                  {formatCompactIdr(item.currSellOutVal)}
                                </span>
                                {' · '}
                                {formatNumber(item.prevSellOutQty)} →{' '}
                                {formatNumber(item.currSellOutQty)} pcs
                              </span>
                              <span className="font-sans text-cyan-300 truncate">
                                {item.sellOutDroppedStores.length} toko turun
                                {topStore
                                  ? ` · Tertinggi: ${topStore.storeName} (-${formatCompactIdr(
                                      topStore.sellOutDrop
                                    )})`
                                  : ''}
                              </span>
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="mt-2 pt-2 border-t border-[#1E293B] bg-[#0D131F] rounded-lg p-2.5">
                              {renderSkuStoreBreakdown(item, 'sell_out')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {(focusMode === 'all' || focusMode === 'sell_in') && (
              <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1E293B]">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FF6B00]">
                      Top 10 Penurunan Sell In Tertinggi
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Klik baris SKU untuk melihat rincian toko yang mengalami penurunan
                    </p>
                  </div>
                  {focusMode === 'all' && top10SellIn.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFocusMode('sell_in')}
                      className="text-[11px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Fokus Sell In
                    </button>
                  )}
                </div>

                {top10SellIn.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    Semua SKU Sell In stabil atau meningkat dibanding bulan lalu.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1A2334] text-xs">
                    {top10SellIn.map((item, idx) => {
                      const widthPct = Math.max(
                        6,
                        Math.min(100, Math.round((item.sellInDrop / maxTop10SellInDrop) * 100))
                      );
                      const topStore = item.sellInDroppedStores[0];
                      const rowKey = `top-in-${item.sku}`;
                      const isExpanded = expandedTopKey === rowKey;

                      return (
                        <div key={rowKey} className="py-2 first:pt-0 last:pb-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTopKey((prev) => (prev === rowKey ? null : rowKey))
                            }
                            className="w-full text-left space-y-1 cursor-pointer hover:opacity-95"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <div className="min-w-0 truncate flex items-center gap-1.5">
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                )}
                                <span className="font-mono font-bold text-slate-400">
                                  #{idx + 1}
                                </span>
                                <span className="font-bold text-white truncate" title={item.sku}>
                                  {item.sku}
                                </span>
                                <span className="text-[10.5px] text-slate-400 shrink-0">
                                  · {item.brand}
                                </span>
                              </div>
                              <span className="font-mono tabular-nums font-black text-rose-400 whitespace-nowrap shrink-0">
                                -{formatRupiah(item.sellInDrop)}{' '}
                                <span className="text-rose-300 font-bold">
                                  ({formatPctDelta(item.sellInDropPct)})
                                </span>
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-[#1B2436] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-rose-600 to-[#FF6B00] rounded-full"
                                style={{ width: `${widthPct}%` }}
                              />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-400 font-mono tabular-nums">
                              <span>
                                Lalu: {formatCompactIdr(item.prevSellInVal)} → Ini:{' '}
                                <span className="text-slate-200">
                                  {formatCompactIdr(item.currSellInVal)}
                                </span>
                                {' · '}
                                {formatNumber(item.prevSellInQty)} →{' '}
                                {formatNumber(item.currSellInQty)} pcs
                              </span>
                              <span className="font-sans text-amber-300 truncate">
                                {item.sellInDroppedStores.length} toko turun
                                {topStore
                                  ? ` · Tertinggi: ${topStore.storeName} (-${formatCompactIdr(
                                      topStore.sellInDrop
                                    )})`
                                  : ''}
                              </span>
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="mt-2 pt-2 border-t border-[#1E293B] bg-[#0D131F] rounded-lg p-2.5">
                              {renderSkuStoreBreakdown(item, 'sell_in')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* FULL RANKED TABLE OF DROPPED SKUS WITH EXPANDABLE STORE BREAKDOWN */}
        <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1E293B]">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Daftar Semua SKU Mengalami Penurunan{' '}
                {focusMode === 'sell_out'
                  ? '(Sell Out)'
                  : focusMode === 'sell_in'
                  ? '(Sell In)'
                  : '(Sell Out & Sell In)'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                Menampilkan {formatNumber(visibleSkus.length)} dari{' '}
                {formatNumber(filteredAndSortedSkus.length)} SKU turun · Klik SKU untuk melihat rincian toko
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari SKU / Brand / Toko..."
                  className="bg-[#0D121D] border border-[#243147] focus:border-[#FF6B00] rounded-lg pl-8 pr-7 py-1.5 text-xs text-white placeholder-slate-500 outline-none w-52 sm:w-60"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian SKU"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as DropSortMode)}
                className="bg-[#0D121D] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-2.5 py-1.5 text-xs font-bold text-white outline-none cursor-pointer"
              >
                <option value="value_drop" className="bg-[#121926]">
                  Urut: Nilai Drop Tertinggi
                </option>
                <option value="pct_drop" className="bg-[#121926]">
                  Urut: % Turun Tertinggi
                </option>
                <option value="qty_drop" className="bg-[#121926]">
                  Urut: Qty Turun Terbanyak
                </option>
              </select>

              <select
                value={rowLimit}
                onChange={(e) => setRowLimit(Number(e.target.value))}
                className="bg-[#0D121D] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-2.5 py-1.5 text-xs font-bold text-white outline-none cursor-pointer"
              >
                <option value={0} className="bg-[#121926]">
                  Semua SKU ({filteredAndSortedSkus.length})
                </option>
                <option value={25} className="bg-[#121926]">
                  Top 25 SKU
                </option>
                <option value={50} className="bg-[#121926]">
                  Top 50 SKU
                </option>
                <option value={100} className="bg-[#121926]">
                  Top 100 SKU
                </option>
              </select>
            </div>
          </div>

          {visibleSkus.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <p className="text-xs font-semibold text-slate-300">
                {searchQuery
                  ? `Tidak ada SKU turun yang cocok dengan kata kunci "${searchQuery}".`
                  : 'Tidak ada SKU yang mengalami penurunan pencapaian pada periode dan filter ini.'}
              </p>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#192234] hover:bg-[#233049] border border-[#2A3952] text-xs font-bold text-white cursor-pointer"
                >
                  Reset Pencarian
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-auto max-h-[540px]">
              {focusMode === 'all' ? (
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 bg-[#121926] z-10">
                    <tr className="text-[10.5px] uppercase text-slate-400 border-b border-[#1E293B]">
                      <th className="py-2.5 pr-2 text-center w-9">No</th>
                      <th className="py-2.5 pr-3">Nama SKU &amp; Brand</th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-[#00D2FF]">
                        Sell Out ({reviewSkuData.previousMonthKey} → {reviewSkuData.currentMonthKey})
                      </th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-rose-300">
                        Drop Sell Out
                      </th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-[#FF6B00]">
                        Sell In ({reviewSkuData.previousMonthKey} → {reviewSkuData.currentMonthKey})
                      </th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-rose-300">
                        Drop Sell In
                      </th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        Penurunan Tertinggi
                      </th>
                      <th className="py-2.5 pl-2.5 text-right whitespace-nowrap">
                        Rincian Toko Turun
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A2334] font-mono tabular-nums">
                    {visibleSkus.map((item, idx) => {
                      const skuKey = `sku-all-${item.sku}-${idx}`;
                      const isExpanded = expandedSkuKey === skuKey;
                      const worstStore = item.combinedDroppedStores[0];

                      return (
                        <React.Fragment key={skuKey}>
                          <tr
                            onClick={() =>
                              setExpandedSkuKey((prev) => (prev === skuKey ? null : skuKey))
                            }
                            className="hover:bg-[#172033] transition-colors cursor-pointer"
                          >
                            <td className="py-2.5 pr-2 text-center font-bold text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 pr-3 font-sans max-w-[250px]">
                              <div className="font-bold text-slate-100 truncate" title={item.sku}>
                                {item.sku}
                              </div>
                              <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                                {item.brand} · {item.category}
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                              <div className="text-slate-300">
                                {formatCompactIdr(item.prevSellOutVal)}{' '}
                                <span className="text-slate-500">→</span>{' '}
                                <span className="text-cyan-300 font-bold">
                                  {formatCompactIdr(item.currSellOutVal)}
                                </span>
                              </div>
                              <div className="text-[10.5px] text-slate-400">
                                {formatNumber(item.prevSellOutQty)} →{' '}
                                {formatNumber(item.currSellOutQty)} pcs
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                              {item.sellOutDrop > 0 ? (
                                <div>
                                  <div className="font-bold text-rose-400">
                                    -{formatRupiah(item.sellOutDrop)}
                                  </div>
                                  <div className="text-[10.5px] text-rose-300 font-semibold">
                                    {formatPctDelta(item.sellOutDropPct)}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-emerald-400 font-semibold">
                                  {item.sellOutDelta > 0
                                    ? `+${formatCompactIdr(item.sellOutDelta)}`
                                    : 'Stabil'}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                              <div className="text-slate-300">
                                {formatCompactIdr(item.prevSellInVal)}{' '}
                                <span className="text-slate-500">→</span>{' '}
                                <span className="text-amber-300 font-bold">
                                  {formatCompactIdr(item.currSellInVal)}
                                </span>
                              </div>
                              <div className="text-[10.5px] text-slate-400">
                                {formatNumber(item.prevSellInQty)} →{' '}
                                {formatNumber(item.currSellInQty)} pcs
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                              {item.sellInDrop > 0 ? (
                                <div>
                                  <div className="font-bold text-rose-400">
                                    -{formatRupiah(item.sellInDrop)}
                                  </div>
                                  <div className="text-[10.5px] text-rose-300 font-semibold">
                                    {formatPctDelta(item.sellInDropPct)}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-emerald-400 font-semibold">
                                  {item.sellInDelta > 0
                                    ? `+${formatCompactIdr(item.sellInDelta)}`
                                    : 'Stabil'}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                              <div className="font-black text-rose-400">
                                -{formatRupiah(item.maxChannelDrop)}
                              </div>
                              <div
                                className={`text-[10.5px] font-sans font-bold ${
                                  item.dominantDropChannel === 'SELL OUT'
                                    ? 'text-[#00D2FF]'
                                    : 'text-[#FF6B00]'
                                }`}
                              >
                                {item.dominantDropChannel}
                              </div>
                            </td>
                            <td className="py-2.5 pl-2.5 text-right font-sans">
                              <div className="inline-flex items-center gap-1 text-cyan-300 font-bold whitespace-nowrap">
                                <span>{item.combinedDroppedStores.length} toko</span>
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </div>
                              {worstStore && (
                                <div
                                  className="text-[10px] text-slate-400 truncate max-w-[165px] ml-auto"
                                  title={worstStore.storeName}
                                >
                                  {worstStore.storeName}
                                </div>
                              )}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-[#0D131F]">
                              <td colSpan={8} className="p-3 border-t border-[#1E293B]">
                                <div className="text-[11px] font-sans font-bold text-slate-200 mb-2">
                                  Rincian Toko Penurunan — {item.sku} ({item.combinedDroppedStores.length}{' '}
                                  toko)
                                </div>
                                {renderSkuStoreBreakdown(item, 'all')}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 bg-[#121926] z-10">
                    <tr className="text-[10.5px] uppercase text-slate-400 border-b border-[#1E293B]">
                      <th className="py-2.5 pr-2 text-center w-9">No</th>
                      <th className="py-2.5 pr-3">Nama SKU &amp; Brand</th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        {reviewSkuData.previousMonthKey}
                      </th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        {reviewSkuData.currentMonthKey}
                      </th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-rose-300">
                        Penurunan (Rp)
                      </th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-rose-300">
                        % Turun
                      </th>
                      <th className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        Qty (Lalu → Ini)
                      </th>
                      <th className="py-2.5 pl-2.5 text-right whitespace-nowrap">
                        Rincian Toko Turun
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A2334] font-mono tabular-nums">
                    {visibleSkus.map((item, idx) => {
                      const isSellOut = focusMode === 'sell_out';
                      const prevVal = isSellOut ? item.prevSellOutVal : item.prevSellInVal;
                      const currVal = isSellOut ? item.currSellOutVal : item.currSellInVal;
                      const dropVal = isSellOut ? item.sellOutDrop : item.sellInDrop;
                      const dropPct = isSellOut ? item.sellOutDropPct : item.sellInDropPct;
                      const prevQty = isSellOut ? item.prevSellOutQty : item.prevSellInQty;
                      const currQty = isSellOut ? item.currSellOutQty : item.currSellInQty;
                      const qtyDelta = isSellOut ? item.sellOutQtyDelta : item.sellInQtyDelta;
                      const droppedStores = isSellOut
                        ? item.sellOutDroppedStores
                        : item.sellInDroppedStores;
                      const worstStore = droppedStores[0];
                      const skuKey = `sku-${focusMode}-${item.sku}-${idx}`;
                      const isExpanded = expandedSkuKey === skuKey;

                      return (
                        <React.Fragment key={skuKey}>
                          <tr
                            onClick={() =>
                              setExpandedSkuKey((prev) => (prev === skuKey ? null : skuKey))
                            }
                            className="hover:bg-[#172033] transition-colors cursor-pointer"
                          >
                            <td className="py-2.5 pr-2 text-center font-bold text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 pr-3 font-sans max-w-[280px]">
                              <div className="font-bold text-slate-100 truncate" title={item.sku}>
                                {item.sku}
                              </div>
                              <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                                {item.brand} · {item.category}
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5 text-right text-slate-300 whitespace-nowrap">
                              {formatRupiah(prevVal)}
                            </td>
                            <td
                              className={`py-2.5 px-2.5 text-right font-bold whitespace-nowrap ${
                                isSellOut ? 'text-cyan-300' : 'text-amber-300'
                              }`}
                            >
                              {formatRupiah(currVal)}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-black text-rose-400 whitespace-nowrap">
                              -{formatRupiah(dropVal)}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-bold text-rose-300 whitespace-nowrap">
                              {formatPctDelta(dropPct)}
                            </td>
                            <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                              <span className="text-slate-300">
                                {formatNumber(prevQty)} → {formatNumber(currQty)}
                              </span>
                              <span
                                className={`ml-1.5 text-[10.5px] font-bold ${
                                  qtyDelta < 0 ? 'text-rose-400' : 'text-emerald-400'
                                }`}
                              >
                                ({qtyDelta > 0 ? `+${qtyDelta}` : qtyDelta})
                              </span>
                            </td>
                            <td className="py-2.5 pl-2.5 text-right font-sans">
                              <div
                                className={`inline-flex items-center gap-1 font-bold whitespace-nowrap ${
                                  isSellOut ? 'text-cyan-300' : 'text-amber-300'
                                }`}
                              >
                                <span>{droppedStores.length} toko turun</span>
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </div>
                              {worstStore && (
                                <div
                                  className="text-[10px] text-slate-400 truncate max-w-[175px] ml-auto"
                                  title={worstStore.storeName}
                                >
                                  {worstStore.storeName}
                                </div>
                              )}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-[#0D131F]">
                              <td colSpan={8} className="p-3 border-t border-[#1E293B]">
                                <div className="text-[11px] font-sans font-bold text-slate-200 mb-2">
                                  Rincian Toko Penurunan ({isSellOut ? 'Sell Out' : 'Sell In'}) —{' '}
                                  {item.sku} ({droppedStores.length} toko)
                                </div>
                                {renderSkuStoreBreakdown(item, isSellOut ? 'sell_out' : 'sell_in')}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>

        {/* DEDICATED SECTION: RINCIAN TOKO YANG MENGALAMI PENURUNAN */}
        <div className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1E293B]">
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 shrink-0">
                <Store className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                  Rincian Toko yang Mengalami Penurunan{' '}
                  {focusMode === 'sell_out'
                    ? '(Sell Out)'
                    : focusMode === 'sell_in'
                    ? '(Sell In)'
                    : '(Sell Out & Sell In)'}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                  Menampilkan {formatNumber(visibleStores.length)} dari{' '}
                  {formatNumber(filteredAndSortedStores.length)} toko turun dari Google Sheet · Klik baris toko untuk melihat daftar SKU yang turun
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={storeSearchQuery}
                  onChange={(e) => setStoreSearchQuery(e.target.value)}
                  placeholder="Cari Toko / Area / Sales / SKU..."
                  className="bg-[#0D121D] border border-[#243147] focus:border-[#FF6B00] rounded-lg pl-8 pr-7 py-1.5 text-xs text-white placeholder-slate-500 outline-none w-52 sm:w-60"
                />
                {storeSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setStoreSearchQuery('')}
                    aria-label="Hapus pencarian toko"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                value={storeSortMode}
                onChange={(e) => setStoreSortMode(e.target.value as StoreSortMode)}
                className="bg-[#0D121D] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-2.5 py-1.5 text-xs font-bold text-white outline-none cursor-pointer"
              >
                <option value="value_drop" className="bg-[#121926]">
                  Urut: Penurunan Toko Tertinggi
                </option>
                <option value="pct_drop" className="bg-[#121926]">
                  Urut: % Turun Tertinggi
                </option>
                <option value="sku_count" className="bg-[#121926]">
                  Urut: SKU Turun Terbanyak
                </option>
              </select>

              <select
                value={storeRowLimit}
                onChange={(e) => setStoreRowLimit(Number(e.target.value))}
                className="bg-[#0D121D] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-2.5 py-1.5 text-xs font-bold text-white outline-none cursor-pointer"
              >
                <option value={0} className="bg-[#121926]">
                  Semua Toko ({filteredAndSortedStores.length})
                </option>
                <option value={25} className="bg-[#121926]">
                  Top 25 Toko
                </option>
                <option value={50} className="bg-[#121926]">
                  Top 50 Toko
                </option>
              </select>
            </div>
          </div>

          {visibleStores.length === 0 ? (
            <div className="py-8 text-center flex flex-col items-center gap-2">
              <p className="text-xs font-semibold text-slate-300">
                {storeSearchQuery
                  ? `Tidak ada toko turun yang cocok dengan "${storeSearchQuery}".`
                  : 'Tidak ada toko yang mengalami penurunan pada periode dan filter ini.'}
              </p>
              {storeSearchQuery && (
                <button
                  type="button"
                  onClick={() => setStoreSearchQuery('')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#192234] hover:bg-[#233049] border border-[#2A3952] text-xs font-bold text-white cursor-pointer"
                >
                  Reset Pencarian Toko
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-auto max-h-[540px]">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-[#121926] z-10">
                  <tr className="text-[10.5px] uppercase text-slate-400 border-b border-[#1E293B]">
                    <th className="py-2.5 pr-2 text-center w-9">No</th>
                    <th className="py-2.5 pr-3">Nama Toko &amp; Tim</th>
                    {focusMode === 'all' ? (
                      <>
                        <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-[#00D2FF]">
                          Drop Sell Out ({reviewSkuData.previousMonthKey} → {reviewSkuData.currentMonthKey})
                        </th>
                        <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-[#FF6B00]">
                          Drop Sell In ({reviewSkuData.previousMonthKey} → {reviewSkuData.currentMonthKey})
                        </th>
                        <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-rose-300">
                          Penurunan Tertinggi
                        </th>
                      </>
                    ) : (
                      <>
                        <th className="py-2.5 px-2.5 text-right whitespace-nowrap">
                          {reviewSkuData.previousMonthKey}
                        </th>
                        <th className="py-2.5 px-2.5 text-right whitespace-nowrap">
                          {reviewSkuData.currentMonthKey}
                        </th>
                        <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-rose-300">
                          Penurunan (Rp)
                        </th>
                        <th className="py-2.5 px-2.5 text-right whitespace-nowrap text-rose-300">
                          % Turun
                        </th>
                      </>
                    )}
                    <th className="py-2.5 pl-2.5 text-right whitespace-nowrap">
                      Rincian SKU Turun
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2334] font-mono tabular-nums">
                  {visibleStores.map((st, idx) => {
                    const stKey = `store-${focusMode}-${st.storeName}-${idx}`;
                    const isExpanded = expandedStoreKey === stKey;
                    const relevantSkus =
                      focusMode === 'sell_out'
                        ? st.droppedSkus.filter((sk) => sk.sellOutDrop > 0)
                        : focusMode === 'sell_in'
                        ? st.droppedSkus.filter((sk) => sk.sellInDrop > 0)
                        : st.droppedSkus;
                    const topSkuInStore = relevantSkus[0];

                    const singlePrev =
                      focusMode === 'sell_out' ? st.prevSellOutVal : st.prevSellInVal;
                    const singleCurr =
                      focusMode === 'sell_out' ? st.currSellOutVal : st.currSellInVal;
                    const singleDrop =
                      focusMode === 'sell_out' ? st.sellOutDrop : st.sellInDrop;
                    const singleDropPct =
                      focusMode === 'sell_out' ? st.sellOutDropPct : st.sellInDropPct;

                    return (
                      <React.Fragment key={stKey}>
                        <tr
                          onClick={() =>
                            setExpandedStoreKey((prev) => (prev === stKey ? null : stKey))
                          }
                          className="hover:bg-[#172033] transition-colors cursor-pointer"
                        >
                          <td className="py-2.5 pr-2 text-center font-bold text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 pr-3 font-sans max-w-[280px]">
                            <div
                              className="font-bold text-slate-100 truncate"
                              title={st.storeName}
                            >
                              {st.storeName}
                            </div>
                            <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                              {st.region} · Sales: {st.salesName}
                              {st.baName ? ` · BA: ${st.baName}` : ''}
                            </div>
                          </td>

                          {focusMode === 'all' ? (
                            <>
                              <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                {st.sellOutDrop > 0 ? (
                                  <div>
                                    <div className="font-bold text-rose-400">
                                      -{formatRupiah(st.sellOutDrop)}{' '}
                                      <span className="text-rose-300 text-[10.5px]">
                                        ({formatPctDelta(st.sellOutDropPct)})
                                      </span>
                                    </div>
                                    <div className="text-[10.5px] text-slate-400">
                                      {formatCompactIdr(st.prevSellOutVal)} →{' '}
                                      {formatCompactIdr(st.currSellOutVal)}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-emerald-400 font-semibold">
                                    {st.sellOutDelta > 0
                                      ? `+${formatCompactIdr(st.sellOutDelta)}`
                                      : 'Stabil'}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                {st.sellInDrop > 0 ? (
                                  <div>
                                    <div className="font-bold text-rose-400">
                                      -{formatRupiah(st.sellInDrop)}{' '}
                                      <span className="text-rose-300 text-[10.5px]">
                                        ({formatPctDelta(st.sellInDropPct)})
                                      </span>
                                    </div>
                                    <div className="text-[10.5px] text-slate-400">
                                      {formatCompactIdr(st.prevSellInVal)} →{' '}
                                      {formatCompactIdr(st.currSellInVal)}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-emerald-400 font-semibold">
                                    {st.sellInDelta > 0
                                      ? `+${formatCompactIdr(st.sellInDelta)}`
                                      : 'Stabil'}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                <div className="font-black text-rose-400">
                                  -{formatRupiah(st.maxChannelDrop)}
                                </div>
                                <div
                                  className={`text-[10.5px] font-sans font-bold ${
                                    st.dominantDropChannel === 'SELL OUT'
                                      ? 'text-[#00D2FF]'
                                      : 'text-[#FF6B00]'
                                  }`}
                                >
                                  {st.dominantDropChannel}
                                </div>
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="py-2.5 px-2.5 text-right text-slate-300 whitespace-nowrap">
                                {formatRupiah(singlePrev)}
                              </td>
                              <td
                                className={`py-2.5 px-2.5 text-right font-bold whitespace-nowrap ${
                                  focusMode === 'sell_out' ? 'text-cyan-300' : 'text-amber-300'
                                }`}
                              >
                                {formatRupiah(singleCurr)}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-black text-rose-400 whitespace-nowrap">
                                -{formatRupiah(singleDrop)}
                              </td>
                              <td className="py-2.5 px-2.5 text-right font-bold text-rose-300 whitespace-nowrap">
                                {formatPctDelta(singleDropPct)}
                              </td>
                            </>
                          )}

                          <td className="py-2.5 pl-2.5 text-right font-sans">
                            <div className="inline-flex items-center gap-1 text-cyan-300 font-bold whitespace-nowrap">
                              <span>{relevantSkus.length} SKU turun</span>
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </div>
                            {topSkuInStore && (
                              <div
                                className="text-[10px] text-slate-400 truncate max-w-[180px] ml-auto"
                                title={topSkuInStore.sku}
                              >
                                Top: {topSkuInStore.sku}
                              </div>
                            )}
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-[#0D131F]">
                            <td
                              colSpan={focusMode === 'all' ? 6 : 7}
                              className="p-3 border-t border-[#1E293B]"
                            >
                              <div className="text-[11px] font-sans font-bold text-slate-200 mb-2">
                                Daftar SKU Mengalami Penurunan di {st.storeName} ({relevantSkus.length}{' '}
                                SKU)
                              </div>
                              <div className="overflow-x-auto">
                                <table className="w-full text-[11px] text-left border-collapse">
                                  <thead>
                                    <tr className="text-[10px] uppercase text-slate-400 border-b border-[#243147]">
                                      <th className="py-1.5 pr-2 text-center w-7">No</th>
                                      <th className="py-1.5 pr-3">Nama SKU · Brand</th>
                                      <th className="py-1.5 px-2 text-right whitespace-nowrap">
                                        Bulan Lalu
                                      </th>
                                      <th className="py-1.5 px-2 text-right whitespace-nowrap">
                                        Bulan Ini
                                      </th>
                                      <th className="py-1.5 px-2 text-right whitespace-nowrap text-rose-300">
                                        Penurunan
                                      </th>
                                      <th className="py-1.5 px-2 text-right whitespace-nowrap">
                                        % Turun
                                      </th>
                                      <th className="py-1.5 pl-2 text-right whitespace-nowrap">
                                        Qty
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#1D283D] font-mono tabular-nums">
                                    {relevantSkus.map((sk, skIdx) => {
                                      const useOut =
                                        focusMode === 'sell_out' ||
                                        (focusMode === 'all' &&
                                          sk.dominantDropChannel === 'SELL OUT');
                                      const prevV = useOut ? sk.prevSellOutVal : sk.prevSellInVal;
                                      const currV = useOut ? sk.currSellOutVal : sk.currSellInVal;
                                      const dropV = useOut ? sk.sellOutDrop : sk.sellInDrop;
                                      const dropP = useOut ? sk.sellOutDropPct : sk.sellInDropPct;
                                      const prevQ = useOut ? sk.prevSellOutQty : sk.prevSellInQty;
                                      const currQ = useOut ? sk.currSellOutQty : sk.currSellInQty;

                                      return (
                                        <tr
                                          key={`${st.storeName}-${sk.sku}-${skIdx}`}
                                          className="hover:bg-[#141D2F]"
                                        >
                                          <td className="py-1.5 pr-2 text-center text-slate-400">
                                            {skIdx + 1}
                                          </td>
                                          <td className="py-1.5 pr-3 font-sans">
                                            <span className="font-bold text-slate-100">
                                              {sk.sku}
                                            </span>
                                            <span className="text-slate-400 ml-1.5">
                                              · {sk.brand}
                                            </span>
                                            {focusMode === 'all' && (
                                              <span
                                                className={`ml-1.5 text-[9.5px] font-bold ${
                                                  useOut ? 'text-[#00D2FF]' : 'text-[#FF6B00]'
                                                }`}
                                              >
                                                {useOut ? 'Sell Out' : 'Sell In'}
                                              </span>
                                            )}
                                          </td>
                                          <td className="py-1.5 px-2 text-right text-slate-300 whitespace-nowrap">
                                            {formatRupiah(prevV)}
                                          </td>
                                          <td className="py-1.5 px-2 text-right text-slate-200 whitespace-nowrap">
                                            {formatRupiah(currV)}
                                          </td>
                                          <td className="py-1.5 px-2 text-right font-bold text-rose-400 whitespace-nowrap">
                                            -{formatRupiah(dropV)}
                                          </td>
                                          <td className="py-1.5 px-2 text-right font-semibold text-rose-300 whitespace-nowrap">
                                            {formatPctDelta(dropP)}
                                          </td>
                                          <td className="py-1.5 pl-2 text-right text-slate-300 whitespace-nowrap">
                                            {formatNumber(prevQ)} → {formatNumber(currQ)}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }
);
