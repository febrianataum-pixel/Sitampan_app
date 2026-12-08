
export interface Product {
  id: string;
  kodeBarang: string;
  namaBarang: string;
  satuan: string;
  harga: number;
  kategori: string;
}

export interface InboundEntry {
  id: string;
  productId: string;
  jumlah: number;
  bulan: string;
  tahun: number;
  tanggal: string;
}

export interface OutboundItem {
  id: string;
  productId: string;
  jumlah: number;
}

export interface DisasterImpactRow {
  id: string;
  wilayah: string;
  namaKorban: string;
  jumlahWargaTerdampak: number;
  jumlahRumahTerdampak: number;
  korbanLuka: number;
  korbanMD: number;
}

export interface DisasterReport {
  id: string;
  jenisBencana: string;
  kategoriBencana?: string;
  tanggalKejadian: string;
  jamKejadian?: string;
  waktuKejadian: string;
  kecamatan: string;
  desa: string;
  sumberLaporan: string;
  catatanKejadian: string;
  kronologiKejadian: string;
  dampakBencana: DisasterImpactRow[];
  upaya1?: string;
  upaya2?: string;
  upaya3?: string;
  outboundIds: string[];
  dokumentasi?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface OutboundTransaction {
  id: string;
  penerima: string;
  tanggal: string;
  alamat: string;
  jenisBencana?: string;
  subJenisBencana?: string;
  keteranganBencana?: string;
  disasterReportId?: string;
  items: OutboundItem[];
  images?: string[];
}

export interface AppSettings {
  appName: string;
  appSubtitle: string;
  logo: string;
  appLogo?: string; // Logo khusus Splash Screen & Icon PWA
  themeColor: string;
  bgType: 'color' | 'gradient' | 'image';
  bgColor: string;
  adminName: string;
  warehouseName: string;
  baTemplate?: string;
  sppbTemplate?: string;
  laporanBencanaTemplate?: string;
  theme?: 'light' | 'dark';
  // Kepala Bidang Sosial
  kabidNama?: string;
  kabidNip?: string;
  kabidJabatan?: string;
  kabidInstansi?: string;
  // Kepala Dinas Sosial (Laporan Kebencanaan Kementerian)
  kadisNama?: string;
  kadisPangkat?: string;
  kadisNip?: string;
  kadisJabatan?: string;
  // Petugas Logistik
  petugasNama?: string;
  petugasNip?: string;
  petugasJabatan?: string;
  petugasInstansi?: string;
  petugasNoSk?: string;
  petugasTanggalSk?: string;
  petugasTentangSk?: string;
  petugasNamaSk?: string;
  // Firebase Sync Config
  fbApiKey?: string;
  fbProjectId?: string;
  fbAppId?: string;
  fbStorageBucket?: string;
  syncEnabled?: boolean;
  // Google Drive Config
  googleClientId?: string;
  googleClientSecret?: string;
  googleRedirectUri?: string;
  googleFolderId?: string;
}

export interface ArchiveDocument {
  id: string;
  title: string;
  category: string;
  date: string;
  fileUrl: string; // Base64 or URL
  fileName: string;
  description?: string;
}

export const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export const formatIndoDate = (dateStr: string) => {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  
  const day = date.getDate();
  const month = MONTHS[date.getMonth()];
  const year = date.getFullYear();
  
  return `${day} ${month} ${year}`;
};
