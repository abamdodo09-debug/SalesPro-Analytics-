export const SOP_STORAGE_KEY = 'salespro_sop_data_v1';
export const SOP_UPDATED_EVENT = 'salespro:sop_data_updated';

export type SopCategory = 'admin_support_marketing' | 'tse' | 'ba';
export type SopFrequency = 'Harian' | 'Mingguan' | 'Bulanan' | 'Insidental';
export type SopStatus = 'belum' | 'proses' | 'selesai';

export interface SopTaskItem {
  id: string;
  category: SopCategory;
  title: string;
  description: string;
  pic: string;
  frequency: SopFrequency;
  waktu: string;
  status: SopStatus;
  updatedAt: string;
}

export interface SopDocMeta {
  docNumberAsm: string;
  docNumberTse: string;
  docNumberBa: string;
  revision: string;
  effectiveDate: string;
  preparedBy: string;
  reviewedBy: string;
  approvedBy: string;
}

export interface SopState {
  docMeta: SopDocMeta;
  items: SopTaskItem[];
}

function getLocalIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultDocMeta(): SopDocMeta {
  return {
    docNumberAsm: 'JD-MKT-ASM-001',
    docNumberTse: 'JD-SLS-TSA-001',
    docNumberBa: 'JD-SLS-BA-001',
    revision: '01',
    effectiveDate: getLocalIsoDate(),
    preparedBy: 'Admin Support Marketing',
    reviewedBy: 'Sales Supervisor / Area Manager',
    approvedBy: 'Head of Sales & Marketing',
  };
}

