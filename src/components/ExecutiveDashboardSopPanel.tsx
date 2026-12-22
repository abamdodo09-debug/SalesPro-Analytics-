import React, { useDeferredValue, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Download,
  Edit3,
  FileText,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  SopCategory,
  SopDocMeta,
  SopFrequency,
  SopState,
  SopStatus,
  SopTaskItem,
  createDefaultDocMeta,
  createDefaultSopItems,
  loadSopState,
  saveSopState,
} from '../services/sopService';
import { formatShortDateId } from '../services/npdDailyReportService';

type StatusFilter = 'all' | SopStatus;
type FrequencyFilter = 'all' | SopFrequency;

interface SopDraft {
  category: SopCategory;
  title: string;
  description: string;
  pic: string;
  frequency: SopFrequency;
  waktu: string;
  status: SopStatus;
}

function getDefaultPicByCategory(category: SopCategory): string {
  if (category === 'admin_support_marketing') return 'Admin Support Marketing';
  if (category === 'tse') return 'TSA';
  return 'BA (Beauty Advisor)';
}

function createEmptyDraft(category: SopCategory): SopDraft {
  return {
    category,
    title: '',
    description: '1. ',
    pic: getDefaultPicByCategory(category),
    frequency: 'Harian',
    waktu: category === 'ba' ? '09:30 WIB' : '17:00 WIB',
    status: 'belum',
  };
}

function formatStatusLabel(status: SopStatus): string {
  if (status === 'selesai') return 'Selesai';
  if (status === 'proses') return 'Proses';
  return 'Belum';
}

const SUB_MENU_TABS: Array<{
  id: SopCategory;
  label: string;
  docTitle: string;
  division: string;
  scopeNote: string;
}> = [
  {
    id: 'admin_support_marketing',
    label: 'JOBDESK ADMIN SUPPORT MARKETING',
    docTitle: 'JOBDESK ADMIN SUPPORT MARKETING',
    division: 'Marketing & Sales Support',
    scopeNote:
      'Uraian tugas harian, mingguan, dan bulanan meliputi rekap data penjualan harian, verifikasi promo/BA, distribusi tester & POSM NPD, serta rekonsiliasi laporan bulanan.',
  },
  {
    id: 'tse',
    label: 'JOBDESK TSA',
    docTitle: 'JOBDESK TSA',
    division: 'Field Sales & Territory Execution',
    scopeNote:
      'Uraian tugas harian & mingguan TSA meliputi persiapan rute kunjungan, audit display & stok toko, pengajuan repeat order (PO), laporan kunjungan, dan follow-up tagihan.',
  },
  {
    id: 'ba',
    label: 'JOBDESK BA',
    docTitle: 'JOBDESK BA (BEAUTY ADVISOR)',
    division: 'Beauty Advisor & Retail Counter',
    scopeNote:
      'Uraian tugas harian BA meliputi absensi & kesiapan grooming counter/tester, konsultasi pelanggan & demo produk untuk capai target Sell Out, kontrol stok rak, serta laporan penjualan harian.',
  },
];

