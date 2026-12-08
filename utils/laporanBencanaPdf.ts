import html2canvas from 'html2canvas';
import { PDFDocument } from 'pdf-lib';
import { AppSettings, DisasterReport, OutboundTransaction, Product, formatIndoDate } from '../types';

export const DEFAULT_UPAYA_1 = 'Dinas Sosial PPPA Kab. Blora melakukan koordinasi guna penyaluran Logistik Kebencanaan.';
export const DEFAULT_UPAYA_2 = 'Dinas Sosial PPPA Kab. Blora menyiapkan Logistik Kebencanaan sesuai dengan asesmen lapangan';

export const buildDefaultUpaya3 = (desa?: string, kecamatan?: string, namaKorban?: string) => {
  const desaStr = desa?.trim() || '-';
  const kecStr = kecamatan?.trim() || '-';
  const korbanStr = namaKorban?.trim() || '-';
  return `Dinas Sosial PPPA Kab. Blora Bersama Pihak Desa ${desaStr}, Kecamatan ${kecStr}, Pilar Sosial, serta OPD terkait meninjau lokasi, pemberian stimulus penyemangatan, serta melakukan penyaluran bantuan logistik kepada ${korbanStr} secara langsung`;
};

export const formatWaktuKejadianIndo = (tanggal?: string, jam?: string): string => {
  if (!tanggal) return '-';
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const dateObj = new Date(tanggal);
  if (isNaN(dateObj.getTime())) return jam ? `${tanggal} (${jam})` : tanggal;
  const dayName = days[dateObj.getDay()];
  const formattedDate = formatIndoDate(tanggal);
  const jamTrim = (jam || '').trim();
  if (jamTrim) {
    const hasWib = /wib|wita|wit|pukul/i.test(jamTrim);
    return `${dayName}, ${formattedDate}${hasWib ? `, ${jamTrim}` : `, Pukul ${jamTrim} WIB`}`;
  }
  return `${dayName}, ${formattedDate}`;
};

export const extractKecamatanFromAddress = (address?: string): string => {
  if (!address) return '';
  const match = address.match(/(?:Kec\.?|Kecamatan)\s*([A-Za-z\s]+?)(?:,|$|\.)/i);
  if (match && match[1]) return match[1].trim();
  const known = [
    'Todanan', 'Japah', 'Tunjungan', 'Blora', 'Bogorejo',
    'Jepon', 'Jiken', 'Sambong', 'Cepu', 'Kedungtuban',
    'Kradenan', 'Randublatung', 'Jati', 'Kunduran', 'Ngawen', 'Banjarejo'
  ];
  const lower = address.toLowerCase();
  return known.find(k => lower.includes(k.toLowerCase())) || '';
};

export const extractDesaFromAddress = (address?: string): string => {
  if (!address) return '';
  const match = address.match(/(?:Ds\.?|Desa|Kel\.?|Kelurahan)\s*([A-Za-z0-9\s]+?)(?:,|$|\.)/i);
  if (match && match[1]) return match[1].trim();
  return '';
};

export const buildFallbackReportFromTx = (
  tx: OutboundTransaction
): DisasterReport => {
  const jenis =
    tx.subJenisBencana === 'lainnya (sebutkan)'
      ? (tx.keteranganBencana || tx.jenisBencana || '-')
      : (tx.subJenisBencana || tx.jenisBencana || '-');
  const kec = extractKecamatanFromAddress(tx.alamat);
  const desa = extractDesaFromAddress(tx.alamat) || tx.alamat || '-';

  return {
    id: `fallback_${tx.id}`,
    jenisBencana: jenis,
    kategoriBencana: tx.jenisBencana || '',
    tanggalKejadian: tx.tanggal,
    jamKejadian: '',
    waktuKejadian: formatWaktuKejadianIndo(tx.tanggal),
    kecamatan: kec || '-',
    desa: desa,
    sumberLaporan: '-',
    catatanKejadian: '-',
    kronologiKejadian: '-',
    dampakBencana: [
      {
        id: 'row-1',
        wilayah: tx.alamat || '-',
        namaKorban: tx.penerima || '-',
        jumlahWargaTerdampak: 0,
        jumlahRumahTerdampak: 0,
        korbanLuka: 0,
        korbanMD: 0,
      },
    ],
    upaya1: DEFAULT_UPAYA_1,
    upaya2: DEFAULT_UPAYA_2,
    upaya3: buildDefaultUpaya3(desa, kec || '-', tx.penerima),
    outboundIds: [tx.id],
  };
};

