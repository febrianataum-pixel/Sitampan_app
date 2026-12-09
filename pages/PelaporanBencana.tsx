import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useInventory } from '../App';
import {
  Plus,
  Trash2,
  Edit2,
  Eye,
  ArrowLeft,
  Printer,
  Download,
  Search,
  AlertTriangle,
  MapPin,
  Calendar,
  Package,
  Users,
  Home,
  FileText,
  X,
  Check,
  Loader2,
  Sparkles,
  RotateCcw,
  Link2,
  Camera,
  Image as ImageIcon,
  Upload
} from 'lucide-react';
import {
  DisasterReport,
  DisasterImpactRow,
  OutboundTransaction,
  MONTHS,
  formatIndoDate
} from '../types';
import {
  DEFAULT_UPAYA_1,
  DEFAULT_UPAYA_2,
  buildDefaultUpaya3,
  formatWaktuKejadianIndo,
  extractKecamatanFromAddress,
  extractDesaFromAddress,
  aggregateAidItems,
  collectReportDocumentationPhotos,
  renderLaporanBencanaPages,
  generateLaporanBencanaPdfBlob
} from '../utils/laporanBencanaPdf';
import {
  KECAMATAN_BLORA_LIST,
  getDesaByKecamatan,
  matchDesaInKecamatan
} from '../utils/wilayahBlora';
import { compressImagesForUpload } from '../utils/imageUpload';

const PRESET_JENIS_BENCANA = [
  'Banjir',
  'Angin Kencang',
  'Tanah Longsor',
  'Kebakaran',
  'Gempa Bumi',
  'Kekeringan',
  'Orang Terlantar / Sosial',
  'Bencana Non Alam'
];

const createEmptyImpactRow = (): DisasterImpactRow => ({
  id: crypto.randomUUID(),
  wilayah: '',
  namaKorban: '',
  jumlahWargaTerdampak: 0,
  jumlahRumahTerdampak: 0,
  korbanLuka: 0,
  korbanMD: 0
});

