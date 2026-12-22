export const PLANNING_STORAGE_KEY = 'salespro_planning_reminders_v1';
export const PLANNING_UPDATED_EVENT = 'salespro:planning_reminders_updated';

export type PlanningScheduleType = 'harian' | 'bulanan' | 'per_tanggal' | 'tanpa_jadwal';
export type PlanningPriority = 'Tinggi' | 'Sedang' | 'Rendah';
export type PlanningStatus = 'aktif' | 'selesai' | 'ditunda';
export type PlanningCategory =
  | 'Target & Penjualan'
  | 'Kunjungan & BA'
  | 'Promo & NPD'
  | 'Tagihan & Finance'
  | 'Umum';

export interface PlanningChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface PlanningReminderItem {
  id: string;
  title: string;
  note: string;
  checklist: PlanningChecklistItem[];
  category: PlanningCategory;
  priority: PlanningPriority;
  hasDeadline: boolean;
  deadlineDate: string; // YYYY-MM-DD
  deadlineTime: string; // HH:mm
  scheduleType: PlanningScheduleType;
  remindTime: string; // HH:mm
  monthlyDay: number; // 1..31
  specificDate: string; // YYYY-MM-DD
  status: PlanningStatus;
  isPinned: boolean;
  lastCheckedAt: string | null;
  lastTriggeredSlotKey: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlanningGlobalSettings {
  defaultScheduleType: Exclude<PlanningScheduleType, 'tanpa_jadwal'>;
  defaultRemindTime: string;
  defaultMonthlyDay: number;
  defaultSpecificDate: string;
  autoRemindInApp: boolean;
}

export interface PlanningState {
  settings: PlanningGlobalSettings;
  items: PlanningReminderItem[];
}

export interface ScheduleEvaluation {
  isDueNow: boolean;
  slotKey: string | null;
  scheduleSummary: string;
  nextRemindLabel: string;
  deadlineStatus: 'none' | 'overdue' | 'today' | 'soon' | 'upcoming';
  deadlineLabel: string;
}

export function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatIndonesianDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  if (!year || monthIdx < 0 || monthIdx > 11 || !day) return isoDate;
  return `${String(day).padStart(2, '0')} ${months[monthIdx]} ${year}`;
}

export function formatIndonesianMonth(ym: string): string {
  if (!ym) return '-';
  const parts = ym.split('-');
  if (parts.length < 2) return ym;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const monthsFull = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  if (!year || monthIdx < 0 || monthIdx > 11) return ym;
  return `${monthsFull[monthIdx]} ${year}`;
}