export const getDefaultLaporanBencanaTemplate = (): string => `
<div style="font-family: Arial, Helvetica, sans-serif; color: #000000; font-size: 11.5px; line-height: 1.45;">
  <div style="display:flex; align-items:center; border-bottom:3px solid #000000; padding-bottom:10px; margin-bottom:14px; width:100%;">
    <div style="width:16%; text-align:left;">[logo_app]</div>
    <div style="width:84%; text-align:center; padding-right:10%;">
      <div style="font-size:13.5px; font-weight:normal; text-transform:uppercase; letter-spacing:0.3px; color:#000;">PEMERINTAH KABUPATEN BLORA</div>
      <div style="font-size:15px; font-weight:bold; text-transform:uppercase; line-height:1.25; color:#000; margin-top:2px;">DINAS SOSIAL PEMBERDAYAAN PEREMPUAN</div>
      <div style="font-size:15px; font-weight:bold; text-transform:uppercase; line-height:1.25; color:#000;">DAN PERLINDUNGAN ANAK</div>
      <div style="font-size:10px; font-weight:normal; color:#000; margin-top:3px;">Jl. Pemuda No.16 A Blora 58215, No. Tlp: (0296) 5298541</div>
      <div style="font-size:10px; font-weight:normal; color:#000;">Website : dinsos.blorakab.go.id / E-mail : dinsosp3a.bla.com</div>
    </div>
  </div>

  <div style="text-align:center; margin-bottom:14px;">
    <div style="font-size:13px; font-weight:bold; text-transform:uppercase; letter-spacing:0.4px; color:#000;">LAPORAN KEBENCANAAN</div>
  </div>

  <table style="width:100%; border-collapse:collapse; border:1px solid #000000; font-size:11.5px; font-family: Arial, Helvetica, sans-serif;">
    <tr>
      <td colspan="2" style="border:1px solid #000000; padding:6px 8px; font-weight:bold;">1. Detail Bencana</td>
    </tr>
    <tr>
      <td style="border:1px solid #000000; padding:6px 8px; width:27%; vertical-align:top;">a. Jenis Bencana</td>
      <td style="border:1px solid #000000; padding:6px 8px; vertical-align:top;">[jenis_bencana]</td>
    </tr>
    <tr>
      <td style="border:1px solid #000000; padding:6px 8px; vertical-align:top;">b. Waktu</td>
      <td style="border:1px solid #000000; padding:6px 8px; vertical-align:top;">[waktu_kejadian_bencana]</td>
    </tr>
    <tr>
      <td style="border:1px solid #000000; padding:6px 8px; vertical-align:top;">c. Lokasi</td>
      <td style="border:1px solid #000000; padding:6px 8px; vertical-align:top;">
        <table style="border-collapse:collapse; width:100%; font-size:11.5px; font-family: Arial, Helvetica, sans-serif;">
          <tr>
            <td style="width:92px; padding:1px 0; vertical-align:top;">Kecamatan</td>
            <td style="width:14px; padding:1px 0; vertical-align:top;">:</td>
            <td style="padding:1px 0; vertical-align:top;">[kecamatan]</td>
          </tr>
          <tr>
            <td style="padding:1px 0; vertical-align:top;">Desa</td>
            <td style="padding:1px 0; vertical-align:top;">:</td>
            <td style="padding:1px 0; vertical-align:top;">[desa]</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="border:1px solid #000000; padding:6px 8px; vertical-align:top;">d. Sumber</td>
      <td style="border:1px solid #000000; padding:6px 8px; vertical-align:top;">[sumber_laporan_bencana]</td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #000000; padding:6px 8px; font-weight:bold;">2. Catatan Kejadian</td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #000000; padding:8px; min-height:48px; white-space:pre-wrap; vertical-align:top;">[deskripsi_catatan_kejadian]</td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #000000; padding:6px 8px; font-weight:bold;">3. Kronologi Kejadian</td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #000000; padding:8px; min-height:54px; white-space:pre-wrap; vertical-align:top;">[kronologi_kejadian]</td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #000000; padding:6px 8px; font-weight:bold;">4. Dampak Bencana</td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #000000; padding:0;">
        [tabel_dampak_bencana]
      </td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #000000; padding:6px 8px; font-weight:bold;">5. Upaya yang Telah Dilakukan</td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #000000; padding:8px 10px 6px 10px;">
        <table style="width:100%; border-collapse:collapse; font-size:11.5px; font-family: Arial, Helvetica, sans-serif; line-height:1.5;">
          <tr>
            <td style="width:20px; vertical-align:top; padding:0 4px 4px 0;">1.</td>
            <td style="vertical-align:top; padding:0 0 4px 0;">[upaya_1]</td>
          </tr>
          <tr>
            <td style="width:20px; vertical-align:top; padding:0 4px 0 0;">2.</td>
            <td style="vertical-align:top; padding:0;">[upaya_2]</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>
<!--PAGE_BREAK-->
<div style="font-family: Arial, Helvetica, sans-serif; color: #000000; font-size: 11.5px; line-height: 1.45;">
  <table style="width:100%; border-collapse:collapse; border:1px solid #000000; font-size:11.5px; font-family: Arial, Helvetica, sans-serif;">
    <tr>
      <td style="border:1px solid #000000; padding:8px 10px;">
        <table style="width:100%; border-collapse:collapse; font-size:11.5px; font-family: Arial, Helvetica, sans-serif; line-height:1.5;">
          <tr>
            <td style="width:20px; vertical-align:top; padding:0 4px 0 0;">3.</td>
            <td style="vertical-align:top; padding:0;">[upaya_3]</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="border:1px solid #000000; padding:6px 8px; font-weight:bold;">6. Bantuan yang disalurkan</td>
    </tr>
    <tr>
      <td style="border:1px solid #000000; padding:8px;">
        [tabel_bantuan]
      </td>
    </tr>
    <tr>
      <td style="border:1px solid #000000; padding:6px 8px; font-weight:bold;">7. Dokumentasi</td>
    </tr>
    <tr>
      <td style="border:1px solid #000000; padding:8px;">
        [dokumentasi_bencana]
      </td>
    </tr>
  </table>

  <div style="margin-top:24px; width:100%; display:flex; justify-content:flex-end;">
    <div style="width:270px; text-align:left; font-size:11.5px; line-height:1.45; color:#000000;">
      <div>Kepala Dinas Sosial,</div>
      <div>Pemberdayaan Perempuan dan</div>
      <div>Perlindungan Anak</div>
      <div>Kabupaten Blora</div>
      <div style="height:60px;"></div>
      <div style="font-weight:normal;">[nama_kadis]</div>
      <div>[pangkat_kadis]</div>
      <div>NIP. [nip_kadis]</div>
    </div>
  </div>
</div>
`.trim();

