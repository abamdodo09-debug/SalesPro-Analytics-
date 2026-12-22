import { TransactionRecord } from '../types/dashboard';
import { getTrainerForRecord, parseTransactionDate } from './analytics';
import {
  isValidBaTransactionName,
  normalizeEntityKey,
  resolveKeaktifanMonthAndYear,
} from '../services/keaktifanDataService';
import { MASTER_ADA_BA_STORE_LIST } from '../data/masterStoreSalesTrainerDirectory';

export interface WeeklyStoreConfig {
  id: string;
  storeName: string;
  baName: string;
  salesName: string;
  trainerName: string;
  coverArea: string;
  region: string;
  targetMonthly: number;
  isBaCustom?: boolean;
  sourceStoreName?: string;
}

export const STORAGE_KEY_WEEKLY_STORES = 'salespro_weekly_stores_config_v5';
export const STORAGE_KEY_WEEKLY_DELETED_STORES = 'salespro_weekly_deleted_stores_v5';
export const STORAGE_KEY_WEEKLY_ACTUALS = 'salespro_weekly_actuals_v5';
export const STORAGE_KEY_WEEKLY_PERFORMA = 'salespro_weekly_performa_v5';
export const STORAGE_KEY_WEEKLY_CUMULATIVE = 'salespro_weekly_cumulative_v5';

// 7 Toko yang direvisi untuk dihilangkan dari coveran sales ILHAMSYAH sesuai instruksi pengguna
export const EXCLUDED_ILHAMSYAH_STORES = new Set([
  'miss glam bukit barisan',
  'miss glam sudirman',
  'al kautsar cosmetik',
  'annisa cosmetik arifin',
  'annisa kosmetik (duri)',
  'miss glam marpoyan',
  'toko annisa kosmetik',
]);

export const isStoreExcludedFromIlhamsyah = (
  sales: string | undefined,
  storeName: string | undefined
): boolean => {
  if (!sales || !storeName) return false;
  return (
    sales.trim().toUpperCase() === 'ILHAMSYAH' &&
    EXCLUDED_ILHAMSYAH_STORES.has(storeName.trim().toLowerCase())
  );
};