export function createDefaultSopItems(): SopTaskItem[] {
  const nowIso = new Date().toISOString();

  return [
    // SOP ADMIN SUPPORT MARKETING
    {
      id: 'sop-asm-1',
      category: 'admin_support_marketing',
      title: 'Rekap & Validasi Data Sell In / Sell Out Harian',
      description:
        '1. Tarik data transaksi terbaru dari Google Sheet dan cek kelengkapan faktur toko.\n2. Validasi kode SKU, nominal Sell In / Sell Out, dan pastikan tidak ada baris duplikat.\n3. Update laporan harian NPD dan bagikan ringkasan angka ke grup koordinasi.',
      pic: 'Admin Support Marketing',
      frequency: 'Harian',
      waktu: '17:00 WIB',
      status: 'proses',
      updatedAt: nowIso,
    },
    {
      id: 'sop-asm-2',
      category: 'admin_support_marketing',
      title: 'Verifikasi Pengajuan Claim Promo, Rebate & Insentif BA',
      description:
        '1. Kumpulkan bukti foto display promo, rekap absensi/denda BA, dan form pengajuan toko.\n2. Cocokkan periode promo online/offline dengan realisasi penjualan.\n3. Kirim berkas yang sudah terverifikasi ke tim Finance untuk proses pencairan.',
      pic: 'Admin Support Marketing',
      frequency: 'Mingguan',
      waktu: '15:00 WIB',
      status: 'belum',
      updatedAt: nowIso,
    },
    {
      id: 'sop-asm-3',
      category: 'admin_support_marketing',
      title: 'Kontrol Distribusi Tester, POSM & Material Campaign NPD',
      description:
        '1. Cek kebutuhan materi promosi (display, wobbler, tester produk baru) tiap area.\n2. Pastikan jadwal pengiriman ke gudang/toko sesuai timeline peluncuran campaign.\n3. Catat nomor resi dan konfirmasi tanda terima dari TSA atau PIC toko.',
      pic: 'Admin Support Marketing',
      frequency: 'Mingguan',
      waktu: '16:00 WIB',
      status: 'belum',
      updatedAt: nowIso,
    },
    {
      id: 'sop-asm-4',
      category: 'admin_support_marketing',
      title: 'Rekonsiliasi Laporan Penutupan Bulanan & Achieve Target',
      description:
        '1. Finalisasi total Sell In, Sell Out, dan persentase pencapaian target per brand & area.\n2. Identifikasi 10 SKU/toko dengan penurunan tertinggi untuk bahan evaluasi manajemen.\n3. Arsipkan laporan bulanan PDF dan Excel di folder bersama.',
      pic: 'Admin Support Marketing',
      frequency: 'Bulanan',
      waktu: '17:00 WIB',
      status: 'belum',
      updatedAt: nowIso,
    },

    // JOBDESK TSA
    {
      id: 'sop-tse-1',
      category: 'tse',
      title: 'Morning Briefing, Cek Stok & Prioritas Rute Kunjungan',
      description:
        '1. Cek daftar toko dengan penurunan omset atau stok kritis (OOS) sebelum berangkat.\n2. Pastikan bawa materi promo terbaru, daftar harga, dan target PO harian.\n3. Konfirmasi jadwal kunjungan ke PIC toko atau BA yang bertugas.',
      pic: 'TSA',
      frequency: 'Harian',
      waktu: '08:30 – 09:30 WIB',
      status: 'selesai',
      updatedAt: nowIso,
    },
    {
      id: 'sop-tse-2',
      category: 'tse',
      title: 'Audit Display, Planogram & Pengajuan Repeat Order (PO)',
      description:
        '1. Periksa kebersihan rak, ketersediaan tester, dan posisi display produk utama & NPD.\n2. Hitung sisa stok gudang toko dan ajukan PO pengisian ulang sebelum stok habis.\n3. Pastikan promo aktif sudah terpasang dengan harga yang sesuai ketentuan.',
      pic: 'TSA',
      frequency: 'Harian',
      waktu: '10:00 – 16:00 WIB',
      status: 'proses',
      updatedAt: nowIso,
    },
    {
      id: 'sop-tse-3',
      category: 'tse',
      title: 'Input Laporan Kunjungan Harian & Update Kompetitor',
      description:
        '1. Laporkan jumlah toko dikunjungi, foto display sesudah dirapikan, dan nilai PO masuk.\n2. Catat aktivitas promo atau peluncuran produk baru dari kompetitor di area.\n3. Kirim laporan kunjungan harian ke grup koordinasi.',
      pic: 'TSA',
      frequency: 'Harian',
      waktu: '17:30 WIB',
      status: 'belum',
      updatedAt: nowIso,
    },
    {
      id: 'sop-tse-4',
      category: 'tse',
      title: 'Follow-Up Tagihan Jatuh Tempo & Evaluasi Target Mingguan',
      description:
        '1. Cek daftar faktur toko yang mendekati atau melewati jatuh tempo (aging bills).\n2. Koordinasikan jadwal pembayaran dengan bagian keuangan toko.\n3. Susun rencana perbaikan omset untuk toko dengan performa di bawah target.',
      pic: 'TSA',
      frequency: 'Mingguan',
      waktu: '14:00 WIB',
      status: 'belum',
      updatedAt: nowIso,
    },

    // JOBDESK BA (BEAUTY ADVISOR)
    {
      id: 'sop-ba-1',
      category: 'ba',
      title: 'Absensi Masuk, Standar Grooming & Kesiapan Counter / Tester',
      description:
        '1. Lakukan absensi kehadiran tepat waktu di toko beserta foto seragam & grooming sesuai standar brand.\n2. Bersihkan rak, glorifier, kaca, serta pastikan seluruh tester produk utama & NPD lengkap dan higienis.\n3. Cek label harga, promo berjalan, dan material POSM agar terpasang rapi sebelum jam ramai toko.',
      pic: 'BA (Beauty Advisor)',
      frequency: 'Harian',
      waktu: '09:30 WIB',
      status: 'selesai',
      updatedAt: nowIso,
    },
    {
      id: 'sop-ba-2',
      category: 'ba',
      title: 'Konsultasi Pelanggan, Demo Produk & Pencapaian Target Sell Out',
      description:
        '1. Sambut setiap pengunjung dengan ramah, gali kebutuhan kulit/makeup, dan rekomendasikan shade atau varian yang tepat.\n2. Lakukan demo/swatch produk secara higienis serta tawarkan promo bundling atau upselling produk NPD.\n3. Pantau pencapaian omset pribadi agar target Sell Out harian dan bulanan tercapai.',
      pic: 'BA (Beauty Advisor)',
      frequency: 'Harian',
      waktu: '10:00 – 21:00 WIB',
      status: 'proses',
      updatedAt: nowIso,
    },
    {
      id: 'sop-ba-3',
      category: 'ba',
      title: 'Kontrol Stok Rak, FIFO & Pengajuan Re-Stock ke Toko / TSA',
      description:
        '1. Cek ketersediaan stok di rak display dan pastikan penataan mengikuti aturan FIFO (First In First Out).\n2. Segera isi ulang rak dari stok gudang toko bila ada varian fast-moving yang menipis.\n3. Catat SKU yang hampir habis (low stock / OOS) dan laporkan ke PIC toko serta TSA.',
      pic: 'BA (Beauty Advisor)',
      frequency: 'Harian',
      waktu: '14:00 WIB',
      status: 'belum',
      updatedAt: nowIso,
    },
    {
      id: 'sop-ba-4',
      category: 'ba',
      title: 'Rekap & Kirim Laporan Sell Out Harian serta Update Aktivitas Toko',
      description:
        '1. Rekap total penjualan Sell Out harian per SKU (pcs & nominal rupiah) termasuk penjualan produk NPD.\n2. Dokumentasikan kondisi display akhir shift dan catat kendala atau promo kompetitor di toko.\n3. Kirim laporan Sell Out harian ke grup koordinasi tepat waktu sebelum pulang.',
      pic: 'BA (Beauty Advisor)',
      frequency: 'Harian',
      waktu: '21:00 WIB',
      status: 'belum',
      updatedAt: nowIso,
    },
  ];
}

