import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Copy,
  Edit3,
  Pin,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import {
  PlanningCategory,
  PlanningChecklistItem,
  PlanningGlobalSettings,
  PlanningPriority,
  PlanningReminderItem,
  PlanningScheduleType,
  PlanningState,
  PlanningStatus,
  ScheduleEvaluation,
  buildCompletedRecapText,
  buildPlainNoteText,
  evaluatePlanningReminder,
  formatIndonesianDate,
  formatIndonesianMonth,
  getLocalDateKeyFromIso,
  getLocalTimeFromIso,
  getTodayIsoDate,
  loadPlanningState,
  parseNoteLinesToChecklist,
  savePlanningState,
} from '../services/planningReminderService';

type StatusFilter = 'all' | PlanningStatus;
type ScheduleFilter = 'all' | PlanningScheduleType;
type DeadlineFilter = 'all' | 'with_deadline' | 'no_deadline';
type CompletedRecapMode = 'per_tanggal' | 'per_bulan';

interface PlanningDraft {
  title: string;
  note: string;
  checklist: PlanningChecklistItem[];
  category: PlanningCategory;
  priority: PlanningPriority;
  hasDeadline: boolean;
  deadlineDate: string;
  deadlineTime: string;
  scheduleType: PlanningScheduleType;
  remindTime: string;
  monthlyDay: number;
  specificDate: string;
  status: PlanningStatus;
  isPinned: boolean;
}

interface EvaluatedEntry {
  item: PlanningReminderItem;
  evalInfo: ScheduleEvaluation;
  searchText: string;
}

const CATEGORIES: PlanningCategory[] = [
  'Target & Penjualan',
  'Kunjungan & BA',
  'Promo & NPD',
  'Tagihan & Finance',
  'Umum',
];

const PRIORITIES: PlanningPriority[] = ['Tinggi', 'Sedang', 'Rendah'];
const MONTH_DAYS = Array.from({ length: 31 }, (_, idx) => idx + 1);
const STATUS_RANK: Record<PlanningStatus, number> = { aktif: 0, ditunda: 1, selesai: 2 };

const SCHEDULE_OPTIONS_FULL: Array<{ id: PlanningScheduleType; label: string }> = [
  { id: 'harian', label: 'Harian' },
  { id: 'bulanan', label: 'Bulanan' },
  { id: 'per_tanggal', label: 'Per Tanggal' },
  { id: 'tanpa_jadwal', label: 'Tanpa Jadwal' },
];

const SCHEDULE_OPTIONS_NO_NONE: Array<{ id: PlanningScheduleType; label: string }> = [
  { id: 'harian', label: 'Harian' },
  { id: 'bulanan', label: 'Bulanan' },
  { id: 'per_tanggal', label: 'Per Tanggal' },
];

const QUICK_SCHEDULE_MODES: Array<{ id: PlanningScheduleType; label: string }> = [
  { id: 'harian', label: 'Harian' },
  { id: 'bulanan', label: 'Bulanan' },
  { id: 'per_tanggal', label: 'Per Tgl' },
];

function createDraftFromSettings(settings: PlanningGlobalSettings): PlanningDraft {
  const today = getTodayIsoDate();
  return {
    title: '',
    note: '',
    checklist: [],
    category: 'Target & Penjualan',
    priority: 'Sedang',
    hasDeadline: true,
    deadlineDate: today,
    deadlineTime: '17:00',
    scheduleType: settings.defaultScheduleType,
    remindTime: settings.defaultRemindTime || '08:30',
    monthlyDay: settings.defaultMonthlyDay || 1,
    specificDate: settings.defaultSpecificDate || today,
    status: 'aktif',
    isPinned: false,
  };
}

function draftFromItem(item: PlanningReminderItem): PlanningDraft {
  return {
    title: item.title,
    note: item.note,
    checklist: (item.checklist || []).map((c) => ({ ...c })),
    category: item.category,
    priority: item.priority,
    hasDeadline: item.hasDeadline,
    deadlineDate: item.deadlineDate || getTodayIsoDate(),
    deadlineTime: item.deadlineTime || '17:00',
    scheduleType: item.scheduleType,
    remindTime: item.remindTime || '08:30',
    monthlyDay: item.monthlyDay || 1,
    specificDate: item.specificDate || getTodayIsoDate(),
    status: item.status,
    isPinned: item.isPinned,
  };
}

function buildSearchText(item: PlanningReminderItem): string {
  let text = `${item.title} ${item.note} ${item.category}`;
  const checklist = item.checklist;
  if (checklist && checklist.length > 0) {
    for (let i = 0; i < checklist.length; i++) {
      text += ` ${checklist[i].text}`;
    }
  }
  return text.toLowerCase();
}

