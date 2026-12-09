
import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInventory } from '../App';
import html2canvas from 'html2canvas';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { 
  Eye, 
  ArrowLeft, 
  Settings, 
  Save, 
  X, 
  Bold, 
  Italic, 
  Underline, 
  Type, 
  Printer,
  Image as ImageIcon,
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignJustify,
  Palette,
  Upload,
  Download,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  Loader2,
  Archive,
  FolderArchive,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
import { OutboundTransaction, MONTHS, formatIndoDate } from '../types';
import {
  buildFallbackReportFromTx,
  getDefaultLaporanBencanaTemplate,
  renderLaporanBencanaPages,
  generateLaporanBencanaPdfBlob
} from '../utils/laporanBencanaPdf';

const terbilang = (num: number): string => {
  const words = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];
  let res = "";
  if (num < 12) {
    res = words[num];
  } else if (num < 20) {
    res = words[num - 10] + " Belas";
  } else if (num < 100) {
    const main = words[Math.floor(num / 10)] + " Puluh";
    const rest = words[num % 10];
    res = rest ? main + " " + rest : main;
  } else if (num < 2000) {
    res = "Seribu " + terbilang(num - 1000);
  } else if (num < 10000) {
    const main = words[Math.floor(num / 1000)] + " Ribu";
    const rest = terbilang(num % 1000);
    res = rest ? main + " " + rest : main;
  }
  return res.trim();
};

const formatHariTanggalTahunIndo = (dateStr: string): string => {
  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const months = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const dateObj = new Date(dateStr);
  if (isNaN(dateObj.getTime())) return dateStr;
  
  const dayName = days[dateObj.getDay()];
  const dateNum = dateObj.getDate();
  const monthName = months[dateObj.getMonth() + 1];
  const yearNum = dateObj.getFullYear();
  
  return `Hari ${dayName}, Tanggal ${terbilang(dateNum)} Bulan ${monthName} Tahun ${terbilang(yearNum)}`;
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
  await Promise.all(imgElements.map(img => {
    if (img.complete && img.naturalHeight !== 0) return Promise.resolve();
    return new Promise(resolve => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(true);
      setTimeout(() => resolve(true), 3000);
    });
  }));
  await new Promise(r => setTimeout(r, 60));
};

type SortKey = 'tanggal' | 'penerima' | 'alamat';