const PelaporanBencana: React.FC = () => {
  const {
    disasterReports,
    setDisasterReports,
    outbound,
    setOutbound,
    products,
    settings,
    selectedYear,
    hasPermission
  } = useInventory();

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<'list' | 'form' | 'preview'>('list');
  const [editingReport, setEditingReport] = useState<DisasterReport | null>(null);
  const [previewReport, setPreviewReport] = useState<DisasterReport | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMonth, setFilterMonth] = useState<string>('All');
  const [outboundSearch, setOutboundSearch] = useState('');

  // Form states
  const todayStr = new Date().toISOString().split('T')[0];
  const defaultYearDate =
    selectedYear && !todayStr.startsWith(selectedYear)
      ? `${selectedYear}-${todayStr.slice(5)}`
      : todayStr;

  const [jenisBencana, setJenisBencana] = useState('');
  const [tanggalKejadian, setTanggalKejadian] = useState(defaultYearDate);
  const [jamKejadian, setJamKejadian] = useState('');
  const [waktuKejadianCustom, setWaktuKejadianCustom] = useState('');
  const [isCustomWaktu, setIsCustomWaktu] = useState(false);
  const [kecamatan, setKecamatan] = useState('');
  const [desa, setDesa] = useState('');
  const [sumberLaporan, setSumberLaporan] = useState('');
  const [catatanKejadian, setCatatanKejadian] = useState('');
  const [kronologiKejadian, setKronologiKejadian] = useState('');
  const [dampakBencana, setDampakBencana] = useState<DisasterImpactRow[]>([createEmptyImpactRow()]);
  const [upaya1, setUpaya1] = useState(DEFAULT_UPAYA_1);
  const [upaya2, setUpaya2] = useState(DEFAULT_UPAYA_2);
  const [upaya3Custom, setUpaya3Custom] = useState('');
  const [isUpaya3Edited, setIsUpaya3Edited] = useState(false);
  const [selectedOutboundIds, setSelectedOutboundIds] = useState<string[]>([]);
  const [dokumentasi, setDokumentasi] = useState<string[]>([]);
  const [isProcessingDoc, setIsProcessingDoc] = useState(false);
  const [docUploadError, setDocUploadError] = useState<string | null>(null);

  const namaKorbanJoined = useMemo(() => {
    const names = dampakBencana.map(d => d.namaKorban.trim()).filter(Boolean);
    if (names.length > 0) return names.join(', ');
    const linked = outbound.filter(o => selectedOutboundIds.includes(o.id));
    const recips = linked.map(o => o.penerima.trim()).filter(Boolean);
    return recips.join(', ');
  }, [dampakBencana, outbound, selectedOutboundIds]);

  const computedWaktu = useMemo(() => {
    if (isCustomWaktu && waktuKejadianCustom.trim()) return waktuKejadianCustom.trim();
    return formatWaktuKejadianIndo(tanggalKejadian, jamKejadian);
  }, [isCustomWaktu, waktuKejadianCustom, tanggalKejadian, jamKejadian]);

  const computedUpaya3 = useMemo(() => {
    if (isUpaya3Edited) return upaya3Custom;
    return buildDefaultUpaya3(desa, kecamatan, namaKorbanJoined);
  }, [isUpaya3Edited, upaya3Custom, desa, kecamatan, namaKorbanJoined]);

  const resetForm = (prelinkedTx?: OutboundTransaction) => {
    setEditingReport(null);
    if (prelinkedTx) {
      const kec = extractKecamatanFromAddress(prelinkedTx.alamat);
      const rawDs = extractDesaFromAddress(prelinkedTx.alamat);
      const matchedDs = matchDesaInKecamatan(kec, rawDs || prelinkedTx.alamat || '');
      const jenis =
        prelinkedTx.subJenisBencana === 'lainnya (sebutkan)'
          ? (prelinkedTx.keteranganBencana || prelinkedTx.jenisBencana || '')
          : (prelinkedTx.subJenisBencana || prelinkedTx.jenisBencana || '');
      setJenisBencana(jenis);
      setTanggalKejadian(prelinkedTx.tanggal || defaultYearDate);
      setJamKejadian('');
      setWaktuKejadianCustom('');
      setIsCustomWaktu(false);
      setKecamatan(kec);
      setDesa(matchedDs || rawDs);
      setSumberLaporan('');
      setCatatanKejadian('');
      setKronologiKejadian('');
      setDampakBencana([
        {
          id: crypto.randomUUID(),
          wilayah: prelinkedTx.alamat || '',
          namaKorban: prelinkedTx.penerima || '',
          jumlahWargaTerdampak: 0,
          jumlahRumahTerdampak: 0,
          korbanLuka: 0,
          korbanMD: 0
        }
      ]);
      setUpaya1(DEFAULT_UPAYA_1);
      setUpaya2(DEFAULT_UPAYA_2);
      setUpaya3Custom('');
      setIsUpaya3Edited(false);
      setSelectedOutboundIds([prelinkedTx.id]);
      setDokumentasi([]);
    } else {
      setJenisBencana('');
      setTanggalKejadian(defaultYearDate);
      setJamKejadian('');
      setWaktuKejadianCustom('');
      setIsCustomWaktu(false);
      setKecamatan('');
      setDesa('');
      setSumberLaporan('');
      setCatatanKejadian('');
      setKronologiKejadian('');
      setDampakBencana([createEmptyImpactRow()]);
      setUpaya1(DEFAULT_UPAYA_1);
      setUpaya2(DEFAULT_UPAYA_2);
      setUpaya3Custom('');
      setIsUpaya3Edited(false);
      setSelectedOutboundIds([]);
      setDokumentasi([]);
    }
    setOutboundSearch('');
  };

  // Handle deep-link ?outboundId=... from CetakBeritaAcara
  useEffect(() => {
    const outId = searchParams.get('outboundId');
    if (outId && outbound.length > 0) {
      const existing = disasterReports.find(
        r => (r.outboundIds || []).includes(outId) || outbound.find(o => o.id === outId)?.disasterReportId === r.id
      );
      if (existing) {
        handleOpenEdit(existing);
      } else {
        const tx = outbound.find(o => o.id === outId);
        if (tx) {
          resetForm(tx);
          setViewMode('form');
        }
      }
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, outbound, disasterReports]);

  const handleOpenCreate = () => {
    resetForm();
    setViewMode('form');
  };

  const handleOpenEdit = (report: DisasterReport) => {
    setEditingReport(report);
    setJenisBencana(report.jenisBencana || '');
    setTanggalKejadian(report.tanggalKejadian || defaultYearDate);
    setJamKejadian(report.jamKejadian || '');
    const autoWaktu = formatWaktuKejadianIndo(report.tanggalKejadian, report.jamKejadian);
    const hasCustomWaktu = Boolean(report.waktuKejadian && report.waktuKejadian !== autoWaktu);
    setIsCustomWaktu(hasCustomWaktu);
    setWaktuKejadianCustom(report.waktuKejadian || '');
    setKecamatan(report.kecamatan || '');
    setDesa(report.desa || '');
    setSumberLaporan(report.sumberLaporan || '');
    setCatatanKejadian(report.catatanKejadian || '');
    setKronologiKejadian(report.kronologiKejadian || '');
    setDampakBencana(
      report.dampakBencana && report.dampakBencana.length > 0
        ? report.dampakBencana.map(r => ({ ...r }))
        : [createEmptyImpactRow()]
    );
    setUpaya1(report.upaya1 || DEFAULT_UPAYA_1);
    setUpaya2(report.upaya2 || DEFAULT_UPAYA_2);

    const names = (report.dampakBencana || []).map(d => d.namaKorban?.trim()).filter(Boolean).join(', ');
    const autoUpaya3 = buildDefaultUpaya3(report.desa, report.kecamatan, names);
    const customUpaya3 = Boolean(report.upaya3 && report.upaya3 !== autoUpaya3);
    setIsUpaya3Edited(customUpaya3);
    setUpaya3Custom(report.upaya3 || autoUpaya3);

    const linkedFromTx = outbound
      .filter(o => o.disasterReportId === report.id)
      .map(o => o.id);
    const mergedIds = Array.from(new Set([...(report.outboundIds || []), ...linkedFromTx]));
    setSelectedOutboundIds(mergedIds);
    setDokumentasi(report.dokumentasi || []);
    setOutboundSearch('');
    setViewMode('form');
  };

  const handleAddImpactRow = () => {
    setDampakBencana(prev => [...prev, createEmptyImpactRow()]);
  };

  const handleRemoveImpactRow = (id: string) => {
    setDampakBencana(prev => (prev.length > 1 ? prev.filter(r => r.id !== id) : prev));
  };

  const handleImpactChange = (id: string, field: keyof DisasterImpactRow, value: string | number) => {
    setDampakBencana(prev =>
      prev.map(row => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const toggleOutboundSelection = (txId: string) => {
    setSelectedOutboundIds(prev => {
      const exists = prev.includes(txId);
      const next = exists ? prev.filter(id => id !== txId) : [...prev, txId];

      // Auto-populate basic location/victim hints if fields are still empty when selecting first tx
      if (!exists && next.length === 1) {
        const tx = outbound.find(o => o.id === txId);
        if (tx) {
          let resolvedKec = kecamatan.trim();
          if (!resolvedKec) {
            const kec = extractKecamatanFromAddress(tx.alamat);
            if (kec) {
              resolvedKec = kec;
              setKecamatan(kec);
            }
          }
          if (!desa.trim()) {
            const rawDs = extractDesaFromAddress(tx.alamat);
            const matchedDs = matchDesaInKecamatan(resolvedKec, rawDs || tx.alamat || '');
            if (matchedDs || rawDs) setDesa(matchedDs || rawDs);
          }
          if (!jenisBencana.trim()) {
            const j =
              tx.subJenisBencana === 'lainnya (sebutkan)'
                ? (tx.keteranganBencana || tx.jenisBencana || '')
                : (tx.subJenisBencana || tx.jenisBencana || '');
            if (j) setJenisBencana(j);
          }
          if (dampakBencana.length === 1 && !dampakBencana[0].namaKorban.trim() && !dampakBencana[0].wilayah.trim()) {
            setDampakBencana([
              {
                ...dampakBencana[0],
                wilayah: tx.alamat || '',
                namaKorban: tx.penerima || ''
              }
            ]);
          }
        }
      }
      return next;
    });
  };

  const linkedOutboundTxs = useMemo(() => {
    return outbound.filter(o => selectedOutboundIds.includes(o.id));
  }, [outbound, selectedOutboundIds]);

  const aidSummary = useMemo(() => {
    return aggregateAidItems(linkedOutboundTxs, products);
  }, [linkedOutboundTxs, products]);

  const handleSaveReport = (openPreviewAfter = false) => {
    if (!jenisBencana.trim()) {
      alert('Jenis Bencana wajib diisi!');
      return;
    }
    if (!tanggalKejadian) {
      alert('Tanggal Kejadian wajib diisi!');
      return;
    }
    if (!kecamatan.trim() || !desa.trim()) {
      alert('Kecamatan dan Desa wajib diisi!');
      return;
    }

    const nowIso = new Date().toISOString();
    const reportId = editingReport ? editingReport.id : crypto.randomUUID();
    const reportPayload: DisasterReport = {
      id: reportId,
      jenisBencana: jenisBencana.trim(),
      tanggalKejadian,
      jamKejadian: jamKejadian.trim(),
      waktuKejadian: computedWaktu,
      kecamatan: kecamatan.trim(),
      desa: desa.trim(),
      sumberLaporan: sumberLaporan.trim() || '-',
      catatanKejadian: catatanKejadian.trim() || '-',
      kronologiKejadian: kronologiKejadian.trim() || '-',
      dampakBencana: dampakBencana.map(d => ({
        ...d,
        wilayah: d.wilayah.trim(),
        namaKorban: d.namaKorban.trim(),
        jumlahWargaTerdampak: Number(d.jumlahWargaTerdampak) || 0,
        jumlahRumahTerdampak: Number(d.jumlahRumahTerdampak) || 0,
        korbanLuka: Number(d.korbanLuka) || 0,
        korbanMD: Number(d.korbanMD) || 0
      })),
      upaya1: upaya1.trim() || DEFAULT_UPAYA_1,
      upaya2: upaya2.trim() || DEFAULT_UPAYA_2,
      upaya3: computedUpaya3,
      outboundIds: selectedOutboundIds,
      dokumentasi,
      createdAt: editingReport?.createdAt || nowIso,
      updatedAt: nowIso
    };

    if (editingReport) {
      setDisasterReports(prev => prev.map(r => (r.id === reportId ? reportPayload : r)));
    } else {
      setDisasterReports(prev => [reportPayload, ...prev]);
    }

    // Keep outbound transactions bidirectionally linked
    setOutbound(prev =>
      prev.map(tx => {
        if (selectedOutboundIds.includes(tx.id)) {
          return tx.disasterReportId === reportId ? tx : { ...tx, disasterReportId: reportId };
        }
        if (tx.disasterReportId === reportId) {
          const { disasterReportId: _removed, ...rest } = tx;
          return rest as OutboundTransaction;
        }
        return tx;
      })
    );

    if (openPreviewAfter) {
      setPreviewReport(reportPayload);
      setViewMode('preview');
    } else {
      setViewMode('list');
    }
  };

  const handleDeleteReport = (report: DisasterReport) => {
    if (!confirm(`Hapus laporan bencana "${report.jenisBencana} - Ds. ${report.desa}"?`)) return;
    setDisasterReports(prev => prev.filter(r => r.id !== report.id));
    setOutbound(prev =>
      prev.map(tx => {
        if (tx.disasterReportId === report.id) {
          const { disasterReportId: _removed, ...rest } = tx;
          return rest as OutboundTransaction;
        }
        return tx;
      })
    );
  };

  const getLinkedOutboundsForReport = (report: DisasterReport): OutboundTransaction[] => {
    const idSet = new Set(report.outboundIds || []);
    return outbound.filter(o => idSet.has(o.id) || o.disasterReportId === report.id);
  };

  const handleDownloadPDF = async (report: DisasterReport) => {
    try {
      setIsGeneratingPdf(true);
      const linked = getLinkedOutboundsForReport(report);
      const blob = await generateLaporanBencanaPdfBlob(report, linked, products, settings);
      const safeJenis = (report.jenisBencana || 'Bencana').replace(/[/\\?%*:|"<>]/g, '_').trim();
      const safeDesa = (report.desa || 'Lokasi').replace(/[/\\?%*:|"<>]/g, '_').trim();
      const filename = `Laporan_Kebencanaan_${safeJenis}_${safeDesa}_${report.tanggalKejadian || ''}.pdf`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Gagal mengunduh PDF Laporan Kebencanaan:', err);
      alert('Terjadi kendala saat membuat PDF Laporan Kebencanaan.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Filtered reports list
  const filteredReports = useMemo(() => {
    return disasterReports
      .filter(r => {
        if (selectedYear) {
          const yr = (r.tanggalKejadian || '').slice(0, 4);
          if (yr && yr !== selectedYear) return false;
        }
        if (filterMonth !== 'All') {
          const parts = (r.tanggalKejadian || '').split('-');
          const mIdx = parts.length >= 2 && !isNaN(Number(parts[1])) ? parseInt(parts[1], 10) - 1 : -1;
          if (mIdx.toString() !== filterMonth) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchBasic =
            (r.jenisBencana || '').toLowerCase().includes(q) ||
            (r.kecamatan || '').toLowerCase().includes(q) ||
            (r.desa || '').toLowerCase().includes(q) ||
            (r.sumberLaporan || '').toLowerCase().includes(q) ||
            (r.catatanKejadian || '').toLowerCase().includes(q);
          const matchDampak = (r.dampakBencana || []).some(
            d =>
              (d.namaKorban || '').toLowerCase().includes(q) ||
              (d.wilayah || '').toLowerCase().includes(q)
          );
          if (!matchBasic && !matchDampak) return false;
        }
        return true;
      })
      .sort((a, b) => (b.tanggalKejadian || '').localeCompare(a.tanggalKejadian || ''));
  }, [disasterReports, selectedYear, filterMonth, searchQuery]);

  // Selectable outbound transactions in form
  const selectableOutbounds = useMemo(() => {
    return outbound
      .filter(tx => {
        const isAlreadySelected = selectedOutboundIds.includes(tx.id);
        if (!isAlreadySelected && selectedYear) {
          const yr = (tx.tanggal || '').slice(0, 4);
          if (yr && yr !== selectedYear) return false;
        }
        if (outboundSearch.trim()) {
          const q = outboundSearch.toLowerCase().trim();
          const hit =
            (tx.penerima || '').toLowerCase().includes(q) ||
            (tx.alamat || '').toLowerCase().includes(q) ||
            (tx.tanggal || '').toLowerCase().includes(q) ||
            (tx.jenisBencana || '').toLowerCase().includes(q) ||
            (tx.subJenisBencana || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  }, [outbound, selectedOutboundIds, selectedYear, outboundSearch]);

  // PREVIEW VIEW
  if (viewMode === 'preview' && previewReport) {
    const linked = getLinkedOutboundsForReport(previewReport);
    const { combinedHtml } = renderLaporanBencanaPages(previewReport, linked, products, settings);
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
          <button
            onClick={() => {
              setPreviewReport(null);
              setViewMode('list');
            }}
            className="flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-ios-blue-light dark:hover:text-ios-blue-dark font-bold text-xs uppercase tracking-wide transition-colors cursor-pointer"
          >
            <ArrowLeft size={18} /> KEMBALI KE DAFTAR
          </button>
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            {hasPermission('pelaporan_bencana', 'edit') && (
              <button
                onClick={() => handleOpenEdit(previewReport)}
                className="flex-1 sm:flex-none bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 px-4 py-2.5 rounded-ios font-bold text-[10px] uppercase tracking-wide flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Edit2 size={15} /> Edit Laporan
              </button>
            )}
            <button
              onClick={() => window.print()}
              className="flex-1 sm:flex-none bg-ios-secondary-light dark:bg-ios-secondary-dark border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 px-4 py-2.5 rounded-ios font-bold text-[10px] uppercase tracking-wide flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Printer size={16} /> Cetak Langsung
            </button>
            <button
              onClick={() => handleDownloadPDF(previewReport)}
              disabled={isGeneratingPdf}
              className="flex-2 sm:flex-none bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-ios font-bold text-[10px] uppercase tracking-wide flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {isGeneratingPdf ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> PROSES PDF...
                </>
              ) : (
                <>
                  <Download size={15} /> UNDUH PDF KEMENTERIAN (A4)
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex justify-start sm:justify-center overflow-x-auto p-4 scrollbar-hide bg-slate-200/50 dark:bg-white/5 rounded-ios-lg border border-slate-300 dark:border-white/5">
          <div
            className="print-area document-root bg-white w-[210mm] min-h-[297mm] p-[18mm] shadow-2xl shrink-0 flex flex-col justify-start"
            style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
          >
            <div className="w-[174mm] mx-auto text-black" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
              <div dangerouslySetInnerHTML={{ __html: combinedHtml }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // FORM VIEW
  if (viewMode === 'form') {
    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-16 animate-in fade-in duration-300">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="p-2.5 rounded-ios bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors cursor-pointer"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                {editingReport ? 'Edit Pelaporan Bencana' : 'Formulir Pelaporan Bencana'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Isian formulir sesuai format resmi Laporan Kebencanaan Kementerian.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="px-4 py-2.5 rounded-ios border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 font-bold text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => handleSaveReport(false)}
              className="px-5 py-2.5 rounded-ios bg-slate-900 dark:bg-white/10 text-white font-bold text-xs hover:opacity-90 transition-all cursor-pointer"
            >
              Simpan
            </button>
            <button
              type="button"
              onClick={() => handleSaveReport(true)}
              className="px-5 py-2.5 rounded-ios text-white font-bold text-xs shadow-sm hover:opacity-95 transition-all flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: settings.themeColor }}
            >
              <FileText size={15} />
              <span>Simpan & Lihat PDF</span>
            </button>
          </div>
        </div>

        {/* SECTION 1: DETAIL BENCANA */}
        <section className="bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl rounded-ios-lg border border-white/80 dark:border-white/10 shadow-sm p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-white/5 pb-3">
            <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
              1
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                Detail Bencana
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Informasi jenis, waktu, lokasi kejadian, dan sumber laporan.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* a. Jenis Bencana */}
            <div className="md:col-span-2 space-y-2">
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                a. Jenis Bencana*
              </label>
              <input
                type="text"
                list="preset-jenis-bencana"
                placeholder="Contoh: Angin Kencang, Banjir, Kebakaran..."
                value={jenisBencana}
                onChange={e => setJenisBencana(e.target.value)}
                className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <datalist id="preset-jenis-bencana">
                {PRESET_JENIS_BENCANA.map(item => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {PRESET_JENIS_BENCANA.slice(0, 6).map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setJenisBencana(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                      jenisBencana === preset
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-blue-400'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* b. Waktu */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                b. Tanggal Kejadian*
              </label>
              <input
                type="date"
                value={tanggalKejadian}
                onChange={e => setTanggalKejadian(e.target.value)}
                className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Jam / Keterangan Waktu (Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: 14.30 WIB"
                value={jamKejadian}
                onChange={e => setJamKejadian(e.target.value)}
                className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="md:col-span-2 bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-ios px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Format Waktu Tercetak di Laporan:
                </span>
                {isCustomWaktu ? (
                  <input
                    type="text"
                    value={waktuKejadianCustom}
                    onChange={e => setWaktuKejadianCustom(e.target.value)}
                    className="mt-1 w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none"
                  />
                ) : (
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {computedWaktu}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isCustomWaktu) {
                    setWaktuKejadianCustom(computedWaktu);
                  }
                  setIsCustomWaktu(!isCustomWaktu);
                }}
                className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
              >
                {isCustomWaktu ? 'Gunakan Format Otomatis' : 'Edit Teks Waktu'}
              </button>
            </div>

            {/* c. Lokasi: Kecamatan & Desa (Bertingkat) */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                c. Lokasi — Kecamatan*
              </label>
              <select
                value={kecamatan}
                onChange={e => {
                  const nextKec = e.target.value;
                  setKecamatan(nextKec);
                  const validDesa = getDesaByKecamatan(nextKec).some(
                    d => d.nama.toLowerCase() === desa.toLowerCase()
                  );
                  if (!validDesa) {
                    setDesa('');
                  }
                }}
                className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
              >
                <option value="" className="bg-white dark:bg-slate-900">-- Pilih Kecamatan --</option>
                {kecamatan && !KECAMATAN_BLORA_LIST.includes(kecamatan) && (
                  <option value={kecamatan} className="bg-white dark:bg-slate-900">{kecamatan}</option>
                )}
                {KECAMATAN_BLORA_LIST.map(k => (
                  <option key={k} value={k} className="bg-white dark:bg-slate-900">
                    Kec. {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                c. Lokasi — Desa / Kelurahan*
              </label>
              {(() => {
                const desaOptions = getDesaByKecamatan(kecamatan);
                const hasLegacyDesa = Boolean(
                  desa && !desaOptions.some(d => d.nama.toLowerCase() === desa.toLowerCase())
                );
                return (
                  <select
                    value={desa}
                    disabled={!kecamatan}
                    onChange={e => setDesa(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <option value="" className="bg-white dark:bg-slate-900">
                      {!kecamatan
                        ? '-- Pilih Kecamatan Terlebih Dahulu --'
                        : `-- Pilih Desa / Kelurahan (${desaOptions.length}) --`}
                    </option>
                    {hasLegacyDesa && (
                      <option value={desa} className="bg-white dark:bg-slate-900">{desa}</option>
                    )}
                    {desaOptions.map(item => (
                      <option key={`${item.kecamatan}-${item.nama}-${item.status}`} value={item.nama} className="bg-white dark:bg-slate-900">
                        {item.nama} ({item.status})
                      </option>
                    ))}
                  </select>
                );
              })()}
            </div>

            {/* d. Sumber */}
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                d. Sumber Laporan
              </label>
              <input
                type="text"
                list="preset-sumber-laporan"
                placeholder="Contoh: Laporan Pemerintah Desa / Tagana / BPBD Kab. Blora"
                value={sumberLaporan}
                onChange={e => setSumberLaporan(e.target.value)}
                className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <datalist id="preset-sumber-laporan">
                <option value="Pemerintah Desa" />
                <option value="BPBD Kab. Blora" />
                <option value="TAGANA Kab. Blora" />
                <option value="TKSK Kecamatan" />
                <option value="Laporan Masyarakat" />
              </datalist>
            </div>
          </div>
        </section>

        {/* SECTION 2 & 3: CATATAN & KRONOLOGI KEJADIAN */}
        <section className="bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl rounded-ios-lg border border-white/80 dark:border-white/10 shadow-sm p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                2
              </span>
              <label className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                Catatan Kejadian
              </label>
            </div>
            <textarea
              rows={3}
              placeholder="Tuliskan deskripsi ringkas catatan kejadian bencana..."
              value={catatanKejadian}
              onChange={e => setCatatanKejadian(e.target.value)}
              className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/5">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                3
              </span>
              <label className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                Kronologi Kejadian
              </label>
            </div>
            <textarea
              rows={4}
              placeholder="Uraikan kronologi kejadian secara berurutan (waktu mulai, penyebab, kondisi di lapangan)..."
              value={kronologiKejadian}
              onChange={e => setKronologiKejadian(e.target.value)}
              className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </section>

        {/* SECTION 4: DAMPAK BENCANA */}
        <section className="bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl rounded-ios-lg border border-white/80 dark:border-white/10 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-white/5 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                4
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                  Dampak Bencana
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Isi data korban dan kerusakan per wilayah. Klik "Tambah Dampak Bencana" untuk menambah baris.
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-white/10 rounded-ios">
            <table className="w-full text-xs text-left min-w-[780px]">
              <thead className="bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px] border-b border-slate-200 dark:border-white/10">
                <tr>
                  <th className="px-3 py-3 text-center w-10">No</th>
                  <th className="px-3 py-3 w-[18%]">Wilayah (Dukuh/RT/RW)</th>
                  <th className="px-3 py-3 w-[22%]">Nama Korban</th>
                  <th className="px-3 py-3 text-center">Jml Warga Terdampak</th>
                  <th className="px-3 py-3 text-center">Jml Rumah Terdampak</th>
                  <th className="px-3 py-3 text-center">Korban Luka</th>
                  <th className="px-3 py-3 text-center">Korban MD</th>
                  <th className="px-3 py-3 text-center w-12">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {dampakBencana.map((row, idx) => (
                  <tr key={row.id} className="bg-white dark:bg-transparent">
                    <td className="px-3 py-2.5 text-center font-bold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="text"
                        placeholder="Contoh: Dk. Krajan RT 02"
                        value={row.wilayah}
                        onChange={e => handleImpactChange(row.id, 'wilayah', e.target.value)}
                        className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="text"
                        placeholder="Nama Korban / KK"
                        value={row.namaKorban}
                        onChange={e => handleImpactChange(row.id, 'namaKorban', e.target.value)}
                        className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        min={0}
                        value={row.jumlahWargaTerdampak}
                        onChange={e =>
                          handleImpactChange(
                            row.id,
                            'jumlahWargaTerdampak',
                            Math.max(0, parseInt(e.target.value, 10) || 0)
                          )
                        }
                        className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-2 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        min={0}
                        value={row.jumlahRumahTerdampak}
                        onChange={e =>
                          handleImpactChange(
                            row.id,
                            'jumlahRumahTerdampak',
                            Math.max(0, parseInt(e.target.value, 10) || 0)
                          )
                        }
                        className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-2 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        min={0}
                        value={row.korbanLuka}
                        onChange={e =>
                          handleImpactChange(
                            row.id,
                            'korbanLuka',
                            Math.max(0, parseInt(e.target.value, 10) || 0)
                          )
                        }
                        className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-2 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        min={0}
                        value={row.korbanMD}
                        onChange={e =>
                          handleImpactChange(
                            row.id,
                            'korbanMD',
                            Math.max(0, parseInt(e.target.value, 10) || 0)
                          )
                        }
                        className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-2 text-xs font-bold text-center tabular-nums text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                      />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveImpactRow(row.id)}
                        disabled={dampakBencana.length <= 1}
                        className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg disabled:opacity-30 cursor-pointer"
                        title="Hapus Baris"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            onClick={handleAddImpactRow}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-ios bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40 font-bold text-xs hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-all cursor-pointer"
          >
            <Plus size={15} />
            <span>Tambah Dampak Bencana</span>
          </button>
        </section>

        {/* SECTION 5: UPAYA YANG TELAH DILAKUKAN */}
        <section className="bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl rounded-ios-lg border border-white/80 dark:border-white/10 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-white/5 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                5
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                  Upaya yang Telah Dilakukan
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Poin 3 otomatis mengisi Desa, Kecamatan, dan Nama Korban dari inputan di atas.
                </p>
              </div>
            </div>
            {isUpaya3Edited && (
              <button
                type="button"
                onClick={() => setIsUpaya3Edited(false)}
                className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={12} /> Reset Otomatis Poin 3
              </button>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <span className="text-xs font-bold text-slate-500 pt-2.5 w-5">1.</span>
              <input
                type="text"
                value={upaya1}
                onChange={e => setUpaya1(e.target.value)}
                className="flex-1 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex items-start gap-3">
              <span className="text-xs font-bold text-slate-500 pt-2.5 w-5">2.</span>
              <input
                type="text"
                value={upaya2}
                onChange={e => setUpaya2(e.target.value)}
                className="flex-1 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex items-start gap-3">
              <span className="text-xs font-bold text-slate-500 pt-2.5 w-5">3.</span>
              <textarea
                rows={2}
                value={computedUpaya3}
                onChange={e => {
                  setIsUpaya3Edited(true);
                  setUpaya3Custom(e.target.value);
                }}
                className="flex-1 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </section>

        {/* SECTION 6: BANTUAN YANG DISALURKAN (TARIK DARI INPUTAN PENGELUARAN) */}
        <section className="bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl rounded-ios-lg border border-white/80 dark:border-white/10 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-white/5 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                6
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                  Bantuan yang Disalurkan (Dari Inputan Pengeluaran)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Jika penyaluran belum dilakukan, biarkan kosong (0 item) lalu simpan laporan ini. Nantinya nama korban dapat ditarik dari Menu Barang Keluar dan tabel bantuan otomatis terisi.
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 shrink-0">
              {selectedOutboundIds.length} Pengeluaran Dipilih
            </span>
          </div>

          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari transaksi barang keluar berdasarkan nama penerima, alamat, tanggal, atau bencana..."
              value={outboundSearch}
              onChange={e => setOutboundSearch(e.target.value)}
              className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-ios pl-10 pr-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 border border-slate-100 dark:border-white/5 rounded-ios p-2 bg-slate-50/60 dark:bg-black/20">
            {selectableOutbounds.length > 0 ? (
              selectableOutbounds.map(tx => {
                const isSelected = selectedOutboundIds.includes(tx.id);
                const txTotal = (tx.items || []).reduce((acc, it) => {
                  const p = products.find(prod => prod.id === it.productId);
                  return acc + (Number(it.jumlah) || 0) * (p?.harga || 0);
                }, 0);
                const linkedElsewhere =
                  tx.disasterReportId &&
                  tx.disasterReportId !== editingReport?.id &&
                  !isSelected;

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => toggleOutboundSelection(tx.id)}
                    className={`w-full text-left p-3 rounded-ios border transition-all flex items-start justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-900/25 border-blue-400 dark:border-blue-600'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-white/5 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center mt-0.5 shrink-0 ${
                          isSelected
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-slate-300 dark:border-white/20 bg-white dark:bg-white/5'
                        }`}
                      >
                        {isSelected && <Check size={13} />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {tx.penerima}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            • {formatIndoDate(tx.tanggal)}
                          </span>
                          {linkedElsewhere && (
                            <span className="text-[9px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 px-1.5 py-0.5 rounded">
                              Sudah tertaut ke laporan lain
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {tx.alamat || '-'}
                          {tx.subJenisBencana || tx.jenisBencana
                            ? ` • ${tx.subJenisBencana === 'lainnya (sebutkan)' ? tx.keteranganBencana : tx.subJenisBencana || tx.jenisBencana}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                        Rp {txTotal.toLocaleString('id-ID')}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-400">
                        {(tx.items || []).length} item
                      </p>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                Belum ada transaksi pengeluaran yang cocok. Anda tetap bisa menyimpan laporan dan menautkan pengeluaran nanti.
              </div>
            )}
          </div>

          {/* Preview Tabel Bantuan */}
          <div className="overflow-x-auto border border-slate-200 dark:border-white/10 rounded-ios">
            <table className="w-full text-xs text-left min-w-[600px]">
              <thead className="bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px] border-b border-slate-200 dark:border-white/10">
                <tr>
                  <th className="px-4 py-2.5 text-center w-12">No</th>
                  <th className="px-4 py-2.5">Nama Barang</th>
                  <th className="px-4 py-2.5 text-center">Jumlah</th>
                  <th className="px-4 py-2.5 text-center">Satuan</th>
                  <th className="px-4 py-2.5 text-right">Harga</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {aidSummary.items.length > 0 ? (
                  aidSummary.items.map((it, idx) => (
                    <tr key={it.productId}>
                      <td className="px-4 py-2.5 text-center font-bold text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200">
                        {it.namaBarang}
                      </td>
                      <td className="px-4 py-2.5 text-center font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                        {it.jumlah}
                      </td>
                      <td className="px-4 py-2.5 text-center text-slate-500 uppercase text-[10px]">
                        {it.satuan}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-500 tabular-nums">
                        Rp {it.harga.toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        Rp {it.total.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-400 italic">
                      Pilih satu atau lebih transaksi pengeluaran di atas untuk menarik data barang bantuan.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-slate-50 dark:bg-white/5 border-t border-slate-200 dark:border-white/10 font-bold">
                <tr>
                  <td colSpan={5} className="px-4 py-2.5 text-right text-slate-700 dark:text-slate-300">
                    Grand Total
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-white tabular-nums">
                    Rp {aidSummary.grandTotal.toLocaleString('id-ID')}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* SECTION 7: DOKUMENTASI */}
        <section className="bg-white/90 dark:bg-slate-900/85 backdrop-blur-xl rounded-ios-lg border border-white/80 dark:border-white/10 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-white/5 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                7
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                  Dokumentasi Penyaluran & Kejadian
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Otomatis menarik foto dokumentasi yang sudah diunggah pada transaksi Barang Keluar tertaut (atau unggah tambahan di sini).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
              <label className="relative overflow-hidden flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-ios bg-blue-600 text-white font-bold text-xs cursor-pointer hover:bg-blue-700 transition-all shadow-xs min-h-[40px]">
                {isProcessingDoc ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                <span>{isProcessingDoc ? 'Memproses...' : 'Pilih / Ambil Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  disabled={isProcessingDoc}
                  onChange={async (e) => {
                    const files = e.target.files;
                    if (!files || files.length === 0) {
                      e.target.value = '';
                      return;
                    }
                    setIsProcessingDoc(true);
                    setDocUploadError(null);
                    try {
                      const uploaded = await compressImagesForUpload(files);
                      setDokumentasi(prev => [...prev, ...uploaded]);
                    } catch (err: any) {
                      setDocUploadError(err?.message || 'Gagal memproses foto dokumentasi.');
                    } finally {
                      setIsProcessingDoc(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
              <label className="relative overflow-hidden hidden sm:inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-ios bg-blue-50 dark:bg-blue-900/25 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40 font-bold text-xs cursor-pointer hover:bg-blue-100 transition-all min-h-[40px]">
                <Upload size={14} />
                <span>Multi Foto</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  disabled={isProcessingDoc}
                  onChange={async (e) => {
                    const files = e.target.files;
                    if (!files || files.length === 0) {
                      e.target.value = '';
                      return;
                    }
                    setIsProcessingDoc(true);
                    setDocUploadError(null);
                    try {
                      const uploaded = await compressImagesForUpload(files);
                      setDokumentasi(prev => [...prev, ...uploaded]);
                    } catch (err: any) {
                      setDocUploadError(err?.message || 'Gagal memproses foto dokumentasi.');
                    } finally {
                      setIsProcessingDoc(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          </div>

          {docUploadError && (
            <div className="p-3 rounded-ios bg-rose-50 dark:bg-rose-900/25 border border-rose-200 dark:border-rose-800/40 text-rose-700 dark:text-rose-300 text-xs font-bold">
              {docUploadError}
            </div>
          )}

          {(() => {
            const pulledPhotos = linkedOutboundTxs.flatMap(tx =>
              (tx.images || []).map((src, idx) => ({
                src,
                label: `Penyaluran: ${tx.penerima} (${formatIndoDate(tx.tanggal)}) #${idx + 1}`
              }))
            );
            const hasAny = pulledPhotos.length > 0 || dokumentasi.length > 0;

            if (!hasAny) {
              return (
                <div className="p-6 border-2 border-dashed border-slate-200 dark:border-white/10 rounded-ios text-center text-slate-400 dark:text-slate-500 text-xs">
                  <Camera size={28} className="mx-auto mb-1.5 opacity-40" />
                  <p className="font-semibold">Belum ada foto dokumentasi.</p>
                  <p className="text-[11px] mt-0.5">
                    Foto yang diunggah pada transaksi Barang Keluar tertaut akan otomatis muncul di poin 7 format laporan PDF.
                  </p>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {pulledPhotos.map((p, idx) => (
                  <div key={`pulled-${idx}`} className="rounded-ios border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/40 dark:bg-emerald-950/20 overflow-hidden">
                    <div className="aspect-video bg-slate-100 dark:bg-black/30 overflow-hidden">
                      <img src={p.src} alt={p.label} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                    <div className="p-2">
                      <span className="text-[9px] font-extrabold text-emerald-700 dark:text-emerald-300 uppercase block">
                        Dari Barang Keluar
                      </span>
                      <p className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 truncate" title={p.label}>
                        {p.label}
                      </p>
                    </div>
                  </div>
                ))}
                {dokumentasi.map((src, idx) => (
                  <div key={`extra-${idx}`} className="relative rounded-ios border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 overflow-hidden">
                    <div className="aspect-video bg-slate-100 dark:bg-black/30 overflow-hidden">
                      <img src={src} alt={`Tambahan ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setDokumentasi(prev => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 shadow-sm cursor-pointer"
                      title="Hapus Foto"
                    >
                      <Trash2 size={12} />
                    </button>
                    <div className="p-2">
                      <span className="text-[9px] font-extrabold text-blue-600 dark:text-blue-400 uppercase block">
                        Foto Tambahan
                      </span>
                      <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                        Dokumentasi #{idx + 1}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </section>

        {/* Bottom Save Actions */}
        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="px-6 py-3 rounded-ios border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 font-bold text-xs cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => handleSaveReport(false)}
            className="px-6 py-3 rounded-ios bg-slate-900 dark:bg-white/10 text-white font-bold text-xs hover:opacity-90 transition-all cursor-pointer"
          >
            Simpan Laporan
          </button>
          <button
            type="button"
            onClick={() => handleSaveReport(true)}
            className="px-8 py-3 rounded-ios text-white font-bold text-xs shadow-sm hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: settings.themeColor }}
          >
            <FileText size={16} />
            <span>Simpan & Unduh / Cetak PDF</span>
          </button>
        </div>
      </div>
    );
  }

  // LIST VIEW
  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 md:gap-4">
        <div className="hidden md:block">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Pelaporan Bencana
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-extrabold text-[11px] border border-blue-200/50 dark:border-blue-800/40">
              Tahun {selectedYear}
            </span>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
            Pendataan kejadian bencana untuk penyaluran logistik & laporan resmi Kementerian.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={() => navigate('/dashboard/berita-acara')}
            className="flex items-center justify-center gap-1.5 sm:gap-2 bg-white dark:bg-[#0f1a34] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 px-3 sm:px-4 py-2.5 rounded-xl font-bold shadow-xs hover:bg-slate-50 dark:hover:bg-white/5 transition-all active:scale-95 text-xs cursor-pointer whitespace-nowrap"
          >
            <FileText size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate">Menu BA & Laporan</span>
          </button>
          {hasPermission('pelaporan_bencana', 'add') && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="flex items-center justify-center gap-1.5 sm:gap-2 text-white px-3 sm:px-5 py-2.5 rounded-xl font-bold shadow-sm text-xs transition-all active:scale-95 cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: settings.themeColor }}
            >
              <Plus size={16} className="shrink-0" />
              <span className="truncate">Buat Laporan</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Data Container */}
      <div className="bg-white dark:bg-[#0f1a34] rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-[0_6px_24px_rgba(15,23,42,0.03)] overflow-hidden theme-transition w-full">
        <div className="px-3.5 sm:px-5 py-3.5 border-b border-slate-100 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari bencana, desa, kecamatan, korban..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full text-xs font-semibold bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-xl pl-9 pr-8 py-2.5 outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 dark:text-slate-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filterMonth}
              onChange={e => setFilterMonth(e.target.value)}
              className="flex-1 sm:flex-none text-xs font-bold bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-xl px-3 py-2.5 outline-none text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="All" className="bg-white dark:bg-slate-900">Semua Bulan</option>
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx.toString()} className="bg-white dark:bg-slate-900">
                  {m}
                </option>
              ))}
            </select>
            {(searchQuery || filterMonth !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterMonth('All');
                }}
                className="px-3 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-bold cursor-pointer shrink-0"
              >
                Reset
              </button>
            )}
            <div className="px-2.5 py-2.5 rounded-xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap shrink-0">
              {filteredReports.length} data
            </div>
          </div>
        </div>

        {/* MOBILE CARD VIEW */}
        <div className="md:hidden p-3 space-y-3 bg-slate-50/60 dark:bg-black/15">
          {filteredReports.map((report) => {
            const linked = getLinkedOutboundsForReport(report);
            const { items: aidItems, grandTotal } = aggregateAidItems(linked, products);
            const totalWarga = (report.dampakBencana || []).reduce(
              (acc, d) => acc + (Number(d.jumlahWargaTerdampak) || 0),
              0
            );
            const totalRumah = (report.dampakBencana || []).reduce(
              (acc, d) => acc + (Number(d.jumlahRumahTerdampak) || 0),
              0
            );
            const korbanNames = (report.dampakBencana || [])
              .map(d => d.namaKorban)
              .filter(Boolean)
              .join(', ');
            const docCount = collectReportDocumentationPhotos(report, linked).length;

            return (
              <div
                key={report.id}
                className="bg-white dark:bg-[#101c38] rounded-2xl p-4 border border-slate-200/80 dark:border-white/10 shadow-xs space-y-3"
              >
                {/* Header: Jenis Bencana & Tanggal */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-white leading-snug">
                      {report.jenisBencana}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                      <MapPin size={12} className="shrink-0 text-blue-500" />
                      <span className="truncate">Ds. {report.desa || '-'}, Kec. {report.kecamatan || '-'}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {formatIndoDate(report.tanggalKejadian)}
                    </p>
                    {report.jamKejadian && (
                      <p className="text-[10px] text-slate-400">{report.jamKejadian}</p>
                    )}
                  </div>
                </div>

                {/* Victim Names */}
                {korbanNames && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-white/[0.04] px-3 py-1.5 rounded-xl truncate">
                    <span className="font-semibold text-slate-400 mr-1">Korban:</span>
                    <span className="font-bold">{korbanNames}</span>
                  </p>
                )}

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-0.5">
                  <div className="bg-slate-50/80 dark:bg-white/[0.03] rounded-xl p-2.5 border border-slate-100 dark:border-white/5">
                    <p className="text-[10px] font-semibold text-slate-400">Dampak Bencana</p>
                    <p className="font-extrabold text-slate-800 dark:text-slate-100 mt-0.5 tabular-nums">
                      {totalWarga} Warga · {totalRumah} Rumah
                    </p>
                  </div>
                  <div className="bg-slate-50/80 dark:bg-white/[0.03] rounded-xl p-2.5 border border-slate-100 dark:border-white/5">
                    <p className="text-[10px] font-semibold text-slate-400">Bantuan Logistik</p>
                    {linked.length > 0 ? (
                      <p className="font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums truncate">
                        Rp {grandTotal.toLocaleString('id-ID')}
                      </p>
                    ) : (
                      <p className="font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                        0 item disalurkan
                      </p>
                    )}
                  </div>
                </div>

                {/* Secondary info line if linked or has docs */}
                {(linked.length > 0 || docCount > 0) && (
                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                    <span>
                      {linked.length > 0 ? `${linked.length} pengeluaran · ${aidItems.length} jenis barang` : 'Belum tertaut pengeluaran'}
                    </span>
                    {docCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-bold">
                        <ImageIcon size={11} /> {docCount} Foto
                      </span>
                    )}
                  </div>
                )}

                {/* Card Actions */}
                <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewReport(report);
                      setViewMode('preview');
                    }}
                    className="flex-1 min-h-[38px] px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                  >
                    <Eye size={14} />
                    <span>Lihat / PDF</span>
                  </button>
                  {hasPermission('pelaporan_bencana', 'edit') && (
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(report)}
                      className="min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                    >
                      <Edit2 size={14} />
                      <span>Edit</span>
                    </button>
                  )}
                  {hasPermission('pelaporan_bencana', 'delete') && (
                    <button
                      type="button"
                      onClick={() => handleDeleteReport(report)}
                      className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                      title="Hapus Laporan"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {filteredReports.length === 0 && (
            <div className="py-12 px-4 text-center text-slate-400 dark:text-slate-500">
              <AlertTriangle size={28} className="mx-auto mb-2 opacity-40" />
              <p className="font-semibold text-sm">
                Belum ada pelaporan bencana pada periode ini.
              </p>
              {hasPermission('pelaporan_bencana', 'add') && (
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="mt-3 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: settings.themeColor }}
                >
                  <Plus size={14} /> Buat Laporan Pertama
                </button>
              )}
            </div>
          )}
        </div>

        {/* DESKTOP TABLE VIEW */}
        <div className="hidden md:block overflow-x-auto w-full">
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead className="bg-slate-50/70 dark:bg-white/5 text-slate-500 dark:text-slate-400 font-bold text-[10px] border-b dark:border-white/5 uppercase tracking-wide">
              <tr>
                <th className="px-4 sm:px-6 py-3.5 text-center w-12">No.</th>
                <th className="px-4 sm:px-6 py-3.5">Waktu Kejadian</th>
                <th className="px-4 sm:px-6 py-3.5">Jenis & Lokasi Bencana</th>
                <th className="px-4 sm:px-6 py-3.5">Dampak</th>
                <th className="px-4 sm:px-6 py-3.5">Bantuan Logistik</th>
                <th className="px-4 sm:px-6 py-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {filteredReports.map((report, idx) => {
                const linked = getLinkedOutboundsForReport(report);
                const { items: aidItems, grandTotal } = aggregateAidItems(linked, products);
                const totalWarga = (report.dampakBencana || []).reduce(
                  (acc, d) => acc + (Number(d.jumlahWargaTerdampak) || 0),
                  0
                );
                const totalRumah = (report.dampakBencana || []).reduce(
                  (acc, d) => acc + (Number(d.jumlahRumahTerdampak) || 0),
                  0
                );
                const korbanNames = (report.dampakBencana || [])
                  .map(d => d.namaKorban)
                  .filter(Boolean)
                  .join(', ');

                return (
                  <tr
                    key={report.id}
                    className="hover:bg-blue-50/40 dark:hover:bg-blue-900/10 transition-colors"
                  >
                    <td className="px-4 sm:px-6 py-4 text-center text-xs font-bold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 sm:px-6 py-4 text-xs">
                      <p className="font-bold text-slate-800 dark:text-slate-100">
                        {formatIndoDate(report.tanggalKejadian)}
                      </p>
                      {report.jamKejadian && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {report.jamKejadian}
                        </p>
                      )}
                    </td>
                    <td className="px-4 sm:px-6 py-4">
                      <p className="font-bold text-slate-900 dark:text-white text-xs">
                        {report.jenisBencana}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                        <MapPin size={11} className="shrink-0 text-blue-500" />
                        <span>
                          Ds. {report.desa || '-'}, Kec. {report.kecamatan || '-'}
                        </span>
                      </p>
                      {korbanNames && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[240px] mt-0.5">
                          Korban: {korbanNames}
                        </p>
                      )}
                    </td>
                    <td className="px-4 sm:px-6 py-4 text-xs">
                      <div className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-300 font-semibold tabular-nums">
                        <span>{totalWarga} Warga • {totalRumah} Rumah</span>
                        <span className="text-[10px] text-slate-400">
                          {(report.dampakBencana || []).length} baris data dampak
                        </span>
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-4 text-xs">
                      {(() => {
                        const docCount = collectReportDocumentationPhotos(report, linked).length;
                        return (
                          <div className="space-y-1">
                            {linked.length > 0 ? (
                              <div>
                                <p className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  Rp {grandTotal.toLocaleString('id-ID')}
                                </p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {linked.length} pengeluaran • {aidItems.length} jenis barang
                                </p>
                              </div>
                            ) : (
                              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold block">
                                Barang disalurkan: 0 item
                              </span>
                            )}
                            {docCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 dark:text-blue-400">
                                <ImageIcon size={11} />
                                {docCount} Foto Dokumentasi
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-4 sm:px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewReport(report);
                            setViewMode('preview');
                          }}
                          className="px-3 py-1.5 rounded-ios bg-blue-50 dark:bg-blue-900/25 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white font-bold text-[10px] uppercase transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="Lihat & Cetak PDF"
                        >
                          <Eye size={13} />
                          <span>PDF</span>
                        </button>
                        {hasPermission('pelaporan_bencana', 'edit') && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(report)}
                            className="p-1.5 rounded-ios bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors cursor-pointer"
                            title="Edit Laporan"
                          >
                            <Edit2 size={14} />
                          </button>
                        )}
                        {hasPermission('pelaporan_bencana', 'delete') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReport(report)}
                            className="p-1.5 rounded-ios bg-rose-50 dark:bg-rose-950/30 text-rose-500 hover:bg-rose-500 hover:text-white transition-colors cursor-pointer"
                            title="Hapus Laporan"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredReports.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 dark:text-slate-500">
                    <AlertTriangle size={28} className="mx-auto mb-2 opacity-40" />
                    <p className="font-semibold text-sm">
                      Belum ada pelaporan bencana pada periode ini.
                    </p>
                    {hasPermission('pelaporan_bencana', 'add') && (
                      <button
                        type="button"
                        onClick={handleOpenCreate}
                        className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-ios text-white text-xs font-bold cursor-pointer"
                        style={{ backgroundColor: settings.themeColor }}
                      >
                        <Plus size={14} /> Buat Laporan Bencana Pertama
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PelaporanBencana;