function normalizeCategory(val: unknown): SopCategory {
  if (val === 'tse') return 'tse';
  if (val === 'ba') return 'ba';
  return 'admin_support_marketing';
}

function normalizeFrequency(val: unknown): SopFrequency {
  if (val === 'Harian' || val === 'Mingguan' || val === 'Bulanan' || val === 'Insidental') {
    return val;
  }
  return 'Harian';
}

function normalizeStatus(val: unknown): SopStatus {
  if (val === 'belum' || val === 'proses' || val === 'selesai') {
    return val;
  }
  return 'belum';
}

export function loadSopState(): SopState {
  const defaultMeta = createDefaultDocMeta();
  try {
    const raw = localStorage.getItem(SOP_STORAGE_KEY);
    if (!raw) {
      return { docMeta: defaultMeta, items: createDefaultSopItems() };
    }
    const parsed = JSON.parse(raw) as Partial<SopState> & {
      items?: Array<Partial<SopTaskItem> & { deadlineTime?: string }>;
    };
    const rawMeta = parsed?.docMeta;
    const docMeta: SopDocMeta = {
      docNumberAsm:
        typeof rawMeta?.docNumberAsm === 'string' &&
        rawMeta.docNumberAsm.trim() &&
        rawMeta.docNumberAsm !== 'SOP-MKT-ASM-001'
          ? rawMeta.docNumberAsm
          : defaultMeta.docNumberAsm,
      docNumberTse:
        typeof rawMeta?.docNumberTse === 'string' &&
        rawMeta.docNumberTse.trim() &&
        rawMeta.docNumberTse !== 'SOP-SLS-TSE-001' &&
        rawMeta.docNumberTse !== 'JD-SLS-TSE-001'
          ? rawMeta.docNumberTse
          : defaultMeta.docNumberTse,
      docNumberBa:
        typeof rawMeta?.docNumberBa === 'string' && rawMeta.docNumberBa.trim()
          ? rawMeta.docNumberBa
          : defaultMeta.docNumberBa,
      revision:
        typeof rawMeta?.revision === 'string' && rawMeta.revision.trim()
          ? rawMeta.revision
          : defaultMeta.revision,
      effectiveDate:
        typeof rawMeta?.effectiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawMeta.effectiveDate)
          ? rawMeta.effectiveDate
          : defaultMeta.effectiveDate,
      preparedBy:
        typeof rawMeta?.preparedBy === 'string' && rawMeta.preparedBy.trim()
          ? rawMeta.preparedBy
          : defaultMeta.preparedBy,
      reviewedBy:
        typeof rawMeta?.reviewedBy === 'string' && rawMeta.reviewedBy.trim()
          ? rawMeta.reviewedBy
          : defaultMeta.reviewedBy,
      approvedBy:
        typeof rawMeta?.approvedBy === 'string' && rawMeta.approvedBy.trim()
          ? rawMeta.approvedBy
          : defaultMeta.approvedBy,
    };

    if (!Array.isArray(parsed?.items)) {
      return { docMeta, items: createDefaultSopItems() };
    }

    const rawItems: unknown[] = parsed.items;
    const items: SopTaskItem[] = rawItems
      .filter(
        (row): row is Partial<SopTaskItem> & { id: string; deadlineTime?: string } =>
          Boolean(row && typeof row === 'object' && typeof (row as { id?: unknown }).id === 'string')
      )
      .map((row) => {
        const legacyTime =
          typeof row.deadlineTime === 'string' && row.deadlineTime.trim()
            ? `${row.deadlineTime.trim()} WIB`
            : '';
        const waktuVal =
          typeof row.waktu === 'string' && row.waktu.trim()
            ? row.waktu.trim()
            : legacyTime || '17:00 WIB';

        const rawTitle =
          typeof row.title === 'string' && row.title.trim() ? row.title : 'Jobdesk Tanpa Judul';
        const migratedTitle =
          row.id === 'sop-ba-3' ? rawTitle.replace(/\bTSE\b/g, 'TSA') : rawTitle;
        const rawDesc = typeof row.description === 'string' ? row.description : '';
        const migratedDesc =
          row.id === 'sop-asm-3' || row.id === 'sop-ba-3'
            ? rawDesc.replace(/\bTSE\b/g, 'TSA')
            : rawDesc;
        const rawPic = typeof row.pic === 'string' ? row.pic : '';
        const migratedPic =
          rawPic === 'TSE (Territory Sales Executive)' || rawPic === 'TSE' ? 'TSA' : rawPic;

        return {
          id: row.id,
          category: normalizeCategory(row.category),
          title: migratedTitle,
          description: migratedDesc,
          pic: migratedPic,
          frequency: normalizeFrequency(row.frequency),
          waktu: waktuVal,
          status: normalizeStatus(row.status),
          updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : new Date().toISOString(),
        };
      });

    // Jika data tersimpan lama belum mengenal kategori BA, sisipkan item default BA otomatis
    const hasBaMetaOrItems =
      typeof rawMeta?.docNumberBa === 'string' || items.some((item) => item.category === 'ba');
    if (!hasBaMetaOrItems) {
      const defaultBaItems = createDefaultSopItems().filter((item) => item.category === 'ba');
      return { docMeta, items: [...items, ...defaultBaItems] };
    }

    return { docMeta, items };
  } catch {
    return { docMeta: defaultMeta, items: createDefaultSopItems() };
  }
}

export function saveSopState(state: SopState): void {
  try {
    localStorage.setItem(SOP_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event(SOP_UPDATED_EVENT));
  } catch (err) {
    console.warn('Gagal menyimpan data SOP ke localStorage', err);
  }
}