const CetakBeritaAcara: React.FC = () => {
  const navigate = useNavigate();
  const { products, outbound, disasterReports, settings, setSettings, selectedYear } = useInventory();
  const [selectedTx, setSelectedTx] = useState<OutboundTransaction | null>(null);
  const [docType, setDocType] = useState<'BA' | 'LAPORAN'>('BA');
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloadingDoc, setIsDownloadingDoc] = useState(false);
  const [downloadingTxId, setDownloadingTxId] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<{
    title: string;
    label: string;
    current: number;
    total: number;
  } | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const [filterMonth, setFilterMonth] = useState<string>('All');

  useEffect(() => {
    setSelectedTx(null);
  }, [selectedYear]);

  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({
    key: 'tanggal',
    direction: 'desc'
  });

  const defaultBA = `
    <div style="display:flex; align-items:center; border-bottom:3.5px double #000; padding-bottom:10px; margin-bottom:20px; width:100%; font-family: Arial, sans-serif;">
      <div style="width:15%; text-align:left;">[logo_app]</div>
      <div style="width:85%; text-align:center; padding-right:15%;">
        <div style="margin:0; font-size:14px; font-weight:bold; text-transform:uppercase; letter-spacing:0.5px; color:#000;">PEMERINTAH KABUPATEN BLORA</div>
        <div style="margin:2px 0 0 0; font-size:16px; font-weight:bold; text-transform:uppercase; line-height:1.2; color:#000;">DINAS SOSIAL PEMBERDAYAAN PEREMPUAN</div>
        <div style="margin:0 0 2px 0; font-size:16px; font-weight:bold; text-transform:uppercase; line-height:1.2; color:#000;">DAN PERLINDUNGAN ANAK</div>
        <div style="margin:3px 0; font-size:9px; font-weight:normal; color:#000;">Jl. Pemuda No.16 A Blora 58215, No. Tlp: (0296) 5298541</div>
        <div style="margin:0; font-size:9px; font-weight:normal; color:#000;">Website : dinsos.blorakab.go.id / E-mail : dinsosp3a.bla.com</div>
      </div>
    </div>
    
    <div style="text-align:center; margin-bottom:25px; font-family: Arial, sans-serif;">
      <h3 style="text-decoration:underline; font-size:15px; margin:0; font-weight:bold; text-transform:uppercase; letter-spacing:0.5px;">BERITA ACARA SERAH TERIMA</h3>
    </div>
    
    <p style="font-size:12px; line-height:1.6; margin-bottom:15px; font-family: Arial, sans-serif;">Pada hari ini <b>[hari_tanggal_tahun]</b>, yang bertandatangan di bawah ini masing-masing :</p>
    
    <table style="width:100%; font-size:12px; margin-bottom:12px; border-collapse:collapse; font-family: Arial, sans-serif;">
      <tr><td width="100" style="padding:2px 0; vertical-align:top;">Nama</td><td width="15" style="padding:2px 0; vertical-align:top;">:</td><td style="font-weight:bold; padding:2px 0; vertical-align:top;">[nama_kabid]</td></tr>
      <tr><td style="padding:2px 0; vertical-align:top;">NIP</td><td style="padding:2px 0; vertical-align:top;">:</td><td style="font-weight:bold; padding:2px 0; vertical-align:top;">[NIP_kabid]</td></tr>
      <tr><td style="padding:2px 0; vertical-align:top;">Jabatan</td><td style="padding:2px 0; vertical-align:top;">:</td><td style="padding:2px 0; vertical-align:top;">[Jabatan_kabid]</td></tr>
      <tr><td style="padding:2px 0; vertical-align:top;">Instansi</td><td style="padding:2px 0; vertical-align:top;">:</td><td style="padding:2px 0; vertical-align:top;">[Instansi_kabid]</td></tr>
    </table>
    <p style="font-size:12px; margin-bottom:20px; font-family: Arial, sans-serif;">Selanjutnya disebut sebagai <b><i>PIHAK KESATU</i></b>.</p>

    <p style="font-size:12px; margin-bottom:5px; font-family: Arial, sans-serif;">Yang menerima bantuan :</p>
    <table style="width:100%; font-size:12px; margin-bottom:12px; border-collapse:collapse; font-family: Arial, sans-serif;">
      <tr><td width="100" style="padding:2px 0; vertical-align:top;">Nama</td><td width="15" style="padding:2px 0; vertical-align:top;">:</td><td style="font-weight:bold; padding:2px 0; vertical-align:top;">[Nama_penerima]</td></tr>
      <tr><td style="padding:2px 0; vertical-align:top;">Alamat</td><td style="padding:2px 0; vertical-align:top;">:</td><td style="padding:2px 0; vertical-align:top;">[Alamat_penerima]</td></tr>
    </table>
    <p style="font-size:12px; margin-bottom:20px; font-family: Arial, sans-serif;">Selanjutnya disebut sebagai <b><i>PIHAK KEDUA</i></b>.</p>

    <p style="font-size:12px; line-height:1.6; margin-bottom:15px; font-family: Arial, sans-serif;">Dengan ini menerangkan bahwa <b>PIHAK KESATU</b> telah menyerahkan Barang Bantuan Logistik Kebencanaan kepada <b>PIHAK KEDUA</b> dan <b>PIHAK KEDUA</b> telah menerima barang tersebut dari <b>PIHAK KESATU</b> dalam keadaan baik dan lengkap berupa :</p>
    
    [table barang]
    
    <p style="font-size:12px; line-height:1.6; margin-top:20px; margin-bottom:30px; font-family: Arial, sans-serif;">Demikian Berita Acara Serah Terima ini dibuat, untuk dipergunakan sebagaimana mestinya.</p>
    
    <div style="margin-top:35px; font-family: Arial, sans-serif;">
      <table style="width:100%; border:none; font-size:12px; border-collapse:collapse;">
        <tr>
          <td align="left" width="50%" style="vertical-align:top; padding-bottom:40px; padding-left:60px; color:#000; text-align:left; white-space: nowrap;">
            <span style="visibility:hidden; display:inline-block; user-select:none;">Blora, [tanggal]</span><br>
            PIHAK KEDUA<br><br><br><br><br>
            <b>[Nama_penerima]</b>
          </td>
          <td align="left" width="50%" style="vertical-align:top; padding-bottom:40px; padding-left:90px; color:#000; text-align:left; white-space: nowrap;">
            Blora, [tanggal]<br>
            PIHAK KESATU<br><br><br><br><br>
            <b style="text-decoration:underline;">[nama_kabid]</b><br>
            NIP. [NIP_kabid]
          </td>
        </tr>
      </table>
    </div>
  `;

  const defaultLaporanBencana = getDefaultLaporanBencanaTemplate();

  const findLinkedReportForTx = (tx: OutboundTransaction) =>
    disasterReports.find(r => r.id === tx.disasterReportId || (r.outboundIds || []).includes(tx.id));

  const getLinkedOutboundsForReport = (tx: OutboundTransaction) => {
    const linkedReport = findLinkedReportForTx(tx);
    if (!linkedReport) return { report: buildFallbackReportFromTx(tx), linkedOutbounds: [tx], isLinked: false };
    const idSet = new Set(linkedReport.outboundIds || []);
    idSet.add(tx.id);
    const linkedOutbounds = outbound.filter(o => idSet.has(o.id) || o.disasterReportId === linkedReport.id);
    return {
      report: linkedReport,
      linkedOutbounds: linkedOutbounds.length > 0 ? linkedOutbounds : [tx],
      isLinked: true
    };
  };

  const [currentTemplate, setCurrentTemplate] = useState(
    docType === 'BA' ? (settings.baTemplate || defaultBA) : (settings.laporanBencanaTemplate || defaultLaporanBencana)
  );
  const [editingDocType, setEditingDocType] = useState<'BA' | 'LAPORAN'>('BA');

  const handleOpenEditor = (type: 'BA' | 'LAPORAN') => {
    setEditingDocType(type);
    setCurrentTemplate(type === 'BA' ? (settings.baTemplate || defaultBA) : (settings.laporanBencanaTemplate || defaultLaporanBencana));
    setIsEditorOpen(true);
  };

  const generateDocumentationSheetBlob = async (tx: OutboundTransaction): Promise<Blob | null> => {
    if (!tx.images || tx.images.length === 0) return null;

    const dateDays = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const dateObjRaw = new Date(tx.tanggal);
    const dayName = !isNaN(dateObjRaw.getTime()) ? dateDays[dateObjRaw.getDay()] : "";
    const formattedDateLabel = dayName ? `${dayName}, ${formatIndoDate(tx.tanggal)}` : formatIndoDate(tx.tanggal);

    const container = document.createElement('div');
    container.className = 'document-root';
    container.setAttribute('data-document-font', 'arial');
    container.style.position = 'fixed';
    container.style.left = '0';
    container.style.top = '0';
    container.style.width = '794px';
    container.style.minHeight = '1123px';
    container.style.backgroundColor = '#ffffff';
    container.style.padding = '50px 45px';
    container.style.boxSizing = 'border-box';
    container.style.fontFamily = "Arial, Helvetica, sans-serif";
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.alignItems = 'center';
    container.style.justifyContent = 'flex-start';
    container.style.color = '#000000';
    container.style.zIndex = '99999';
    container.style.pointerEvents = 'none';

    const imageCount = tx.images.length;
    let imgMaxHeight = '420px';
    if (imageCount === 1) {
      imgMaxHeight = '650px';
    } else if (imageCount === 2) {
      imgMaxHeight = '420px';
    } else if (imageCount >= 3) {
      imgMaxHeight = '300px';
    }

    container.innerHTML = `
      <div style="width: 100%; text-align: center; margin-bottom: 24px; font-family: Arial, Helvetica, sans-serif;">
        <h2 style="font-size: 24px; font-weight: 800; margin: 0 0 14px 0; text-transform: uppercase; color: #000000; letter-spacing: 1.5px; font-family: Arial, Helvetica, sans-serif;">
          DOKUMENTASI
        </h2>
        <p style="font-size: 15px; margin: 0 0 6px 0; color: #1e293b; line-height: 1.5; font-family: Arial, Helvetica, sans-serif;">
          Penyaluran Bantuan Sosial <strong style="color: #000000; font-weight: 700;">${tx.penerima}</strong>, di <strong style="color: #000000; font-weight: 700;">${tx.alamat || '-'}</strong>
        </p>
        <p style="font-size: 13.5px; margin: 0; color: #475569; font-family: Arial, Helvetica, sans-serif;">
          ${formattedDateLabel}
        </p>
      </div>
      <div style="display: flex; flex-direction: column; align-items: center; gap: 18px; width: 100%; box-sizing: border-box;">
        ${tx.images.map((imgSrc, idx) => `
          <div style="border: 1px solid #e2e8f0; padding: 10px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.06); border-radius: 12px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; width: 100%; max-width: 620px;">
            <img src="${imgSrc}" style="max-height: ${imgMaxHeight}; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; display: block;" ${imgSrc.startsWith('http') ? 'crossOrigin="anonymous"' : ''} alt="Dokumentasi ${idx + 1}" />
          </div>
        `).join('')}
      </div>
    `;

    document.body.appendChild(container);

    try {
      await waitForImages(container);

      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        scrollX: 0,
        scrollY: 0,
        windowWidth: 794
      });

      return await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
    } catch (err) {
      console.error("Gagal generateDocumentationSheetBlob:", err);
      return null;
    } finally {
      if (document.body.contains(container)) {
        document.body.removeChild(container);
      }
    }
  };

  const handleDownloadDocumentationJPG = async (tx: OutboundTransaction) => {
    if (!tx.images || tx.images.length === 0) {
      alert("Tidak ada foto dokumentasi untuk transaksi ini.");
      return;
    }

    try {
      setIsDownloadingDoc(true);
      setDownloadingTxId(tx.id);

      const sheetBlob = await generateDocumentationSheetBlob(tx);
      if (!sheetBlob) {
        throw new Error("Gagal membuat lembar dokumentasi JPG");
      }

      const sanitizedPenerima = tx.penerima.replace(/[/\\?%*:|"<>]/g, '_').trim();
      const sanitizedTanggal = (tx.tanggal || '').replace(/[/\\?%*:|"<>]/g, '-').trim();
      const filename = `Dokumentasi_BAST_${sanitizedPenerima}_${sanitizedTanggal}.jpg`;

      const downloadUrl = URL.createObjectURL(sheetBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("Gagal mengunduh lembar dokumentasi JPG:", err);
      alert("Gagal mengunduh lembar dokumentasi JPG. Silakan coba lagi.");
    } finally {
      setIsDownloadingDoc(false);
      setDownloadingTxId(null);
    }
  };

  const handleDownloadImages = handleDownloadDocumentationJPG;

  const handleSort = (key: SortKey) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={12} className="text-slate-300 dark:text-slate-600" />;
    return sortConfig.direction === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />;
  };

  const filteredOutbound = outbound.filter(tx => {
    // Filter Tahun
    if (selectedYear) {
      const stringYear = (tx.tanggal || '').slice(0, 4);
      const txDate = new Date(tx.tanggal);
      const txYear = stringYear.length === 4 && !isNaN(Number(stringYear))
        ? stringYear
        : (!isNaN(txDate.getTime()) ? txDate.getFullYear().toString() : '');
      if (txYear !== selectedYear) return false;
    }
    if (filterMonth !== 'All') {
      const parts = (tx.tanggal || '').split('-');
      let txMonthIndex = -1;
      if (parts.length >= 2 && !isNaN(Number(parts[1]))) {
        txMonthIndex = parseInt(parts[1], 10) - 1;
      } else {
        const txDate = new Date(tx.tanggal);
        if (!isNaN(txDate.getTime())) txMonthIndex = txDate.getMonth();
      }
      return txMonthIndex.toString() === filterMonth;
    }
    return true;
  });

  const sortedOutbound = [...filteredOutbound].sort((a, b) => {
    const key = sortConfig.key;
    const dir = sortConfig.direction === 'asc' ? 1 : -1;
    if (key === 'tanggal') return (new Date(a.tanggal).getTime() - new Date(b.tanggal).getTime()) * dir;
    const valA = (a[key] || '').toString().toLowerCase();
    const valB = (b[key] || '').toString().toLowerCase();
    if (valA < valB) return -1 * dir;
    if (valA > valB) return 1 * dir;
    return 0;
  });

  const renderLetterHtml = (tx: OutboundTransaction, overrideDocType?: 'BA' | 'LAPORAN') => {
    const activeDocType = overrideDocType || docType;
    if (activeDocType === 'LAPORAN') {
      const { report, linkedOutbounds } = getLinkedOutboundsForReport(tx);
      const customTpl = isEditorOpen && !overrideDocType ? currentTemplate : undefined;
      return renderLaporanBencanaPages(report, linkedOutbounds, products, settings, customTpl).combinedHtml;
    }

    let html = settings.baTemplate || defaultBA;
    
    // If we are in the editor, use the currentTemplate state
    if (isEditorOpen && !overrideDocType) {
      html = currentTemplate;
    }

    const dateObj = new Date(tx.tanggal);
    const datePanjang = formatIndoDate(tx.tanggal);
    const logoHtml = settings.logo 
      ? `<img src="${settings.logo}" style="height:75px; width:auto; object-fit:contain;" ${settings.logo.startsWith('http') ? 'crossOrigin="anonymous"' : ''} />`
      : `<div style="width:60px; height:60px; background:#f8fafc; border:1px solid #cbd5e1; display:flex; align-items:center; justify-content:center; font-size:8px; color:#94a3b8;">LOGO</div>`;
    let grandTotal = 0;
    const tableRows = (tx.items || []).map((item, idx) => {
      const p = products.find(prod => prod.id === item.productId);
      const total = item.jumlah * (p?.harga || 0);
      grandTotal += total;
      return `<tr style="font-size:11px; font-family: Arial, Helvetica, sans-serif;"><td style="border:1px solid #000; padding:6px; text-align:center;">${idx + 1}</td><td style="border:1px solid #000; padding:6px;">${p?.namaBarang || '-'}</td><td style="border:1px solid #000; padding:6px; text-align:center;">${item.jumlah}</td><td style="border:1px solid #000; padding:6px; text-align:center;">${p?.satuan || '-'}</td><td style="border:1px solid #000; padding:6px; text-align:right;">Rp ${(p?.harga || 0).toLocaleString('id-ID')}</td><td style="border:1px solid #000; padding:6px; text-align:right; font-weight:bold;">Rp ${total.toLocaleString('id-ID')}</td></tr>`;
    }).join('');
    const tableHtml = `<table style="width:100%; border-collapse:collapse; margin:10px 0; font-family: Arial, Helvetica, sans-serif;"><thead><tr style="background-color:#fff; font-size:10px; text-transform:uppercase; font-family: Arial, Helvetica, sans-serif;"><th style="border:1px solid #000; padding:8px; width:30px;">No</th><th style="border:1px solid #000; padding:8px; text-align:left;">Nama Barang</th><th style="border:1px solid #000; padding:8px; width:60px;">Jumlah</th><th style="border:1px solid #000; padding:8px; width:80px;">Satuan</th><th style="border:1px solid #000; padding:8px; text-align:right; width:100px;">Harga</th><th style="border:1px solid #000; padding:8px; text-align:right; width:120px;">Total</th></tr></thead><tbody>${tableRows}<tr style="font-weight:bold; font-size:11px; font-family: Arial, Helvetica, sans-serif;"><td colspan="5" style="border:1px solid #000; padding:8px; text-align:right;">Grand Total</td><td style="border:1px solid #000; padding:8px; text-align:right;">Rp ${grandTotal.toLocaleString('id-ID')}</td></tr></tbody></table>`;
    const kabidNama = settings.kabidNama || "NURKHOLIS, S.Kep, MM.";
    const kabidNip = settings.kabidNip || "19680328 198803 1 004";
    const kabidJabatan = settings.kabidJabatan || "Plt. Kepala Bidang Sosial Dinsos PPPA Kab. Blora";
    const kabidInstansi = settings.kabidInstansi || "Dinas Sosial Pemberdayaan Perempuan dan Perlindungan Anak Kabupaten Blora";

    const petugasNama = settings.petugasNama || "Budi Santoso, A.Md.";
    const petugasNip = settings.petugasNip || "19850102 201001 1 003";
    const petugasJabatan = settings.petugasJabatan || "Staf Seksi Logistik Kebencanaan";
    const petugasInstansi = settings.petugasInstansi || "Dinas Sosial Pemberdayaan Perempuan dan Perlindungan Anak Kabupaten Blora";
    const petugasNoSk = settings.petugasNoSk || "-";
    const petugasTanggalSk = settings.petugasTanggalSk ? formatIndoDate(settings.petugasTanggalSk) : "-";
    const petugasTentangSk = settings.petugasTentangSk || "-";
    const petugasNamaSk = settings.petugasNamaSk || "Keputusan Kepala Dinas Sosial Pemberdayaan Perempuan dan Perlindungan Anak Kabupaten Blora";

    const dateHariTanggalTahun = formatHariTanggalTahunIndo(tx.tanggal);

    html = html
      .replace(/\[logo_app\]/g, logoHtml)
      .replace(/\[nama_app\]/g, settings.appName || '')
      .replace(/\[subtitle_app\]/g, settings.appSubtitle || '')
      .replace(/\[nama_gudang\]/g, settings.warehouseName || '')
      .replace(/\[nama_admin\]/g, settings.adminName || '')
      .replace(/\[id_transaksi\]/g, tx.id.split('-')[0].toUpperCase())
      .replace(/\[tahun\]/g, dateObj.getFullYear().toString())
      .replace(/\[penerima\]/g, tx.penerima)
      .replace(/\[Nama_penerima\]/g, tx.penerima)
      .replace(/\[nama_penerima\]/g, tx.penerima)
      .replace(/\[alamat\]/g, tx.alamat || '-')
      .replace(/\[Alamat_penerima\]/g, tx.alamat || '-')
      .replace(/\[alamat_penerima\]/g, tx.alamat || '-')
      .replace(/\[tanggal_panjang\]/g, datePanjang)
      .replace(/\[tanggal\]/g, datePanjang)
      .replace(/\[hari_tanggal_tahun\]/g, dateHariTanggalTahun)
      .replace(/\[tabel_barang\]/g, tableHtml)
      .replace(/\[table_barang\]/g, tableHtml)
      .replace(/\[table barang\]/g, tableHtml)
      .replace(/\[nama_pihak_kesatu\]/g, kabidNama)
      .replace(/\[nama_kabid\]/g, kabidNama)
      .replace(/\[Nama_kabid\]/g, kabidNama)
      .replace(/\[Nama_Kabid\]/g, kabidNama)
      .replace(/\[nip_pihak_kesatu\]/g, kabidNip)
      .replace(/\[nip_kabid\]/g, kabidNip)
      .replace(/\[NIP_kabid\]/g, kabidNip)
      .replace(/\[jabatan_pihak_kesatu\]/g, kabidJabatan)
      .replace(/\[jabatan_kabid\]/g, kabidJabatan)
      .replace(/\[Jabatan_kabid\]/g, kabidJabatan)
      .replace(/\[instansi_pihak_kesatu\]/g, kabidInstansi)
      .replace(/\[instansi_kabid\]/g, kabidInstansi)
      .replace(/\[Instansi_kabid\]/g, kabidInstansi)
      .replace(/\[nama_petugas_logistik\]/g, petugasNama)
      .replace(/\[nip_petugas_logistik\]/g, petugasNip)
      .replace(/\[jabatan_petugas_logistik\]/g, petugasJabatan)
      .replace(/\[instansi_petugas_logistik\]/g, petugasInstansi)
      .replace(/\[nama_petugaslogistik\]/g, petugasNama)
      .replace(/\[Nama_petugaslogistik\]/g, petugasNama)
      .replace(/\[NIP_petugaslogistik\]/g, petugasNip)
      .replace(/\[NIP_ petugaslogistik\]/g, petugasNip)
      .replace(/\[Jabatan_petugaslogistik\]/g, petugasJabatan)
      .replace(/\[Jabatan_ petugaslogistik\]/g, petugasJabatan)
      .replace(/\[Instansi_petugaslogistik\]/g, petugasInstansi)
      .replace(/\[Instansi_ petugaslogistik\]/g, petugasInstansi)
      .replace(/\[No_SK dan Tanggal_SK\]/g, `${petugasNamaSk} Nomor ${petugasNoSk} Tanggal ${petugasTanggalSk} tentang ${petugasTentangSk}`)
      .replace(/\[no_sk_petugas\]/g, petugasNoSk)
      .replace(/\[tanggal_sk_petugas\]/g, petugasTanggalSk)
      .replace(/\[tentang_sk_petugas\]/g, petugasTentangSk)
      .replace(/\[nama_sk_petugas\]/g, petugasNamaSk)
      .replace(/padding-left:\s*106px/gi, "padding-left:60px; white-space:nowrap")
      .replace(/padding-left:\s*130px/gi, "padding-left:90px; white-space:nowrap");

    // Enforce Arial across all font declarations in the letter
    html = html.replace(/font-family:\s*[^;'"]+/gi, 'font-family: Arial, Helvetica, sans-serif');

    return `<div class="document-root" data-document-font="arial" style="font-family: Arial, Helvetica, sans-serif !important; color: #000000; width: 100%;">${html}</div>`;
  };

  const renderBA = (tx: OutboundTransaction, forPdf = false, overrideDocType?: 'BA' | 'LAPORAN') => {
    const letterHtml = renderLetterHtml(tx, overrideDocType);
    const hasImages = (overrideDocType || docType) === 'BA' && tx.images && tx.images.length > 0;

    if (hasImages) {
      const imageCount = tx.images?.length || 0;
      let imgHeightStyle = "max-height: 110mm;";
      if (imageCount >= 3) {
        imgHeightStyle = "max-height: 60mm;";
      } else if (imageCount === 2) {
        imgHeightStyle = "max-height: 80mm;";
      }

      const dateDays = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
      const dateObjRaw = new Date(tx.tanggal);
      const dayName = !isNaN(dateObjRaw.getTime()) ? dateDays[dateObjRaw.getDay()] : "";
      const formattedDateLabel = dayName ? `${dayName}, ${formatIndoDate(tx.tanggal)}` : formatIndoDate(tx.tanggal);

      const documentationHtml = `
        <div class="document-root" data-document-font="arial" style="page-break-before: always; margin-top: 50px; border-top: 2px dashed #e2e8f0; padding-top: 50px; text-align: center; font-family: Arial, Helvetica, sans-serif !important; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; box-sizing: border-box; width: 100%;">
          <h2 style="font-size: 20px; font-weight: bold; margin-bottom: 12px; text-transform: uppercase; color: #000; letter-spacing: 1px; text-align: center; width: 100%; font-family: Arial, Helvetica, sans-serif;">DOKUMENTASI</h2>
          <p style="font-size: 14px; margin-bottom: 6px; color: #333; line-height: 1.4; text-align: center; width: 100%; font-family: Arial, Helvetica, sans-serif;">
            Penyaluran Bantuan Sosial <strong>${tx.penerima}</strong>, di <strong>${tx.alamat || '-'}</strong>
          </p>
          <p style="font-size: 13px; margin-bottom: 30px; color: #555; text-align: center; width: 100%; font-family: Arial, Helvetica, sans-serif;">
            ${formattedDateLabel}
          </p>
          <div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 15px; width: 100%; max-width: 100%;">
            ${(tx.images || []).map(img => `
              <div style="border: 1px solid #ddd; padding: 10px; background: #fff; box-shadow: 0 4px 6px rgba(0,0,0,0.05); border-radius: 8px; box-sizing: border-box; display: inline-block;">
                <img src="${img}" style="${imgHeightStyle} max-width: 100%; object-fit: contain; border-radius: 4px;" ${img.startsWith('http') ? 'crossOrigin="anonymous"' : ''} />
              </div>
            `).join('')}
          </div>
        </div>
      `;
      return `<div>${letterHtml}</div>${documentationHtml}`;
    }
    return letterHtml;
  };

  const generateTransactionPdfBlob = async (tx: OutboundTransaction, overrideDocType?: 'BA' | 'LAPORAN'): Promise<Blob> => {
    const targetDocType = overrideDocType || docType;
    if (targetDocType === 'LAPORAN') {
      const { report, linkedOutbounds } = getLinkedOutboundsForReport(tx);
      return await generateLaporanBencanaPdfBlob(report, linkedOutbounds, products, settings);
    }
    const letterHtml = renderLetterHtml(tx, targetDocType);
    const hasImages = targetDocType === 'BA' && tx.images && tx.images.length > 0;

    const container = document.createElement('div');
    container.className = 'document-root';
    container.setAttribute('data-document-font', 'arial');
    container.style.position = 'fixed';
    container.style.top = '0';
    container.style.left = '0';
    container.style.width = '794px';
    container.style.minHeight = '1123px';
    container.style.backgroundColor = '#ffffff';
    container.style.zIndex = '99999';
    container.style.pointerEvents = 'none';
    container.style.boxSizing = 'border-box';
    container.style.opacity = '1';
    container.style.visibility = 'visible';
    container.style.fontFamily = 'Arial, Helvetica, sans-serif';

    document.body.appendChild(container);

    try {
      // 1. Render Page 1 (Surat)
      container.innerHTML = `
        <div class="document-root" data-document-font="arial" style="width: 794px; min-height: 1123px; background: #ffffff; padding: 45px 50px; box-sizing: border-box; font-family: Arial, Helvetica, sans-serif !important; color: #000000;">
          ${letterHtml}
        </div>
      `;

      await waitForImages(container);

      const canvas1 = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        scrollX: 0,
        scrollY: 0,
        windowWidth: 794
      });

      // 2. Render Page 2 (Foto Dokumentasi) if images exist
      let canvas2: HTMLCanvasElement | null = null;
      if (hasImages) {
        const dateDays = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
        const dateObjRaw = new Date(tx.tanggal);
        const dayName = !isNaN(dateObjRaw.getTime()) ? dateDays[dateObjRaw.getDay()] : "";
        const formattedDateLabel = dayName ? `${dayName}, ${formatIndoDate(tx.tanggal)}` : formatIndoDate(tx.tanggal);

        const imageCount = tx.images?.length || 0;
        let imgMaxHeight = '420px';
        if (imageCount === 1) {
          imgMaxHeight = '650px';
        } else if (imageCount === 2) {
          imgMaxHeight = '420px';
        } else if (imageCount >= 3) {
          imgMaxHeight = '300px';
        }

        container.innerHTML = `
          <div class="document-root" data-document-font="arial" style="width: 794px; min-height: 1123px; background: #ffffff; padding: 50px 45px; box-sizing: border-box; font-family: Arial, Helvetica, sans-serif !important; color: #000000; display: flex; flex-direction: column; align-items: center; justify-content: flex-start;">
            <div style="width: 100%; text-align: center; margin-bottom: 24px; font-family: Arial, Helvetica, sans-serif;">
              <h2 style="font-size: 24px; font-weight: 800; margin: 0 0 14px 0; text-transform: uppercase; color: #000000; letter-spacing: 1.5px; font-family: Arial, Helvetica, sans-serif;">
                DOKUMENTASI
              </h2>
              <p style="font-size: 15px; margin: 0 0 6px 0; color: #1e293b; line-height: 1.5; font-family: Arial, Helvetica, sans-serif;">
                Penyaluran Bantuan Sosial <strong style="color: #000000; font-weight: 700;">${tx.penerima}</strong>, di <strong style="color: #000000; font-weight: 700;">${tx.alamat || '-'}</strong>
              </p>
              <p style="font-size: 13.5px; margin: 0; color: #475569; font-family: Arial, Helvetica, sans-serif;">
                ${formattedDateLabel}
              </p>
            </div>
            <div style="display: flex; flex-direction: column; align-items: center; gap: 18px; width: 100%; box-sizing: border-box;">
              ${(tx.images || []).map((imgSrc, idx) => `
                <div style="border: 1px solid #e2e8f0; padding: 10px; background: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.06); border-radius: 12px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; width: 100%; max-width: 620px;">
                  <img src="${imgSrc}" style="max-height: ${imgMaxHeight}; width: auto; max-width: 100%; object-fit: contain; border-radius: 8px; display: block;" ${imgSrc.startsWith('http') ? 'crossOrigin="anonymous"' : ''} alt="Dokumentasi ${idx + 1}" />
                </div>
              `).join('')}
            </div>
          </div>
        `;

        await waitForImages(container);

        canvas2 = await html2canvas(container, {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false,
          scrollX: 0,
          scrollY: 0,
          windowWidth: 794
        });
      }

      // 3. Assemble PDF using pdf-lib
      const pdfDoc = await PDFDocument.create();
      const a4Width = 595.28;
      const a4Height = 841.89;

      // Add Page 1 (Surat)
      const img1DataUrl = canvas1.toDataURL('image/jpeg', 0.95);
      const img1Bytes = dataUrlToBytes(img1DataUrl);
      const pdfImage1 = await pdfDoc.embedJpg(img1Bytes);
      const pdfPage1 = pdfDoc.addPage([a4Width, a4Height]);
      pdfPage1.drawImage(pdfImage1, {
        x: 0,
        y: 0,
        width: a4Width,
        height: a4Height,
      });

      // Add Page 2 (Dokumentasi) if available
      if (canvas2) {
        const img2DataUrl = canvas2.toDataURL('image/jpeg', 0.95);
        const img2Bytes = dataUrlToBytes(img2DataUrl);
        const pdfImage2 = await pdfDoc.embedJpg(img2Bytes);
        const pdfPage2 = pdfDoc.addPage([a4Width, a4Height]);
        pdfPage2.drawImage(pdfImage2, {
          x: 0,
          y: 0,
          width: a4Width,
          height: a4Height,
        });
      }

      const pdfBytes = await pdfDoc.save();
      return new Blob([pdfBytes], { type: 'application/pdf' });
    } finally {
      if (document.body.contains(container)) {
        document.body.removeChild(container);
      }
    }
  };

  const handleDownloadPDF = async () => {
    if (!selectedTx) return;
    try {
      setIsGenerating(true);
      const pdfBlob = await generateTransactionPdfBlob(selectedTx, docType);
      const sanitizedPenerima = selectedTx.penerima.replace(/[/\\?%*:|"<>]/g, '_').trim();
      const filename = `${docType === 'BA' ? 'BAST' : 'Laporan_Kebencanaan'}_${sanitizedPenerima}.pdf`;
      const downloadUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("Gagal mengunduh PDF:", err);
      alert("Terjadi kendala saat membuat file PDF. Silakan coba kembali.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadMonthlyBAZip = async () => {
    const selName = filterMonth !== 'All' ? MONTHS[parseInt(filterMonth)] : 'Semua';
    if (filteredOutbound.length === 0) {
      alert(`Tidak ada Berita Acara yang ditemukan pada bulan ${selName}.`);
      return;
    }

    // Urutkan per tanggal dari kecil ke besar (ascending)
    const sortedTxs = [...filteredOutbound].sort((a, b) => {
      const dateA = a.tanggal || '';
      const dateB = b.tanggal || '';
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      return (a.penerima || '').localeCompare(b.penerima || '');
    });

    const prevScrollY = window.scrollY;
    try {
      window.scrollTo(0, 0);
      setZipProgress({
        title: `Download ZIP Berita Acara (Bulan ${selName})`,
        label: 'Menyiapkan berkas dokumen...',
        current: 0,
        total: sortedTxs.length
      });

      const zip = new JSZip();
      const yearStr = selectedYear || (sortedTxs[0]?.tanggal 
        ? new Date(sortedTxs[0].tanggal).getFullYear().toString() 
        : new Date().getFullYear().toString());

      for (let i = 0; i < sortedTxs.length; i++) {
        const tx = sortedTxs[i];
        setZipProgress({
          title: `Download ZIP Berita Acara (Bulan ${selName})`,
          label: `Membuat PDF BA: ${tx.penerima} (${i + 1}/${sortedTxs.length})...`,
          current: i + 1,
          total: sortedTxs.length
        });

        const sanitizedPenerima = (tx.penerima || 'Penerima').replace(/[/\\?%*:|"<>]/g, '_').trim();
        const sanitizedTanggal = (tx.tanggal || '').replace(/[/\\?%*:|"<>]/g, '-').trim();

        const pdfBlob = await generateTransactionPdfBlob(tx, 'BA');
        const pdfFilename = `${String(i + 1).padStart(2, '0')}_BAST_${sanitizedPenerima}_${sanitizedTanggal}.pdf`;
        zip.file(pdfFilename, pdfBlob);
      }

      setZipProgress({
        title: `Download ZIP Berita Acara (Bulan ${selName})`,
        label: 'Mengompresi seluruh berkas ke dalam file ZIP...',
        current: sortedTxs.length,
        total: sortedTxs.length
      });

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const downloadUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `Berita_Acara_${selName}_${yearStr}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("Gagal mengunduh ZIP Berita Acara:", err);
      alert("Terjadi kendala saat menyusun file ZIP Berita Acara. Silakan coba kembali.");
    } finally {
      window.scrollTo(0, prevScrollY);
      setZipProgress(null);
    }
  };

  const handleDownloadMonthlyPhotosZip = async () => {
    const selName = filterMonth !== 'All' ? MONTHS[parseInt(filterMonth)] : 'Semua';
    // Filter transaksi yang memiliki foto dan urutkan per tanggal dari kecil ke besar (ascending)
    const txsWithImages = filteredOutbound
      .filter(tx => tx.images && tx.images.length > 0)
      .sort((a, b) => {
        const dateA = a.tanggal || '';
        const dateB = b.tanggal || '';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        return (a.penerima || '').localeCompare(b.penerima || '');
      });

    if (txsWithImages.length === 0) {
      alert(`Tidak ada foto dokumentasi pada transaksi di bulan ${selName}.`);
      return;
    }

    const prevScrollY = window.scrollY;
    try {
      window.scrollTo(0, 0);
      setZipProgress({
        title: `Download ZIP Foto Dokumentasi (Bulan ${selName})`,
        label: 'Mengumpulkan foto transaksi...',
        current: 0,
        total: txsWithImages.length
      });

      const zip = new JSZip();
      const yearStr = selectedYear || (txsWithImages[0]?.tanggal 
        ? new Date(txsWithImages[0].tanggal).getFullYear().toString() 
        : new Date().getFullYear().toString());

      for (let i = 0; i < txsWithImages.length; i++) {
        const tx = txsWithImages[i];
        setZipProgress({
          title: `Download ZIP Foto Dokumentasi (Bulan ${selName})`,
          label: `Mengemas foto: ${tx.penerima} (${i + 1}/${txsWithImages.length})...`,
          current: i + 1,
          total: txsWithImages.length
        });

        const sanitizedPenerima = (tx.penerima || 'Penerima').replace(/[/\\?%*:|"<>]/g, '_').trim();
        const sanitizedTanggal = (tx.tanggal || '').replace(/[/\\?%*:|"<>]/g, '-').trim();
        const folderName = `${String(i + 1).padStart(2, '0')}_${sanitizedPenerima}_${sanitizedTanggal}`;
        const folder = zip.folder(folderName);

        // 1. Tambahkan foto-foto asli
        if (tx.images && tx.images.length > 0) {
          for (let pIdx = 0; pIdx < tx.images.length; pIdx++) {
            const imgSrc = tx.images[pIdx];
            if (imgSrc.startsWith('data:')) {
              const base64Data = imgSrc.includes(',') ? imgSrc.split(',')[1] : imgSrc;
              folder?.file(`Foto_${pIdx + 1}.jpg`, base64Data, { base64: true });
            } else if (imgSrc.startsWith('http')) {
              try {
                const res = await fetch(imgSrc);
                const blob = await res.blob();
                folder?.file(`Foto_${pIdx + 1}.jpg`, blob);
              } catch (e) {
                console.error("Gagal mengunduh foto:", imgSrc, e);
              }
            }
          }
        }

        // 2. Tambahkan lembar A4 Dokumentasi resmi
        try {
          const sheetBlob = await generateDocumentationSheetBlob(tx);
          if (sheetBlob) {
            folder?.file(`Lembar_Dokumentasi_${sanitizedPenerima}.jpg`, sheetBlob);
          }
        } catch (e) {
          console.warn("Gagal membuat lembar dokumentasi:", tx.penerima, e);
        }
      }

      setZipProgress({
        title: `Download ZIP Foto Dokumentasi (Bulan ${selName})`,
        label: 'Mengompresi foto ke dalam file ZIP...',
        current: txsWithImages.length,
        total: txsWithImages.length
      });

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const downloadUrl = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `Foto_Dokumentasi_${selName}_${yearStr}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("Gagal mengunduh ZIP Foto Dokumentasi:", err);
      alert("Terjadi kendala saat menyusun file ZIP foto. Silakan coba kembali.");
    } finally {
      window.scrollTo(0, prevScrollY);
      setZipProgress(null);
    }
  };

  const handleFormat = (command: string, value: string = '') => {
    document.execCommand(command, false, value);
    if (editorRef.current) setCurrentTemplate(editorRef.current.innerHTML);
  };

  const insertPlaceholder = (tag: string) => {
    document.execCommand('insertText', false, `[${tag}]`);
    if (editorRef.current) setCurrentTemplate(editorRef.current.innerHTML);
  };

  if (selectedTx) {
    const linkedReport = findLinkedReportForTx(selectedTx);
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
          <button onClick={() => setSelectedTx(null)} className="flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-ios-blue-light dark:hover:text-ios-blue-dark font-bold text-xs uppercase tracking-wide transition-colors cursor-pointer"><ArrowLeft size={18}/> KEMBALI</button>
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <div className="flex p-1 bg-slate-100 dark:bg-white/5 rounded-ios gap-1">
              <button
                type="button"
                onClick={() => setDocType('BA')}
                className={`px-3 py-1.5 text-[10px] font-bold rounded-ios transition-all cursor-pointer ${docType === 'BA' ? 'bg-white dark:bg-slate-800 shadow-sm text-blue-600 dark:text-blue-400' : 'text-slate-500'}`}
              >
                BAST
              </button>
              <button
                type="button"
                onClick={() => setDocType('LAPORAN')}
                className={`px-3 py-1.5 text-[10px] font-bold rounded-ios transition-all cursor-pointer ${docType === 'LAPORAN' ? 'bg-white dark:bg-slate-800 shadow-sm text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}
              >
                Laporan Bencana
              </button>
            </div>
            <button onClick={() => window.print()} className="flex-1 sm:flex-none bg-ios-secondary-light dark:bg-ios-secondary-dark border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 px-4 py-2.5 rounded-ios font-bold text-[10px] uppercase tracking-wide flex items-center justify-center gap-2 shadow-sm cursor-pointer"><Printer size={16}/> Cetak Langsung</button>
            <button onClick={handleDownloadPDF} disabled={isGenerating} className="flex-2 sm:flex-none bg-ios-blue-light dark:bg-ios-blue-dark text-white px-6 py-2.5 rounded-ios font-bold text-[10px] uppercase tracking-wide flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer">{isGenerating ? 'PROSES...' : 'UNDUH PDF A4'}</button>
            {docType === 'BA' && selectedTx.images && selectedTx.images.length > 0 && (
              <button 
                onClick={() => handleDownloadDocumentationJPG(selectedTx)} 
                disabled={isDownloadingDoc}
                className="flex-1 sm:flex-none bg-amber-500 hover:bg-amber-600 active:scale-95 text-white px-4 py-2.5 rounded-ios font-bold text-[10px] uppercase tracking-wide flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                {isDownloadingDoc && downloadingTxId === selectedTx.id ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> PROSES JPG...
                  </>
                ) : (
                  <>
                    <Download size={16}/> Unduh Dokumentasi ({selectedTx.images.length})
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {docType === 'LAPORAN' && !linkedReport && (
          <div className="no-print bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 rounded-ios px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-amber-800 dark:text-amber-200 text-xs">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-bold">Transaksi ini belum ditautkan ke data Pelaporan Bencana.</p>
                <p className="text-[11px] opacity-85">Catatan kejadian, kronologi, dan tabel dampak bencana masih menggunakan data bawaan transaksi. Lengkapi di menu Pelaporan Bencana agar laporan Kementerian terisi penuh.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/dashboard/pelaporan-bencana?outboundId=${selectedTx.id}`)}
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-ios bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer whitespace-nowrap"
            >
              <ExternalLink size={13} />
              <span>Lengkapi Pelaporan Bencana</span>
            </button>
          </div>
        )}

        <div className="flex justify-start sm:justify-center overflow-x-auto p-4 scrollbar-hide bg-slate-200/50 dark:bg-white/5 rounded-ios-lg border border-slate-300 dark:border-white/5">
          <div ref={printAreaRef} className="print-area document-root bg-white w-[210mm] min-h-[297mm] p-[20mm] shadow-2xl shrink-0 flex flex-col justify-start" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
            <div className="w-[170mm] mx-auto text-black" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
              <div dangerouslySetInnerHTML={{ __html: renderBA(selectedTx) }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const selectedMonthName = filterMonth !== 'All' ? MONTHS[parseInt(filterMonth)] : '';
  const totalPhotosInMonth = filteredOutbound.reduce((acc, tx) => acc + (tx.images?.length || 0), 0);

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 md:gap-4">
        <div className="hidden md:block">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Berita Acara & Laporan Kebencanaan</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-extrabold text-[11px] border border-blue-200/50 dark:border-blue-800/40">
              Tahun {selectedYear}
            </span>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Buat dokumen serah terima resmi (BAST) atau unduh PDF Laporan Kebencanaan untuk Kementerian.</p>
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2 w-full md:w-auto">
          <button onClick={() => handleOpenEditor('BA')} className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-white dark:bg-[#0f1a34] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 px-3.5 py-2.5 rounded-xl font-bold text-xs shadow-xs active:scale-95 transition-all cursor-pointer whitespace-nowrap"><Settings size={15}/> Template BA</button>
          <button onClick={() => handleOpenEditor('LAPORAN')} className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-white dark:bg-[#0f1a34] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 px-3.5 py-2.5 rounded-xl font-bold text-xs shadow-xs active:scale-95 transition-all cursor-pointer whitespace-nowrap"><Settings size={15}/> Template Laporan</button>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0f1a34] rounded-2xl shadow-[0_6px_24px_rgba(15,23,42,0.03)] border border-slate-200/80 dark:border-white/10 overflow-hidden theme-transition w-full">
        <div className="px-3.5 sm:px-5 py-3.5 border-b border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
            <span>Dokumen Penyaluran</span>
            <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-extrabold text-[10px] tabular-nums">
              {sortedOutbound.length}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
            {/* Filter Bulan */}
            <select
              className="flex-1 sm:flex-none min-w-[140px] text-xs font-bold bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 dark:text-slate-200 cursor-pointer"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
            >
              <option value="All" className="bg-white dark:bg-slate-900">Semua Bulan</option>
              {MONTHS.map((label, idx) => (
                <option key={idx} value={idx.toString()} className="bg-white dark:bg-slate-900">{label}</option>
              ))}
            </select>
            {filterMonth !== 'All' && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadMonthlyBAZip}
                  disabled={zipProgress !== null || filteredOutbound.length === 0}
                  className="hidden sm:flex px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white transition-all rounded-xl font-bold text-[10px] uppercase items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                  title="Download semua Berita Acara bulan ini (ZIP)"
                >
                  <FileText size={12} /> Download BA
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMonthlyPhotosZip}
                  disabled={zipProgress !== null || totalPhotosInMonth === 0}
                  className="hidden sm:flex px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white transition-all rounded-xl font-bold text-[10px] uppercase items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                  title="Download semua Foto bulan ini (ZIP)"
                >
                  <ImageIcon size={12} /> Download Foto ({totalPhotosInMonth})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMonth('All')}
                  className="px-3 py-2 bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition-all rounded-xl font-bold text-[11px] flex items-center gap-1 border border-rose-200/70 dark:border-rose-500/25 cursor-pointer shrink-0"
                  title="Reset Filter"
                >
                  <X size={12} /> Reset
                </button>
              </>
            )}
          </div>
        </div>

        {/* Banner Aksi Download Bulanan Berupa ZIP ketika Bulan Dipilih */}
        {filterMonth !== 'All' && (
          <div className="px-3.5 sm:px-5 py-3 bg-gradient-to-r from-blue-50/95 via-indigo-50/80 to-blue-50/95 dark:from-blue-950/40 dark:via-indigo-950/30 dark:to-blue-950/40 border-b border-blue-100 dark:border-blue-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <Archive size={16} />
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Arsip ZIP {selectedMonthName} {selectedYear}
                  </span>
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                    · {filteredOutbound.length} Dokumen
                  </span>
                  {totalPhotosInMonth > 0 && (
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      · {totalPhotosInMonth} Foto
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleDownloadMonthlyBAZip}
                disabled={zipProgress !== null || filteredOutbound.length === 0}
                className="px-3 sm:px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                title={`Unduh seluruh Berita Acara bulan ${selectedMonthName} (ZIP)`}
              >
                <FileText size={14} />
                <span>BA (ZIP)</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadMonthlyPhotosZip}
                disabled={zipProgress !== null || totalPhotosInMonth === 0}
                className="px-3 sm:px-4 py-2 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                title={totalPhotosInMonth === 0 ? "Tidak ada foto di bulan ini" : `Unduh ${totalPhotosInMonth} foto dokumentasi (ZIP)`}
              >
                <ImageIcon size={14} />
                <span>Foto ({totalPhotosInMonth})</span>
              </button>
            </div>
          </div>
        )}

        {/* MOBILE CARD VIEW */}
        <div className="md:hidden p-3 space-y-3 bg-slate-50/60 dark:bg-black/15">
          {sortedOutbound.map((o) => {
            const linkedReport = findLinkedReportForTx(o);
            const photoCount = o.images?.length || 0;
            return (
              <div
                key={o.id}
                className="bg-white dark:bg-[#101c38] rounded-2xl p-4 border border-slate-200/80 dark:border-white/10 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-white leading-snug">
                      {o.penerima}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {o.alamat || '-'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatIndoDate(o.tanggal)}
                    </p>
                    {linkedReport && (
                      <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-end gap-1 mt-0.5">
                        <CheckCircle2 size={10} /> Tertaut Laporan
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-100 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => { setDocType('BA'); setSelectedTx(o); }}
                    className="min-h-[38px] px-2 py-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
                  >
                    <FileText size={13} />
                    <span>BAST</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDocType('LAPORAN'); setSelectedTx(o); }}
                    className="min-h-[38px] px-2 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
                  >
                    {linkedReport && <CheckCircle2 size={12} className="shrink-0" />}
                    <span>Laporan</span>
                  </button>
                  {photoCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => handleDownloadDocumentationJPG(o)}
                      disabled={isDownloadingDoc}
                      className="min-h-[38px] px-2 py-2 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isDownloadingDoc && downloadingTxId === o.id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Download size={13} />
                      )}
                      <span>Foto ({photoCount})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="min-h-[38px] px-2 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-400 dark:text-slate-600 font-bold text-xs flex items-center justify-center gap-1 opacity-60 cursor-not-allowed"
                    >
                      <Download size={13} />
                      <span>Foto (0)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {sortedOutbound.length === 0 && (
            <div className="py-12 px-4 text-center text-slate-400 dark:text-slate-500">
              <p className="font-semibold text-sm">Tidak ada transaksi ditemukan pada filter bulan ini.</p>
            </div>
          )}
        </div>

        {/* DESKTOP TABLE VIEW */}
        <div className="hidden md:block overflow-x-auto w-full">
          <table className="w-full text-left text-sm min-w-full">
            <thead className="bg-slate-50/70 dark:bg-white/5 text-slate-500 dark:text-slate-400 font-bold text-[10px] border-b dark:border-white/5 uppercase tracking-wide">
              <tr>
                <th className="px-4 sm:px-6 py-3.5 w-12 text-center">No.</th>
                <th className="px-4 sm:px-6 py-3.5 cursor-pointer hover:text-slate-700 transition-colors w-[18%]" onClick={() => handleSort('tanggal')}><div className="flex items-center gap-2">Tanggal {renderSortIcon('tanggal')}</div></th>
                <th className="px-4 sm:px-6 py-3.5 cursor-pointer hover:text-slate-700 transition-colors w-[30%]" onClick={() => handleSort('penerima')}><div className="flex items-center gap-2">Nama Penerima {renderSortIcon('penerima')}</div></th>
                <th className="px-4 sm:px-6 py-3.5 cursor-pointer hover:text-slate-700 transition-colors w-[27%]" onClick={() => handleSort('alamat')}><div className="flex items-center gap-2">Tujuan {renderSortIcon('alamat')}</div></th>
                <th className="px-4 sm:px-6 py-3.5 text-center w-[25%]">Aksi Dokumen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {sortedOutbound.map((o, idx) => (
                <tr key={o.id} className="hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-colors group">
                  <td className="px-4 sm:px-6 py-4 text-center text-xs font-bold text-slate-300 dark:text-slate-700">{idx + 1}</td>
                  <td className="px-4 sm:px-6 py-4 text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatIndoDate(o.tanggal)}</td>
                  <td className="px-4 sm:px-6 py-4 font-bold text-slate-800 dark:text-slate-200">{o.penerima}</td>
                  <td className="px-4 sm:px-6 py-4 text-slate-500 dark:text-slate-400 truncate max-w-[200px]">{o.alamat || '-'}</td>
                  <td className="px-4 sm:px-6 py-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button onClick={() => { setDocType('BA'); setSelectedTx(o); }} className="text-ios-blue-light dark:text-ios-blue-dark font-bold bg-ios-blue-light/10 dark:bg-ios-blue-dark/10 px-3 py-1.5 rounded-ios text-[10px] uppercase hover:bg-ios-blue-light dark:hover:bg-ios-blue-dark hover:text-white transition-all cursor-pointer whitespace-nowrap">BA</button>
                      <button
                        onClick={() => { setDocType('LAPORAN'); setSelectedTx(o); }}
                        className="text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 px-3 py-1.5 rounded-ios text-[10px] uppercase hover:bg-emerald-500 hover:text-white transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap"
                        title={findLinkedReportForTx(o) ? 'Tertaut ke Pelaporan Bencana — Klik untuk lihat & unduh PDF' : 'Lihat & Unduh PDF Laporan Kebencanaan'}
                      >
                        {findLinkedReportForTx(o) && <CheckCircle2 size={11} />}
                        <span>Laporan</span>
                      </button>
                      {o.images && o.images.length > 0 ? (
                        <button 
                          onClick={() => handleDownloadDocumentationJPG(o)} 
                          disabled={isDownloadingDoc}
                          title="Unduh Dokumentasi (JPG)"
                          className="text-amber-500 font-bold bg-amber-500/10 px-3 py-1.5 rounded-ios text-[10px] uppercase hover:bg-amber-500 hover:text-white transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {isDownloadingDoc && downloadingTxId === o.id ? (
                            <>
                              <Loader2 size={12} className="animate-spin" />
                              PROSES...
                            </>
                          ) : (
                            <>
                              <Download size={12} />
                              FOTO ({o.images.length})
                            </>
                          )}
                        </button>
                      ) : (
                        <button 
                          disabled
                          title="Tidak Ada Dokumentasi"
                          className="text-slate-400 dark:text-slate-600 font-bold bg-slate-100 dark:bg-white/5 px-3 py-1.5 rounded-ios text-[10px] uppercase opacity-50 cursor-not-allowed flex items-center gap-1"
                        >
                          <Download size={12} />
                          FOTO (0)
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {sortedOutbound.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400 dark:text-slate-500">
                    <p className="font-semibold text-sm">Tidak ada transaksi ditemukan pada filter bulan ini.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Progress ZIP */}
      {zipProgress && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 animate-pulse shrink-0">
                <Archive size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                  {zipProgress.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {zipProgress.label}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>Progress Pengemasan</span>
                <span>{zipProgress.current} / {zipProgress.total}</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full transition-all duration-300"
                  style={{ width: `${zipProgress.total > 0 ? (zipProgress.current / zipProgress.total) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 italic">
              <Loader2 size={13} className="animate-spin text-blue-500 shrink-0" />
              <span>Harap tunggu, proses pembuatan file ZIP sedang berlangsung...</span>
            </div>
          </div>
        </div>
      )}

      {isEditorOpen && (
        <div className="fixed inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-sm z-[200] flex flex-col p-4 animate-in fade-in duration-300">
          <div className="bg-ios-secondary-light dark:bg-ios-secondary-dark w-full max-w-[1400px] mx-auto rounded-ios-lg shadow-2xl flex flex-col overflow-hidden h-full border dark:border-white/5">
            <div className="px-6 py-4 border-b dark:border-white/5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-4">
                <h3 className="font-bold uppercase text-slate-800 dark:text-slate-100">
                  Editor Template {editingDocType === 'BA' ? 'Berita Acara' : 'Laporan Kebencanaan'}
                </h3>
                <div className="flex p-1 bg-slate-100 dark:bg-white/5 rounded-ios gap-1">
                  <button 
                    onClick={() => { setEditingDocType('BA'); setCurrentTemplate(settings.baTemplate || defaultBA); }}
                    className={`px-4 py-1.5 text-[10px] font-bold rounded-ios transition-all cursor-pointer ${editingDocType === 'BA' ? 'bg-white dark:bg-ios-secondary-dark shadow-sm text-ios-blue-light dark:text-ios-blue-dark' : 'text-slate-500'}`}
                  >
                    Berita Acara
                  </button>
                  <button 
                    onClick={() => { setEditingDocType('LAPORAN'); setCurrentTemplate(settings.laporanBencanaTemplate || defaultLaporanBencana); }}
                    className={`px-4 py-1.5 text-[10px] font-bold rounded-ios transition-all cursor-pointer ${editingDocType === 'LAPORAN' ? 'bg-white dark:bg-ios-secondary-dark shadow-sm text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}
                  >
                    Laporan Kebencanaan
                  </button>
                </div>
              </div>
              <button onClick={() => setIsEditorOpen(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-full text-slate-400"><X size={24}/></button>
            </div>
            <div className="flex-1 flex overflow-hidden flex-col md:flex-row">
               <div className="w-full md:w-64 bg-slate-50 dark:bg-white/5 border-r dark:border-white/5 p-6 space-y-4 overflow-y-auto shrink-0 scrollbar-hide">
                  <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-center pb-2 border-b dark:border-white/5">Placeholder Data:</p>
                  {editingDocType === 'BA' ? (
                    <div className="space-y-4">
                      <div>
                        <p className="text-[8px] font-black text-ios-blue-light dark:text-ios-blue-dark uppercase tracking-widest mb-1.5">🔑 Dokumen Dasar</p>
                        <div className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
                          {['logo_app', 'penerima', 'Nama_penerima', 'alamat', 'Alamat_penerima', 'tanggal_panjang', 'tanggal', 'hari_tanggal_tahun', 'id_transaksi', 'table barang', 'tabel_barang', 'tahun'].map(tag => (
                            <button key={tag} onClick={() => insertPlaceholder(tag)} className="text-left px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-ios text-[8px] font-bold hover:border-ios-blue-light dark:text-slate-300 transition-all uppercase truncate">[{tag}]</button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-[8px] font-black text-ios-blue-light dark:text-ios-blue-dark uppercase tracking-widest mb-1.5">👔 KABID SOSIAL</p>
                        <div className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
                          {['nama_kabid', 'NIP_kabid', 'Jabatan_kabid', 'Instansi_kabid', 'nama_pihak_kesatu', 'nip_pihak_kesatu', 'jabatan_pihak_kesatu', 'instansi_pihak_kesatu'].map(tag => (
                            <button key={tag} onClick={() => insertPlaceholder(tag)} className="text-left px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-ios text-[8px] font-bold hover:border-ios-blue-light dark:text-slate-300 transition-all uppercase truncate">[{tag}]</button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <p className="text-[8px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-1.5">🚨 Detail & Narasi Bencana</p>
                        <div className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
                          {['logo_app', 'jenis_bencana', 'waktu_kejadian_bencana', 'kecamatan', 'desa', 'sumber_laporan_bencana', 'deskripsi_catatan_kejadian', 'kronologi_kejadian', 'tabel_dampak_bencana', 'nama_korban', 'upaya_1', 'upaya_2', 'upaya_3', 'tabel_bantuan', 'dokumentasi_bencana', 'page_break'].map(tag => (
                            <button key={tag} onClick={() => insertPlaceholder(tag)} className="text-left px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-ios text-[8px] font-bold hover:border-emerald-500 dark:text-slate-300 transition-all uppercase truncate">[{tag}]</button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest mb-1.5">🏛️ Kepala Dinas</p>
                        <div className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
                          {['nama_kadis', 'pangkat_kadis', 'nip_kadis', 'jabatan_kadis'].map(tag => (
                            <button key={tag} onClick={() => insertPlaceholder(tag)} className="text-left px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-ios text-[8px] font-bold hover:border-amber-500 dark:text-slate-300 transition-all uppercase truncate">[{tag}]</button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
               </div>
               <div className="flex-1 bg-slate-100 dark:bg-black overflow-auto p-4 sm:p-8 scrollbar-hide flex justify-center">
                  <div className="max-w-[210mm] w-full">
                    <div className="bg-white dark:bg-ios-secondary-dark border border-slate-200 dark:border-white/5 p-2 flex flex-wrap gap-2 justify-center mb-6 rounded-ios shadow-sm sticky top-0 z-10">
                      <button onClick={() => handleFormat('bold')} className="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-ios text-slate-600 dark:text-slate-300"><Bold size={18}/></button>
                      <button onClick={() => handleFormat('justifyCenter')} className="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-ios text-slate-600 dark:text-slate-300"><AlignCenter size={18}/></button>
                    </div>
                    <div ref={editorRef} contentEditable suppressContentEditableWarning className="print-area document-root bg-white w-[210mm] min-h-[297mm] p-[20mm] shadow-2xl outline-none shrink-0 text-black" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }} dangerouslySetInnerHTML={{ __html: currentTemplate }} onInput={(e) => setCurrentTemplate(e.currentTarget.innerHTML)}/>
                  </div>
               </div>
            </div>
            <div className="p-6 border-t dark:border-white/5 flex justify-between items-center bg-ios-secondary-light dark:bg-ios-secondary-dark shrink-0">
              <button 
                onClick={() => {
                  if (window.confirm("Apakah Anda yakin ingin menyetel ulang template ini ke standar default? Semua penyesuaian kustom Anda untuk tipe ini akan dikembalikan ke pengaturan awal.")) {
                    const defaultTmp = editingDocType === 'BA' ? defaultBA : defaultLaporanBencana;
                    setCurrentTemplate(defaultTmp);
                    if (editorRef.current) {
                      editorRef.current.innerHTML = defaultTmp;
                    }
                  }
                }}
                className="px-4 py-2 border border-rose-500/30 dark:border-rose-500/20 text-rose-500 hover:bg-rose-500/10 font-bold rounded-ios uppercase text-[9px] tracking-wider transition-colors cursor-pointer"
              >
                Reset Default
              </button>
              <div className="flex gap-3">
                <button onClick={() => setIsEditorOpen(false)} className="px-6 py-2 text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] cursor-pointer">Batal</button>
                <button 
                  onClick={() => { 
                    if (editingDocType === 'BA') {
                      setSettings({ ...settings, baTemplate: currentTemplate });
                    } else {
                      setSettings({ ...settings, laporanBencanaTemplate: currentTemplate });
                    }
                    setIsEditorOpen(false); 
                  }} 
                  className="bg-ios-blue-light dark:bg-ios-blue-dark text-white px-10 py-2 rounded-ios font-bold text-[10px] uppercase tracking-wide cursor-pointer"
                >
                  Simpan Template {editingDocType === 'BA' ? 'BA' : 'Laporan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CetakBeritaAcara;