const escapeHtml = (val: string | number | undefined | null): string => {
  if (val === undefined || val === null) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

export interface AggregatedAidItem {
  productId: string;
  namaBarang: string;
  jumlah: number;
  satuan: string;
  harga: number;
  total: number;
}

export const aggregateAidItems = (
  outboundTxs: OutboundTransaction[],
  products: Product[]
): { items: AggregatedAidItem[]; grandTotal: number } => {
  const map = new Map<string, AggregatedAidItem>();
  for (const tx of outboundTxs) {
    for (const item of tx.items || []) {
      const p = products.find(prod => prod.id === item.productId);
      const qty = Number(item.jumlah) || 0;
      const harga = p?.harga || 0;
      const existing = map.get(item.productId);
      if (existing) {
        existing.jumlah += qty;
        existing.total = existing.jumlah * existing.harga;
      } else {
        map.set(item.productId, {
          productId: item.productId,
          namaBarang: p?.namaBarang || '-',
          jumlah: qty,
          satuan: p?.satuan || '-',
          harga,
          total: qty * harga,
        });
      }
    }
  }
  const items = Array.from(map.values());
  const grandTotal = items.reduce((sum, it) => sum + it.total, 0);
  return { items, grandTotal };
};

export interface CollectedDocPhoto {
  src: string;
  caption: string;
}

export const collectReportDocumentationPhotos = (
  report: DisasterReport,
  linkedOutbounds: OutboundTransaction[]
): CollectedDocPhoto[] => {
  const photos: CollectedDocPhoto[] = [];
  const seenSrc = new Set<string>();

  for (const tx of linkedOutbounds) {
    for (const imgSrc of tx.images || []) {
      if (imgSrc && !seenSrc.has(imgSrc)) {
        seenSrc.add(imgSrc);
        photos.push({
          src: imgSrc,
          caption: `Penyaluran kepada ${tx.penerima || '-'} (${formatIndoDate(tx.tanggal)})`,
        });
      }
    }
  }

  for (const imgSrc of report.dokumentasi || []) {
    if (imgSrc && !seenSrc.has(imgSrc)) {
      seenSrc.add(imgSrc);
      photos.push({
        src: imgSrc,
        caption: `Dokumentasi Kejadian / Penyaluran`,
      });
    }
  }

  return photos;
};

export const renderLaporanBencanaPages = (
  report: DisasterReport,
  linkedOutbounds: OutboundTransaction[],
  products: Product[],
  settings: AppSettings,
  customTemplate?: string
): { page1Html: string; page2Html: string; combinedHtml: string } => {
  let rawTemplate = customTemplate || settings.laporanBencanaTemplate || getDefaultLaporanBencanaTemplate();

  // Ensure older saved templates still include explicit decimal numbering on <ol> and Section 7 Dokumentasi
  rawTemplate = rawTemplate.replace(/<ol([^>]*)style="([^"]*)"/gi, (_m, attrs, styleVal) => {
    if (/list-style/i.test(styleVal)) return `<ol${attrs}style="${styleVal}"`;
    return `<ol${attrs}style="list-style-type:decimal; ${styleVal}"`;
  });
  if (!/\[dokumentasi_bencana\]|\[foto_dokumentasi\]|7\.\s*Dokumentasi/i.test(rawTemplate)) {
    const docSectionRows = `
    <tr>
      <td style="border:1px solid #000000; padding:6px 8px; font-weight:bold;">7. Dokumentasi</td>
    </tr>
    <tr>
      <td style="border:1px solid #000000; padding:8px;">
        [dokumentasi_bencana]
      </td>
    </tr>`;
    const bantuanIdx = rawTemplate.search(/\[tabel_bantuan\]|\[tabel_barang\]|\[table barang\]/i);
    if (bantuanIdx !== -1) {
      const closingTableIdx = rawTemplate.indexOf('</table>', bantuanIdx);
      if (closingTableIdx !== -1) {
        rawTemplate =
          rawTemplate.slice(0, closingTableIdx) +
          docSectionRows +
          rawTemplate.slice(closingTableIdx);
      }
    }
  }

  const logoHtml = settings.logo
    ? `<img src="${settings.logo}" style="height:72px; width:auto; object-fit:contain;" ${settings.logo.startsWith('http') ? 'crossOrigin="anonymous"' : ''} />`
    : `<div style="width:58px; height:58px; background:#f8fafc; border:1px solid #cbd5e1; display:flex; align-items:center; justify-content:center; font-size:8px; color:#94a3b8;">LOGO</div>`;

  const dampakRows = report.dampakBencana && report.dampakBencana.length > 0
    ? report.dampakBencana
    : [];

  const dampakRowsHtml = dampakRows.length > 0
    ? dampakRows.map((row, idx) => `
      <tr>
        <td style="border:1px solid #000; border-left:none; padding:5px 6px; text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #000; padding:5px 6px;">${escapeHtml(row.wilayah || '-')}</td>
        <td style="border:1px solid #000; padding:5px 6px;">${escapeHtml(row.namaKorban || '-')}</td>
        <td style="border:1px solid #000; padding:5px 6px; text-align:center;">${Number(row.jumlahWargaTerdampak) || 0}</td>
        <td style="border:1px solid #000; padding:5px 6px; text-align:center;">${Number(row.jumlahRumahTerdampak) || 0}</td>
        <td style="border:1px solid #000; padding:5px 6px; text-align:center;">${Number(row.korbanLuka) || 0}</td>
        <td style="border:1px solid #000; border-right:none; padding:5px 6px; text-align:center;">${Number(row.korbanMD) || 0}</td>
      </tr>
    `).join('')
    : `
      <tr>
        <td style="border:1px solid #000; border-left:none; padding:8px; text-align:center;">-</td>
        <td style="border:1px solid #000; padding:8px;">-</td>
        <td style="border:1px solid #000; padding:8px;">-</td>
        <td style="border:1px solid #000; padding:8px; text-align:center;">0</td>
        <td style="border:1px solid #000; padding:8px; text-align:center;">0</td>
        <td style="border:1px solid #000; padding:8px; text-align:center;">0</td>
        <td style="border:1px solid #000; border-right:none; padding:8px; text-align:center;">0</td>
      </tr>
    `;

  const tabelDampakHtml = `
    <table style="width:100%; border-collapse:collapse; font-size:11px; font-family: Arial, Helvetica, sans-serif;">
      <thead>
        <tr style="font-weight:bold; text-align:center; background:#ffffff;">
          <th style="border-top:none; border-bottom:1px solid #000; border-left:none; border-right:1px solid #000; padding:6px 4px; width:34px;">No</th>
          <th style="border-top:none; border-bottom:1px solid #000; border-right:1px solid #000; padding:6px 6px; width:15%;">Wilayah</th>
          <th style="border-top:none; border-bottom:1px solid #000; border-right:1px solid #000; padding:6px 6px; width:19%;">Nama<br/>Korban</th>
          <th style="border-top:none; border-bottom:1px solid #000; border-right:1px solid #000; padding:6px 6px; width:17%;">Jumlah<br/>Warga<br/>Terdampak</th>
          <th style="border-top:none; border-bottom:1px solid #000; border-right:1px solid #000; padding:6px 6px; width:17%;">Jumlah<br/>Rumah<br/>Terdampak</th>
          <th style="border-top:none; border-bottom:1px solid #000; border-right:1px solid #000; padding:6px 6px; width:11%;">Korban<br/>Luka</th>
          <th style="border-top:none; border-bottom:1px solid #000; border-right:none; padding:6px 6px; width:11%;">Korban<br/>MD</th>
        </tr>
      </thead>
      <tbody>
        ${dampakRowsHtml}
      </tbody>
    </table>
  `;

  const { items: aidItems, grandTotal } = aggregateAidItems(linkedOutbounds, products);
  const aidRowsHtml = aidItems.length > 0
    ? aidItems.map((it, idx) => `
      <tr>
        <td style="border:1px solid #000; padding:5px 6px; text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #000; padding:5px 6px;">${escapeHtml(it.namaBarang)}</td>
        <td style="border:1px solid #000; padding:5px 6px; text-align:center;">${it.jumlah}</td>
        <td style="border:1px solid #000; padding:5px 6px; text-align:center;">${escapeHtml(it.satuan)}</td>
        <td style="border:1px solid #000; padding:5px 6px; text-align:right;">Rp ${it.harga.toLocaleString('id-ID')}</td>
        <td style="border:1px solid #000; padding:5px 6px; text-align:right;">Rp ${it.total.toLocaleString('id-ID')}</td>
      </tr>
    `).join('')
    : `
      <tr>
        <td colspan="6" style="border:1px solid #000; padding:8px; text-align:center; color:#64748b; font-style:italic;">Belum ada barang yang disalurkan (0 item)</td>
      </tr>
    `;

  const tabelBantuanHtml = `
    <table style="width:100%; border-collapse:collapse; font-size:11px; font-family: Arial, Helvetica, sans-serif;">
      <thead>
        <tr style="font-weight:bold; background:#ffffff;">
          <th style="border:1px solid #000; padding:6px; width:34px; text-align:center;">No</th>
          <th style="border:1px solid #000; padding:6px; text-align:left;">Nama Barang</th>
          <th style="border:1px solid #000; padding:6px; width:64px; text-align:center;">Jumlah</th>
          <th style="border:1px solid #000; padding:6px; width:76px; text-align:center;">Satuan</th>
          <th style="border:1px solid #000; padding:6px; width:105px; text-align:right;">Harga</th>
          <th style="border:1px solid #000; padding:6px; width:115px; text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${aidRowsHtml}
        <tr style="font-weight:bold;">
          <td colspan="4" style="border:1px solid #000; padding:6px;"></td>
          <td style="border:1px solid #000; padding:6px; text-align:right;">Grand Total</td>
          <td style="border:1px solid #000; padding:6px; text-align:right;">Rp ${grandTotal.toLocaleString('id-ID')}</td>
        </tr>
      </tbody>
    </table>
  `;

  // Section 7: Dokumentasi from uploaded photos (linked outbounds + direct report documentation)
  const docPhotos = collectReportDocumentationPhotos(report, linkedOutbounds);
  let dokumentasiHtml = '';
  if (docPhotos.length === 0) {
    dokumentasiHtml = `<div style="padding:12px; text-align:center; color:#64748b; font-style:italic; font-size:11px;">Belum ada foto dokumentasi yang diunggah</div>`;
  } else {
    const imgMaxHeight = docPhotos.length === 1 ? '220px' : docPhotos.length <= 4 ? '170px' : '140px';
    const rows: string[] = [];
    for (let i = 0; i < docPhotos.length; i += 2) {
      const left = docPhotos[i];
      const right = docPhotos[i + 1];
      const renderCell = (photo: CollectedDocPhoto | undefined, idxNum: number) => {
        if (!photo) return `<td style="width:50%; padding:4px;"></td>`;
        return `
          <td style="width:50%; padding:4px; vertical-align:top; text-align:center;">
            <div style="border:1px solid #cbd5e1; padding:6px; background:#ffffff; border-radius:4px;">
              <img src="${photo.src}" alt="Dokumentasi ${idxNum}" style="max-height:${imgMaxHeight}; width:auto; max-width:100%; object-fit:contain; display:block; margin:0 auto;" ${photo.src.startsWith('http') ? 'crossOrigin="anonymous"' : ''} />
              <div style="font-size:9.5px; color:#334155; margin-top:4px; line-height:1.3;">${escapeHtml(photo.caption)}</div>
            </div>
          </td>
        `;
      };
      rows.push(`<tr>${renderCell(left, i + 1)}${renderCell(right, i + 2)}</tr>`);
    }
    dokumentasiHtml = `
      <table style="width:100%; border-collapse:collapse; font-family: Arial, Helvetica, sans-serif;">
        <tbody>
          ${rows.join('')}
        </tbody>
      </table>
    `;
  }

  const namaKorbanList = dampakRows
    .map(r => r.namaKorban?.trim())
    .filter(Boolean);
  const namaKorbanJoined = namaKorbanList.length > 0
    ? namaKorbanList.join(', ')
    : (linkedOutbounds.map(o => o.penerima).filter(Boolean).join(', ') || '-');

  const upaya1 = report.upaya1?.trim() || DEFAULT_UPAYA_1;
  const upaya2 = report.upaya2?.trim() || DEFAULT_UPAYA_2;
  const upaya3 = report.upaya3?.trim() || buildDefaultUpaya3(report.desa, report.kecamatan, namaKorbanJoined);

  const kadisNama = settings.kadisNama?.trim() || 'Luluk Kusuma Agung Ariadi, AP';
  const kadisPangkat = settings.kadisPangkat?.trim() || 'Pembina Utama Muda';
  const kadisNip = settings.kadisNip?.trim() || '19760817 199511 1 003';
  const kadisJabatan = settings.kadisJabatan?.trim() || 'Kepala Dinas Sosial, Pemberdayaan Perempuan dan Perlindungan Anak Kabupaten Blora';

  const waktuDisplay = report.waktuKejadian?.trim() || formatWaktuKejadianIndo(report.tanggalKejadian, report.jamKejadian);

  let hydrated = rawTemplate
    .replace(/\[logo_app\]/g, logoHtml)
    .replace(/\[jenis_bencana\]/g, escapeHtml(report.jenisBencana || '-'))
    .replace(/\[waktu_kejadian_bencana\]/g, escapeHtml(waktuDisplay))
    .replace(/\[kecamatan\]/g, escapeHtml(report.kecamatan || '-'))
    .replace(/\[desa\]/g, escapeHtml(report.desa || '-'))
    .replace(/\[sumber_laporan_bencana\]/g, escapeHtml(report.sumberLaporan || '-'))
    .replace(/\[deskripsi_catatan_kejadian\]/g, escapeHtml(report.catatanKejadian || '-'))
    .replace(/\[kronologi_kejadian\]/g, escapeHtml(report.kronologiKejadian || '-'))
    .replace(/\[tabel_dampak_bencana\]/g, tabelDampakHtml)
    .replace(/\[nama_korban\]/g, escapeHtml(namaKorbanJoined))
    .replace(/\[upaya_1\]/g, escapeHtml(upaya1))
    .replace(/\[upaya_2\]/g, escapeHtml(upaya2))
    .replace(/\[upaya_3\]/g, escapeHtml(upaya3))
    .replace(/\[tabel_bantuan\]/g, tabelBantuanHtml)
    .replace(/\[table barang\]/g, tabelBantuanHtml)
    .replace(/\[tabel_barang\]/g, tabelBantuanHtml)
    .replace(/\[dokumentasi_bencana\]/g, dokumentasiHtml)
    .replace(/\[foto_dokumentasi\]/g, dokumentasiHtml)
    .replace(/\[nama_kadis\]/g, escapeHtml(kadisNama))
    .replace(/\[pangkat_kadis\]/g, escapeHtml(kadisPangkat))
    .replace(/\[nip_kadis\]/g, escapeHtml(kadisNip))
    .replace(/\[jabatan_kadis\]/g, escapeHtml(kadisJabatan));

  hydrated = hydrated.replace(/font-family:\s*[^;'"]+/gi, 'font-family: Arial, Helvetica, sans-serif');

  const parts = hydrated.split(/<!--PAGE_BREAK-->|\[page_break\]/i).filter(p => p.trim());
  const page1Html = parts[0] || hydrated;
  const page2Html = parts.slice(1).join('') || '';

  const combinedHtml = parts.length > 1
    ? `<div class="document-root" data-document-font="arial" style="font-family: Arial, Helvetica, sans-serif !important; color:#000000; width:100%;">
         ${parts.map((part, idx) =>
           idx === 0
             ? `<div>${part}</div>`
             : `<div style="page-break-before: always; margin-top: 32px; border-top: 2px dashed #e2e8f0; padding-top: 32px;" class="pdf-page-break-divider">${part}</div>`
         ).join('')}
       </div>`
    : `<div class="document-root" data-document-font="arial" style="font-family: Arial, Helvetica, sans-serif !important; color:#000000; width:100%;">${page1Html}</div>`;

  return { page1Html, page2Html, combinedHtml };
};

const dataUrlToBytes = (dataUrl: string): Uint8Array => {
  const base64 = dataUrl.split(',')[1] || dataUrl;
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

const waitForImages = async (element: HTMLElement) => {
  const imgElements = Array.from(element.querySelectorAll('img'));
  if (imgElements.length === 0) return;
  await Promise.all(
    imgElements.map(img => {
      if (img.complete && img.naturalHeight !== 0) return Promise.resolve();
      return new Promise(resolve => {
        img.onload = () => resolve(true);
        img.onerror = () => resolve(true);
        setTimeout(() => resolve(true), 3000);
      });
    })
  );
  await new Promise(r => setTimeout(r, 60));
};

const appendCanvasToPdfA4 = async (pdfDoc: PDFDocument, canvas: HTMLCanvasElement) => {
  const a4Width = 595.28;
  const a4Height = 841.89;
  const pageHeightPx = Math.floor((canvas.width * a4Height) / a4Width);

  if (canvas.height <= pageHeightPx * 1.03) {
    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const pdfImg = await pdfDoc.embedJpg(dataUrlToBytes(imgData));
    const page = pdfDoc.addPage([a4Width, a4Height]);
    const renderHeight = Math.min(a4Height, (canvas.height / canvas.width) * a4Width);
    page.drawImage(pdfImg, {
      x: 0,
      y: a4Height - renderHeight,
      width: a4Width,
      height: renderHeight,
    });
    return;
  }

  let offsetY = 0;
  while (offsetY < canvas.height) {
    const sliceHeight = Math.min(pageHeightPx, canvas.height - offsetY);
    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sliceHeight;
    const ctx = sliceCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        offsetY,
        canvas.width,
        sliceHeight,
        0,
        0,
        canvas.width,
        sliceHeight
      );
    }
    const imgData = sliceCanvas.toDataURL('image/jpeg', 0.95);
    const pdfImg = await pdfDoc.embedJpg(dataUrlToBytes(imgData));
    const page = pdfDoc.addPage([a4Width, a4Height]);
    const renderHeight = (sliceHeight / canvas.width) * a4Width;
    page.drawImage(pdfImg, {
      x: 0,
      y: a4Height - renderHeight,
      width: a4Width,
      height: renderHeight,
    });
    offsetY += sliceHeight;
  }
};