export function getLocalDateKeyFromIso(iso: string | null | undefined): string {
  if (!iso) return getTodayIsoDate();
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10) || getTodayIsoDate();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getLocalTimeFromIso(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} WIB`;
}

export function createDefaultSettings(): PlanningGlobalSettings {
  return {
    defaultScheduleType: 'harian',
    defaultRemindTime: '08:30',
    defaultMonthlyDay: 1,
    defaultSpecificDate: getTodayIsoDate(),
    autoRemindInApp: true,
  };
}

export function createDefaultPlanningItems(): PlanningReminderItem[] {
  const today = getTodayIsoDate();
  const nowIso = new Date().toISOString();

  return [
    {
      id: 'plan-1',
      title: 'Cek & Follow-up Rekap Sell Out Harian BA',
      note: 'Pantau performa harian sebelum penutupan toko.',
      checklist: [
        {
          id: 'chk-1-1',
          text: 'Pastikan seluruh BA sudah input penjualan harian sebelum tutup toko.',
          done: false,
        },
        {
          id: 'chk-1-2',
          text: 'Cek toko dengan Sell Out 0 dan konfirmasi kendala stok.',
          done: false,
        },
        {
          id: 'chk-1-3',
          text: 'Buat rangkuman angka harian untuk tim sales.',
          done: false,
        },
      ],
      category: 'Kunjungan & BA',
      priority: 'Tinggi',
      hasDeadline: true,
      deadlineDate: today,
      deadlineTime: '17:00',
      scheduleType: 'harian',
      remindTime: '09:00',
      monthlyDay: 1,
      specificDate: today,
      status: 'aktif',
      isPinned: true,
      lastCheckedAt: null,
      lastTriggeredSlotKey: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'plan-2',
      title: 'Review Target Bulanan & Closing Sell In Toko',
      note: 'Fokus toko prioritas dan klaim insentif akhir bulan.',
      checklist: [
        {
          id: 'chk-2-1',
          text: 'Evaluasi pencapaian kuartal dan selisih gap target tiap area.',
          done: false,
        },
        {
          id: 'chk-2-2',
          text: 'Siapkan list toko prioritas repeat order awal bulan.',
          done: false,
        },
        {
          id: 'chk-2-3',
          text: 'Finalisasi klaim promo dan insentif BA.',
          done: false,
        },
      ],
      category: 'Target & Penjualan',
      priority: 'Tinggi',
      hasDeadline: true,
      deadlineDate: today.slice(0, 8) + '28',
      deadlineTime: '16:00',
      scheduleType: 'bulanan',
      remindTime: '08:30',
      monthlyDay: 25,
      specificDate: today,
      status: 'aktif',
      isPinned: false,
      lastCheckedAt: null,
      lastTriggeredSlotKey: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'plan-3',
      title: 'Catatan Koordinasi Materi Display & Tester NPD',
      note: 'Catat kebutuhan tambahan tester, wobbler, dan acrylic display untuk counter baru agar siap dikirim saat kunjungan berikutnya.',
      checklist: [
        {
          id: 'chk-3-1',
          text: 'Cek stok tester & wobbler untuk counter baru.',
          done: false,
        },
      ],
      category: 'Promo & NPD',
      priority: 'Sedang',
      hasDeadline: false,
      deadlineDate: '',
      deadlineTime: '17:00',
      scheduleType: 'per_tanggal',
      remindTime: '10:00',
      monthlyDay: 1,
      specificDate: today,
      status: 'aktif',
      isPinned: false,
      lastCheckedAt: null,
      lastTriggeredSlotKey: null,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function loadPlanningState(): PlanningState {
  const defaultSettings = createDefaultSettings();
  try {
    const raw = localStorage.getItem(PLANNING_STORAGE_KEY);
    if (!raw) {
      return {
        settings: defaultSettings,
        items: createDefaultPlanningItems(),
      };
    }
    const parsed = JSON.parse(raw);
    const rawSettings = parsed?.settings || {};
    const settings: PlanningGlobalSettings = {
      defaultScheduleType:
        rawSettings.defaultScheduleType === 'bulanan' ||
        rawSettings.defaultScheduleType === 'per_tanggal'
          ? rawSettings.defaultScheduleType
          : 'harian',
      defaultRemindTime: String(
        rawSettings.defaultRemindTime || rawSettings.defaultSendTime || '08:30'
      ),
      defaultMonthlyDay: Math.min(
        31,
        Math.max(1, Number(rawSettings.defaultMonthlyDay) || 1)
      ),
      defaultSpecificDate: String(
        rawSettings.defaultSpecificDate || getTodayIsoDate()
      ),
      autoRemindInApp:
        typeof rawSettings.autoRemindInApp === 'boolean'
          ? rawSettings.autoRemindInApp
          : true,
    };

    const items: PlanningReminderItem[] = Array.isArray(parsed?.items)
      ? parsed.items.map(
          (
            item: Partial<PlanningReminderItem> & {
              sendTime?: string;
              lastSentAt?: string | null;
            },
            idx: number
          ) => ({
            id: item.id || `plan-${idx}-${Date.now()}`,
            title: String(item.title || 'Catatan Planing'),
            note: String(item.note || ''),
            checklist: Array.isArray(item.checklist)
              ? item.checklist
                  .map((c, cIdx) => ({
                    id: String(c?.id || `chk-${idx}-${cIdx}-${Date.now()}`),
                    text: String(c?.text || '').trim(),
                    done: Boolean(c?.done),
                  }))
                  .filter((c) => c.text.length > 0)
              : [],
            category: (item.category as PlanningCategory) || 'Umum',
            priority: (item.priority as PlanningPriority) || 'Sedang',
            hasDeadline: Boolean(item.hasDeadline),
            deadlineDate: String(item.deadlineDate || ''),
            deadlineTime: String(item.deadlineTime || '17:00'),
            scheduleType: (item.scheduleType as PlanningScheduleType) || 'harian',
            remindTime: String(
              item.remindTime || item.sendTime || settings.defaultRemindTime || '08:30'
            ),
            monthlyDay: Math.min(31, Math.max(1, Number(item.monthlyDay) || 1)),
            specificDate: String(item.specificDate || getTodayIsoDate()),
            status: (item.status as PlanningStatus) || 'aktif',
            isPinned: Boolean(item.isPinned),
            lastCheckedAt: item.lastCheckedAt ?? item.lastSentAt ?? null,
            lastTriggeredSlotKey: item.lastTriggeredSlotKey || null,
            completedAt:
              item.completedAt ??
              (item.status === 'selesai' ? item.updatedAt || new Date().toISOString() : null),
            createdAt: item.createdAt || new Date().toISOString(),
            updatedAt: item.updatedAt || new Date().toISOString(),
          })
        )
      : createDefaultPlanningItems();

    return { settings, items };
  } catch {
    return {
      settings: defaultSettings,
      items: createDefaultPlanningItems(),
    };
  }
}

export function savePlanningState(state: PlanningState): void {
  try {
    localStorage.setItem(PLANNING_STORAGE_KEY, JSON.stringify(state));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(PLANNING_UPDATED_EVENT));
    }
  } catch (e) {
    console.warn('Failed to save planning state', e);
  }
}

function parseTimeMinutes(hhmm: string): number {
  const parts = (hhmm || '08:30').split(':');
  const h = Math.min(23, Math.max(0, Number(parts[0]) || 0));
  const m = Math.min(59, Math.max(0, Number(parts[1]) || 0));
  return h * 60 + m;
}

export function formatScheduleLabel(
  item: Pick<PlanningReminderItem, 'scheduleType' | 'remindTime' | 'monthlyDay' | 'specificDate'>
): string {
  const jam = item.remindTime || '08:30';
  if (item.scheduleType === 'harian') return `Harian · ${jam} WIB`;
  if (item.scheduleType === 'bulanan') return `Bulanan Tgl ${item.monthlyDay} · ${jam} WIB`;
  if (item.scheduleType === 'per_tanggal') {
    return `Tgl ${formatIndonesianDate(item.specificDate)} · ${jam} WIB`;
  }
  return 'Tanpa Jadwal';
}

export function evaluatePlanningReminder(
  item: PlanningReminderItem,
  now: Date = new Date()
): ScheduleEvaluation {
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = parseTimeMinutes(item.remindTime);
  const currentDay = now.getDate();
  const daysInThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  let slotKey: string | null = null;
  let isDueNow = false;
  let nextRemindLabel = 'Catatan tanpa jadwal pengingat';

  if (item.status === 'aktif') {
    if (item.scheduleType === 'harian') {
      slotKey = `harian:${todayIso}:${item.remindTime}`;
      if (currentMinutes >= targetMinutes && item.lastTriggeredSlotKey !== slotKey) {
        isDueNow = true;
        nextRemindLabel = `Waktunya dicek hari ini (${item.remindTime} WIB)`;
      } else if (item.lastTriggeredSlotKey === slotKey) {
        nextRemindLabel = `Sudah dicek hari ini · Besok ${item.remindTime} WIB`;
      } else {
        nextRemindLabel = `Hari ini pukul ${item.remindTime} WIB`;
      }
    } else if (item.scheduleType === 'bulanan') {
      const effectiveDay = Math.min(item.monthlyDay, daysInThisMonth);
      const ym = todayIso.slice(0, 7);
      slotKey = `bulanan:${ym}-${String(effectiveDay).padStart(2, '0')}:${item.remindTime}`;
      if (currentDay === effectiveDay) {
        if (currentMinutes >= targetMinutes && item.lastTriggeredSlotKey !== slotKey) {
          isDueNow = true;
          nextRemindLabel = `Pengingat bulanan hari ini (${item.remindTime} WIB)`;
        } else if (item.lastTriggeredSlotKey === slotKey) {
          nextRemindLabel = `Sudah dicek bulan ini · Berikutnya tgl ${item.monthlyDay}`;
        } else {
          nextRemindLabel = `Hari ini pukul ${item.remindTime} WIB`;
        }
      } else if (currentDay < effectiveDay) {
        nextRemindLabel = `Tgl ${effectiveDay} bulan ini · ${item.remindTime} WIB`;
      } else {
        nextRemindLabel = `Bulan depan tgl ${item.monthlyDay} · ${item.remindTime} WIB`;
      }
    } else if (item.scheduleType === 'per_tanggal' && item.specificDate) {
      slotKey = `per_tanggal:${item.specificDate}:${item.remindTime}`;
      if (item.specificDate < todayIso && item.lastTriggeredSlotKey !== slotKey) {
        isDueNow = true;
        nextRemindLabel = `Jadwal tgl ${formatIndonesianDate(item.specificDate)} belum dicek`;
      } else if (item.specificDate === todayIso) {
        if (currentMinutes >= targetMinutes && item.lastTriggeredSlotKey !== slotKey) {
          isDueNow = true;
          nextRemindLabel = `Pengingat hari ini (${item.remindTime} WIB)`;
        } else if (item.lastTriggeredSlotKey === slotKey) {
          nextRemindLabel = `Sudah dicek pada ${formatIndonesianDate(item.specificDate)}`;
        } else {
          nextRemindLabel = `Hari ini pukul ${item.remindTime} WIB`;
        }
      } else if (item.specificDate > todayIso) {
        nextRemindLabel = `${formatIndonesianDate(item.specificDate)} · ${item.remindTime} WIB`;
      } else {
        nextRemindLabel = `Selesai dijadwalkan (${formatIndonesianDate(item.specificDate)})`;
      }
    }
  } else {
    nextRemindLabel = item.status === 'selesai' ? 'Agenda selesai' : 'Pengingat ditunda';
  }

  let deadlineStatus: ScheduleEvaluation['deadlineStatus'] = 'none';
  let deadlineLabel = 'Tanpa Deadline';

  if (item.hasDeadline && item.deadlineDate) {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const parts = item.deadlineDate.split('-').map(Number);
    const dlTime =
      parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]).getTime() : startOfToday;
    const diffDays = Math.round((dlTime - startOfToday) / 86_400_000);
    const jamDl = item.deadlineTime ? ` · ${item.deadlineTime} WIB` : '';

    if (item.status === 'selesai') {
      deadlineStatus = 'upcoming';
      deadlineLabel = `Selesai (${formatIndonesianDate(item.deadlineDate)})`;
    } else if (diffDays < 0) {
      deadlineStatus = 'overdue';
      deadlineLabel = `Terlewat ${Math.abs(diffDays)} hari (${formatIndonesianDate(item.deadlineDate)})`;
    } else if (diffDays === 0) {
      deadlineStatus = 'today';
      deadlineLabel = `Deadline Hari Ini${jamDl}`;
    } else if (diffDays <= 3) {
      deadlineStatus = 'soon';
      deadlineLabel = `${diffDays} hari lagi (${formatIndonesianDate(item.deadlineDate)}${jamDl})`;
    } else {
      deadlineStatus = 'upcoming';
      deadlineLabel = `${formatIndonesianDate(item.deadlineDate)}${jamDl}`;
    }
  }

  return {
    isDueNow,
    slotKey,
    scheduleSummary: formatScheduleLabel(item),
    nextRemindLabel,
    deadlineStatus,
    deadlineLabel,
  };
}

export function parseNoteLinesToChecklist(note: string): PlanningChecklistItem[] {
  const now = Date.now();
  return note
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter((text) => text.length > 0)
    .map((text, idx) => ({
      id: `chk-${now}-${idx}`,
      text,
      done: false,
    }));
}

export function buildPlainNoteText(item: PlanningReminderItem): string {
  const dl =
    item.hasDeadline && item.deadlineDate
      ? `${formatIndonesianDate(item.deadlineDate)}${item.deadlineTime ? ` (${item.deadlineTime} WIB)` : ''}`
      : 'Tanpa Deadline';

  const lines: string[] = [
    item.title,
    `Kategori: ${item.category} · Prioritas: ${item.priority}`,
    `Deadline: ${dl}`,
    `Jadwal Pengingat: ${formatScheduleLabel(item)}`,
  ];

  if (item.note.trim()) {
    lines.push('', item.note.trim());
  }

  if (item.checklist && item.checklist.length > 0) {
    const doneCount = item.checklist.filter((c) => c.done).length;
    lines.push('', `Daftar Ceklis (${doneCount}/${item.checklist.length}):`);
    for (const chk of item.checklist) {
      lines.push(`[${chk.done ? 'x' : ' '}] ${chk.text}`);
    }
  }

  return lines.join('\n');
}

export function buildCompletedRecapText(
  items: PlanningReminderItem[],
  mode: 'per_bulan' | 'per_tanggal'
): string {
  if (items.length === 0) return 'Belum ada planing yang selesai.';
  const lines: string[] = [
    mode === 'per_bulan'
      ? 'REKAP PLANING SELESAI — PER BULAN'
      : 'REKAP PLANING SELESAI — PER TANGGAL',
    `Total Selesai: ${items.length} planing`,
    '',
  ];

  const grouped = new Map<string, PlanningReminderItem[]>();
  const sorted = [...items].sort((a, b) =>
    (b.completedAt || b.updatedAt).localeCompare(a.completedAt || a.updatedAt)
  );

  for (const item of sorted) {
    const dateKey = getLocalDateKeyFromIso(item.completedAt || item.updatedAt);
    const key = mode === 'per_bulan' ? dateKey.slice(0, 7) : dateKey;
    const arr = grouped.get(key) || [];
    arr.push(item);
    grouped.set(key, arr);
  }

  for (const [key, list] of grouped.entries()) {
    const heading =
      mode === 'per_bulan' ? formatIndonesianMonth(key) : formatIndonesianDate(key);
    const totalDoneChk = list.reduce(
      (sum, it) => sum + (it.checklist || []).filter((c) => c.done).length,
      0
    );
    lines.push(
      `=== ${heading} (${list.length} selesai${totalDoneChk > 0 ? `, ${totalDoneChk} poin ceklis` : ''}) ===`
    );
    list.forEach((it, idx) => {
      const time = getLocalTimeFromIso(it.completedAt || it.updatedAt);
      const dateStr =
        mode === 'per_bulan'
          ? `${formatIndonesianDate(getLocalDateKeyFromIso(it.completedAt || it.updatedAt))} `
          : '';
      lines.push(
        `${idx + 1}. [✓] ${it.title} — ${it.category} (${dateStr}${time})`
      );
    });
    lines.push('');
  }

  return lines.join('\n').trim();
}