export function normalizeStoreAlnum(name: string | undefined): string {
  return (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function normStoreNoPrefixKey(name: string | undefined): string {
  return normalizeStoreAlnum((name || '').replace(/^\s*(TOKO|TK)\b\.?\s*/i, ''));
}

export function normStoreKosmetikKey(name: string | undefined): string {
  return normStoreNoPrefixKey(name)
    .replace(/cosmetic/g, 'kosmetik')
    .replace(/cosmetik/g, 'kosmetik');
}

// 80 Master Toko, BA, Sales, dan Trainer persis sesuai template Weekly Sell Out BA
export const DEFAULT_WEEKLY_STORES: WeeklyStoreConfig[] = [
  // --- TRAINER: ARA | SALES: ALBERT FERNANDO (13 Toko) ---
  {
    id: 'ws-01',
    storeName: 'CITRA SWALAYAN',
    baName: 'WINDY PRATIWI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'DUMAI',
    region: 'DUMAI',
    targetMonthly: 55000000,
  },
  {
    id: 'ws-02',
    storeName: 'HIDAYAH BELILAS',
    baName: 'SITI NURHALIZA',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'INDRAGIRI',
    region: 'RENGAT',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-03',
    storeName: 'HIDAYAH KOSMETIK PERAWANG',
    baName: 'LILI LESTARI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'SIAK',
    region: 'PERAWANG',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-04',
    storeName: 'IDOLA KOSMETIK AIR MOLEK',
    baName: 'DEWI LESTARI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'INDRAGIRI',
    region: 'AIR MOLEK',
    targetMonthly: 47000000,
  },
  {
    id: 'ws-05',
    storeName: 'JINAAN STORE',
    baName: 'NURUL AINI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'INDRAGIRI',
    region: 'RENGAT',
    targetMonthly: 47000000,
  },
  {
    id: 'ws-06',
    storeName: 'TOKO HIDAYAH BEAUTY',
    baName: 'RAHMA FITRI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-07',
    storeName: 'TOKO HIDAYAH BEAUTY KARTAMA',
    baName: 'NADIA SAFIRA',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-08',
    storeName: 'TOKO HIDAYAH UKUI',
    baName: 'PUTRI ANGGRAINI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'PELALAWAN',
    region: 'UKUI',
    targetMonthly: 42000000,
  },
  {
    id: 'ws-09',
    storeName: 'TOKO IWAN KADO KOSMETIK (RENGAT)',
    baName: 'TIA MONICA',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'INDRAGIRI',
    region: 'RENGAT',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-10',
    storeName: 'TOKO KARTINSHOP',
    baName: 'INDAH PERMATASARI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-11',
    storeName: 'TOKO MY KOSMETIK (PKL KERINCI)',
    baName: 'RINA ANGGRAINI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'PELALAWAN',
    region: 'PKL KERINCI',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-12',
    storeName: 'TOKO MY KOSMETIK (SOREK)',
    baName: 'DWI WULANDARI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'PELALAWAN',
    region: 'SOREK',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-13',
    storeName: 'TOKO RIS IDOLA KOSMETIK',
    baName: 'FITRI HANDAYANI',
    salesName: 'ALBERT FERNANDO',
    trainerName: 'ARA',
    coverArea: 'INDRAGIRI',
    region: 'RENGAT',
    targetMonthly: 55000000,
  },

  // --- TRAINER: ARA | SALES: ILHAMSYAH (6 Toko aktif) ---
  {
    id: 'ws-14',
    storeName: 'BEAUTY STORE (BANGKINANG)',
    baName: 'NUR HIKMAH',
    salesName: 'ILHAMSYAH',
    trainerName: 'ARA',
    coverArea: 'KAMPAR',
    region: 'BANGKINANG',
    targetMonthly: 42000000,
  },
  {
    id: 'ws-15',
    storeName: 'CERIA KOSMETIK BANGKINANG',
    baName: 'DINA MARIANA',
    salesName: 'ILHAMSYAH',
    trainerName: 'ARA',
    coverArea: 'KAMPAR',
    region: 'BANGKINANG',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-16',
    storeName: 'KHARISMA COSMETIC (DURIAN)',
    baName: 'AULIA RAHMA',
    salesName: 'ILHAMSYAH',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-17',
    storeName: 'KHARISMA COSMETIC (KUALU)',
    baName: 'SINTA DEWI',
    salesName: 'ILHAMSYAH',
    trainerName: 'ARA',
    coverArea: 'KAMPAR',
    region: 'TAMBANG',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-20',
    storeName: 'SWALAYAN MALAYA MART',
    baName: 'RIKA AGUSTIN',
    salesName: 'ILHAMSYAH',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-21',
    storeName: 'TOKO BENING KOSMETIK',
    baName: 'NITA ANGGRAENI',
    salesName: 'ILHAMSYAH',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },

  // --- TRAINER: ARA | SALES: LUAR KOTA (1 Toko) ---
  {
    id: 'ws-22',
    storeName: 'PEKANBARU_ORIGINAL PRICE',
    baName: 'SILVIA NINGSIH',
    salesName: 'LUAR KOTA',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 50000000,
  },

  // --- TRAINER: ARA | SALES: PARETO (3 Toko) ---
  {
    id: 'ws-23',
    storeName: 'GLASTING GLOW',
    baName: 'MAYA ROSALINA',
    salesName: 'PARETO',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 60000000,
  },
  {
    id: 'ws-24',
    storeName: 'ISTANA KOSMETIK PEKANBARU',
    baName: 'TARI WULANDARI',
    salesName: 'PARETO',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 55000000,
  },
  {
    id: 'ws-25',
    storeName: 'TOKO ISTANA KOSMETIK (ARIFIN AHMAD)',
    baName: 'CITRA LESTARI',
    salesName: 'PARETO',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 50000000,
  },

  // --- TRAINER: ARA | SALES: TIWI (15 Toko) ---
  {
    id: 'ws-26',
    storeName: 'GUARDIAN CIPUTRA BNB LV',
    baName: 'TIARA ANDINI',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 65000000,
  },
  {
    id: 'ws-27',
    storeName: 'GUARDIAN GUAR MAL PEKANBARU BNB LV',
    baName: 'AMELIA PUTRI',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 65000000,
  },
  {
    id: 'ws-28',
    storeName: 'GUARDIAN LIVING WORLD PEKANBARU BNB LV',
    baName: 'FEBY FEBRIANA',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 70000000,
  },
  {
    id: 'ws-29',
    storeName: 'GUARDIAN MTC PEKANBARU BNB LV',
    baName: 'DELLA ANGGITA',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 60000000,
  },
  {
    id: 'ws-30',
    storeName: 'GUARDIAN PLAZA CITRA PEKANBARU BNB LV',
    baName: 'BELLA SAFIRA',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 60000000,
  },
  {
    id: 'ws-31',
    storeName: 'GUARDIAN SKA MALL 2 PEKANBARU BNB LV',
    baName: 'GINA PUSPITA',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 75000000,
  },
  {
    id: 'ws-32',
    storeName: 'MISS GLAM BUKIT BARISAN',
    baName: 'MIRA SANTIKA',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 70000000,
  },
  {
    id: 'ws-33',
    storeName: 'MISS GLAM PANAM',
    baName: 'RANI KURNIA',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PANAM',
    targetMonthly: 75000000,
  },
  {
    id: 'ws-34',
    storeName: 'MISS GLAM SUDIRMAN',
    baName: 'VINA PANDU',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 80000000,
  },
  {
    id: 'ws-35',
    storeName: 'MISS GLAM SUDIRMAN2',
    baName: 'RESTI FAUZIAH',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 75000000,
  },
  {
    id: 'ws-36',
    storeName: 'MISS GLAM TEMBILAHAN',
    baName: 'YOLANDA OKTAVIA',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'INDRAGIRI HILIR',
    region: 'TEMBILAHAN',
    targetMonthly: 100000000,
  },
  {
    id: 'ws-37',
    storeName: 'WATSON CIPUTRA SERAYA',
    baName: 'SALSABILA',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 65000000,
  },
  {
    id: 'ws-38',
    storeName: 'WATSON LIVING WORLD PEKANBARU',
    baName: 'NOVITA SARI',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 75000000,
  },
  {
    id: 'ws-39',
    storeName: 'WATSON MTC PEKANBARU',
    baName: 'ELISABET',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 65000000,
  },
  {
    id: 'ws-40',
    storeName: 'WATSON SKA PEKANBARU',
    baName: 'PUTRI AYU',
    salesName: 'TIWI',
    trainerName: 'ARA',
    coverArea: 'MODERN TRADE',
    region: 'PEKAN BARU',
    targetMonthly: 80000000,
  },

  // --- TRAINER: ONLINE | SALES: LUAR KOTA (2 Toko) ---
  {
    id: 'ws-41',
    storeName: 'BLUMEE ID',
    baName: 'ADINDA PUTRI',
    salesName: 'LUAR KOTA',
    trainerName: 'ONLINE',
    coverArea: 'ONLINE',
    region: 'ONLINE',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-42',
    storeName: 'KIYORA BEAUTY',
    baName: 'SHINTA BELLA',
    salesName: 'LUAR KOTA',
    trainerName: 'ONLINE',
    coverArea: 'ONLINE',
    region: 'LUAR KOTA',
    targetMonthly: 45000000,
  },

  // --- TRAINER: RATIH | SALES: ABDUL RAHIM (8 Toko) ---
  {
    id: 'ws-43',
    storeName: 'ANNISA KOSMETIK (DURI)',
    baName: 'KARTIKA SARI',
    salesName: 'ABDUL RAHIM',
    trainerName: 'RATIH',
    coverArea: 'BENGKALIS',
    region: 'DURI',
    targetMonthly: 50000000,
  },
  {
    id: 'ws-44',
    storeName: 'GHANAYA COSMETIC',
    baName: 'ANITA RAHAYU',
    salesName: 'ABDUL RAHIM',
    trainerName: 'RATIH',
    coverArea: 'DUMAI',
    region: 'DUMAI',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-45',
    storeName: 'GLOBAL KOSMETIK (PERAWANG)',
    baName: 'FITRIANA',
    salesName: 'ABDUL RAHIM',
    trainerName: 'RATIH',
    coverArea: 'SIAK',
    region: 'PERAWANG',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-46',
    storeName: 'MM SANIA (BAGAN SIAPI API)',
    baName: 'DESI RATNASARI',
    salesName: 'ABDUL RAHIM',
    trainerName: 'RATIH',
    coverArea: 'ROKAN HILIR',
    region: 'BAGAN SIAPI API',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-47',
    storeName: 'SABRINA STORE',
    baName: 'SRI WAHYUNI',
    salesName: 'ABDUL RAHIM',
    trainerName: 'RATIH',
    coverArea: 'DUMAI',
    region: 'DUMAI',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-48',
    storeName: 'TOKO BLINK COSMETIC',
    baName: 'INTAN PERMATA',
    salesName: 'ABDUL RAHIM',
    trainerName: 'RATIH',
    coverArea: 'DUMAI',
    region: 'DUMAI',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-49',
    storeName: 'TOKO DUMAI BARU',
    baName: 'NUR HASANAH',
    salesName: 'ABDUL RAHIM',
    trainerName: 'RATIH',
    coverArea: 'DUMAI',
    region: 'DUMAI',
    targetMonthly: 47000000,
  },
  {
    id: 'ws-50',
    storeName: 'TOKO ISTANA KOSMETIK (BAGAN SIAPI API)',
    baName: 'EVA SUSANTI',
    salesName: 'ABDUL RAHIM',
    trainerName: 'RATIH',
    coverArea: 'ROKAN HILIR',
    region: 'BAGAN SIAPI API',
    targetMonthly: 48000000,
  },

  // --- TRAINER: RATIH | SALES: ILHAMSYAH (7 Toko aktif) ---
  {
    id: 'ws-51',
    storeName: 'AKAR SARI KOSMETIK (HARAPAN RAYA)',
    baName: 'DIAN ANGGRAINI',
    salesName: 'ILHAMSYAH',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-55',
    storeName: 'CS BEAUTEE',
    baName: 'FITRIA NINGSIH',
    salesName: 'ILHAMSYAH',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-57',
    storeName: 'RATU PALUGADA',
    baName: 'FITRI YANTI',
    salesName: 'ILHAMSYAH',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-58',
    storeName: 'RINI JOFA COSMETIK',
    baName: 'SITI AISYAH',
    salesName: 'ILHAMSYAH',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-59',
    storeName: 'SARASA KOSMETIK',
    baName: 'ELVI SUKAESIH',
    salesName: 'ILHAMSYAH',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-60',
    storeName: 'TOKO ALANA BEAUTY',
    baName: 'SITI RAHMAH',
    salesName: 'ILHAMSYAH',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 55000000,
  },
  {
    id: 'ws-62',
    storeName: 'TOKO UNIGLOW',
    baName: 'NURUL FADILAH',
    salesName: 'ILHAMSYAH',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 45000000,
  },

  // --- TRAINER: RATIH | SALES: LUAR KOTA (8 Toko) ---
  {
    id: 'ws-63',
    storeName: 'CAN BEAUTY',
    baName: 'VERA WATI',
    salesName: 'LUAR KOTA',
    trainerName: 'RATIH',
    coverArea: 'LUAR KOTA',
    region: 'RIAU',
    targetMonthly: 42000000,
  },
  {
    id: 'ws-64',
    storeName: 'FOR SKIN BEAUTY',
    baName: 'RATNA SARI',
    salesName: 'LUAR KOTA',
    trainerName: 'RATIH',
    coverArea: 'LUAR KOTA',
    region: 'RIAU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-65',
    storeName: 'I.C.A COSMETIK & PARFUM (BAGAN BATU)',
    baName: 'ANISA PUTRI',
    salesName: 'LUAR KOTA',
    trainerName: 'RATIH',
    coverArea: 'ROKAN HILIR',
    region: 'BAGAN BATU',
    targetMonthly: 47000000,
  },
  {
    id: 'ws-66',
    storeName: 'KIYORA BEAUTY',
    baName: 'MAHARANI',
    salesName: 'LUAR KOTA',
    trainerName: 'RATIH',
    coverArea: 'LUAR KOTA',
    region: 'RIAU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-67',
    storeName: 'LUCY KOSMETIK (BENGKALIS)',
    baName: 'RINI ASTUTI',
    salesName: 'LUAR KOTA',
    trainerName: 'RATIH',
    coverArea: 'BENGKALIS',
    region: 'BENGKALIS',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-68',
    storeName: 'RAMBE KOSMETIK',
    baName: 'NURHALIMAH',
    salesName: 'LUAR KOTA',
    trainerName: 'RATIH',
    coverArea: 'ROKAN HULU',
    region: 'PASIR PENGARAIAN',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-69',
    storeName: 'RAYA KOSMETIK BAGAN BATU',
    baName: 'CUT AMELIA',
    salesName: 'LUAR KOTA',
    trainerName: 'RATIH',
    coverArea: 'ROKAN HILIR',
    region: 'BAGAN BATU',
    targetMonthly: 45000000,
  },
  {
    id: 'ws-70',
    storeName: 'WARKOS IDN',
    baName: 'YENI MARLINA',
    salesName: 'LUAR KOTA',
    trainerName: 'RATIH',
    coverArea: 'LUAR KOTA',
    region: 'RIAU',
    targetMonthly: 45000000,
  },

  // --- TRAINER: RATIH | SALES: PARETO (6 Toko) ---
  {
    id: 'ws-71',
    storeName: 'AL KAUTSAR COSMETIK',
    baName: 'ZULFA AZZAHRA',
    salesName: 'PARETO',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 50000000,
  },
  {
    id: 'ws-72',
    storeName: 'ANNISA COSMETIK ARIFIN',
    baName: 'SALWA NABILA',
    salesName: 'PARETO',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 50000000,
  },
  {
    id: 'ws-73',
    storeName: 'GLASTING GLOW',
    baName: 'MELLY GOESLAW',
    salesName: 'PARETO',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 60000000,
  },
  {
    id: 'ws-74',
    storeName: 'NEW AKAR SARI DELIMA',
    baName: 'RETNO WULAN',
    salesName: 'PARETO',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 50000000,
  },
  {
    id: 'ws-75',
    storeName: 'TOKO ANNISA KOSMETIK',
    baName: 'WIDYA ASTUTI',
    salesName: 'PARETO',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 50000000,
  },
  {
    id: 'ws-76',
    storeName: 'TOKO ISTANA KOSMETIK (ARIFIN AHMAD)',
    baName: 'DEA ANANDA',
    salesName: 'PARETO',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 55000000,
  },

  // --- TRAINER: RATIH | SALES: TIWI (4 Toko) ---
  {
    id: 'ws-77',
    storeName: 'MISS GLAM BUKIT BARISAN',
    baName: 'SHERLY ANGGITA',
    salesName: 'TIWI',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 75000000,
  },
  {
    id: 'ws-78',
    storeName: 'MISS GLAM DUMAI',
    baName: 'LIA AMELIA',
    salesName: 'TIWI',
    trainerName: 'RATIH',
    coverArea: 'DUMAI',
    region: 'DUMAI',
    targetMonthly: 85000000,
  },
  {
    id: 'ws-79',
    storeName: 'MISS GLAM DURI',
    baName: 'SUCI LESTARI',
    salesName: 'TIWI',
    trainerName: 'RATIH',
    coverArea: 'BENGKALIS',
    region: 'DURI',
    targetMonthly: 85000000,
  },
  {
    id: 'ws-80',
    storeName: 'MISS GLAM MARPOYAN',
    baName: 'MUTIARA AZZAHRA',
    salesName: 'TIWI',
    trainerName: 'RATIH',
    coverArea: 'PEKANBARU',
    region: 'PEKAN BARU',
    targetMonthly: 80000000,
  },
];

const GAS_CONFIG_STORAGE_KEY = 'salespro_gas_config';

const MONTH_INDEX_BY_NAME: Record<string, number> = {
  JANUARI: 0,
  FEBRUARI: 1,
  MARET: 2,
  APRIL: 3,
  MEI: 4,
  JUNI: 5,
  JULI: 6,
  AGUSTUS: 7,
  SEPTEMBER: 8,
  OKTOBER: 9,
  NOVEMBER: 10,
  DESEMBER: 11,
};

function readCurrentDataSourceType(): string {
  try {
    const raw = localStorage.getItem(GAS_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return String(parsed?.dataSourceType || 'sample');
    }
  } catch {
    // ignore
  }
  return 'sample';
}

function resolveRecordMonthIdxAndYear(r: TransactionRecord): { year: number; monthIdx: number; ts: number } {
  const dt = parseTransactionDate(r);
  const my = resolveKeaktifanMonthAndYear(r);
  const mIdx = my.month && MONTH_INDEX_BY_NAME[my.month] !== undefined
    ? MONTH_INDEX_BY_NAME[my.month]
    : dt
    ? dt.getMonth()
    : -1;
  const yr = my.year > 1900 ? my.year : dt ? dt.getFullYear() : 0;
  const ts = dt
    ? dt.getTime()
    : yr > 0 && mIdx >= 0
    ? new Date(yr, mIdx, 1).getTime()
    : 0;
  return { year: yr, monthIdx: mIdx, ts };
}

/**
 * Strict SELL OUT filter: accepts ONLY genuine SELL OUT transactions and excludes
 * blank KET, SELL IN, TAKING ORDER, RETUR/RETURN, BATAL/CANCEL, and VOID rows.
 */
export function isStrictSellOutKet(ket: string | undefined): boolean {
  const k = (ket || '').trim().replace(/\s+/g, ' ').toUpperCase();
  if (!k) return false;
  if (
    k.includes('RETURN') ||
    k.includes('RETUR') ||
    k.includes('BATAL') ||
    k.includes('CANCEL') ||
    k.includes('VOID') ||
    k.includes('SELL IN') ||
    k.includes('SELL-IN') ||
    k === 'SELLIN' ||
    k.includes('TAKING ORDER')
  ) {
    return false;
  }
  return (
    k === 'SELL OUT' ||
    k === 'SELL-OUT' ||
    k === 'SELLOUT' ||
    k.includes('SELL OUT') ||
    k.includes('SELL-OUT')
  );
}

function isSellOutKet(ket: string | undefined): boolean {
  return isStrictSellOutKet(ket);
}

function isCleanMetaValue(val: string | undefined): boolean {
  const clean = (val || '').trim();
  const up = clean.toUpperCase();
  return Boolean(clean && clean !== '-' && up !== 'UNKNOWN' && up !== 'N/A' && up !== 'NULL');
}

export interface ResolveWeeklyBaStoresOptions {
  allowMultiBaPerStore?: boolean;
  googleSheetOnly?: boolean;
  masterAdaBaOnly?: boolean;
  includeStoresWithoutBa?: boolean;
  targetYear?: number;
  targetMonthIdx?: number;
  fallbackRecords?: TransactionRecord[];
  customStoresOverride?: WeeklyStoreConfig[];
  deletedStoreNamesOverride?: string[];
}

const weeklyBaStoresCache: Array<{
  records: TransactionRecord[];
  fallbackRecords?: TransactionRecord[];
  allowMultiBaPerStore: boolean;
  googleSheetOnly: boolean;
  masterAdaBaOnly: boolean;
  includeStoresWithoutBa: boolean;
  targetYear?: number;
  targetMonthIdx?: number;
  dataSourceType: string;
  rawStores: string | null;
  rawDeleted: string | null;
  result: WeeklyStoreConfig[];
}> = [];

/**
 * Mengambil daftar BA & Toko resmi yang sinkron dengan menu Weekly Sell Out BA & Google Sheet real-time:
 * 1. Saat masterAdaBaOnly aktif (menu Weekly Sell Out BA), 58 nama toko, Sales, & Trainer dikunci mengikuti
 *    LIST_NAMA_TOKO_ADA_BA.pdf, sementara nama BA, Area, Region, & value Sell Out ditarik live dari Google Sheet.
 * 2. Saat terhubung Google Sheet / CSV terunggah (atau googleSheetOnly), daftar toko & BA ditarik langsung
 *    dari Google Sheet (nama toko persis ejaan Sheet terbaru, nama BA tervalidasi & urut tanggal/bulan aktif).
 * 3. Saat mode data simulasi (sample), tetap mendukung baseline DEFAULT_WEEKLY_STORES + sinkronisasi transaksi.
 */
export function resolveWeeklyBaStores(
  sellOutRecords: TransactionRecord[] = [],
  options?: ResolveWeeklyBaStoresOptions
): WeeklyStoreConfig[] {
  const allowMultiBaPerStore = Boolean(options?.allowMultiBaPerStore);
  const masterAdaBaOnly = Boolean(options?.masterAdaBaOnly);
  const includeStoresWithoutBa = Boolean(options?.includeStoresWithoutBa);
  const targetYear = options?.targetYear;
  const targetMonthIdx = options?.targetMonthIdx;
  const fallbackRecords = options?.fallbackRecords;
  const dataSourceType = readCurrentDataSourceType();
  const isExternalLiveSource =
    options?.googleSheetOnly === true ||
    dataSourceType === 'google_sheet' ||
    dataSourceType === 'imported_csv';

  let rawStores: string | null = null;
  let rawDeleted: string | null = null;
  try {
    rawStores = options?.customStoresOverride !== undefined
      ? JSON.stringify(options.customStoresOverride)
      : localStorage.getItem(STORAGE_KEY_WEEKLY_STORES);
    rawDeleted = options?.deletedStoreNamesOverride !== undefined
      ? JSON.stringify(options.deletedStoreNamesOverride)
      : localStorage.getItem(STORAGE_KEY_WEEKLY_DELETED_STORES);
  } catch {
    // ignore
  }

  for (let i = 0; i < weeklyBaStoresCache.length; i++) {
    const c = weeklyBaStoresCache[i];
    if (
      c.records === sellOutRecords &&
      c.fallbackRecords === fallbackRecords &&
      c.allowMultiBaPerStore === allowMultiBaPerStore &&
      c.googleSheetOnly === isExternalLiveSource &&
      c.masterAdaBaOnly === masterAdaBaOnly &&
      c.includeStoresWithoutBa === includeStoresWithoutBa &&
      c.targetYear === targetYear &&
      c.targetMonthIdx === targetMonthIdx &&
      c.dataSourceType === dataSourceType &&
      c.rawStores === rawStores &&
      c.rawDeleted === rawDeleted
    ) {
      return c.result;
    }
  }

  let storedStores: WeeklyStoreConfig[] = [];
  if (options?.customStoresOverride !== undefined) {
    storedStores = options.customStoresOverride;
  } else {
    try {
      if (rawStores) {
        const parsed = JSON.parse(rawStores);
        if (Array.isArray(parsed)) storedStores = parsed;
      }
    } catch {
      storedStores = [];
    }
  }

  let deletedSet = new Set<string>();
  try {
    if (rawDeleted) {
      const parsedDel = JSON.parse(rawDeleted);
      if (Array.isArray(parsedDel)) {
        deletedSet = new Set(parsedDel.map((n: string) => String(n || '').trim().toLowerCase()));
      }
    }
  } catch {
    // ignore
  }

  // Lookup metadata referensi dari DEFAULT_WEEKLY_STORES & storedStores (hanya untuk target/trainer fallback & rename tracking)
  const metaLookupByExact = new Map<string, WeeklyStoreConfig>();
  const metaLookupByAlnum = new Map<string, WeeklyStoreConfig>();
  const metaLookupByNoPrefix = new Map<string, WeeklyStoreConfig>();
  const metaLookupByKosmetik = new Map<string, WeeklyStoreConfig>();
  const renamedSourceAliases = new Set<string>();

  for (const s of DEFAULT_WEEKLY_STORES) {
    const exact = s.storeName.trim().replace(/\s+/g, ' ').toUpperCase();
    const alnum = normalizeStoreAlnum(s.storeName);
    const noPrefix = normStoreNoPrefixKey(s.storeName);
    const kosmetik = normStoreKosmetikKey(s.storeName);
    if (exact && !metaLookupByExact.has(exact)) metaLookupByExact.set(exact, s);
    if (alnum && !metaLookupByAlnum.has(alnum)) metaLookupByAlnum.set(alnum, s);
    if (noPrefix && !metaLookupByNoPrefix.has(noPrefix)) metaLookupByNoPrefix.set(noPrefix, s);
    if (kosmetik && !metaLookupByKosmetik.has(kosmetik)) metaLookupByKosmetik.set(kosmetik, s);
  }
  for (const s of storedStores) {
    const exact = (s.storeName || '').trim().replace(/\s+/g, ' ').toUpperCase();
    const alnum = normalizeStoreAlnum(s.storeName);
    const noPrefix = normStoreNoPrefixKey(s.storeName);
    const kosmetik = normStoreKosmetikKey(s.storeName);
    if (exact) metaLookupByExact.set(exact, s);
    if (alnum) metaLookupByAlnum.set(alnum, s);
    if (noPrefix) metaLookupByNoPrefix.set(noPrefix, s);
    if (kosmetik) metaLookupByKosmetik.set(kosmetik, s);
    if (s.sourceStoreName) {
      renamedSourceAliases.add(s.sourceStoreName.trim().toLowerCase());
      metaLookupByExact.set(s.sourceStoreName.trim().replace(/\s+/g, ' ').toUpperCase(), s);
      const srcAlnum = normalizeStoreAlnum(s.sourceStoreName);
      if (srcAlnum) metaLookupByAlnum.set(srcAlnum, s);
      const srcNoPrefix = normStoreNoPrefixKey(s.sourceStoreName);
      if (srcNoPrefix) metaLookupByNoPrefix.set(srcNoPrefix, s);
      const srcKosmetik = normStoreKosmetikKey(s.sourceStoreName);
      if (srcKosmetik) metaLookupByKosmetik.set(srcKosmetik, s);
    }
  }

  const findMetaRef = (storeName: string): WeeklyStoreConfig | undefined => {
    const exact = storeName.trim().replace(/\s+/g, ' ').toUpperCase();
    if (metaLookupByExact.has(exact)) return metaLookupByExact.get(exact);
    const alnum = normalizeStoreAlnum(storeName);
    if (alnum && metaLookupByAlnum.has(alnum)) return metaLookupByAlnum.get(alnum);
    const noPrefix = normStoreNoPrefixKey(storeName);
    if (noPrefix && metaLookupByNoPrefix.has(noPrefix)) return metaLookupByNoPrefix.get(noPrefix);
    const kosmetik = normStoreKosmetikKey(storeName);
    if (kosmetik && metaLookupByKosmetik.has(kosmetik)) return metaLookupByKosmetik.get(kosmetik);
    return undefined;
  };

  // Bangun agregasi langsung dari transaksi Google Sheet secara kronologis (urutan tanggal & bulan aktif)
  interface BaTrackInfo {
    baName: string;
    latestTs: number;
    latestSeq: number;
    isSellOut: boolean;
    inSelectedPeriod: boolean;
  }

  interface SheetStoreAggregate {
    displayName: string;
    latestDisplayTs: number;
    latestDisplaySeq: number;
    salesName: string;
    salesTs: number;
    salesSeq: number;
    coverArea: string;
    areaTs: number;
    areaSeq: number;
    region: string;
    regionTs: number;
    regionSeq: number;
    trainerName: string;
    latestRecord: TransactionRecord;
    hasSellOutRow: boolean;
    rawBaFallback: string;
    baByKey: Map<string, BaTrackInfo>;
  }

  const sheetAggMap = new Map<string, SheetStoreAggregate>();
  const sheetAggByAlnum = new Map<string, SheetStoreAggregate>();
  const sheetAggByNoPrefix = new Map<string, SheetStoreAggregate>();
  const sheetAggByKosmetik = new Map<string, SheetStoreAggregate>();

  const findSheetAgg = (storeName: string): SheetStoreAggregate | undefined => {
    const exact = storeName.trim().replace(/\s+/g, ' ').toUpperCase();
    if (sheetAggMap.has(exact)) return sheetAggMap.get(exact);
    const alnum = normalizeStoreAlnum(storeName);
    if (alnum && sheetAggByAlnum.has(alnum)) return sheetAggByAlnum.get(alnum);
    const noPrefix = normStoreNoPrefixKey(storeName);
    if (noPrefix && sheetAggByNoPrefix.has(noPrefix)) return sheetAggByNoPrefix.get(noPrefix);
    const kosmetik = normStoreKosmetikKey(storeName);
    if (kosmetik && sheetAggByKosmetik.has(kosmetik)) return sheetAggByKosmetik.get(kosmetik);
    return undefined;
  };

  const ingestRecords = (recs: TransactionRecord[], isPrimarySellOutList: boolean) => {
    for (let seq = 0; seq < recs.length; seq++) {
      const r = recs[seq];
      const rawStore = (r.NAMA_STORE || '').trim().replace(/\s+/g, ' ');
      if (!rawStore) continue;
      const storeUpper = rawStore.toUpperCase();
      if (storeUpper === '-' || storeUpper === 'ALL' || storeUpper === 'UNKNOWN') continue;
      if (!masterAdaBaOnly && isStoreExcludedFromIlhamsyah(r.SALES, rawStore)) continue;

      const storeAlnum = normalizeStoreAlnum(rawStore);
      const storeNoPrefix = normStoreNoPrefixKey(rawStore);
      const storeKosmetik = normStoreKosmetikKey(rawStore);
      const { year: rYear, monthIdx: rMonthIdx, ts } = resolveRecordMonthIdxAndYear(r);
      const isSellOut = isSellOutKet(r.KET);
      const isValidBa = isValidBaTransactionName(r.BA, rawStore);

      // Untuk sumber sekunder (allRecords), hanya gunakan jika toko sudah dikenal atau memiliki BA valid
      let agg = masterAdaBaOnly
        ? findSheetAgg(rawStore)
        : sheetAggMap.get(storeUpper) || (storeAlnum ? sheetAggByAlnum.get(storeAlnum) : undefined);
      if (!isPrimarySellOutList && !agg && !isValidBa) {
        continue;
      }

      const inSelectedPeriod =
        targetYear !== undefined &&
        targetMonthIdx !== undefined &&
        rYear === targetYear &&
        rMonthIdx === targetMonthIdx;

      if (!agg) {
        agg = {
          displayName: rawStore,
          latestDisplayTs: ts,
          latestDisplaySeq: seq,
          salesName: isCleanMetaValue(r.SALES) ? r.SALES.trim().toUpperCase() : '',
          salesTs: ts,
          salesSeq: seq,
          coverArea: isCleanMetaValue(r.COVER_AREA) ? r.COVER_AREA.trim().toUpperCase() : '',
          areaTs: ts,
          areaSeq: seq,
          region: isCleanMetaValue(r.REGION) ? r.REGION.trim().toUpperCase() : '',
          regionTs: ts,
          regionSeq: seq,
          trainerName: getTrainerForRecord(r),
          latestRecord: r,
          hasSellOutRow: isPrimarySellOutList && isSellOut,
          rawBaFallback: (r.BA || '').trim(),
          baByKey: new Map<string, BaTrackInfo>(),
        };
        sheetAggMap.set(storeUpper, agg);
        if (storeAlnum && !sheetAggByAlnum.has(storeAlnum)) {
          sheetAggByAlnum.set(storeAlnum, agg);
        }
        if (storeNoPrefix && !sheetAggByNoPrefix.has(storeNoPrefix)) {
          sheetAggByNoPrefix.set(storeNoPrefix, agg);
        }
        if (storeKosmetik && !sheetAggByKosmetik.has(storeKosmetik)) {
          sheetAggByKosmetik.set(storeKosmetik, agg);
        }
      } else {
        if (isPrimarySellOutList && isSellOut) {
          agg.hasSellOutRow = true;
        }
        // Prioritaskan ejaan NAMA_STORE dari tanggal terbaru di Google Sheet
        if (
          (isPrimarySellOutList || !agg.hasSellOutRow) &&
          (ts > agg.latestDisplayTs || (ts === agg.latestDisplayTs && seq >= agg.latestDisplaySeq))
        ) {
          agg.displayName = rawStore;
          agg.latestDisplayTs = ts;
          agg.latestDisplaySeq = seq;
          agg.latestRecord = r;
          agg.trainerName = getTrainerForRecord(r);
        }
        if (isCleanMetaValue(r.SALES) && (ts > agg.salesTs || (ts === agg.salesTs && seq >= agg.salesSeq) || !agg.salesName)) {
          agg.salesName = r.SALES.trim().toUpperCase();
          agg.salesTs = ts;
          agg.salesSeq = seq;
        }
        if (isCleanMetaValue(r.COVER_AREA) && (ts > agg.areaTs || (ts === agg.areaTs && seq >= agg.areaSeq) || !agg.coverArea)) {
          agg.coverArea = r.COVER_AREA.trim().toUpperCase();
          agg.areaTs = ts;
          agg.areaSeq = seq;
        }
        if (isCleanMetaValue(r.REGION) && (ts > agg.regionTs || (ts === agg.regionTs && seq >= agg.regionSeq) || !agg.region)) {
          agg.region = r.REGION.trim().toUpperCase();
          agg.regionTs = ts;
          agg.regionSeq = seq;
        }
      }

      if (isValidBa) {
        const cleanBa = r.BA.trim().replace(/\s+/g, ' ');
        const baKey = normalizeEntityKey(cleanBa);
        const existingBa = agg.baByKey.get(baKey);
        if (!existingBa) {
          agg.baByKey.set(baKey, {
            baName: cleanBa,
            latestTs: ts,
            latestSeq: seq,
            isSellOut,
            inSelectedPeriod,
          });
        } else {
          // Update jika berada di periode terpilih, atau tanggal lebih baru, atau sama-sama tanggal terbaru dan merupakan SELL OUT
          const betterPeriod = inSelectedPeriod && !existingBa.inSelectedPeriod;
          const samePeriod = inSelectedPeriod === existingBa.inSelectedPeriod;
          const newerDate = ts > existingBa.latestTs || (ts === existingBa.latestTs && seq >= existingBa.latestSeq);
          const preferSellOutOnSameTs = ts === existingBa.latestTs && isSellOut && !existingBa.isSellOut;
          if (betterPeriod || (samePeriod && (newerDate || preferSellOutOnSameTs))) {
            agg.baByKey.set(baKey, {
              baName: cleanBa,
              latestTs: ts,
              latestSeq: seq,
              isSellOut: existingBa.isSellOut || isSellOut,
              inSelectedPeriod: existingBa.inSelectedPeriod || inSelectedPeriod,
            });
          }
        }
      }
    }
  };

  ingestRecords(sellOutRecords, true);
  if (fallbackRecords && fallbackRecords.length > 0) {
    ingestRecords(fallbackRecords, false);
  }

  const pickOrderedBas = (agg: SheetStoreAggregate): BaTrackInfo[] => {
    const entries = Array.from(agg.baByKey.values());
    entries.sort((a, b) => {
      if (a.inSelectedPeriod !== b.inSelectedPeriod) return a.inSelectedPeriod ? -1 : 1;
      if (a.latestTs !== b.latestTs) return b.latestTs - a.latestTs;
      if (a.isSellOut !== b.isSellOut) return a.isSellOut ? -1 : 1;
      return b.latestSeq - a.latestSeq;
    });
    return entries;
  };

  const uniqueMap = new Map<string, WeeklyStoreConfig>();
  const seenStoreAlnums = new Set<string>();

  const customBaByExact = new Map<string, string>();
  if (masterAdaBaOnly) {
    for (const s of storedStores) {
      if (s.isBaCustom && s.storeName && s.baName) {
        customBaByExact.set(s.storeName.trim().replace(/\s+/g, ' ').toUpperCase(), s.baName);
      }
    }
  }

  if (masterAdaBaOnly) {
    // MODE MASTER PDF (LIST_NAMA_TOKO_ADA_BA.pdf):
    // 58 Nama Toko, Sales, dan Trainer mengikuti file PDF master.
    // Nama BA, Cover Area, Region, dan Value Sell Out ditarik real-time dari Google Sheet.
    for (const m of MASTER_ADA_BA_STORE_LIST) {
      const sExact = m.storeName.trim().replace(/\s+/g, ' ').toUpperCase();
      const sLower = m.storeName.trim().toLowerCase();
      const sAlnum = normalizeStoreAlnum(m.storeName);
      if (deletedSet.has(sLower)) continue;

      const agg = findSheetAgg(m.storeName);
      const metaRef = findMetaRef(m.storeName);
      const orderedBas = agg ? pickOrderedBas(agg) : [];
      const customBa = customBaByExact.get(sExact);
      const liveBa = orderedBas.length > 0 ? orderedBas[0].baName : undefined;
      const fallbackRawBa = agg?.rawBaFallback && agg.rawBaFallback !== '-' ? agg.rawBaFallback : '-';
      const resolvedBa = customBa || liveBa || fallbackRawBa;

      uniqueMap.set(sLower, {
        id: metaRef?.id || `master-ba-${m.no}`,
        storeName: m.storeName,
        baName: resolvedBa,
        salesName: m.salesName,
        trainerName: m.trainerName,
        coverArea: agg?.coverArea || metaRef?.coverArea || '-',
        region: agg?.region || metaRef?.region || '-',
        targetMonthly: metaRef?.targetMonthly ?? 45000000,
        ...(customBa ? { isBaCustom: true } : {}),
        ...(agg && agg.displayName.trim().toUpperCase() !== sExact ? { sourceStoreName: agg.displayName } : {}),
      });
      if (sAlnum) seenStoreAlnums.add(sAlnum);
    }
  } else if (isExternalLiveSource) {
    // MODE GOOGLE SHEET / CSV TERHUBUNG:
    // Semua Nama Toko & Nama BA ditarik langsung dari Google Sheet yang terhubung secara real-time.
    for (const agg of sheetAggMap.values()) {
      const sLower = agg.displayName.trim().toLowerCase();
      const sUpper = agg.displayName.trim().toUpperCase();
      const sAlnum = normalizeStoreAlnum(agg.displayName);

      if (deletedSet.has(sLower)) continue;
      if (renamedSourceAliases.has(sLower)) continue;
      if (isStoreExcludedFromIlhamsyah(agg.salesName, agg.displayName)) continue;

      const metaRef = metaLookupByExact.get(sUpper) || (sAlnum ? metaLookupByAlnum.get(sAlnum) : undefined);
      const orderedBas = pickOrderedBas(agg);

      if (orderedBas.length === 0) {
        if (!includeStoresWithoutBa) continue;
        const fallbackBa = agg.rawBaFallback && agg.rawBaFallback !== '-' ? agg.rawBaFallback : '-';
        const dedupKey = allowMultiBaPerStore ? `${sLower}::__NO_BA__` : sLower;
        if (!uniqueMap.has(dedupKey)) {
          uniqueMap.set(dedupKey, {
            id: metaRef?.id || `gs-store-${sLower.replace(/\s+/g, '-')}`,
            storeName: agg.displayName,
            baName: fallbackBa,
            salesName: agg.salesName || metaRef?.salesName || 'SALES UMUM',
            trainerName: metaRef?.trainerName || agg.trainerName || 'ARA',
            coverArea: agg.coverArea || metaRef?.coverArea || 'AREA BARU',
            region: agg.region || metaRef?.region || 'PEKAN BARU',
            targetMonthly: metaRef?.targetMonthly || 45000000,
          });
          if (sAlnum) seenStoreAlnums.add(sAlnum);
        }
        continue;
      }

      const basToEmit = allowMultiBaPerStore ? orderedBas : [orderedBas[0]];
      for (const bInfo of basToEmit) {
        const baNorm = normalizeEntityKey(bInfo.baName);
        const dedupKey = allowMultiBaPerStore ? `${sLower}::${baNorm}` : sLower;
        if (uniqueMap.has(dedupKey)) continue;
        uniqueMap.set(dedupKey, {
          id:
            !allowMultiBaPerStore && metaRef?.id
              ? metaRef.id
              : `gs-store-${sLower.replace(/\s+/g, '-')}-${baNorm.replace(/\s+/g, '-').toLowerCase()}`,
          storeName: agg.displayName,
          baName: bInfo.baName,
          salesName: agg.salesName || metaRef?.salesName || 'SALES UMUM',
          trainerName: metaRef?.trainerName || agg.trainerName || 'ARA',
          coverArea: agg.coverArea || metaRef?.coverArea || 'AREA BARU',
          region: agg.region || metaRef?.region || 'PEKAN BARU',
          targetMonthly: metaRef?.targetMonthly || 45000000,
        });
        if (sAlnum) seenStoreAlnums.add(sAlnum);
      }
    }

    // Pertahankan hanya toko manual yang eksplisit ditambah user ('ws-custom-') jika belum ada di Sheet
    for (const s of storedStores) {
      if (!s.id || !s.id.startsWith('ws-custom-')) continue;
      if (!s.storeName) continue;
      const sLower = s.storeName.trim().toLowerCase();
      const sAlnum = normalizeStoreAlnum(s.storeName);
      if (deletedSet.has(sLower)) continue;
      if (isStoreExcludedFromIlhamsyah(s.salesName, s.storeName)) continue;
      if (seenStoreAlnums.has(sAlnum) || uniqueMap.has(sLower)) continue;

      const baNorm = normalizeEntityKey(s.baName || '');
      const dedupKey = allowMultiBaPerStore ? `${sLower}::${baNorm}` : sLower;
      if (!uniqueMap.has(dedupKey)) {
        uniqueMap.set(dedupKey, { ...s });
      }
    }
  } else {
    // MODE SIMULASI (SAMPLE): gunakan baseStores + overlay nama toko & BA valid dari records
    const baseStores = storedStores.length > 0 ? storedStores : DEFAULT_WEEKLY_STORES;
    const filteredBase = baseStores.filter(
      (s) =>
        s.storeName &&
        !deletedSet.has(s.storeName.trim().toLowerCase()) &&
        !isStoreExcludedFromIlhamsyah(s.salesName, s.storeName)
    );

    for (const s of filteredBase) {
      const sUpper = s.storeName.trim().replace(/\s+/g, ' ').toUpperCase();
      const sAlnum = normalizeStoreAlnum(s.storeName);
      const agg = sheetAggMap.get(sUpper) || (sAlnum ? sheetAggByAlnum.get(sAlnum) : undefined);
      const orderedBas = agg ? pickOrderedBas(agg) : [];
      const liveBa = !s.isBaCustom && orderedBas.length > 0 ? orderedBas[0].baName : undefined;
      const resolvedStoreName = agg?.displayName || s.storeName;
      const resolvedItem: WeeklyStoreConfig = {
        ...s,
        storeName: resolvedStoreName,
        baName: liveBa || s.baName,
        salesName: agg?.salesName || s.salesName,
        coverArea: agg?.coverArea || s.coverArea,
        region: agg?.region || s.region,
      };
      const sLower = resolvedStoreName.trim().toLowerCase();
      const baNorm = normalizeEntityKey(resolvedItem.baName);
      const dedupKey = allowMultiBaPerStore ? `${sLower}::${baNorm}` : sLower;
      if (!uniqueMap.has(dedupKey)) {
        uniqueMap.set(dedupKey, resolvedItem);
        if (sAlnum) seenStoreAlnums.add(sAlnum);
      }
    }

    for (const agg of sheetAggMap.values()) {
      const sLower = agg.displayName.trim().toLowerCase();
      const sAlnum = normalizeStoreAlnum(agg.displayName);
      if (deletedSet.has(sLower) || renamedSourceAliases.has(sLower)) continue;
      if (seenStoreAlnums.has(sAlnum)) continue;

      const orderedBas = pickOrderedBas(agg);
      if (orderedBas.length === 0 && !includeStoresWithoutBa) continue;
      const basToEmit =
        orderedBas.length > 0
          ? allowMultiBaPerStore
            ? orderedBas
            : [orderedBas[0]]
          : [{ baName: agg.rawBaFallback || '-', latestTs: 0, latestSeq: 0, isSellOut: true, inSelectedPeriod: true }];

      for (const bInfo of basToEmit) {
        const baNorm = normalizeEntityKey(bInfo.baName);
        const dedupKey = allowMultiBaPerStore ? `${sLower}::${baNorm}` : sLower;
        if (uniqueMap.has(dedupKey)) continue;
        uniqueMap.set(dedupKey, {
          id: `gs-store-${sLower.replace(/\s+/g, '-')}-${baNorm.replace(/\s+/g, '-').toLowerCase()}`,
          storeName: agg.displayName,
          baName: bInfo.baName,
          salesName: agg.salesName || 'SALES UMUM',
          trainerName: agg.trainerName || 'ARA',
          coverArea: agg.coverArea || 'AREA BARU',
          region: agg.region || 'PEKAN BARU',
          targetMonthly: 45000000,
        });
      }
    }
  }

  const result = Array.from(uniqueMap.values());
  weeklyBaStoresCache.unshift({
    records: sellOutRecords,
    fallbackRecords,
    allowMultiBaPerStore,
    googleSheetOnly: isExternalLiveSource,
    masterAdaBaOnly,
    includeStoresWithoutBa,
    targetYear,
    targetMonthIdx,
    dataSourceType,
    rawStores,
    rawDeleted,
    result,
  });
  if (weeklyBaStoresCache.length > 6) weeklyBaStoresCache.pop();
  return result;
}