export const ExecutiveDashboardSopPanel: React.FC = React.memo(() => {
  const [sopState, setSopState] = useState<SopState>(() => loadSopState());
  const [activeSubMenu, setActiveSubMenu] = useState<SopCategory>('admin_support_marketing');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [frequencyFilter, setFrequencyFilter] = useState<FrequencyFilter>('all');

  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [newDraft, setNewDraft] = useState<SopDraft>(() =>
    createEmptyDraft('admin_support_marketing')
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<SopDraft | null>(null);

  const [isEditingDocMeta, setIsEditingDocMeta] = useState<boolean>(false);
  const [docMetaDraft, setDocMetaDraft] = useState<SopDocMeta>(sopState.docMeta);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const persist = (nextState: SopState, feedback?: string) => {
    setSopState(nextState);
    saveSopState(nextState);
    if (feedback) {
      setNotice(feedback);
      setTimeout(() => setNotice(null), 2600);
    }
  };

  const countsByCategory = useMemo(() => {
    let asm = 0;
    let tse = 0;
    let ba = 0;
    for (let i = 0; i < sopState.items.length; i++) {
      if (sopState.items[i].category === 'admin_support_marketing') asm++;
      else if (sopState.items[i].category === 'tse') tse++;
      else ba++;
    }
    return { asm, tse, ba };
  }, [sopState.items]);

  const activeCategoryItems = useMemo(
    () => sopState.items.filter((item) => item.category === activeSubMenu),
    [activeSubMenu, sopState.items]
  );

  const completedCount = useMemo(
    () => activeCategoryItems.filter((item) => item.status === 'selesai').length,
    [activeCategoryItems]
  );

  const filteredItems = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return activeCategoryItems.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (frequencyFilter !== 'all' && item.frequency !== frequencyFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.pic.toLowerCase().includes(q) ||
        item.waktu.toLowerCase().includes(q)
      );
    });
  }, [activeCategoryItems, frequencyFilter, deferredSearch, statusFilter]);

  const activeTabInfo =
    SUB_MENU_TABS.find((t) => t.id === activeSubMenu) || SUB_MENU_TABS[0];

  const activeDocNumber =
    activeSubMenu === 'admin_support_marketing'
      ? sopState.docMeta.docNumberAsm
      : activeSubMenu === 'tse'
      ? sopState.docMeta.docNumberTse
      : sopState.docMeta.docNumberBa;

  const handleSwitchSubMenu = (cat: SopCategory) => {
    setActiveSubMenu(cat);
    setEditingId(null);
    setEditDraft(null);
    setConfirmDeleteId(null);
    if (isAdding) {
      setNewDraft(createEmptyDraft(cat));
    }
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setEditDraft(null);
    setNewDraft(createEmptyDraft(activeSubMenu));
    setIsAdding(true);
  };

  const handleCreateSop = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newDraft.title.trim();
    if (!cleanTitle) return;

    const newItem: SopTaskItem = {
      id: `sop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: newDraft.category,
      title: cleanTitle,
      description: newDraft.description.trim(),
      pic: newDraft.pic.trim() || getDefaultPicByCategory(newDraft.category),
      frequency: newDraft.frequency,
      waktu: newDraft.waktu.trim() || '17:00 WIB',
      status: newDraft.status,
      updatedAt: new Date().toISOString(),
    };

    const nextItems = [...sopState.items, newItem];
    setActiveSubMenu(newDraft.category);
    setIsAdding(false);
    persist({ ...sopState, items: nextItems }, 'Jobdesk baru ditambahkan');
  };

  const handleStartEdit = (item: SopTaskItem) => {
    setIsAdding(false);
    setConfirmDeleteId(null);
    setEditingId(item.id);
    setEditDraft({
      category: item.category,
      title: item.title,
      description: item.description,
      pic: item.pic,
      frequency: item.frequency,
      waktu: item.waktu,
      status: item.status,
    });
  };

  const handleSaveEdit = () => {
    if (!editingId || !editDraft) return;
    const cleanTitle = editDraft.title.trim();
    if (!cleanTitle) return;

    const nextItems = sopState.items.map((item) =>
      item.id === editingId
        ? {
            ...item,
            category: editDraft.category,
            title: cleanTitle,
            description: editDraft.description.trim(),
            pic: editDraft.pic.trim() || item.pic,
            frequency: editDraft.frequency,
            waktu: editDraft.waktu.trim() || '17:00 WIB',
            status: editDraft.status,
            updatedAt: new Date().toISOString(),
          }
        : item
    );

    if (editDraft.category !== activeSubMenu) {
      setActiveSubMenu(editDraft.category);
    }
    setEditingId(null);
    setEditDraft(null);
    persist({ ...sopState, items: nextItems }, 'Perubahan jobdesk disimpan');
  };

  const handleQuickStatusChange = (id: string, nextStatus: SopStatus) => {
    const nextItems = sopState.items.map((item) =>
      item.id === id
        ? { ...item, status: nextStatus, updatedAt: new Date().toISOString() }
        : item
    );
    persist({ ...sopState, items: nextItems }, 'Status jobdesk diperbarui');
  };

  const handleQuickWaktuChange = (id: string, nextWaktu: string) => {
    const nextItems = sopState.items.map((item) =>
      item.id === id
        ? { ...item, waktu: nextWaktu, updatedAt: new Date().toISOString() }
        : item
    );
    persist({ ...sopState, items: nextItems });
  };

  const handleMoveItem = (id: string, direction: -1 | 1) => {
    const categoryIndices: number[] = [];
    for (let i = 0; i < sopState.items.length; i++) {
      if (sopState.items[i].category === activeSubMenu) {
        categoryIndices.push(i);
      }
    }
    const posInCategory = categoryIndices.findIndex(
      (globalIdx) => sopState.items[globalIdx].id === id
    );
    const targetPos = posInCategory + direction;
    if (posInCategory < 0 || targetPos < 0 || targetPos >= categoryIndices.length) return;

    const idxA = categoryIndices[posInCategory];
    const idxB = categoryIndices[targetPos];
    const nextItems = [...sopState.items];
    const temp = nextItems[idxA];
    nextItems[idxA] = nextItems[idxB];
    nextItems[idxB] = temp;
    persist({ ...sopState, items: nextItems });
  };

  const handleDeleteItem = (id: string) => {
    const nextItems = sopState.items.filter((item) => item.id !== id);
    setConfirmDeleteId(null);
    if (editingId === id) {
      setEditingId(null);
      setEditDraft(null);
    }
    persist({ ...sopState, items: nextItems }, 'Jobdesk dihapus');
  };

  const handleSaveDocMeta = () => {
    setIsEditingDocMeta(false);
    persist({ ...sopState, docMeta: docMetaDraft }, 'Info dokumen jobdesk diperbarui');
  };

  const handleResetDefaults = () => {
    const defaults: SopState = {
      docMeta: createDefaultDocMeta(),
      items: createDefaultSopItems(),
    };
    setDocMetaDraft(defaults.docMeta);
    setConfirmReset(false);
    setEditingId(null);
    setEditDraft(null);
    setIsAdding(false);
    setIsEditingDocMeta(false);
    persist(defaults, 'Dokumen jobdesk dikembalikan ke default');
  };

  const handleDownloadSopPdf = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 14;
    const contentW = pageWidth - marginX * 2;

    // Formal Header Table Box
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.35);
    doc.rect(marginX, 14, contentW, 24);
    doc.line(marginX + contentW * 0.62, 14, marginX + contentW * 0.62, 38);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('JOB DESCRIPTION & TUGAS KERJA (JOBDESK)', marginX + 4, 20);

    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(activeTabInfo.docTitle, marginX + 4, 27);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Divisi: ${activeTabInfo.division}`, marginX + 4, 34);

    // Right metadata grid inside header
    const metaX = marginX + contentW * 0.62 + 3;
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(`No. Dokumen : ${activeDocNumber}`, metaX, 19.5);
    doc.text(`Revisi      : ${sopState.docMeta.revision}`, metaX, 25);
    doc.text(
      `Tgl Terbit  : ${formatShortDateId(sopState.docMeta.effectiveDate)}`,
      metaX,
      30.5
    );
    doc.text(`Total Tugas : ${filteredItems.length} Jobdesk`, metaX, 36);

    // Scope note
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const wrappedScope = doc.splitTextToSize(activeTabInfo.scopeNote, contentW);
    doc.text(wrappedScope, marginX, 45);

    const startY = 45 + wrappedScope.length * 4 + 4;

    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX },
      head: [['NO', 'TUGAS & URAIAN PEKERJAAN', 'PIC & SIKLUS', 'WAKTU', 'STATUS']],
      body: filteredItems.map((item, idx) => [
        String(idx + 1).padStart(2, '0'),
        `${item.title}\n${item.description || ''}`.trim(),
        `${item.pic || '—'}\n(${item.frequency})`,
        item.waktu || '—',
        formatStatusLabel(item.status),
      ]),
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.25,
        cellPadding: 3,
        valign: 'top',
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
      },
      columnStyles: {
        0: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 34 },
        3: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 20, halign: 'center' },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    const finalY =
      (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 200;
    const signY = Math.min(finalY + 10, 260);
    const colW = contentW / 3;

    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, signY, contentW, 24);
    doc.line(marginX + colW, signY, marginX + colW, signY + 24);
    doc.line(marginX + colW * 2, signY, marginX + colW * 2, signY + 24);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('Disusun Oleh', marginX + colW / 2, signY + 5, { align: 'center' });
    doc.text('Diperiksa Oleh', marginX + colW * 1.5, signY + 5, { align: 'center' });
    doc.text('Disetujui Oleh', marginX + colW * 2.5, signY + 5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(sopState.docMeta.preparedBy, marginX + colW / 2, signY + 20, { align: 'center' });
    doc.text(sopState.docMeta.reviewedBy, marginX + colW * 1.5, signY + 20, { align: 'center' });
    doc.text(sopState.docMeta.approvedBy, marginX + colW * 2.5, signY + 20, { align: 'center' });

    const safeName =
      activeSubMenu === 'admin_support_marketing'
        ? 'Jobdesk_Admin_Support_Marketing'
        : activeSubMenu === 'tse'
        ? 'Jobdesk_TSA'
        : 'Jobdesk_BA';
    doc.save(`${safeName}_${new Date().toISOString().slice(0, 10)}.pdf`);
    setNotice('File PDF Jobdesk berhasil diunduh');
    setTimeout(() => setNotice(null), 2600);
  };

  return (
    <div className="flex-1 flex flex-col gap-3">
      {/* TOOLBAR KONTROL SOP (DI LUAR LEMBAR PDF) */}
      <div
        data-capture-hide="true"
        className="bg-[#121926] border border-[#1F293B] rounded-xl p-3.5 flex flex-col gap-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Sub-Menu Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0D131F] border border-[#243147] rounded-lg w-fit">
            {SUB_MENU_TABS.map((tab) => {
              const isActive = activeSubMenu === tab.id;
              const count =
                tab.id === 'admin_support_marketing'
                  ? countsByCategory.asm
                  : tab.id === 'tse'
                  ? countsByCategory.tse
                  : countsByCategory.ba;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSwitchSubMenu(tab.id)}
                  className={`px-4 py-2 rounded-md text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[#FF6B00] text-white'
                      : 'text-slate-300 hover:text-white hover:bg-[#172033]'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {notice && (
              <span className="text-xs font-semibold text-emerald-400 mr-1">{notice}</span>
            )}

            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-3.5 py-2 rounded-lg bg-[#FF6B00] hover:bg-[#EA580C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Jobdesk</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSopPdf}
              className="px-3.5 py-2 rounded-lg bg-[#192234] hover:bg-[#222E46] border border-[#2A3952] text-cyan-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-1.5 bg-[#0D131F] border border-rose-500/40 rounded-lg px-2 py-1">
                <span className="text-[11px] font-semibold text-rose-300 whitespace-nowrap">
                  Reset Jobdesk?
                </span>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Ya
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1 rounded bg-[#182235] hover:bg-[#233049] text-slate-300 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-3 py-2 rounded-lg bg-[#192234] hover:bg-[#222E46] border border-[#2A3952] text-slate-300 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Default</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2.5 border-t border-[#1E293B]">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul jobdesk, tugas kerja, PIC, atau waktu..."
              className="w-full bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#0D131F] border border-[#243147] rounded-lg">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'belum', label: 'Belum' },
                  { id: 'proses', label: 'Proses' },
                  { id: 'selesai', label: 'Selesai' },
                ] as Array<{ id: StatusFilter; label: string }>
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    statusFilter === st.id
                      ? 'bg-[#1D283E] text-white font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <select
              value={frequencyFilter}
              onChange={(e) => setFrequencyFilter(e.target.value as FrequencyFilter)}
              aria-label="Filter siklus jobdesk"
              className="bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-200 outline-none cursor-pointer"
            >
              <option value="all">Semua Siklus</option>
              <option value="Harian">Harian</option>
              <option value="Mingguan">Mingguan</option>
              <option value="Bulanan">Bulanan</option>
              <option value="Insidental">Insidental</option>
            </select>
          </div>
        </div>
      </div>

      {/* FORM TAMBAH SOP BARU */}
      {isAdding && (
        <form
          data-capture-hide="true"
          onSubmit={handleCreateSop}
          className="bg-[#121926] border border-[#FF6B00]/60 rounded-xl p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1E293B]">
            <h3 className="text-sm font-bold text-white">Tambah Tugas Jobdesk Baru</h3>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#192234] cursor-pointer"
              aria-label="Tutup form tambah jobdesk"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div className="lg:col-span-2 flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-300">Judul Jobdesk</label>
              <input
                type="text"
                required
                value={newDraft.title}
                onChange={(e) => setNewDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="Contoh: Validasi Rekap Sell Out & Stok Toko"
                className="bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-3 py-2 text-xs text-white outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-300">Sub Menu Jobdesk</label>
              <select
                value={newDraft.category}
                onChange={(e) => {
                  const cat = e.target.value as SopCategory;
                  setNewDraft((d) => ({
                    ...d,
                    category: cat,
                    pic: getDefaultPicByCategory(cat),
                  }));
                }}
                className="bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-3 py-2 text-xs text-white outline-none cursor-pointer"
              >
                <option value="admin_support_marketing">Jobdesk Admin Support Marketing</option>
                <option value="tse">Jobdesk TSA</option>
                <option value="ba">Jobdesk BA</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-300">PIC</label>
              <input
                type="text"
                value={newDraft.pic}
                onChange={(e) => setNewDraft((d) => ({ ...d, pic: e.target.value }))}
                placeholder="Nama / Jabatan PIC"
                className="bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-3 py-2 text-xs text-white outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-300">Siklus</label>
              <select
                value={newDraft.frequency}
                onChange={(e) =>
                  setNewDraft((d) => ({ ...d, frequency: e.target.value as SopFrequency }))
                }
                className="bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-3 py-2 text-xs text-white outline-none cursor-pointer"
              >
                <option value="Harian">Harian</option>
                <option value="Mingguan">Mingguan</option>
                <option value="Bulanan">Bulanan</option>
                <option value="Insidental">Insidental</option>
              </select>
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-300">Waktu Pelaksanaan</label>
              <input
                type="text"
                required
                value={newDraft.waktu}
                onChange={(e) => setNewDraft((d) => ({ ...d, waktu: e.target.value }))}
                placeholder="Contoh: 17:00 WIB atau 08:30 – 09:30 WIB"
                className="bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-3 py-2 text-xs font-mono text-white outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-300">Status</label>
              <select
                value={newDraft.status}
                onChange={(e) =>
                  setNewDraft((d) => ({ ...d, status: e.target.value as SopStatus }))
                }
                className="bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-3 py-2 text-xs text-white outline-none cursor-pointer"
              >
                <option value="belum">Belum</option>
                <option value="proses">Proses</option>
                <option value="selesai">Selesai</option>
              </select>
            </div>

            <div className="md:col-span-2 lg:col-span-5 flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-300">
                Uraian Tugas / Detail Pekerjaan
              </label>
              <textarea
                rows={4}
                value={newDraft.description}
                onChange={(e) =>
                  setNewDraft((d) => ({ ...d, description: e.target.value }))
                }
                placeholder={'1. Cek kelengkapan data...\n2. Validasi nominal...\n3. Laporkan hasil...'}
                className="bg-[#0D131F] border border-[#243147] focus:border-[#FF6B00] rounded-lg px-3 py-2 text-xs text-white leading-relaxed outline-none resize-y"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-4 py-2 rounded-lg bg-[#192234] hover:bg-[#222E46] text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#FF6B00] hover:bg-[#EA580C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan Jobdesk Baru</span>
            </button>
          </div>
        </form>
      )}

      {/* TAMPILAN FORMAT PDF DOKUMEN JOBDESK RESMI (KERTAS A4 PUTIH BERSIH) */}
      <div className="bg-slate-950/60 border border-[#1F293B] rounded-xl p-3 sm:p-5">
        <div className="bg-white text-slate-900 border border-slate-300 rounded-sm shadow-2xl max-w-[1080px] mx-auto p-5 sm:p-8 flex flex-col gap-5">
          {/* 1. HEADER DOKUMEN FORMAT PDF (KOP & KOTAK METADATA) */}
          <div className="border border-slate-400 grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-4 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-400">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-700" />
                  JOB DESCRIPTION &amp; TUGAS KERJA (JOBDESK)
                </span>
                <button
                  type="button"
                  data-capture-hide="true"
                  onClick={() => {
                    setDocMetaDraft(sopState.docMeta);
                    setIsEditingDocMeta((prev) => !prev);
                  }}
                  className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
                >
                  {isEditingDocMeta ? 'Tutup Edit Info' : 'Edit Info Dokumen'}
                </button>
              </div>

              <h2 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 mt-1.5">
                {activeTabInfo.docTitle}
              </h2>

              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {activeTabInfo.scopeNote}
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 text-xs font-mono tabular-nums">
              <div className="px-3 py-2 border-b border-r border-slate-300 bg-slate-50 font-sans font-semibold text-slate-600">
                No. Dokumen
              </div>
              <div className="px-3 py-2 border-b border-slate-300 font-bold text-slate-900">
                {activeDocNumber}
              </div>

              <div className="px-3 py-2 border-b border-r border-slate-300 bg-slate-50 font-sans font-semibold text-slate-600">
                Divisi
              </div>
              <div className="px-3 py-2 border-b border-slate-300 font-sans font-semibold text-slate-900">
                {activeTabInfo.division}
              </div>

              <div className="px-3 py-2 border-b border-r border-slate-300 bg-slate-50 font-sans font-semibold text-slate-600">
                Revisi / Tgl Terbit
              </div>
              <div className="px-3 py-2 border-b border-slate-300 font-semibold text-slate-900">
                Rev. {sopState.docMeta.revision} · {formatShortDateId(sopState.docMeta.effectiveDate)}
              </div>

              <div className="px-3 py-2 border-r border-slate-300 bg-slate-50 font-sans font-semibold text-slate-600">
                Total / Selesai
              </div>
              <div className="px-3 py-2 font-bold text-slate-900">
                {activeCategoryItems.length} Tugas ({completedCount} Selesai)
              </div>
            </div>
          </div>

          {/* PANEL EDIT INFO HEADER & PENGESAHAN DOKUMEN */}
          {isEditingDocMeta && (
            <div
              data-capture-hide="true"
              className="bg-slate-50 border border-slate-300 p-4 rounded-sm flex flex-col gap-3"
            >
              <div className="text-xs font-bold uppercase tracking-wide text-slate-800">
                Edit Metadata Dokumen &amp; Kolom Pengesahan
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    No. Dokumen (Admin Marketing)
                  </label>
                  <input
                    type="text"
                    value={docMetaDraft.docNumberAsm}
                    onChange={(e) =>
                      setDocMetaDraft((m) => ({ ...m, docNumberAsm: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono text-slate-900 outline-none focus:border-slate-800"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    No. Dokumen (TSA)
                  </label>
                  <input
                    type="text"
                    value={docMetaDraft.docNumberTse}
                    onChange={(e) =>
                      setDocMetaDraft((m) => ({ ...m, docNumberTse: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono text-slate-900 outline-none focus:border-slate-800"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    No. Dokumen (BA)
                  </label>
                  <input
                    type="text"
                    value={docMetaDraft.docNumberBa}
                    onChange={(e) =>
                      setDocMetaDraft((m) => ({ ...m, docNumberBa: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono text-slate-900 outline-none focus:border-slate-800"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-slate-600">Revisi</label>
                  <input
                    type="text"
                    value={docMetaDraft.revision}
                    onChange={(e) =>
                      setDocMetaDraft((m) => ({ ...m, revision: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono text-slate-900 outline-none focus:border-slate-800"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-slate-600">Tanggal Terbit</label>
                  <input
                    type="date"
                    value={docMetaDraft.effectiveDate}
                    onChange={(e) =>
                      setDocMetaDraft((m) => ({ ...m, effectiveDate: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono text-slate-900 outline-none focus:border-slate-800"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-slate-600">Disusun Oleh</label>
                  <input
                    type="text"
                    value={docMetaDraft.preparedBy}
                    onChange={(e) =>
                      setDocMetaDraft((m) => ({ ...m, preparedBy: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-800"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-slate-600">Diperiksa Oleh</label>
                  <input
                    type="text"
                    value={docMetaDraft.reviewedBy}
                    onChange={(e) =>
                      setDocMetaDraft((m) => ({ ...m, reviewedBy: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-800"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-slate-600">Disetujui Oleh</label>
                  <input
                    type="text"
                    value={docMetaDraft.approvedBy}
                    onChange={(e) =>
                      setDocMetaDraft((m) => ({ ...m, approvedBy: e.target.value }))
                    }
                    className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-800"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={handleSaveDocMeta}
                    className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Simpan Info
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingDocMeta(false)}
                    className="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Batal
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2. TABEL JOBDESK FORMAT PDF (HANYA WAKTU, TANPA DEADLINE) */}
          {filteredItems.length === 0 ? (
            <div className="border border-slate-300 p-8 text-center flex flex-col items-center gap-2">
              <p className="text-sm font-bold text-slate-800">
                {activeCategoryItems.length === 0
                  ? 'Belum ada daftar jobdesk pada sub-menu ini'
                  : 'Tidak ada tugas jobdesk yang cocok dengan filter'}
              </p>
              <p className="text-xs text-slate-500">
                Klik tombol Tambah Jobdesk untuk menambahkan poin tugas kerja baru.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse border border-slate-400">
                <thead>
                  <tr className="bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-3 border border-slate-700 w-14 text-center">No</th>
                    <th className="py-2.5 px-3 border border-slate-700 min-w-[300px]">
                      Tugas &amp; Uraian Pekerjaan
                    </th>
                    <th className="py-2.5 px-3 border border-slate-700 w-44">PIC &amp; Siklus</th>
                    <th className="py-2.5 px-3 border border-slate-700 w-40 text-center">Waktu</th>
                    <th className="py-2.5 px-3 border border-slate-700 w-36 text-center">Status</th>
                    <th
                      data-capture-hide="true"
                      className="py-2.5 px-3 border border-slate-700 w-28 text-center"
                    >
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item, idx) => {
                    const isEditing = editingId === item.id && editDraft !== null;
                    const stepIndex = String(idx + 1).padStart(2, '0');
                    const canReorder =
                      searchQuery.trim() === '' &&
                      statusFilter === 'all' &&
                      frequencyFilter === 'all';

                    if (isEditing && editDraft) {
                      return (
                        <tr key={item.id} className="bg-amber-50/70">
                          <td className="py-3 px-3 border border-slate-300 text-center font-mono tabular-nums text-xs font-bold text-slate-800 align-top">
                            {stepIndex}
                          </td>
                          <td colSpan={5} className="py-3 px-4 border border-slate-300">
                            <div className="flex flex-col gap-3">
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                                <div className="lg:col-span-2 flex flex-col gap-1">
                                  <label className="text-[11px] font-bold text-slate-700">
                                    Judul Jobdesk
                                  </label>
                                  <input
                                    type="text"
                                    value={editDraft.title}
                                    onChange={(e) =>
                                      setEditDraft((d) =>
                                        d ? { ...d, title: e.target.value } : d
                                      )
                                    }
                                    className="bg-white border border-slate-300 focus:border-slate-900 rounded px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none"
                                  />
                                </div>

                                <div className="flex flex-col gap-1">
                                  <label className="text-[11px] font-bold text-slate-700">
                                    Sub Menu
                                  </label>
                                  <select
                                    value={editDraft.category}
                                    onChange={(e) =>
                                      setEditDraft((d) =>
                                        d
                                          ? { ...d, category: e.target.value as SopCategory }
                                          : d
                                      )
                                    }
                                    className="bg-white border border-slate-300 focus:border-slate-900 rounded px-2 py-1.5 text-xs text-slate-900 outline-none cursor-pointer"
                                  >
                                    <option value="admin_support_marketing">
                                      Jobdesk Admin Support Marketing
                                    </option>
                                    <option value="tse">Jobdesk TSA</option>
                                    <option value="ba">Jobdesk BA</option>
                                  </select>
                                </div>

                                <div className="flex flex-col gap-1">
                                  <label className="text-[11px] font-bold text-slate-700">
                                    PIC
                                  </label>
                                  <input
                                    type="text"
                                    value={editDraft.pic}
                                    onChange={(e) =>
                                      setEditDraft((d) => (d ? { ...d, pic: e.target.value } : d))
                                    }
                                    className="bg-white border border-slate-300 focus:border-slate-900 rounded px-2.5 py-1.5 text-xs text-slate-900 outline-none"
                                  />
                                </div>

                                <div className="flex flex-col gap-1">
                                  <label className="text-[11px] font-bold text-slate-700">
                                    Siklus
                                  </label>
                                  <select
                                    value={editDraft.frequency}
                                    onChange={(e) =>
                                      setEditDraft((d) =>
                                        d
                                          ? { ...d, frequency: e.target.value as SopFrequency }
                                          : d
                                      )
                                    }
                                    className="bg-white border border-slate-300 focus:border-slate-900 rounded px-2 py-1.5 text-xs text-slate-900 outline-none cursor-pointer"
                                  >
                                    <option value="Harian">Harian</option>
                                    <option value="Mingguan">Mingguan</option>
                                    <option value="Bulanan">Bulanan</option>
                                    <option value="Insidental">Insidental</option>
                                  </select>
                                </div>

                                <div className="lg:col-span-2 flex flex-col gap-1">
                                  <label className="text-[11px] font-bold text-slate-700">
                                    Waktu
                                  </label>
                                  <input
                                    type="text"
                                    value={editDraft.waktu}
                                    onChange={(e) =>
                                      setEditDraft((d) =>
                                        d ? { ...d, waktu: e.target.value } : d
                                      )
                                    }
                                    placeholder="Contoh: 17:00 WIB"
                                    className="bg-white border border-slate-300 focus:border-slate-900 rounded px-2.5 py-1.5 text-xs font-mono text-slate-900 outline-none"
                                  />
                                </div>

                                <div className="flex flex-col gap-1">
                                  <label className="text-[11px] font-bold text-slate-700">
                                    Status
                                  </label>
                                  <select
                                    value={editDraft.status}
                                    onChange={(e) =>
                                      setEditDraft((d) =>
                                        d ? { ...d, status: e.target.value as SopStatus } : d
                                      )
                                    }
                                    className="bg-white border border-slate-300 focus:border-slate-900 rounded px-2 py-1.5 text-xs text-slate-900 outline-none cursor-pointer"
                                  >
                                    <option value="belum">Belum</option>
                                    <option value="proses">Proses</option>
                                    <option value="selesai">Selesai</option>
                                  </select>
                                </div>

                                <div className="md:col-span-2 lg:col-span-5 flex flex-col gap-1">
                                  <label className="text-[11px] font-bold text-slate-700">
                                    Uraian Tugas / Detail Pekerjaan
                                  </label>
                                  <textarea
                                    rows={4}
                                    value={editDraft.description}
                                    onChange={(e) =>
                                      setEditDraft((d) =>
                                        d ? { ...d, description: e.target.value } : d
                                      )
                                    }
                                    className="bg-white border border-slate-300 focus:border-slate-900 rounded px-2.5 py-2 text-xs text-slate-900 leading-relaxed outline-none resize-y"
                                  />
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(null);
                                    setEditDraft(null);
                                  }}
                                  className="px-3.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  onClick={handleSaveEdit}
                                  className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Simpan Perubahan</span>
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={item.id} className="even:bg-slate-50/70 align-top">
                        {/* NO */}
                        <td className="py-3 px-3 border border-slate-300 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className="font-mono tabular-nums text-xs font-bold text-slate-900">
                              {stepIndex}
                            </span>
                            {canReorder && filteredItems.length > 1 && (
                              <div
                                data-capture-hide="true"
                                className="inline-flex items-center gap-0.5"
                              >
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveItem(item.id, -1)}
                                  title="Naikkan urutan"
                                  className="p-0.5 rounded text-slate-400 hover:text-slate-900 disabled:opacity-25 cursor-pointer disabled:cursor-default"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === filteredItems.length - 1}
                                  onClick={() => handleMoveItem(item.id, 1)}
                                  title="Turunkan urutan"
                                  className="p-0.5 rounded text-slate-400 hover:text-slate-900 disabled:opacity-25 cursor-pointer disabled:cursor-default"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* PROSEDUR & LANGKAH KERJA */}
                        <td className="py-3 px-3.5 border border-slate-300">
                          <div className="flex flex-col gap-1">
                            <div className="text-[13px] font-bold text-slate-900 leading-snug">
                              {item.title}
                            </div>
                            {item.description && (
                              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* PIC & SIKLUS */}
                        <td className="py-3 px-3 border border-slate-300 text-xs">
                          <div className="font-semibold text-slate-900">{item.pic || '—'}</div>
                          <div className="text-slate-500 mt-0.5">Siklus: {item.frequency}</div>
                        </td>

                        {/* WAKTU (BISA LANGSUNG DIEDIT TANPA DEADLINE) */}
                        <td className="py-3 px-2.5 border border-slate-300 text-center">
                          <div className="inline-flex items-center justify-center gap-1 w-full">
                            <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <input
                              type="text"
                              value={item.waktu}
                              onChange={(e) => handleQuickWaktuChange(item.id, e.target.value)}
                              aria-label={`Waktu Jobdesk ${item.title}`}
                              title="Klik untuk edit waktu pelaksanaan"
                              className="w-full min-w-[96px] bg-transparent hover:bg-slate-100 focus:bg-white border border-transparent hover:border-slate-300 focus:border-slate-700 rounded px-1.5 py-1 text-center font-mono tabular-nums text-xs font-bold text-slate-900 outline-none"
                            />
                          </div>
                        </td>

                        {/* STATUS */}
                        <td className="py-3 px-2.5 border border-slate-300 text-center">
                          <select
                            value={item.status}
                            onChange={(e) =>
                              handleQuickStatusChange(item.id, e.target.value as SopStatus)
                            }
                            aria-label={`Status Jobdesk ${item.title}`}
                            className={`w-full border rounded px-2 py-1 text-xs font-bold outline-none cursor-pointer text-center ${
                              item.status === 'selesai'
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : item.status === 'proses'
                                ? 'bg-amber-50 border-amber-300 text-amber-800'
                                : 'bg-slate-100 border-slate-300 text-slate-700'
                            }`}
                          >
                            <option value="belum">Belum</option>
                            <option value="proses">Proses</option>
                            <option value="selesai">Selesai</option>
                          </select>
                        </td>

                        {/* AKSI */}
                        <td
                          data-capture-hide="true"
                          className="py-3 px-2.5 border border-slate-300 text-center whitespace-nowrap"
                        >
                          {confirmDeleteId === item.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEdit(item)}
                                title="Edit isi & waktu jobdesk"
                                className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                title="Hapus jobdesk ini"
                                className="p-1.5 rounded border border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-500 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* 3. KOLOM PENGESAHAN & FOOTER FORMAT PDF */}
          <div className="border border-slate-400 grid grid-cols-1 sm:grid-cols-3 text-center text-xs mt-1">
            <div className="p-3 border-b sm:border-b-0 sm:border-r border-slate-300 flex flex-col justify-between min-h-[76px]">
              <span className="text-[11px] font-semibold text-slate-500">Disusun Oleh</span>
              <span className="font-bold text-slate-900 mt-5">{sopState.docMeta.preparedBy}</span>
            </div>
            <div className="p-3 border-b sm:border-b-0 sm:border-r border-slate-300 flex flex-col justify-between min-h-[76px]">
              <span className="text-[11px] font-semibold text-slate-500">Diperiksa Oleh</span>
              <span className="font-bold text-slate-900 mt-5">{sopState.docMeta.reviewedBy}</span>
            </div>
            <div className="p-3 flex flex-col justify-between min-h-[76px]">
              <span className="text-[11px] font-semibold text-slate-500">Disetujui Oleh</span>
              <span className="font-bold text-slate-900 mt-5">{sopState.docMeta.approvedBy}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-200">
            <span>
              Dokumen Jobdesk Internal · {activeDocNumber} (Rev. {sopState.docMeta.revision})
            </span>
            <span className="font-mono tabular-nums">Halaman 1 dari 1</span>
          </div>
        </div>
      </div>
    </div>
  );
});