export const generateLaporanBencanaPdfBlob = async (
  report: DisasterReport,
  linkedOutbounds: OutboundTransaction[],
  products: Product[],
  settings: AppSettings,
  customTemplate?: string
): Promise<Blob> => {
  const { page1Html, page2Html } = renderLaporanBencanaPages(
    report,
    linkedOutbounds,
    products,
    settings,
    customTemplate
  );

  const container = document.createElement('div');
  container.className = 'document-root';
  container.setAttribute('data-document-font', 'arial');
  container.style.position = 'fixed';
  container.style.top = '0';
  container.style.left = '0';
  container.style.width = '794px';
  container.style.backgroundColor = '#ffffff';
  container.style.zIndex = '99999';
  container.style.pointerEvents = 'none';
  container.style.boxSizing = 'border-box';
  container.style.fontFamily = 'Arial, Helvetica, sans-serif';
  document.body.appendChild(container);

  try {
    const pdfDoc = await PDFDocument.create();

    const renderPageBlock = async (htmlContent: string) => {
      container.innerHTML = `
        <div class="document-root" data-document-font="arial" style="width:794px; min-height:1123px; background:#ffffff; padding:45px 52px; box-sizing:border-box; font-family: Arial, Helvetica, sans-serif !important; color:#000000;">
          ${htmlContent}
        </div>
      `;
      await waitForImages(container);
      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        scrollX: 0,
        scrollY: 0,
        windowWidth: 794,
      });
      await appendCanvasToPdfA4(pdfDoc, canvas);
    };

    await renderPageBlock(page1Html);
    if (page2Html.trim()) {
      await renderPageBlock(page2Html);
    }

    const pdfBytes = await pdfDoc.save();
    return new Blob([pdfBytes], { type: 'application/pdf' });
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
};