const ScheduleSelector = React.memo<{
  currentType: PlanningScheduleType;
  onSelect: (nextType: PlanningScheduleType) => void;
  includeNone?: boolean;
}>(({ currentType, onSelect, includeNone = true }) => {
  const options = includeNone ? SCHEDULE_OPTIONS_FULL : SCHEDULE_OPTIONS_NO_NONE;
  return (
    <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-300">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onSelect(opt.id)}
          className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap touch-manipulation ${
            currentType === opt.id
              ? 'bg-slate-900 text-white font-bold shadow-xs'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
});

const DraftChecklistEditor = React.memo<{
  items: PlanningChecklistItem[];
  onChange: (nextItems: PlanningChecklistItem[]) => void;
  sourceNote?: string;
}>(({ items, onChange, sourceNote }) => {
  const [inputValue, setInputValue] = useState('');

  const addItem = useCallback(() => {
    const clean = inputValue.trim();
    if (!clean) return;
    onChange([
      ...items,
      {
        id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        done: false,
      },
    ]);
    setInputValue('');
  }, [inputValue, items, onChange]);

  const doneCount = useMemo(() => {
    let n = 0;
    for (let i = 0; i < items.length; i++) if (items[i].done) n++;
    return n;
  }, [items]);

  return (
    <div className="flex flex-col gap-1.5 p-2.5 rounded-lg bg-white border border-slate-200">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-700">
          Daftar Ceklis Tugas{' '}
          {items.length > 0 && (
            <span className="font-mono tabular-nums text-emerald-700">
              ({doneCount}/{items.length})
            </span>
          )}
        </span>
        {sourceNote && sourceNote.trim().includes('\n') && items.length === 0 && (
          <button
            type="button"
            onClick={() => onChange(parseNoteLinesToChecklist(sourceNote))}
            className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 underline cursor-pointer"
          >
            Ambil baris dari catatan
          </button>
        )}
      </div>

      {items.length > 0 && (
        <ul className="flex flex-col gap-1">
          {items.map((chk) => (
            <li
              key={chk.id}
              className="flex items-start gap-2 text-xs py-1 px-2 rounded bg-slate-50 border border-slate-200"
            >
              <input
                type="checkbox"
                checked={chk.done}
                onChange={() =>
                  onChange(
                    items.map((c) => (c.id === chk.id ? { ...c, done: !c.done } : c))
                  )
                }
                className="mt-0.5 w-3.5 h-3.5 accent-emerald-600 cursor-pointer shrink-0"
              />
              <span
                className={`flex-1 leading-snug ${
                  chk.done ? 'line-through text-slate-400' : 'text-slate-800'
                }`}
              >
                {chk.text}
              </span>
              <button
                type="button"
                onClick={() => onChange(items.filter((c) => c.id !== chk.id))}
                className="text-slate-400 hover:text-rose-600 cursor-pointer p-0.5"
                aria-label="Hapus poin ceklis"
                title="Hapus poin ceklis"
              >
                <X className="w-3 h-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder="Tulis poin tugas lalu tekan Enter atau klik Tambah..."
          className="flex-1 bg-white border border-slate-300 focus:border-slate-900 rounded-md px-2.5 py-1 text-xs text-slate-900 outline-none"
        />
        <button
          type="button"
          onClick={addItem}
          className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap touch-manipulation"
        >
          <Plus className="w-3 h-3" />
          <span>Tambah</span>
        </button>
      </div>
    </div>
  );
});

const ScheduleSettingsDrawer = React.memo<{
  initialSettings: PlanningGlobalSettings;
  onSave: (next: PlanningGlobalSettings) => void;
  onApplyAllActive: (next: PlanningGlobalSettings) => void;
  onClose: () => void;
}>(({ initialSettings, onSave, onApplyAllActive, onClose }) => {
  const [draft, setDraft] = useState<PlanningGlobalSettings>(initialSettings);

  const normalize = (s: PlanningGlobalSettings): PlanningGlobalSettings => ({
    ...s,
    defaultMonthlyDay: Math.min(31, Math.max(1, Number(s.defaultMonthlyDay) || 1)),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(normalize(draft));
  };

  return (
    <form
      onSubmit={handleSubmit}
      data-capture-hide="true"
      className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-sky-50/50 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-800">
          Pengaturan Jadwal Pengingat Default (Harian / Bulanan / Per Tanggal)
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
        >
          Tutup
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-6 flex flex-col gap-1">
          <label className="text-[11px] font-bold text-slate-700">
            Pilih Pola Pengingat Default
          </label>
          <ScheduleSelector
            currentType={draft.defaultScheduleType}
            includeNone={false}
            onSelect={(nextType) => {
              if (nextType !== 'tanpa_jadwal') {
                setDraft((s) => ({ ...s, defaultScheduleType: nextType }));
              }
            }}
          />
        </div>

        {draft.defaultScheduleType === 'harian' && (
          <div className="lg:col-span-3 flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-700">
              Jam Pengingat Setiap Hari
            </label>
            <input
              type="time"
              value={draft.defaultRemindTime}
              onChange={(e) => setDraft((s) => ({ ...s, defaultRemindTime: e.target.value }))}
              className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-3 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none"
            />
          </div>
        )}

        {draft.defaultScheduleType === 'bulanan' && (
          <div className="lg:col-span-6 grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-700">Setiap Tanggal</label>
              <select
                value={draft.defaultMonthlyDay}
                onChange={(e) =>
                  setDraft((s) => ({ ...s, defaultMonthlyDay: Number(e.target.value) || 1 }))
                }
                className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none cursor-pointer"
              >
                {MONTH_DAYS.map((day) => (
                  <option key={day} value={day}>
                    Tanggal {day}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-700">Jam Pengingat</label>
              <input
                type="time"
                value={draft.defaultRemindTime}
                onChange={(e) => setDraft((s) => ({ ...s, defaultRemindTime: e.target.value }))}
                className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none"
              />
            </div>
          </div>
        )}

        {draft.defaultScheduleType === 'per_tanggal' && (
          <div className="lg:col-span-6 grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-700">Tanggal Pengingat</label>
              <input
                type="date"
                value={draft.defaultSpecificDate}
                onChange={(e) => setDraft((s) => ({ ...s, defaultSpecificDate: e.target.value }))}
                className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-700">Jam Pengingat</label>
              <input
                type="time"
                value={draft.defaultRemindTime}
                onChange={(e) => setDraft((s) => ({ ...s, defaultRemindTime: e.target.value }))}
                className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.autoRemindInApp}
            onChange={(e) => setDraft((s) => ({ ...s, autoRemindInApp: e.target.checked }))}
            className="accent-slate-900"
          />
          <span>Tampilkan banner pengingat saat jatuh tempo</span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onApplyAllActive(normalize(draft))}
            className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap touch-manipulation"
          >
            Terapkan ke Semua Aktif
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap touch-manipulation"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Simpan Pengaturan</span>
          </button>
        </div>
      </div>
    </form>
  );
});

const AddPlanningForm = React.memo<{
  defaultSettings: PlanningGlobalSettings;
  onCreate: (draft: PlanningDraft) => void;
  onCancel: () => void;
}>(({ defaultSettings, onCreate, onCancel }) => {
  const [draft, setDraft] = useState<PlanningDraft>(() =>
    createDraftFromSettings(defaultSettings)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    onCreate(draft);
  };

  const handleChecklistChange = useCallback((nextItems: PlanningChecklistItem[]) => {
    setDraft((d) => ({ ...d, checklist: nextItems }));
  }, []);

  const handleScheduleSelect = useCallback((nextType: PlanningScheduleType) => {
    setDraft((d) => ({ ...d, scheduleType: nextType }));
  }, []);

  return (
    <form
      onSubmit={handleSubmit}
      data-capture-hide="true"
      className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-orange-50/50 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-900">
          Tambah Catatan Planing &amp; Pengingat Baru
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="p-1 rounded text-slate-500 hover:text-slate-900 cursor-pointer"
          aria-label="Tutup form tambah"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div className="lg:col-span-2 flex flex-col gap-1">
          <label className="text-[11px] font-bold text-slate-700">Judul Planing</label>
          <input
            type="text"
            required
            autoFocus
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            placeholder="Contoh: Follow-up Stok Kosong & Target Mingguan BA"
            className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold text-slate-700">Kategori</label>
          <select
            value={draft.category}
            onChange={(e) =>
              setDraft((d) => ({ ...d, category: e.target.value as PlanningCategory }))
            }
            className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none cursor-pointer"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold text-slate-700">Prioritas</label>
          <select
            value={draft.priority}
            onChange={(e) =>
              setDraft((d) => ({ ...d, priority: e.target.value as PlanningPriority }))
            }
            className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none cursor-pointer"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 rounded-lg bg-white border border-slate-200 items-end">
        <div className="lg:col-span-4 flex flex-col gap-1">
          <span className="text-[11px] font-bold text-slate-700">Status Deadline</span>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-300 w-fit">
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, hasDeadline: true }))}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer touch-manipulation ${
                draft.hasDeadline
                  ? 'bg-slate-900 text-white font-bold'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              Ada Deadline
            </button>
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, hasDeadline: false }))}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer touch-manipulation ${
                !draft.hasDeadline
                  ? 'bg-slate-900 text-white font-bold'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              Tanpa Deadline
            </button>
          </div>
        </div>

        {draft.hasDeadline && (
          <div className="lg:col-span-8 grid grid-cols-2 sm:max-w-sm gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-700">Tanggal Deadline</label>
              <input
                type="date"
                required
                value={draft.deadlineDate}
                onChange={(e) => setDraft((d) => ({ ...d, deadlineDate: e.target.value }))}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-700">Jam Deadline</label>
              <input
                type="time"
                value={draft.deadlineTime}
                onChange={(e) => setDraft((d) => ({ ...d, deadlineTime: e.target.value }))}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none"
              />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 rounded-lg bg-white border border-slate-200 items-end">
        <div className="lg:col-span-6 flex flex-col gap-1">
          <label className="text-[11px] font-bold text-slate-700">Jadwal Pengingat</label>
          <ScheduleSelector currentType={draft.scheduleType} onSelect={handleScheduleSelect} />
        </div>

        {draft.scheduleType === 'bulanan' && (
          <div className="lg:col-span-3 flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-700">Tanggal / Bulan</label>
            <select
              value={draft.monthlyDay}
              onChange={(e) =>
                setDraft((d) => ({ ...d, monthlyDay: Number(e.target.value) || 1 }))
              }
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none cursor-pointer"
            >
              {MONTH_DAYS.map((day) => (
                <option key={day} value={day}>
                  Tanggal {day}
                </option>
              ))}
            </select>
          </div>
        )}

        {draft.scheduleType === 'per_tanggal' && (
          <div className="lg:col-span-3 flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-700">Tanggal Pengingat</label>
            <input
              type="date"
              value={draft.specificDate}
              onChange={(e) => setDraft((d) => ({ ...d, specificDate: e.target.value }))}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none"
            />
          </div>
        )}

        {draft.scheduleType !== 'tanpa_jadwal' && (
          <div className="lg:col-span-3 flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-700">Jam Pengingat</label>
            <input
              type="time"
              value={draft.remindTime}
              onChange={(e) => setDraft((d) => ({ ...d, remindTime: e.target.value }))}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 outline-none"
            />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[11px] font-bold text-slate-700">Isi Catatan / Detail</label>
        <textarea
          rows={2}
          value={draft.note}
          onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
          placeholder="Tulis ringkasan atau catatan tambahan..."
          className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-3 py-2 text-xs text-slate-900 outline-none"
        />
      </div>

      <DraftChecklistEditor
        items={draft.checklist}
        sourceNote={draft.note}
        onChange={handleChecklistChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.isPinned}
            onChange={(e) => setDraft((d) => ({ ...d, isPinned: e.target.checked }))}
            className="accent-slate-900"
          />
          <span>Sematkan di atas</span>
        </label>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Simpan Planing</span>
          </button>
        </div>
      </div>
    </form>
  );
});

const EditPlanningRow = React.memo<{
  rowNum: string;
  item: PlanningReminderItem;
  onSave: (id: string, draft: PlanningDraft) => void;
  onCancel: () => void;
}>(({ rowNum, item, onSave, onCancel }) => {
  const [draft, setDraft] = useState<PlanningDraft>(() => draftFromItem(item));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    onSave(item.id, draft);
  };

  const handleChecklistChange = useCallback((nextItems: PlanningChecklistItem[]) => {
    setDraft((d) => ({ ...d, checklist: nextItems }));
  }, []);

  const handleScheduleSelect = useCallback((nextType: PlanningScheduleType) => {
    setDraft((d) => ({ ...d, scheduleType: nextType }));
  }, []);

  return (
    <tr className="bg-amber-50/70">
      <td className="py-3 px-3 border-r border-slate-200 text-center font-mono tabular-nums font-bold text-slate-800 align-top">
        {rowNum}
      </td>
      <td colSpan={4} className="py-3 px-4">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="lg:col-span-2 flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-700">Judul Planing</label>
              <input
                type="text"
                required
                autoFocus
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-700">Kategori</label>
              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, category: e.target.value as PlanningCategory }))
                }
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none cursor-pointer"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-bold text-slate-700">Prioritas</label>
                <select
                  value={draft.priority}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, priority: e.target.value as PlanningPriority }))
                  }
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none cursor-pointer"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-bold text-slate-700">Status</label>
                <select
                  value={draft.status}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, status: e.target.value as PlanningStatus }))
                  }
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none cursor-pointer"
                >
                  <option value="aktif">Aktif</option>
                  <option value="selesai">Selesai</option>
                  <option value="ditunda">Ditunda</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 items-end">
            <div className="lg:col-span-4 flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-700">Status Deadline</span>
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 border border-slate-300 w-fit">
                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, hasDeadline: true }))}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    draft.hasDeadline ? 'bg-slate-900 text-white font-bold' : 'text-slate-700'
                  }`}
                >
                  Ada Deadline
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, hasDeadline: false }))}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    !draft.hasDeadline ? 'bg-slate-900 text-white font-bold' : 'text-slate-700'
                  }`}
                >
                  Tanpa Deadline
                </button>
              </div>
            </div>

            {draft.hasDeadline && (
              <div className="lg:col-span-8 grid grid-cols-2 sm:max-w-sm gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-700">Tanggal Deadline</label>
                  <input
                    type="date"
                    required
                    value={draft.deadlineDate}
                    onChange={(e) => setDraft((d) => ({ ...d, deadlineDate: e.target.value }))}
                    className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono tabular-nums text-slate-900 outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-700">Jam Deadline</label>
                  <input
                    type="time"
                    value={draft.deadlineTime}
                    onChange={(e) => setDraft((d) => ({ ...d, deadlineTime: e.target.value }))}
                    className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono tabular-nums text-slate-900 outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 items-end">
            <div className="lg:col-span-6 flex flex-col gap-1">
              <label className="text-[11px] font-bold text-slate-700">Jadwal Pengingat</label>
              <ScheduleSelector currentType={draft.scheduleType} onSelect={handleScheduleSelect} />
            </div>

            {draft.scheduleType === 'bulanan' && (
              <div className="lg:col-span-3 flex flex-col gap-1">
                <label className="text-[11px] font-bold text-slate-700">Tanggal / Bulan</label>
                <select
                  value={draft.monthlyDay}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, monthlyDay: Number(e.target.value) || 1 }))
                  }
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono tabular-nums text-slate-900 outline-none cursor-pointer"
                >
                  {MONTH_DAYS.map((day) => (
                    <option key={day} value={day}>
                      Tanggal {day}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {draft.scheduleType === 'per_tanggal' && (
              <div className="lg:col-span-3 flex flex-col gap-1">
                <label className="text-[11px] font-bold text-slate-700">Tanggal Pengingat</label>
                <input
                  type="date"
                  value={draft.specificDate}
                  onChange={(e) => setDraft((d) => ({ ...d, specificDate: e.target.value }))}
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono tabular-nums text-slate-900 outline-none"
                />
              </div>
            )}

            {draft.scheduleType !== 'tanpa_jadwal' && (
              <div className="lg:col-span-3 flex flex-col gap-1">
                <label className="text-[11px] font-bold text-slate-700">Jam Pengingat</label>
                <input
                  type="time"
                  value={draft.remindTime}
                  onChange={(e) => setDraft((d) => ({ ...d, remindTime: e.target.value }))}
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono tabular-nums text-slate-900 outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-700">Isi Catatan</label>
            <textarea
              rows={2}
              value={draft.note}
              onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none"
            />
          </div>

          <DraftChecklistEditor
            items={draft.checklist}
            sourceNote={draft.note}
            onChange={handleChecklistChange}
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan</span>
            </button>
          </div>
        </form>
      </td>
    </tr>
  );
});

const PlanningTableRow = React.memo<{
  rowNum: string;
  item: PlanningReminderItem;
  evalInfo: ScheduleEvaluation;
  isCopied: boolean;
  isConfirmingDelete: boolean;
  onQuickPatch: (id: string, patch: Partial<PlanningReminderItem>, feedback?: string) => void;
  onToggleChecklist: (itemId: string, checkId: string) => void;
  onAddChecklist: (itemId: string, text: string) => void;
  onRemoveChecklist: (itemId: string, checkId: string) => void;
  onConvertNote: (itemId: string) => void;
  onCopy: (item: PlanningReminderItem) => void;
  onStartEdit: (id: string) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (id: string) => void;
}>(({
  rowNum,
  item,
  evalInfo,
  isCopied,
  isConfirmingDelete,
  onQuickPatch,
  onToggleChecklist,
  onAddChecklist,
  onRemoveChecklist,
  onConvertNote,
  onCopy,
  onStartEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}) => {
  // Local state so typing a new checklist point only re-renders this single row
  const [isAddingInline, setIsAddingInline] = useState(false);
  const [inlineText, setInlineText] = useState('');

  const submitInline = () => {
    const clean = inlineText.trim();
    if (!clean) return;
    onAddChecklist(item.id, clean);
    setInlineText('');
  };

  const deadlineColor =
    evalInfo.deadlineStatus === 'overdue'
      ? 'text-rose-700 font-bold'
      : evalInfo.deadlineStatus === 'today'
      ? 'text-amber-700 font-bold'
      : evalInfo.deadlineStatus === 'soon'
      ? 'text-sky-700 font-semibold'
      : 'text-slate-600';

  const priorityColor =
    item.priority === 'Tinggi'
      ? 'text-rose-700 font-bold'
      : item.priority === 'Sedang'
      ? 'text-amber-700 font-semibold'
      : 'text-slate-500';

  const checklist = item.checklist || [];
  const totalCount = checklist.length;
  let doneCount = 0;
  for (let i = 0; i < totalCount; i++) if (checklist[i].done) doneCount++;
  const isAllDone = totalCount > 0 && doneCount === totalCount;

  return (
    <tr
      className={`align-top ${
        evalInfo.isDueNow
          ? 'bg-amber-50/70 hover:bg-amber-50'
          : item.status === 'selesai'
          ? 'bg-slate-50/90 text-slate-500'
          : 'bg-white even:bg-slate-50/50 hover:bg-sky-50/40'
      }`}
    >
      {/* KOLOM 1: NO, CHECK & PIN */}
      <td className="py-3 px-2.5 border-r border-slate-200 text-center">
        <div className="flex flex-col items-center gap-1.5">
          <span className="font-mono tabular-nums text-xs font-bold text-slate-700">{rowNum}</span>
          <div className="flex items-center gap-1" data-capture-hide="true">
            <button
              type="button"
              onClick={() => {
                const markingDone = item.status !== 'selesai';
                onQuickPatch(
                  item.id,
                  {
                    status: markingDone ? 'selesai' : 'aktif',
                    completedAt: markingDone ? new Date().toISOString() : null,
                  },
                  markingDone
                    ? 'Planing selesai & dipindahkan ke menu Selesai.'
                    : 'Agenda diaktifkan kembali.'
                );
              }}
              aria-label={item.status === 'selesai' ? 'Aktifkan kembali' : 'Tandai selesai'}
              className={`w-5 h-5 rounded border flex items-center justify-center cursor-pointer touch-manipulation ${
                item.status === 'selesai'
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-slate-300 hover:border-slate-900 text-transparent'
              }`}
              title={item.status === 'selesai' ? 'Selesai' : 'Tandai selesai'}
            >
              <Check className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                onQuickPatch(
                  item.id,
                  { isPinned: !item.isPinned },
                  item.isPinned ? 'Sematan dilepas.' : 'Disematkan di atas.'
                )
              }
              className={`p-1 rounded cursor-pointer touch-manipulation ${
                item.isPinned
                  ? 'text-amber-600 bg-amber-100'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
              title={item.isPinned ? 'Lepas sematan' : 'Sematkan'}
            >
              <Pin className="w-3 h-3" />
            </button>
          </div>
        </div>
      </td>

      {/* KOLOM 2: PLANING & CATATAN */}
      <td className="py-3 px-3 border-r border-slate-200">
        <div
          className={`text-[13px] font-bold leading-snug ${
            item.status === 'selesai' ? 'line-through text-slate-400' : 'text-slate-900'
          }`}
        >
          {item.title}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
          <span className="font-medium text-slate-700">{item.category}</span>
          <span aria-hidden="true">·</span>
          <span className={priorityColor}>Prioritas {item.priority}</span>
          {item.status !== 'aktif' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-600 capitalize">{item.status}</span>
            </>
          )}
        </div>

        {item.note && (
          <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed mt-1.5">
            {item.note}
          </div>
        )}

        <div className="mt-2 pt-2 border-t border-slate-100 flex flex-col gap-1.5">
          {totalCount > 0 && (
            <>
              <div className="flex items-center gap-2">
                <progress
                  value={doneCount}
                  max={totalCount}
                  aria-label={`Progres ceklis ${item.title}`}
                  className="flex-1 max-w-[160px] h-1.5 rounded-full overflow-hidden appearance-none [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-emerald-600 [&::-moz-progress-bar]:bg-emerald-600"
                />
                <span
                  className={`text-[11px] font-mono tabular-nums font-semibold ${
                    isAllDone ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  {doneCount}/{totalCount} selesai
                </span>
              </div>

              <ul className="flex flex-col gap-1">
                {checklist.map((chk) => (
                  <li key={chk.id} className="group flex items-start gap-2 text-xs leading-snug">
                    <label className="flex items-start gap-2 flex-1 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={chk.done}
                        onChange={() => onToggleChecklist(item.id, chk.id)}
                        className="mt-0.5 w-3.5 h-3.5 accent-emerald-600 cursor-pointer shrink-0"
                      />
                      <span className={chk.done ? 'line-through text-slate-400' : 'text-slate-800'}>
                        {chk.text}
                      </span>
                    </label>
                    <button
                      type="button"
                      data-capture-hide="true"
                      onClick={() => onRemoveChecklist(item.id, chk.id)}
                      className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer shrink-0"
                      aria-label="Hapus poin ceklis"
                      title="Hapus poin"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div data-capture-hide="true" className="flex flex-wrap items-center gap-2.5 pt-0.5">
            {isAddingInline ? (
              <div className="flex items-center gap-1.5 w-full max-w-sm">
                <input
                  type="text"
                  autoFocus
                  value={inlineText}
                  onChange={(e) => setInlineText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      submitInline();
                    } else if (e.key === 'Escape') {
                      setIsAddingInline(false);
                      setInlineText('');
                    }
                  }}
                  placeholder="Tulis poin ceklis..."
                  className="flex-1 bg-white border border-slate-300 focus:border-slate-900 rounded px-2 py-0.5 text-xs text-slate-900 outline-none"
                />
                <button
                  type="button"
                  onClick={submitInline}
                  className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-semibold cursor-pointer touch-manipulation"
                >
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingInline(false);
                    setInlineText('');
                  }}
                  className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsAddingInline(true);
                  setInlineText('');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer touch-manipulation"
              >
                <Plus className="w-3 h-3" />
                <span>Tambah Ceklis</span>
              </button>
            )}

            {totalCount === 0 && item.note.trim().includes('\n') && (
              <button
                type="button"
                onClick={() => onConvertNote(item.id)}
                className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 underline cursor-pointer touch-manipulation"
              >
                Jadikan ceklis
              </button>
            )}
          </div>
        </div>
      </td>

      {/* KOLOM 3: DEADLINE */}
      <td className="py-3 px-3 border-r border-slate-200">
        <div className={`text-xs font-mono tabular-nums leading-snug ${deadlineColor}`}>
          {evalInfo.deadlineLabel}
        </div>
        <button
          type="button"
          data-capture-hide="true"
          onClick={() =>
            onQuickPatch(
              item.id,
              {
                hasDeadline: !item.hasDeadline,
                deadlineDate: !item.hasDeadline ? item.deadlineDate || getTodayIsoDate() : '',
              },
              !item.hasDeadline ? 'Deadline diaktifkan.' : 'Diubah ke Tanpa Deadline.'
            )
          }
          className="mt-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900 underline cursor-pointer"
        >
          {item.hasDeadline ? 'Ubah: Tanpa Deadline' : 'Aktifkan Deadline'}
        </button>
      </td>

      {/* KOLOM 4: JADWAL PENGINGAT */}
      <td className="py-3 px-3 border-r border-slate-200">
        <div
          data-capture-hide="true"
          className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-slate-100 border border-slate-300"
        >
          {QUICK_SCHEDULE_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() =>
                onQuickPatch(
                  item.id,
                  { scheduleType: mode.id, lastTriggeredSlotKey: null },
                  `Jadwal diubah ke ${mode.label}.`
                )
              }
              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap touch-manipulation ${
                item.scheduleType === mode.id
                  ? 'bg-slate-900 text-white font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="text-[11px] font-mono tabular-nums font-semibold text-slate-800 mt-1.5">
          {evalInfo.scheduleSummary}
        </div>
        <div
          className={`text-[11px] mt-0.5 ${
            evalInfo.isDueNow ? 'text-amber-700 font-bold' : 'text-slate-500'
          }`}
        >
          {evalInfo.nextRemindLabel}
        </div>
        {item.lastCheckedAt && (
          <div className="text-[10.5px] font-mono tabular-nums text-emerald-700 mt-0.5">
            Dicek {formatIndonesianDate(item.lastCheckedAt.slice(0, 10))}
          </div>
        )}
      </td>

      {/* KOLOM 5: AKSI */}
      <td data-capture-hide="true" className="py-3 px-2.5">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => onCopy(item)}
            className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer touch-manipulation"
            title="Salin catatan"
            aria-label="Salin catatan"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onStartEdit(item.id)}
            className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer touch-manipulation"
            title="Edit catatan"
            aria-label="Edit catatan"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>

          {isConfirmingDelete ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onConfirmDelete(item.id)}
                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
              >
                Ya
              </button>
              <button
                type="button"
                onClick={onCancelDelete}
                className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-600 text-[10px] cursor-pointer"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRequestDelete(item.id)}
              className="p-1.5 rounded border border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-600 hover:text-rose-700 cursor-pointer touch-manipulation"
              title="Hapus catatan"
              aria-label="Hapus catatan"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
});

const CompletedRecapSection = React.memo<{
  completedItems: Array<{ item: PlanningReminderItem; searchText: string }>;
  todayIso: string;
  searchQueryLower: string;
  copiedId: string | null;
  confirmDeleteId: string | null;
  onToggleChecklist: (itemId: string, checkId: string) => void;
  onQuickPatch: (id: string, patch: Partial<PlanningReminderItem>, feedback?: string) => void;
  onCopyNote: (item: PlanningReminderItem) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (id: string) => void;
  onNotice: (msg: string) => void;
}>(({
  completedItems,
  todayIso,
  searchQueryLower,
  copiedId,
  confirmDeleteId,
  onToggleChecklist,
  onQuickPatch,
  onCopyNote,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onNotice,
}) => {
  const [recapMode, setRecapMode] = useState<CompletedRecapMode>('per_tanggal');
  const [recapMonthFilter, setRecapMonthFilter] = useState<string>('all');
  const [recapDateFilter, setRecapDateFilter] = useState<string>('');
  const [copiedRecap, setCopiedRecap] = useState<boolean>(false);
  const currentMonthKey = todayIso.slice(0, 7);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < completedItems.length; i++) {
      const it = completedItems[i].item;
      const dk = getLocalDateKeyFromIso(it.completedAt || it.updatedAt);
      if (dk.length >= 7) set.add(dk.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [completedItems]);

  const stats = useMemo(() => {
    let thisMonthCount = 0;
    let todayCount = 0;
    let totalDoneChecklist = 0;
    for (let i = 0; i < completedItems.length; i++) {
      const it = completedItems[i].item;
      const dk = getLocalDateKeyFromIso(it.completedAt || it.updatedAt);
      if (dk.slice(0, 7) === currentMonthKey) thisMonthCount++;
      if (dk === todayIso) todayCount++;
      const ch = it.checklist || [];
      for (let j = 0; j < ch.length; j++) if (ch[j].done) totalDoneChecklist++;
    }
    return {
      totalDone: completedItems.length,
      thisMonthCount,
      todayCount,
      totalDoneChecklist,
    };
  }, [completedItems, currentMonthKey, todayIso]);

  const filteredItems = useMemo(() => {
    const out: PlanningReminderItem[] = [];
    for (let i = 0; i < completedItems.length; i++) {
      const entry = completedItems[i];
      const dk = getLocalDateKeyFromIso(entry.item.completedAt || entry.item.updatedAt);
      if (recapMonthFilter !== 'all' && dk.slice(0, 7) !== recapMonthFilter) continue;
      if (recapDateFilter && dk !== recapDateFilter) continue;
      if (searchQueryLower && !entry.searchText.includes(searchQueryLower)) continue;
      out.push(entry.item);
    }
    return out;
  }, [completedItems, recapMonthFilter, recapDateFilter, searchQueryLower]);

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; items: PlanningReminderItem[]; doneChecklistCount: number }
    >();
    for (let i = 0; i < filteredItems.length; i++) {
      const item = filteredItems[i];
      const dk = getLocalDateKeyFromIso(item.completedAt || item.updatedAt);
      const key = recapMode === 'per_bulan' ? dk.slice(0, 7) : dk;
      const ch = item.checklist || [];
      let itemDoneChk = 0;
      for (let j = 0; j < ch.length; j++) if (ch[j].done) itemDoneChk++;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(item);
        existing.doneChecklistCount += itemDoneChk;
      } else {
        map.set(key, {
          key,
          label: recapMode === 'per_bulan' ? formatIndonesianMonth(key) : formatIndonesianDate(key),
          items: [item],
          doneChecklistCount: itemDoneChk,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }, [filteredItems, recapMode]);

  const handleCopyRecap = useCallback(async () => {
    const text = buildCompletedRecapText(filteredItems, recapMode);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRecap(true);
      window.setTimeout(() => setCopiedRecap(false), 1800);
      onNotice(
        recapMode === 'per_bulan'
          ? 'Rekap per bulan berhasil disalin.'
          : 'Rekap per tanggal berhasil disalin.'
      );
    } catch {
      onNotice('Gagal menyalin rekap.');
    }
  }, [filteredItems, recapMode, onNotice]);

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-slate-200 border-b border-slate-200 bg-white">
        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold text-slate-500">Total Selesai</div>
          <div className="text-xl font-extrabold font-mono tabular-nums text-emerald-700 mt-0.5">
            {stats.totalDone}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold text-slate-500">
            {formatIndonesianMonth(currentMonthKey)}
          </div>
          <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
            {stats.thisMonthCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold text-slate-500">Selesai Hari Ini</div>
          <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
            {stats.todayCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[11px] font-semibold text-slate-500">Poin Ceklis Selesai</div>
          <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
            {stats.totalDoneChecklist}
          </div>
        </div>
      </div>

      <div
        data-capture-hide="true"
        className="px-4 sm:px-5 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-200/70 border border-slate-300 rounded-lg">
            <button
              type="button"
              onClick={() => setRecapMode('per_tanggal')}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap touch-manipulation ${
                recapMode === 'per_tanggal'
                  ? 'bg-slate-900 text-white font-bold'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              Rekap Per Tanggal
            </button>
            <button
              type="button"
              onClick={() => setRecapMode('per_bulan')}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap touch-manipulation ${
                recapMode === 'per_bulan'
                  ? 'bg-slate-900 text-white font-bold'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              Rekap Per Bulan
            </button>
          </div>

          <select
            value={recapMonthFilter}
            onChange={(e) => {
              setRecapMonthFilter(e.target.value);
              setRecapDateFilter('');
            }}
            aria-label="Filter bulan selesai"
            className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none cursor-pointer"
          >
            <option value="all">Semua Bulan</option>
            {availableMonths.map((ym) => (
              <option key={ym} value={ym}>
                {formatIndonesianMonth(ym)}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={recapDateFilter}
            onChange={(e) => {
              setRecapDateFilter(e.target.value);
              if (e.target.value) setRecapMonthFilter('all');
            }}
            aria-label="Filter tanggal selesai"
            className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-800 outline-none"
          />

          {(recapMonthFilter !== 'all' || recapDateFilter) && (
            <button
              type="button"
              onClick={() => {
                setRecapMonthFilter('all');
                setRecapDateFilter('');
              }}
              className="text-xs font-semibold text-rose-700 hover:text-rose-900 underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={filteredItems.length === 0}
          onClick={() => void handleCopyRecap()}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-slate-800 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap touch-manipulation w-fit"
        >
          {copiedRecap ? (
            <Check className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>Salin Rekap</span>
        </button>
      </div>

      {grouped.length === 0 ? (
        <div className="p-8 text-center space-y-1.5">
          <p className="text-sm font-bold text-slate-800">
            Belum ada planing selesai pada filter ini.
          </p>
          <p className="text-xs text-slate-500">
            Centang kotak selesai di menu Aktif untuk memindahkan dan merekap planing di sini.
          </p>
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-slate-200">
          {recapMode === 'per_bulan' && (
            <div className="px-4 sm:px-5 py-3 bg-white border-b border-slate-200 overflow-x-auto">
              <div className="text-[11px] font-bold text-slate-700 mb-2">
                Ringkasan Rekap Per Bulan
              </div>
              <table className="w-full max-w-2xl text-left border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 text-[11px] font-bold">
                    <th className="py-1.5 px-3 border-r border-slate-200">Bulan</th>
                    <th className="py-1.5 px-3 border-r border-slate-200 text-right w-36">
                      Planing Selesai
                    </th>
                    <th className="py-1.5 px-3 text-right w-36">Poin Ceklis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {grouped.map((grp) => (
                    <tr key={`sum-${grp.key}`} className="bg-white">
                      <td className="py-1.5 px-3 border-r border-slate-200 font-sans font-semibold text-slate-900">
                        {grp.label}
                      </td>
                      <td className="py-1.5 px-3 border-r border-slate-200 text-right font-bold text-emerald-700">
                        {grp.items.length}
                      </td>
                      <td className="py-1.5 px-3 text-right text-slate-700">
                        {grp.doneChecklistCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {grouped.map((group) => (
            <div key={group.key} className="bg-white">
              <div className="px-4 sm:px-5 py-2 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span>{group.label}</span>
                  {recapMode === 'per_tanggal' && group.key === todayIso && (
                    <span className="text-[11px] font-medium text-emerald-300">· Hari Ini</span>
                  )}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-200">
                  {group.items.length} Planing Selesai
                  {group.doneChecklistCount > 0 ? ` · ${group.doneChecklistCount} Poin Ceklis` : ''}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 text-[11px] font-bold border-b border-slate-200">
                      <th className="py-2 px-3 border-r border-slate-200 w-12 text-center">No</th>
                      <th className="py-2 px-3 border-r border-slate-200 w-36">
                        {recapMode === 'per_bulan' ? 'Tanggal & Jam' : 'Jam Selesai'}
                      </th>
                      <th className="py-2 px-3 border-r border-slate-200 min-w-[260px]">
                        Planing &amp; Catatan
                      </th>
                      <th className="py-2 px-3 border-r border-slate-200 w-44">
                        Kategori &amp; Prioritas
                      </th>
                      <th className="py-2 px-3 border-r border-slate-200 w-24 text-center">
                        Ceklis
                      </th>
                      <th data-capture-hide="true" className="py-2 px-3 w-40 text-center">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {group.items.map((item, idx) => {
                      const compIso = item.completedAt || item.updatedAt;
                      const compDate = getLocalDateKeyFromIso(compIso);
                      const compTime = getLocalTimeFromIso(compIso);
                      const checklist = item.checklist || [];
                      let doneChk = 0;
                      for (let j = 0; j < checklist.length; j++) if (checklist[j].done) doneChk++;
                      const totalChk = checklist.length;

                      return (
                        <tr
                          key={item.id}
                          className="align-top bg-white even:bg-slate-50/50 hover:bg-emerald-50/30"
                        >
                          <td className="py-2.5 px-3 border-r border-slate-200 text-center font-mono tabular-nums font-semibold text-slate-600">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-200 font-mono tabular-nums text-[11px] text-slate-700">
                            {recapMode === 'per_bulan' ? (
                              <>
                                <div className="font-semibold text-slate-900">
                                  {formatIndonesianDate(compDate)}
                                </div>
                                <div className="text-slate-500">{compTime || '-'}</div>
                              </>
                            ) : (
                              <span className="font-semibold text-slate-900">
                                {compTime || '-'}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-200">
                            <div className="font-bold text-slate-900 leading-snug flex items-start gap-1.5">
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{item.title}</span>
                            </div>
                            {item.note && (
                              <div className="text-[11px] text-slate-600 whitespace-pre-line mt-1 pl-5">
                                {item.note}
                              </div>
                            )}
                            {totalChk > 0 && (
                              <ul className="mt-1.5 pl-5 flex flex-col gap-0.5">
                                {checklist.map((chk) => (
                                  <li key={chk.id} className="flex items-start gap-1.5 text-[11px]">
                                    <input
                                      type="checkbox"
                                      checked={chk.done}
                                      onChange={() => onToggleChecklist(item.id, chk.id)}
                                      className="mt-0.5 w-3 h-3 accent-emerald-600 cursor-pointer shrink-0"
                                      title="Hapus centang untuk mengembalikan ke Aktif"
                                    />
                                    <span
                                      className={
                                        chk.done
                                          ? 'line-through text-slate-400'
                                          : 'text-slate-700'
                                      }
                                    >
                                      {chk.text}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-200 text-[11px]">
                            <div className="font-semibold text-slate-800">{item.category}</div>
                            <div className="text-slate-500">Prioritas {item.priority}</div>
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-200 text-center font-mono tabular-nums text-[11px] font-semibold text-emerald-700">
                            {totalChk > 0 ? `${doneChk}/${totalChk}` : 'Selesai'}
                          </td>
                          <td data-capture-hide="true" className="py-2.5 px-2.5">
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onQuickPatch(
                                    item.id,
                                    { status: 'aktif', completedAt: null },
                                    'Planing dikembalikan ke daftar Aktif.'
                                  )
                                }
                                className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 touch-manipulation"
                                title="Kembalikan ke daftar Aktif"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Aktifkan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onCopyNote(item)}
                                className="p-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer touch-manipulation"
                                title="Salin catatan"
                                aria-label="Salin catatan"
                              >
                                {copiedId === item.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              {confirmDeleteId === item.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => onConfirmDelete(item.id)}
                                    className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Ya
                                  </button>
                                  <button
                                    type="button"
                                    onClick={onCancelDelete}
                                    className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-slate-600 text-[10px] cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onRequestDelete(item.id)}
                                  className="p-1 rounded border border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-600 hover:text-rose-700 cursor-pointer touch-manipulation"
                                  title="Hapus"
                                  aria-label="Hapus"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});

export const ExecutiveDashboardPlanningPanel: React.FC = React.memo(() => {
  const [planningState, setPlanningState] = useState<PlanningState>(() => loadPlanningState());
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  // Instant synchronous search (no deferred delay so every keystroke updates immediately)
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('aktif');
  const [scheduleFilter, setScheduleFilter] = useState<ScheduleFilter>('all');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('all');

  // Panel open flags (draft states live inside their own memoized child components)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Inline feedback
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const noticeTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setNowTick(new Date());
      }
    }, 60_000);
    return () => {
      window.clearInterval(timer);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 2400);
  }, []);

  // Pre-evaluate reminders and build lowercase search index once per items/tick update
  const evaluatedItems = useMemo<EvaluatedEntry[]>(() => {
    return planningState.items
      .map((item) => ({
        item,
        evalInfo: evaluatePlanningReminder(item, nowTick),
        searchText: buildSearchText(item),
      }))
      .sort((a, b) => {
        if (a.item.isPinned !== b.item.isPinned) return a.item.isPinned ? -1 : 1;
        if (a.evalInfo.isDueNow !== b.evalInfo.isDueNow) return a.evalInfo.isDueNow ? -1 : 1;
        if (STATUS_RANK[a.item.status] !== STATUS_RANK[b.item.status]) {
          return STATUS_RANK[a.item.status] - STATUS_RANK[b.item.status];
        }
        return b.item.updatedAt.localeCompare(a.item.updatedAt);
      });
  }, [planningState.items, nowTick]);

  const summaryStats = useMemo(() => {
    let activeCount = 0;
    let pausedCount = 0;
    let dueNowCount = 0;
    let overdueDeadlineCount = 0;
    let doneCount = 0;
    for (let i = 0; i < evaluatedItems.length; i++) {
      const { item, evalInfo } = evaluatedItems[i];
      if (item.status === 'aktif') activeCount++;
      else if (item.status === 'ditunda') pausedCount++;
      else if (item.status === 'selesai') doneCount++;
      if (evalInfo.isDueNow) dueNowCount++;
      if (item.status === 'aktif' && evalInfo.deadlineStatus === 'overdue') overdueDeadlineCount++;
    }
    return {
      total: evaluatedItems.length,
      activeCount,
      pausedCount,
      dueNowCount,
      overdueDeadlineCount,
      doneCount,
    };
  }, [evaluatedItems]);

  const dueNowItems = useMemo(
    () => evaluatedItems.filter((entry) => entry.evalInfo.isDueNow),
    [evaluatedItems]
  );

  const searchQueryLower = searchQuery.trim().toLowerCase();

  const filteredEntries = useMemo(() => {
    if (statusFilter === 'selesai') return [];
    const out: EvaluatedEntry[] = [];
    for (let i = 0; i < evaluatedItems.length; i++) {
      const entry = evaluatedItems[i];
      const { item } = entry;
      if (statusFilter !== 'all' && item.status !== statusFilter) continue;
      if (scheduleFilter !== 'all' && item.scheduleType !== scheduleFilter) continue;
      if (deadlineFilter === 'with_deadline' && !item.hasDeadline) continue;
      if (deadlineFilter === 'no_deadline' && item.hasDeadline) continue;
      if (searchQueryLower && !entry.searchText.includes(searchQueryLower)) continue;
      out.push(entry);
    }
    return out;
  }, [evaluatedItems, statusFilter, scheduleFilter, deadlineFilter, searchQueryLower]);

  const completedEntries = useMemo(() => {
    const out: Array<{ item: PlanningReminderItem; searchText: string }> = [];
    for (let i = 0; i < evaluatedItems.length; i++) {
      if (evaluatedItems[i].item.status === 'selesai') {
        out.push({ item: evaluatedItems[i].item, searchText: evaluatedItems[i].searchText });
      }
    }
    out.sort((a, b) =>
      (b.item.completedAt || b.item.updatedAt).localeCompare(
        a.item.completedAt || a.item.updatedAt
      )
    );
    return out;
  }, [evaluatedItems]);

  const todayIso = useMemo(() => getTodayIsoDate(), [nowTick]);

  const defaultScheduleLabel = useMemo(() => {
    const s = planningState.settings;
    if (s.defaultScheduleType === 'harian') return `Harian · ${s.defaultRemindTime} WIB`;
    if (s.defaultScheduleType === 'bulanan') {
      return `Bulanan Tgl ${s.defaultMonthlyDay} · ${s.defaultRemindTime} WIB`;
    }
    return `Tgl ${formatIndonesianDate(s.defaultSpecificDate)} · ${s.defaultRemindTime} WIB`;
  }, [planningState.settings]);

  const handleSaveGlobalSettings = useCallback(
    (nextSettings: PlanningGlobalSettings) => {
      setPlanningState((prev) => {
        const nextState = { ...prev, settings: nextSettings };
        savePlanningState(nextState);
        return nextState;
      });
      showNotice(
        `Pengaturan jadwal pengingat (${nextSettings.defaultScheduleType.toUpperCase()}) disimpan.`
      );
      setIsSettingsOpen(false);
    },
    [showNotice]
  );

  const handleApplySettingsToAllActive = useCallback(
    (nextSettings: PlanningGlobalSettings) => {
      const nowIso = new Date().toISOString();
      setPlanningState((prev) => {
        const updatedItems = prev.items.map((item) =>
          item.status === 'aktif'
            ? {
                ...item,
                scheduleType: nextSettings.defaultScheduleType,
                remindTime: nextSettings.defaultRemindTime,
                monthlyDay: nextSettings.defaultMonthlyDay,
                specificDate: nextSettings.defaultSpecificDate,
                lastTriggeredSlotKey: null,
                updatedAt: nowIso,
              }
            : item
        );
        const nextState = { settings: nextSettings, items: updatedItems };
        savePlanningState(nextState);
        return nextState;
      });
      showNotice(
        `Jadwal ${nextSettings.defaultScheduleType.toUpperCase()} diterapkan ke semua planing aktif.`
      );
      setIsSettingsOpen(false);
    },
    [showNotice]
  );

  const handleCreateItem = useCallback(
    (draft: PlanningDraft) => {
      const cleanTitle = draft.title.trim();
      if (!cleanTitle) return;
      const nowIso = new Date().toISOString();
      const created: PlanningReminderItem = {
        id: `plan-${Date.now()}`,
        title: cleanTitle,
        note: draft.note.trim(),
        checklist: draft.checklist
          .map((c) => ({ ...c, text: c.text.trim() }))
          .filter((c) => c.text.length > 0),
        category: draft.category,
        priority: draft.priority,
        hasDeadline: draft.hasDeadline,
        deadlineDate: draft.hasDeadline ? draft.deadlineDate : '',
        deadlineTime: draft.hasDeadline ? draft.deadlineTime : '',
        scheduleType: draft.scheduleType,
        remindTime: draft.remindTime || '08:30',
        monthlyDay: Math.min(31, Math.max(1, Number(draft.monthlyDay) || 1)),
        specificDate: draft.specificDate || getTodayIsoDate(),
        status: draft.status,
        isPinned: draft.isPinned,
        lastCheckedAt: null,
        lastTriggeredSlotKey: null,
        completedAt: draft.status === 'selesai' ? nowIso : null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setPlanningState((prev) => {
        const nextState = { ...prev, items: [created, ...prev.items] };
        savePlanningState(nextState);
        return nextState;
      });
      showNotice(
        draft.status === 'selesai'
          ? 'Catatan ditambahkan ke menu Selesai.'
          : 'Catatan planing berhasil ditambahkan.'
      );
      setIsAdding(false);
    },
    [showNotice]
  );

  const handleSaveEdit = useCallback(
    (id: string, draft: PlanningDraft) => {
      const cleanTitle = draft.title.trim();
      if (!cleanTitle) return;
      const nowIso = new Date().toISOString();
      setPlanningState((prev) => {
        const updatedItems = prev.items.map((item) => {
          if (item.id !== id) return item;
          const scheduleChanged =
            item.scheduleType !== draft.scheduleType ||
            item.remindTime !== draft.remindTime ||
            item.monthlyDay !== draft.monthlyDay ||
            item.specificDate !== draft.specificDate;
          return {
            ...item,
            title: cleanTitle,
            note: draft.note.trim(),
            checklist: draft.checklist
              .map((c) => ({ ...c, text: c.text.trim() }))
              .filter((c) => c.text.length > 0),
            category: draft.category,
            priority: draft.priority,
            hasDeadline: draft.hasDeadline,
            deadlineDate: draft.hasDeadline ? draft.deadlineDate : '',
            deadlineTime: draft.hasDeadline ? draft.deadlineTime : '',
            scheduleType: draft.scheduleType,
            remindTime: draft.remindTime || '08:30',
            monthlyDay: Math.min(31, Math.max(1, Number(draft.monthlyDay) || 1)),
            specificDate: draft.specificDate || getTodayIsoDate(),
            status: draft.status,
            isPinned: draft.isPinned,
            lastTriggeredSlotKey: scheduleChanged ? null : item.lastTriggeredSlotKey,
            completedAt: draft.status === 'selesai' ? item.completedAt || nowIso : null,
            updatedAt: nowIso,
          };
        });
        const nextState = { ...prev, items: updatedItems };
        savePlanningState(nextState);
        return nextState;
      });
      showNotice(
        draft.status === 'selesai'
          ? 'Perubahan disimpan & dipindahkan ke menu Selesai.'
          : 'Perubahan catatan disimpan.'
      );
      setEditingId(null);
    },
    [showNotice]
  );

  const handleQuickPatchItem = useCallback(
    (id: string, patch: Partial<PlanningReminderItem>, feedback?: string) => {
      const nowIso = new Date().toISOString();
      setPlanningState((prev) => {
        const updatedItems = prev.items.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt: nowIso } : item
        );
        const nextState = { ...prev, items: updatedItems };
        savePlanningState(nextState);
        return nextState;
      });
      if (feedback) showNotice(feedback);
    },
    [showNotice]
  );

  const handleToggleChecklistItem = useCallback(
    (itemId: string, checkId: string) => {
      const nowIso = new Date().toISOString();
      let movedToDone = false;
      let movedToActive = false;

      setPlanningState((prev) => {
        const updatedItems = prev.items.map((item) => {
          if (item.id !== itemId) return item;
          const nextChecklist = (item.checklist || []).map((c) =>
            c.id === checkId ? { ...c, done: !c.done } : c
          );
          const allChecked = nextChecklist.length > 0 && nextChecklist.every((c) => c.done);

          let nextStatus = item.status;
          let nextCompletedAt = item.completedAt;
          if (allChecked && item.status !== 'selesai') {
            nextStatus = 'selesai';
            nextCompletedAt = nowIso;
            movedToDone = true;
          } else if (!allChecked && item.status === 'selesai') {
            nextStatus = 'aktif';
            nextCompletedAt = null;
            movedToActive = true;
          }

          return {
            ...item,
            checklist: nextChecklist,
            status: nextStatus,
            completedAt: nextCompletedAt,
            updatedAt: nowIso,
          };
        });
        const nextState = { ...prev, items: updatedItems };
        savePlanningState(nextState);
        return nextState;
      });

      if (movedToDone) {
        showNotice('Semua ceklis selesai — dipindahkan ke menu Selesai.');
      } else if (movedToActive) {
        showNotice('Planing dikembalikan ke daftar Aktif.');
      }
    },
    [showNotice]
  );

  const handleAddInlineChecklistItem = useCallback((itemId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const nowIso = new Date().toISOString();
    setPlanningState((prev) => {
      const updatedItems = prev.items.map((item) => {
        if (item.id !== itemId) return item;
        const nextChecklist: PlanningChecklistItem[] = [
          ...(item.checklist || []),
          {
            id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: clean,
            done: false,
          },
        ];
        return { ...item, checklist: nextChecklist, updatedAt: nowIso };
      });
      const nextState = { ...prev, items: updatedItems };
      savePlanningState(nextState);
      return nextState;
    });
  }, []);

  const handleRemoveInlineChecklistItem = useCallback((itemId: string, checkId: string) => {
    const nowIso = new Date().toISOString();
    setPlanningState((prev) => {
      const updatedItems = prev.items.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          checklist: (item.checklist || []).filter((c) => c.id !== checkId),
          updatedAt: nowIso,
        };
      });
      const nextState = { ...prev, items: updatedItems };
      savePlanningState(nextState);
      return nextState;
    });
  }, []);

  const handleConvertNoteToChecklist = useCallback(
    (itemId: string) => {
      const nowIso = new Date().toISOString();
      setPlanningState((prev) => {
        const updatedItems = prev.items.map((item) => {
          if (item.id !== itemId) return item;
          const converted = parseNoteLinesToChecklist(item.note);
          if (converted.length === 0) return item;
          return { ...item, checklist: converted, note: '', updatedAt: nowIso };
        });
        const nextState = { ...prev, items: updatedItems };
        savePlanningState(nextState);
        return nextState;
      });
      showNotice('Catatan diubah menjadi daftar ceklis.');
    },
    [showNotice]
  );

  const handleDeleteItem = useCallback(
    (id: string) => {
      setPlanningState((prev) => {
        const nextState = { ...prev, items: prev.items.filter((item) => item.id !== id) };
        savePlanningState(nextState);
        return nextState;
      });
      showNotice('Catatan planing dihapus.');
      setConfirmDeleteId(null);
      setEditingId((curr) => (curr === id ? null : curr));
    },
    [showNotice]
  );

  const handleCopyNote = useCallback(
    async (item: PlanningReminderItem) => {
      const text = buildPlainNoteText(item);
      try {
        await navigator.clipboard.writeText(text);
        setCopiedId(item.id);
        if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = window.setTimeout(() => {
          setCopiedId(null);
          copiedTimerRef.current = null;
        }, 1800);
        showNotice('Catatan disalin.');
      } catch {
        showNotice('Gagal menyalin catatan.');
      }
    },
    [showNotice]
  );

  const handleStartEdit = useCallback((id: string) => {
    setIsAdding(false);
    setConfirmDeleteId(null);
    setEditingId(id);
  }, []);

  const handleCancelEdit = useCallback(() => setEditingId(null), []);
  const handleRequestDelete = useCallback((id: string) => setConfirmDeleteId(id), []);
  const handleCancelDelete = useCallback(() => setConfirmDeleteId(null), []);
  const handleCloseAdd = useCallback(() => setIsAdding(false), []);
  const handleCloseSettings = useCallback(() => setIsSettingsOpen(false), []);

  const handleOpenAdd = useCallback(() => {
    setEditingId(null);
    setIsAdding((prev) => !prev);
  }, []);

  return (
    <div className="flex flex-col gap-3.5">
      <div className="bg-white text-slate-900 border border-slate-300 rounded-xl shadow-xs overflow-hidden">
        {/* TOOLBAR HEADER */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/80 flex flex-col gap-3">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                Planing &amp; Catatan Pengingat
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                <span className="font-semibold text-slate-800">
                  {summaryStats.activeCount} Aktif
                </span>
                <span aria-hidden="true">·</span>
                <span>{summaryStats.doneCount} Selesai</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    summaryStats.dueNowCount > 0 ? 'text-amber-700 font-bold' : 'text-slate-600'
                  }
                >
                  {summaryStats.dueNowCount} Jatuh Tempo
                </span>
                {summaryStats.overdueDeadlineCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-700 font-bold">
                      {summaryStats.overdueDeadlineCount} Lewat Deadline
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>Jadwal default: {defaultScheduleLabel}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2" data-capture-hide="true">
              <button
                type="button"
                onClick={handleOpenAdd}
                className="px-3.5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap touch-manipulation"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAdding ? 'Tutup Form' : 'Tambah Planing'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSettingsOpen((v) => !v)}
                className={`px-3.5 py-2 rounded-lg border text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap touch-manipulation ${
                  isSettingsOpen
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Pengaturan Jadwal</span>
              </button>
            </div>
          </div>

          {/* INSTANT SEARCH & QUICK FILTERS */}
          <div
            data-capture-hide="true"
            className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200"
          >
            <div className="relative w-full lg:max-w-xs">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul planing, catatan, atau ceklis..."
                className="w-full bg-white border border-slate-300 focus:border-slate-900 rounded-lg pl-3 pr-7 py-1.5 text-xs text-slate-900 placeholder-slate-400 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 border border-slate-300 rounded-lg">
                {(
                  [
                    { id: 'aktif', label: `Aktif (${summaryStats.activeCount})` },
                    { id: 'selesai', label: `Selesai (${summaryStats.doneCount})` },
                    { id: 'ditunda', label: `Ditunda (${summaryStats.pausedCount})` },
                    { id: 'all', label: `Semua (${summaryStats.total})` },
                  ] as Array<{ id: StatusFilter; label: string }>
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap touch-manipulation font-mono tabular-nums ${
                      statusFilter === st.id
                        ? st.id === 'selesai'
                          ? 'bg-emerald-700 text-white font-bold shadow-xs'
                          : 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {statusFilter !== 'selesai' && (
                <>
                  <select
                    value={scheduleFilter}
                    onChange={(e) => setScheduleFilter(e.target.value as ScheduleFilter)}
                    aria-label="Filter jadwal pengingat"
                    className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none cursor-pointer"
                  >
                    <option value="all">Semua Jadwal</option>
                    <option value="harian">Harian</option>
                    <option value="bulanan">Bulanan</option>
                    <option value="per_tanggal">Per Tanggal</option>
                    <option value="tanpa_jadwal">Tanpa Jadwal</option>
                  </select>

                  <select
                    value={deadlineFilter}
                    onChange={(e) => setDeadlineFilter(e.target.value as DeadlineFilter)}
                    aria-label="Filter status deadline"
                    className="bg-white border border-slate-300 focus:border-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none cursor-pointer"
                  >
                    <option value="all">Semua Deadline</option>
                    <option value="with_deadline">Ada Deadline</option>
                    <option value="no_deadline">Tanpa Deadline</option>
                  </select>
                </>
              )}
            </div>
          </div>

          {notice && (
            <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold">
              {notice}
            </div>
          )}
        </div>

        {/* PANEL PENGATURAN JADWAL PENGINGAT */}
        {isSettingsOpen && (
          <ScheduleSettingsDrawer
            initialSettings={planningState.settings}
            onSave={handleSaveGlobalSettings}
            onApplyAllActive={handleApplySettingsToAllActive}
            onClose={handleCloseSettings}
          />
        )}

        {/* PENGINGAT JATUH TEMPO SEKARANG */}
        {planningState.settings.autoRemindInApp && dueNowItems.length > 0 && (
          <div
            data-capture-hide="true"
            className="px-4 sm:px-5 py-2.5 border-b border-amber-200 bg-amber-50 flex flex-col gap-1.5"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
              <BellRing className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>Pengingat Jatuh Tempo Sekarang ({dueNowItems.length})</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {dueNowItems.map(({ item, evalInfo }) => (
                <div
                  key={item.id}
                  className="inline-flex items-center gap-2 bg-white border border-amber-300 rounded-lg px-2.5 py-1 text-xs"
                >
                  <span className="font-bold text-slate-900 truncate max-w-[240px]">
                    {item.title}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickPatchItem(
                        item.id,
                        {
                          lastCheckedAt: new Date().toISOString(),
                          lastTriggeredSlotKey: evalInfo.slotKey,
                        },
                        'Pengingat ditandai sudah dicek.'
                      )
                    }
                    className="text-emerald-700 hover:text-emerald-800 font-bold underline cursor-pointer whitespace-nowrap"
                  >
                    Tandai Sudah Dicek
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FORM TAMBAH PLANING BARU (isolated local state) */}
        {isAdding && (
          <AddPlanningForm
            defaultSettings={planningState.settings}
            onCreate={handleCreateItem}
            onCancel={handleCloseAdd}
          />
        )}

        {/* MENU SELESAI — REKAP PER TANGGAL & PER BULAN */}
        {statusFilter === 'selesai' ? (
          <CompletedRecapSection
            completedItems={completedEntries}
            todayIso={todayIso}
            searchQueryLower={searchQueryLower}
            copiedId={copiedId}
            confirmDeleteId={confirmDeleteId}
            onToggleChecklist={handleToggleChecklistItem}
            onQuickPatch={handleQuickPatchItem}
            onCopyNote={handleCopyNote}
            onRequestDelete={handleRequestDelete}
            onCancelDelete={handleCancelDelete}
            onConfirmDelete={handleDeleteItem}
            onNotice={showNotice}
          />
        ) : filteredEntries.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-bold text-slate-800">
              {statusFilter === 'aktif' && summaryStats.doneCount > 0 && !searchQuery.trim()
                ? 'Semua planing aktif sudah selesai.'
                : 'Belum ada catatan planing yang cocok dengan filter.'}
            </p>
            <p className="text-xs text-slate-500">
              {statusFilter === 'aktif' && summaryStats.doneCount > 0 && !searchQuery.trim()
                ? 'Seluruh planing yang sudah diceklis tersimpan rapi di menu Selesai.'
                : 'Klik Tambah Planing untuk membuat catatan baru lengkap dengan jadwal pengingat dan deadline.'}
            </p>
            {statusFilter === 'aktif' && summaryStats.doneCount > 0 && (
              <button
                type="button"
                onClick={() => setStatusFilter('selesai')}
                className="mt-1 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer touch-manipulation"
              >
                Lihat Rekap Selesai ({summaryStats.doneCount})
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px] font-bold tracking-wide">
                  <th className="py-2.5 px-3 border-r border-slate-700 w-20 text-center">No</th>
                  <th className="py-2.5 px-3 border-r border-slate-700 min-w-[280px]">
                    Planing &amp; Catatan
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-700 w-48">Deadline</th>
                  <th className="py-2.5 px-3 border-r border-slate-700 w-64">Jadwal Pengingat</th>
                  <th data-capture-hide="true" className="py-2.5 px-3 w-36 text-center">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredEntries.map(({ item, evalInfo }, idx) => {
                  const rowNum = String(idx + 1).padStart(2, '0');
                  if (editingId === item.id) {
                    return (
                      <EditPlanningRow
                        key={item.id}
                        rowNum={rowNum}
                        item={item}
                        onSave={handleSaveEdit}
                        onCancel={handleCancelEdit}
                      />
                    );
                  }
                  return (
                    <PlanningTableRow
                      key={item.id}
                      rowNum={rowNum}
                      item={item}
                      evalInfo={evalInfo}
                      isCopied={copiedId === item.id}
                      isConfirmingDelete={confirmDeleteId === item.id}
                      onQuickPatch={handleQuickPatchItem}
                      onToggleChecklist={handleToggleChecklistItem}
                      onAddChecklist={handleAddInlineChecklistItem}
                      onRemoveChecklist={handleRemoveInlineChecklistItem}
                      onConvertNote={handleConvertNoteToChecklist}
                      onCopy={handleCopyNote}
                      onStartEdit={handleStartEdit}
                      onRequestDelete={handleRequestDelete}
                      onCancelDelete={handleCancelDelete}
                      onConfirmDelete={handleDeleteItem}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
});
