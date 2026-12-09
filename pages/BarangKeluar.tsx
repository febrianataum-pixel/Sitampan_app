
import React, { useState, useRef, useEffect } from 'react';
import { useInventory } from '../App';
import { 
  Plus, 
  Trash2, 
  X, 
  AlertCircle, 
  Edit2, 
  Copy, 
  Eye, 
  MapPin, 
  Calendar, 
  User, 
  Search, 
  ChevronDown, 
  ChevronUp,
  ArrowUpDown,
  Camera, 
  Upload, 
  CheckCircle2, 
  Clock,
  Image as ImageIcon,
  Loader2,
  FileText,
  TrendingUp,
  QrCode,
  AlertTriangle,
  Users,
  Check
} from 'lucide-react';
import { OutboundTransaction, OutboundItem, formatIndoDate, Product, MONTHS } from '../types';
import { generateReportPDF } from '../services/pdfService';
import { QrPintuGudangModal } from '../components/QrPintuGudangModal';
import { compressImagesForUpload } from '../utils/imageUpload';

type SortKey = 'tanggal' | 'penerima' | 'alamat';

const BarangKeluar: React.FC = () => {
  const { products, outbound, setOutbound, disasterReports, setDisasterReports, calculateStock, settings, hasPermission, selectedYear } = useInventory();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [editingTx, setEditingTx] = useState<OutboundTransaction | null>(null);
  const [viewingTx, setViewingTx] = useState<OutboundTransaction | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [uploadingTxId, setUploadingTxId] = useState<string | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  
  const [searchQueries, setSearchQueries] = useState<Record<string, string>>({});
  const [activeSearchId, setActiveSearchId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMonth, setFilterMonth] = useState<string>('All');
  const [filterDisaster, setFilterDisaster] = useState<string>('All');

  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({
    key: 'tanggal',
    direction: 'desc'
  });

  const canModifyPhotos = hasPermission('keluar', 'edit') || hasPermission('keluar', 'delete');

  const [generalData, setGeneralData] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    const initialTanggal = selectedYear && !today.startsWith(selectedYear) ? `${selectedYear}-${today.slice(5)}` : today;
    return {
      penerima: '',
      tanggal: initialTanggal,
      alamat: '',
      jenisBencana: '',
      subJenisBencana: '',
      keteranganBencana: '',
      disasterReportId: ''
    };
  });

  const disasterCategories = [
    { 
      name: 'Bencana Alam', 
      subs: ['Gempa Bumi', 'Letusan Gunung', 'Angin Kencang', 'Banjir', 'Tanah Longsor', 'lainnya (sebutkan)'] 
    },
    { 
      name: 'Bencana Non Alam', 
      subs: ['Kebakaran akibat korsleting listrik', 'kecelakaan industri', 'pencemaran lingkungan', 'wabah penyakit', 'lainnya (sebutkan)'] 
    },
    { 
      name: 'Bencana Sosial', 
      subs: ['Kerusuhan', 'konflik antarkelompok', 'aksi kekerasan yang merusak ketertiban masyarakat', 'lainnya (sebutkan)'] 
    }
  ];

  const mapReportJenisToCategories = (reportJenis?: string) => {
    const raw = (reportJenis || '').trim();
    if (!raw) return { jenisBencana: '', subJenisBencana: '', keteranganBencana: '' };
    const lower = raw.toLowerCase();
    for (const cat of disasterCategories) {
      for (const sub of cat.subs) {
        if (sub !== 'lainnya (sebutkan)' && sub.toLowerCase() === lower) {
          return { jenisBencana: cat.name, subJenisBencana: sub, keteranganBencana: '' };
        }
      }
      if (cat.name.toLowerCase() === lower) {
        return { jenisBencana: cat.name, subJenisBencana: '', keteranganBencana: '' };
      }
    }
    if (lower.includes('banjir')) return { jenisBencana: 'Bencana Alam', subJenisBencana: 'Banjir', keteranganBencana: '' };
    if (lower.includes('angin') || lower.includes('puting')) return { jenisBencana: 'Bencana Alam', subJenisBencana: 'Angin Kencang', keteranganBencana: '' };
    if (lower.includes('longsor')) return { jenisBencana: 'Bencana Alam', subJenisBencana: 'Tanah Longsor', keteranganBencana: '' };
    if (lower.includes('gempa')) return { jenisBencana: 'Bencana Alam', subJenisBencana: 'Gempa Bumi', keteranganBencana: '' };
    if (lower.includes('kebakaran')) return { jenisBencana: 'Bencana Non Alam', subJenisBencana: 'Kebakaran akibat korsleting listrik', keteranganBencana: '' };
    if (lower.includes('sosial') || lower.includes('terlantar')) {
      return { jenisBencana: 'Bencana Sosial', subJenisBencana: 'lainnya (sebutkan)', keteranganBencana: raw };
    }
    if (lower.includes('non alam')) {
      return { jenisBencana: 'Bencana Non Alam', subJenisBencana: 'lainnya (sebutkan)', keteranganBencana: raw };
    }
    return { jenisBencana: 'Bencana Alam', subJenisBencana: 'lainnya (sebutkan)', keteranganBencana: raw };
  };

  const [items, setItems] = useState<OutboundItem[]>([
    { id: crypto.randomUUID(), productId: '', jumlah: 1 }
  ]);

  const handleOpenModal = (tx?: OutboundTransaction, duplicate = false) => {
    const today = new Date().toISOString().split('T')[0];
    const defaultDate = selectedYear && !today.startsWith(selectedYear) ? `${selectedYear}-${today.slice(5)}` : today;
    if (tx) {
      if (!duplicate) setEditingTx(tx);
      else setEditingTx(null);
      const linkedReport = disasterReports.find(r => r.id === tx.disasterReportId || (r.outboundIds || []).includes(tx.id));
      setGeneralData({ 
        penerima: tx.penerima, 
        tanggal: duplicate ? defaultDate : tx.tanggal, 
        alamat: tx.alamat,
        jenisBencana: tx.jenisBencana || '',
        subJenisBencana: tx.subJenisBencana || '',
        keteranganBencana: tx.keteranganBencana || '',
        disasterReportId: duplicate ? '' : (linkedReport?.id || tx.disasterReportId || '')
      });
      setItems((tx.items || []).map(item => ({ ...item, id: crypto.randomUUID() })));
    } else {
      setEditingTx(null);
      setGeneralData({ 
        penerima: '', 
        tanggal: defaultDate, 
        alamat: '',
        jenisBencana: '',
        subJenisBencana: '',
        keteranganBencana: '',
        disasterReportId: ''
      });
      setItems([{ id: crypto.randomUUID(), productId: '', jumlah: 1 }]);
    }
    setSearchQueries({});
    setIsModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !uploadingTxId) {
      e.target.value = '';
      return;
    }
    setIsProcessing(true);
    setUploadFeedback(null);
    try {
      const compressedImages = await compressImagesForUpload(files);
      if (compressedImages.length === 0) {
        setUploadFeedback({ type: 'error', msg: 'Tidak ada foto yang terbaca dari perangkat.' });
        return;
      }
      setOutbound((prev: OutboundTransaction[]) =>
        prev.map(tx =>
          tx.id === uploadingTxId
            ? { ...tx, images: [...(tx.images || []), ...compressedImages] }
            : tx
        )
      );
      if (viewingTx && viewingTx.id === uploadingTxId) {
        setViewingTx(prev =>
          prev ? { ...prev, images: [...(prev.images || []), ...compressedImages] } : prev
        );
      }
      setUploadFeedback({
        type: 'success',
        msg: `${compressedImages.length} foto dokumentasi berhasil disimpan.`
      });
    } catch (error: any) {
      setUploadFeedback({
        type: 'error',
        msg: error?.message || 'Gagal memproses foto dokumentasi.'
      });
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleDeletePhoto = (photoIdx: number) => {
    if (!viewingTx) return;
    const photoNumber = photoIdx + 1;
    if (!window.confirm(`Apakah Anda yakin ingin menghapus foto dokumentasi #${photoNumber}?`)) return;

    const currentImages = viewingTx.images || [];
    const newImages = currentImages.filter((_, idx) => idx !== photoIdx);
    const updatedTx: OutboundTransaction = {
      ...viewingTx,
      images: newImages
    };

    setOutbound((prev: OutboundTransaction[]) =>
      prev.map(tx => (tx.id === viewingTx.id ? updatedTx : tx))
    );
    setViewingTx(updatedTx);

    if (previewImage === currentImages[photoIdx]) {
      setPreviewImage(null);
    }
  };

  const handleDeleteAllPhotos = () => {
    if (!viewingTx || !viewingTx.images || viewingTx.images.length === 0) return;
    if (!window.confirm(`Apakah Anda yakin ingin menghapus SEMUA (${viewingTx.images.length}) foto dokumentasi untuk transaksi ini?`)) return;

    const updatedTx: OutboundTransaction = {
      ...viewingTx,
      images: []
    };

    setOutbound((prev: OutboundTransaction[]) =>
      prev.map(tx => (tx.id === viewingTx.id ? updatedTx : tx))
    );
    setViewingTx(updatedTx);
    setPreviewImage(null);
  };

  const handleUploadFromView = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0 && viewingTx) {
      setIsProcessing(true);
      setUploadFeedback(null);
      try {
        const compressedImages = await compressImagesForUpload(files);
        const updatedImages = [...(viewingTx.images || []), ...compressedImages];
        const updatedTx: OutboundTransaction = {
          ...viewingTx,
          images: updatedImages
        };
        setOutbound((prev: OutboundTransaction[]) =>
          prev.map(tx => (tx.id === viewingTx.id ? updatedTx : tx))
        );
        setViewingTx(updatedTx);
        setUploadFeedback({
          type: 'success',
          msg: `${compressedImages.length} foto berhasil ditambahkan.`
        });
      } catch (error: any) {
        setUploadFeedback({
          type: 'error',
          msg: error?.message || 'Gagal mengunggah foto.'
        });
      } finally {
        setIsProcessing(false);
        e.target.value = '';
      }
    } else {
      e.target.value = '';
    }
  };

  const handleDeleteTx = (id: string) => {
    if (confirm('Hapus transaksi ini? Stok akan disesuaikan kembali.')) {
      setOutbound(prev => prev.filter(tx => tx.id !== id));
      setDisasterReports(prev =>
        prev.map(r =>
          (r.outboundIds || []).includes(id)
            ? { ...r, outboundIds: (r.outboundIds || []).filter(oid => oid !== id) }
            : r
        )
      );
    }
  };

  const handleAddItemRow = () => {
    setItems([...items, { id: crypto.randomUUID(), productId: '', jumlah: 1 }]);
  };

  const handleItemChange = (id: string, field: keyof OutboundItem, value: any) => {
    setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.some(i => !i.productId)) return alert('Pilih semua barang!');
    for (const item of items) {
      const stock = calculateStock(item.productId);
      const originalQty = editingTx ? editingTx.items.find(i => i.productId === item.productId)?.jumlah || 0 : 0;
      const effectiveStock = stock + originalQty;
      if (item.jumlah > effectiveStock) {
        alert(`Gagal: Stok tidak mencukupi.`);
        return;
      }
    }
    const txId = editingTx ? editingTx.id : crypto.randomUUID();
    const { disasterReportId, ...restGeneral } = generalData;
    const newTransaction: OutboundTransaction = {
      id: txId,
      ...restGeneral,
      ...(disasterReportId ? { disasterReportId } : {}),
      items: items,
      images: editingTx?.images || []
    };
    if (editingTx) setOutbound(prev => prev.map(o => o.id === editingTx.id ? newTransaction : o));
    else setOutbound(prev => [...prev, newTransaction]);

    // Sync outboundIds on DisasterReport
    if (disasterReports.length > 0) {
      setDisasterReports(prev =>
        prev.map(r => {
          const hasId = (r.outboundIds || []).includes(txId);
          if (disasterReportId && r.id === disasterReportId) {
            return hasId ? r : { ...r, outboundIds: [...(r.outboundIds || []), txId] };
          }
          if (hasId && r.id !== disasterReportId) {
            return { ...r, outboundIds: (r.outboundIds || []).filter(oid => oid !== txId) };
          }
          return r;
        })
      );
    }

    setIsModalOpen(false);
  };

  const handleSort = (key: SortKey) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={12} className="text-slate-300 dark:text-slate-600" />;
    return sortConfig.direction === 'asc' ? <ChevronUp size={12} className="text-blue-500" /> : <ChevronDown size={12} className="text-blue-500" />;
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
      if (txMonthIndex.toString() !== filterMonth) return false;
    }
    if (filterDisaster !== 'All') {
      if (tx.jenisBencana !== filterDisaster) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchPenerima = tx.penerima?.toLowerCase().includes(q);
      const matchAlamat = tx.alamat?.toLowerCase().includes(q);
      const matchBencana = tx.jenisBencana?.toLowerCase().includes(q) || 
                            tx.subJenisBencana?.toLowerCase().includes(q) || 
                            tx.keteranganBencana?.toLowerCase().includes(q);
      const matchNomorSurat = (tx as any).nomorSurat?.toLowerCase().includes(q);
      const matchPemberi = (tx as any).namaPemberi?.toLowerCase().includes(q) || 
                           (tx as any).namaPengemudi?.toLowerCase().includes(q) || 
                           (tx as any).nomorPolisi?.toLowerCase().includes(q);
      const matchItems = tx.items?.some(item => {
        const p = products.find(prod => prod.id === item.productId);
        return p?.namaBarang?.toLowerCase().includes(q) || p?.kodeBarang?.toLowerCase().includes(q);
      });
      if (!matchPenerima && !matchAlamat && !matchBencana && !matchNomorSurat && !matchPemberi && !matchItems) {
        return false;
      }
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

  const grandTotal = sortedOutbound.reduce((acc, tx) => {
    const txTotal = (tx.items || []).reduce((t, item) => {
      const p = products.find(prod => prod.id === item.productId);
      return t + ((item.jumlah || 0) * (p?.harga || 0));
    }, 0);
    return acc + txTotal;
  }, 0);

  const handleExportPDF = () => {
    const columns = [
      { header: 'No', dataKey: 'no', align: 'center' as const },
      { header: 'Tanggal', dataKey: 'tanggal' },
      { header: 'Penerima', dataKey: 'penerima' },
      { header: 'Alamat', dataKey: 'alamat' },
      { header: 'Jenis Bencana', dataKey: 'bencana' },
      { header: 'Total Nilai', dataKey: 'total', align: 'right' as const, format: (v: any) => `Rp ${v.toLocaleString('id-ID')}` }
    ];

    const data = sortedOutbound.map((o, idx) => {
      const total = o.items.reduce((t, item) => {
        const p = products.find(prod => prod.id === item.productId);
        return t + (item.jumlah * (p?.harga || 0));
      }, 0);
      return {
        no: idx + 1,
        tanggal: formatIndoDate(o.tanggal),
        penerima: o.penerima,
        alamat: o.alamat || '-',
        bencana: o.jenisBencana || '-',
        total: total
      };
    });

    generateReportPDF('LOG BARANG KELUAR', columns, data, settings, undefined, {
      label: 'GRAND TOTAL',
      value: `Rp ${grandTotal.toLocaleString('id-ID')}`
    });
  };

  const getFilteredAvailableProducts = (currentRowId: string) => {
    const currentItem = items.find(it => it.id === currentRowId);
    return [...products]
      .filter(p => {
        const stock = calculateStock(p.id);
        const isAlreadyInThisTx = editingTx?.items.some(i => i.productId === p.id);
        const isCurrentSelected = currentItem?.productId === p.id;
        return stock > 0 || isAlreadyInThisTx || isCurrentSelected;
      })
      .sort((a, b) => a.namaBarang.localeCompare(b.namaBarang));
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 md:gap-4">
        <div className="hidden md:block">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Barang Keluar</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-extrabold text-[11px] border border-blue-200/50 dark:border-blue-800/40">
              Tahun {selectedYear}
            </span>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Manajemen distribusi dan pengurutan data.</p>
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <button 
            type="button"
            onClick={() => setIsQrModalOpen(true)} 
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-indigo-50 dark:bg-indigo-900/25 border border-indigo-200/70 dark:border-indigo-800/40 text-indigo-700 dark:text-indigo-300 px-3 sm:px-4 py-2.5 rounded-xl font-bold shadow-xs hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-all active:scale-95 text-xs cursor-pointer whitespace-nowrap"
            title="Tampilkan / Cetak Barcode QR Pintu Gudang"
          >
            <QrCode size={15} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="sm:hidden">QR Gudang</span>
            <span className="hidden sm:inline">Barcode Pintu Gudang</span>
          </button>
          <button onClick={handleExportPDF} className="flex items-center justify-center gap-1.5 bg-red-50 dark:bg-red-900/20 border border-red-200/70 dark:border-red-900/30 text-red-700 dark:text-red-400 px-3.5 sm:px-4 py-2.5 rounded-xl font-bold shadow-xs hover:bg-red-100 transition-all active:scale-95 text-xs cursor-pointer whitespace-nowrap shrink-0">
            <FileText size={15} className="shrink-0" />
            <span>PDF</span>
          </button>
          {hasPermission('keluar', 'add') && (
            <button onClick={() => handleOpenModal()} className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 text-white px-4 sm:px-5 py-2.5 rounded-xl font-bold shadow-sm text-xs transition-all active:scale-95 cursor-pointer whitespace-nowrap" style={{ backgroundColor: settings.themeColor }}>
              <Plus size={16} className="shrink-0" />
              <span>Transaksi Baru</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-[#0f1a34] rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-[0_6px_24px_rgba(15,23,42,0.03)] overflow-hidden theme-transition w-full">
        <div className="px-3.5 sm:px-5 py-3.5 border-b border-slate-100 dark:border-white/10 flex flex-wrap lg:flex-nowrap items-center gap-2 sm:gap-2.5">
          {/* 1. Grand Total Distribusi */}
          <div className="flex items-center gap-2.5 shrink-0 pr-2.5 lg:border-r border-slate-200/80 dark:border-white/10">
            <div className="w-9 h-9 bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 rounded-xl border border-blue-100 dark:border-blue-500/25 flex items-center justify-center shrink-0">
              <TrendingUp size={17} />
            </div>
            <div className="whitespace-nowrap">
              <p className="text-[9px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wider leading-tight">Grand Total Distribusi</p>
              <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums leading-tight mt-0.5">
                Rp {grandTotal.toLocaleString('id-ID')}
              </p>
            </div>
          </div>

          {/* Mobile Data Count Index (Shown beside Grand Total on Mobile, moves to end on lg) */}
          <div className="lg:hidden ml-auto px-2.5 py-1.5 rounded-xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap tabular-nums">
            <span className="font-extrabold text-slate-900 dark:text-white">{sortedOutbound.length}</span> / {outbound.length}
          </div>

          {/* 2. Kolom Pencarian */}
          <div className="relative group w-full lg:w-auto lg:flex-1 min-w-[140px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 group-focus-within:text-blue-600 transition-colors" size={15} />
            <input 
              type="text" 
              placeholder="Cari penerima, alamat, bencana, barang..." 
              className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-xl outline-none text-xs font-medium transition-all text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)} 
            />
            {searchQuery && (
              <button 
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 transition-colors cursor-pointer"
                title="Hapus pencarian"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* 3. Filter Bulan */}
          <select
            aria-label="Filter Bulan"
            className="flex-1 lg:flex-none shrink-0 text-xs font-bold bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-xl px-2.5 py-2 outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
          >
            <option value="All" className="bg-white dark:bg-slate-900">Semua Bulan</option>
            {MONTHS.map((label, idx) => (
              <option key={idx} value={idx.toString()} className="bg-white dark:bg-slate-900">{label}</option>
            ))}
          </select>

          {/* 4. Filter Bencana */}
          <select
            aria-label="Filter Bencana"
            className="flex-1 lg:flex-none shrink-0 text-xs font-bold bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-xl px-2.5 py-2 outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            value={filterDisaster}
            onChange={(e) => setFilterDisaster(e.target.value)}
          >
            <option value="All" className="bg-white dark:bg-slate-900">Semua Bencana</option>
            <option value="Bencana Alam" className="bg-white dark:bg-slate-900">Bencana Alam</option>
            <option value="Bencana Non Alam" className="bg-white dark:bg-slate-900">Bencana Non Alam</option>
            <option value="Bencana Sosial" className="bg-white dark:bg-slate-900">Bencana Sosial</option>
          </select>

          {/* Reset Filter (Compact Inline) */}
          {(filterMonth !== 'All' || filterDisaster !== 'All' || searchQuery.trim() !== '') && (
            <button
              type="button"
              onClick={() => { setFilterMonth('All'); setFilterDisaster('All'); setSearchQuery(''); }}
              title="Reset Filter"
              className="shrink-0 px-2.5 py-2 bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-all rounded-xl font-bold text-[11px] flex items-center gap-1 border border-rose-200/70 dark:border-rose-500/25 cursor-pointer whitespace-nowrap"
            >
              <X size={13} /> Reset
            </button>
          )}

          {/* 5. Desktop Index Menampilkan Jumlah Data */}
          <div className="hidden lg:block shrink-0 px-2.5 py-2 rounded-xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap tabular-nums">
            <span className="font-extrabold text-slate-900 dark:text-white">{sortedOutbound.length}</span> / {outbound.length} data
          </div>
        </div>

        {/* MOBILE CARD LIST */}
        <div className="md:hidden p-3 space-y-3 bg-slate-50/60 dark:bg-black/15">
          {sortedOutbound.map((o) => {
            const isTuntas = Boolean(o.images && o.images.length > 0);
            const isLinked = disasterReports.some(r => r.id === o.disasterReportId || (r.outboundIds || []).includes(o.id));
            const txTotal = (o.items || []).reduce((acc, item) => {
              const p = products.find(prod => prod.id === item.productId);
              return acc + ((item.jumlah || 0) * (p?.harga || 0));
            }, 0);
            const totalUnits = (o.items || []).reduce((acc, item) => acc + (item.jumlah || 0), 0);

            return (
              <div
                key={o.id}
                className="bg-white dark:bg-[#101c38] rounded-2xl p-4 border border-slate-200/80 dark:border-white/10 shadow-xs space-y-3"
              >
                {/* Header: Penerima, Alamat & Tanggal/Nilai */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-white leading-snug">
                      {o.penerima}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                      <MapPin size={12} className="shrink-0 text-blue-500" />
                      <span className="truncate">{o.alamat || '-'}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-extrabold text-blue-600 dark:text-blue-400 tabular-nums whitespace-nowrap">
                      Rp {txTotal.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 whitespace-nowrap mt-0.5">
                      {formatIndoDate(o.tanggal)}
                    </p>
                  </div>
                </div>

                {/* Info Row: Bencana & Barang */}
                <div className="flex items-center justify-between gap-2 text-[11px] bg-slate-50/90 dark:bg-white/[0.03] px-3 py-2 rounded-xl border border-slate-100 dark:border-white/5">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-700 dark:text-slate-200 truncate">
                      {o.jenisBencana || 'Umum'}
                      {(o.subJenisBencana || o.keteranganBencana) && (
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {' · '}{o.subJenisBencana === 'lainnya (sebutkan)' ? o.keteranganBencana : o.subJenisBencana}
                        </span>
                      )}
                    </p>
                    {isLinked && (
                      <p className="text-[10px] font-bold text-blue-600 dark:text-blue-400">
                        Tertaut Laporan Bencana
                      </p>
                    )}
                  </div>
                  <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                    {(o.items || []).length} Brg · {totalUnits} Unit
                  </span>
                </div>

                {/* Documentation Status Strip */}
                {isTuntas ? (
                  <button
                    type="button"
                    onClick={() => setViewingTx(o)}
                    className="w-full flex items-center justify-between gap-2.5 bg-emerald-50/80 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 px-3 py-2 rounded-xl border border-emerald-200/70 dark:border-emerald-800/40 cursor-pointer active:scale-[0.99] transition-all"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={o.images[0]}
                        alt="Foto Penyaluran"
                        className="w-8 h-8 rounded-lg object-cover border border-emerald-300/60 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="text-left min-w-0">
                        <p className="text-[11px] font-extrabold text-emerald-800 dark:text-emerald-200 flex items-center gap-1">
                          <CheckCircle2 size={12} className="shrink-0" /> Foto Penyaluran Tersedia
                        </p>
                        <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {o.images.length} Foto Dokumentasi
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold shrink-0">Lihat →</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadFeedback(null);
                      if (hasPermission('keluar', 'edit')) {
                        setUploadingTxId(o.id);
                        setIsUploadModalOpen(true);
                      } else {
                        setViewingTx(o);
                      }
                    }}
                    className="w-full flex items-center justify-between gap-2 bg-slate-50 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400 px-3 py-2 rounded-xl border border-dashed border-slate-200 dark:border-white/10 cursor-pointer active:scale-[0.99] transition-all"
                  >
                    <span className="flex items-center gap-1.5 text-[11px] font-bold">
                      <Clock size={13} className="text-amber-500 shrink-0" /> Belum Ada Foto Dokumentasi
                    </span>
                    {hasPermission('keluar', 'edit') && (
                      <span className="text-[10px] font-extrabold text-blue-600 dark:text-blue-400">+ Upload</span>
                    )}
                  </button>
                )}

                {/* Card Actions */}
                <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-white/10">
                  {hasPermission('keluar', 'edit') && (
                    <button
                      type="button"
                      onClick={() => { setUploadFeedback(null); setUploadingTxId(o.id); setIsUploadModalOpen(true); }}
                      className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                      title="Upload Foto"
                    >
                      <Camera size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewingTx(o)}
                    className="flex-1 min-h-[38px] px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                  >
                    <Eye size={14} />
                    <span>Detail</span>
                  </button>
                  {hasPermission('keluar', 'add') && (
                    <button
                      type="button"
                      onClick={() => handleOpenModal(o, true)}
                      className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                      title="Duplikat"
                    >
                      <Copy size={15} />
                    </button>
                  )}
                  {hasPermission('keluar', 'edit') && (
                    <button
                      type="button"
                      onClick={() => handleOpenModal(o)}
                      className="min-h-[38px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
                      title="Edit"
                    >
                      <Edit2 size={14} />
                      <span>Edit</span>
                    </button>
                  )}
                  {hasPermission('keluar', 'delete') && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTx(o.id)}
                      className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {sortedOutbound.length === 0 && (
            <div className="py-12 px-4 text-center text-slate-400 dark:text-slate-500">
              <Search size={28} className="mx-auto mb-2 opacity-30" />
              <p className="font-semibold text-sm">
                {searchQuery.trim()
                  ? `Tidak ditemukan transaksi "${searchQuery}"`
                  : (filterMonth !== 'All' || filterDisaster !== 'All')
                    ? 'Tidak ada transaksi sesuai filter.'
                    : 'Belum ada transaksi barang keluar.'}
              </p>
              {(searchQuery.trim() || filterMonth !== 'All' || filterDisaster !== 'All') && (
                <button
                  type="button"
                  onClick={() => { setSearchQuery(''); setFilterMonth('All'); setFilterDisaster('All'); }}
                  className="mt-2 text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
            </div>
          )}
        </div>

        {/* DESKTOP TABLE VIEW */}
        <div className="hidden md:block overflow-x-auto w-full">
          <table className="w-full text-left min-w-full">
            <thead className="bg-slate-50/70 dark:bg-white/5 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide border-b dark:border-white/5 select-none">
              <tr>
                <th className="px-4 sm:px-6 py-3.5 w-12 text-center">No.</th>
                <th 
                  className={`px-4 sm:px-6 py-3.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5 transition-colors w-[15%] ${sortConfig.key === 'tanggal' ? 'text-ios-blue-light dark:text-ios-blue-dark' : ''}`}
                  onClick={() => handleSort('tanggal')}
                >
                  <div className="flex items-center gap-2">Tanggal Transaksi {renderSortIcon('tanggal')}</div>
                </th>
                <th 
                  className={`px-4 sm:px-6 py-3.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5 transition-colors w-[22%] ${sortConfig.key === 'penerima' ? 'text-ios-blue-light dark:text-ios-blue-dark' : ''}`}
                  onClick={() => handleSort('penerima')}
                >
                  <div className="flex items-center gap-2">Nama Penerima {renderSortIcon('penerima')}</div>
                </th>
                <th 
                  className={`px-4 sm:px-6 py-3.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5 transition-colors w-[22%] ${sortConfig.key === 'alamat' ? 'text-ios-blue-light dark:text-ios-blue-dark' : ''}`}
                  onClick={() => handleSort('alamat')}
                >
                  <div className="flex items-center gap-2">Alamat / Tujuan {renderSortIcon('alamat')}</div>
                </th>
                <th className="px-4 sm:px-6 py-3.5 w-[15%]">Jenis Bencana</th>
                <th className="px-4 sm:px-6 py-3.5 w-[16%]">Dokumentasi Penyaluran</th>
                <th className="px-4 sm:px-6 py-3.5 w-[12%] text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {sortedOutbound.map((o, index) => {
                const isTuntas = o.images && o.images.length > 0;
                return (
                  <tr key={o.id} className="hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-colors group">
                    <td className="px-4 sm:px-6 py-4 text-center text-xs font-bold text-slate-300 dark:text-slate-700">{index + 1}</td>
                    <td className="px-4 sm:px-6 py-4 text-slate-500 dark:text-slate-400 text-xs font-semibold whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full ${isTuntas ? 'bg-emerald-500' : 'bg-ios-blue-light'}`}></div>
                        {formatIndoDate(o.tanggal)}
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-4 font-bold text-slate-800 dark:text-slate-200 text-sm">{o.penerima}</td>
                    <td className="px-4 sm:px-6 py-4 text-slate-500 dark:text-slate-400 text-xs font-medium max-w-[250px] truncate" title={o.alamat}>
                      <div className="flex items-center gap-1.5">
                        <MapPin size={12} className="text-slate-400 dark:text-slate-600 shrink-0"/>
                        <span className="truncate">{o.alamat || '-'}</span>
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[10px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tight">{o.jenisBencana || '-'}</span>
                        <span className="text-[9px] text-slate-500 dark:text-slate-400 italic truncate max-w-[150px]">
                          {o.subJenisBencana === 'lainnya (sebutkan)' ? o.keteranganBencana : o.subJenisBencana || '-'}
                        </span>
                        {disasterReports.some(r => r.id === o.disasterReportId || (r.outboundIds || []).includes(o.id)) && (
                          <span className="text-[9px] font-bold text-blue-600 dark:text-blue-400">
                            Tertaut Laporan Bencana
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-4">
                      {isTuntas ? (
                        <div 
                          onClick={() => setViewingTx(o)}
                          className="flex items-center gap-2.5 bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-900/20 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 p-1.5 pr-3 rounded-xl border border-emerald-200/60 dark:border-emerald-800/40 w-fit cursor-pointer transition-all shadow-sm group/doc"
                          title="Klik untuk melihat foto penyaluran"
                        >
                          <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-emerald-300/60 dark:border-emerald-700/60 shadow-inner bg-slate-100 dark:bg-white/10 relative">
                            <img src={o.images[0]} alt="Foto Penyaluran" className="w-full h-full object-cover group-hover/doc:scale-110 transition-transform duration-200" referrerPolicy="no-referrer" />
                          </div>
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1">
                              <CheckCircle2 size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0"/>
                              <span className="text-[10px] font-extrabold uppercase text-emerald-800 dark:text-emerald-200">Foto Penyaluran</span>
                            </div>
                            <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold">{o.images.length} Foto Dokumentasi</span>
                          </div>
                        </div>
                      ) : (
                        <div 
                          onClick={() => {
                            setUploadFeedback(null);
                            if (hasPermission('keluar', 'edit')) {
                              setUploadingTxId(o.id);
                              setIsUploadModalOpen(true);
                            } else {
                              setViewingTx(o);
                            }
                          }}
                          className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-400 dark:text-slate-400 px-3 py-1.5 rounded-xl w-fit border border-slate-200/80 dark:border-white/10 cursor-pointer transition-all"
                          title="Belum ada foto penyaluran, klik untuk upload"
                        >
                          <Clock size={12} className="text-amber-500 shrink-0"/>
                          <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Belum Ada Foto</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 sm:px-6 py-4">
                      <div className="flex justify-center gap-1">
                        {hasPermission('keluar', 'edit') && (
                          <button onClick={() => { setUploadFeedback(null); setUploadingTxId(o.id); setIsUploadModalOpen(true); }} className="p-2 text-slate-400 dark:text-slate-600 hover:text-ios-blue-light dark:hover:text-ios-blue-dark hover:bg-ios-blue-light/10 dark:hover:bg-ios-blue-dark/10 rounded-ios transition-all" title="Upload Foto Dokumentasi"><Camera size={16}/></button>
                        )}
                        <button onClick={() => setViewingTx(o)} className="p-2 text-slate-400 dark:text-slate-600 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-ios transition-all" title="Lihat Rincian & Dokumentasi (View)"><Eye size={16}/></button>
                        {hasPermission('keluar', 'add') && (
                          <button onClick={() => handleOpenModal(o, true)} className="p-2 text-slate-400 dark:text-slate-600 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900/20 rounded-ios transition-all" title="Duplikat Transaksi"><Copy size={16}/></button>
                        )}
                        {hasPermission('keluar', 'edit') && (
                          <button onClick={() => handleOpenModal(o)} className="p-2 text-slate-400 dark:text-slate-600 hover:text-ios-blue-light dark:hover:text-ios-blue-dark hover:bg-ios-blue-light/10 dark:hover:bg-ios-blue-dark/10 rounded-ios transition-all" title="Edit Transaksi"><Edit2 size={16}/></button>
                        )}
                        {hasPermission('keluar', 'delete') && (
                          <button onClick={() => handleDeleteTx(o.id)} className="p-2 text-slate-400 dark:text-slate-600 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-ios transition-all" title="Hapus Transaksi"><Trash2 size={16}/></button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {sortedOutbound.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-slate-400 dark:text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Search size={32} className="opacity-30 stroke-[1.5]" />
                      <p className="font-semibold text-sm">
                        {searchQuery.trim() 
                          ? `Tidak ditemukan transaksi dengan kata kunci "${searchQuery}"`
                          : (filterMonth !== 'All' || filterDisaster !== 'All')
                            ? 'Tidak ada transaksi yang cocok dengan filter yang dipilih.'
                            : 'Belum ada catatan transaksi barang keluar.'}
                      </p>
                      {(searchQuery.trim() || filterMonth !== 'All' || filterDisaster !== 'All') && (
                        <button
                          type="button"
                          onClick={() => { setSearchQuery(''); setFilterMonth('All'); setFilterDisaster('All'); }}
                          className="mt-1 text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline cursor-pointer"
                        >
                          Reset Semua Pencarian & Filter
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isUploadModalOpen && (() => {
        const currentUploadingTx = outbound.find(tx => tx.id === uploadingTxId);
        const existingPhotos = currentUploadingTx?.images || [];
        return (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[110] p-4">
            <div className="bg-ios-bg-light dark:bg-ios-bg-dark rounded-ios-lg w-full max-w-md max-h-[90vh] flex flex-col shadow-2xl animate-in zoom-in duration-300 border dark:border-white/10 overflow-hidden">
              <div className="p-4 sm:p-5 border-b dark:border-white/10 flex justify-between items-center shrink-0">
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">Foto Penyaluran (Dokumentasi)</h3>
                  {currentUploadingTx && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{currentUploadingTx.penerima}</p>
                  )}
                </div>
                <button onClick={() => { setIsUploadModalOpen(false); setUploadFeedback(null); }} disabled={isProcessing} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 text-slate-400"><X size={20}/></button>
              </div>
              <div className="p-5 sm:p-6 text-center space-y-4 overflow-y-auto scrollbar-hide">
                <div className="w-16 h-16 bg-ios-blue-light/10 dark:bg-ios-blue-dark/10 text-ios-blue-light dark:text-ios-blue-dark rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                  {isProcessing ? <Loader2 size={32} className="animate-spin" /> : <Camera size={32}/>}
                </div>
                <div>
                  <p className="font-bold text-sm text-slate-800 dark:text-slate-200">{isProcessing ? 'Sedang Mengompresi Foto...' : 'Upload Foto Penyaluran'}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Pilih foto dari kamera atau galeri HP Anda.</p>
                </div>

                {uploadFeedback && (
                  <div className={`p-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                    uploadFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40'
                      : 'bg-rose-50 dark:bg-rose-900/25 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/40'
                  }`}>
                    {uploadFeedback.type === 'success' ? <CheckCircle2 size={15} className="shrink-0" /> : <AlertCircle size={15} className="shrink-0" />}
                    <span>{uploadFeedback.msg}</span>
                  </div>
                )}

                {!isProcessing && (
                  <div className="space-y-2.5">
                    <label className="relative overflow-hidden flex items-center justify-center gap-2 w-full bg-ios-blue-light dark:bg-ios-blue-dark text-white py-3.5 px-4 rounded-ios font-bold text-xs cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all shadow-sm min-h-[46px]">
                      <Camera size={16} />
                      <span>PILIH / AMBIL FOTO</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        onChange={handleFileUpload}
                      />
                    </label>
                    <label className="relative overflow-hidden flex items-center justify-center gap-2 w-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 py-2.5 px-4 rounded-ios font-bold text-xs cursor-pointer hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.98] transition-all min-h-[40px]">
                      <Upload size={15} />
                      <span>Pilih Banyak Foto Sekaligus</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        onChange={handleFileUpload}
                      />
                    </label>
                  </div>
                )}

                {existingPhotos.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-white/10 text-left space-y-2">
                    <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Foto Tersimpan ({existingPhotos.length})
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {existingPhotos.map((img, idx) => (
                        <div key={idx} className="aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/5">
                          <img src={img} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="p-4 border-t dark:border-white/10 bg-slate-50/70 dark:bg-white/5 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => { setIsUploadModalOpen(false); setUploadFeedback(null); }}
                  disabled={isProcessing}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-ios bg-slate-900 dark:bg-blue-600 text-white font-bold text-xs cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {viewingTx && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-ios-bg-light dark:bg-ios-bg-dark rounded-ios-lg w-full max-w-4xl max-h-[90vh] shadow-2xl overflow-hidden animate-in zoom-in duration-300 flex flex-col border dark:border-white/5">
            <div className="p-6 border-b dark:border-white/5 flex items-center justify-between shrink-0">
              <h3 className="text-lg font-bold tracking-tight dark:text-slate-100">Rincian & Dokumentasi</h3>
              <button onClick={() => { setViewingTx(null); setPreviewImage(null); setUploadFeedback(null); }} className="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-full text-slate-400"><X size={20}/></button>
            </div>
            <div className="p-6 space-y-6 overflow-y-auto scrollbar-hide flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Tanggal', val: formatIndoDate(viewingTx.tanggal), icon: <Calendar size={12}/> },
                  { label: 'Penerima', val: viewingTx.penerima, icon: <User size={12}/> },
                  { label: 'Alamat', val: viewingTx.alamat || '-', icon: <MapPin size={12}/> },
                  { label: 'Jenis Bencana', val: viewingTx.jenisBencana || '-', icon: <AlertCircle size={12}/> },
                  { label: 'Sub Jenis', val: viewingTx.subJenisBencana === 'lainnya (sebutkan)' ? viewingTx.keteranganBencana : viewingTx.subJenisBencana || '-', icon: <AlertCircle size={12}/> }
                ].map((item, i) => (
                  <div key={i} className="space-y-1 bg-ios-secondary-light dark:bg-ios-secondary-dark p-3 rounded-ios border border-slate-100 dark:border-white/5">
                    <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">{item.label}</p>
                    <p className="font-bold flex items-center gap-2 text-xs text-slate-800 dark:text-slate-200">{item.icon} {item.val}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide flex items-center gap-2">
                    <ImageIcon size={14}/> Foto Penyaluran (Dokumentasi) {viewingTx.images && viewingTx.images.length > 0 ? `(${viewingTx.images.length})` : ''}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    {canModifyPhotos && viewingTx.images && viewingTx.images.length > 0 && (
                      <button
                        type="button"
                        onClick={handleDeleteAllPhotos}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1.5 rounded-ios transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                        title="Hapus semua foto penyaluran"
                      >
                        <Trash2 size={12} />
                        <span>Hapus Semua Foto</span>
                      </button>
                    )}
                    {canModifyPhotos && (
                      <>
                        <label className="relative overflow-hidden text-[11px] font-bold text-ios-blue-light dark:text-ios-blue-dark hover:opacity-90 bg-ios-blue-light/10 dark:bg-ios-blue-dark/10 px-2.5 py-1.5 rounded-ios transition-all flex items-center gap-1.5 cursor-pointer">
                          <Plus size={12} />
                          <span>Tambah Foto</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            onChange={handleUploadFromView}
                            disabled={isProcessing}
                          />
                        </label>
                        <label className="relative overflow-hidden text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:opacity-90 bg-slate-100 dark:bg-white/10 px-2.5 py-1.5 rounded-ios transition-all hidden sm:flex items-center gap-1.5 cursor-pointer">
                          <Upload size={12} />
                          <span>Multi Foto</span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            onChange={handleUploadFromView}
                            disabled={isProcessing}
                          />
                        </label>
                      </>
                    )}
                  </div>
                </div>

                {uploadFeedback && (
                  <div className={`p-3 rounded-ios text-xs font-bold flex items-center gap-2 ${
                    uploadFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300'
                  }`}>
                    {uploadFeedback.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                    <span>{uploadFeedback.msg}</span>
                  </div>
                )}

                {isProcessing && (
                  <div className="p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-ios text-xs flex items-center gap-2">
                    <Loader2 size={16} className="animate-spin" />
                    <span>Sedang memproses foto penyaluran...</span>
                  </div>
                )}

                {viewingTx.images && viewingTx.images.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {viewingTx.images.map((img, idx) => (
                      <div key={idx} className="group relative aspect-square rounded-ios overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-100 dark:bg-white/5">
                        <img
                          src={img}
                          alt={`Foto Penyaluran ${idx + 1}`}
                          className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                          onClick={() => setPreviewImage(img)}
                        />
                        <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-black/60 backdrop-blur-sm text-[10px] font-bold text-white rounded pointer-events-none">
                          #{idx + 1}
                        </div>

                        {canModifyPhotos && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePhoto(idx);
                            }}
                            title={`Hapus Foto #${idx + 1}`}
                            className="absolute top-2 right-2 px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-md transition-all active:scale-90 flex items-center gap-1 text-[10px] font-bold cursor-pointer z-10"
                          >
                            <Trash2 size={12} />
                            <span>Hapus</span>
                          </button>
                        )}

                        <div
                          onClick={() => setPreviewImage(img)}
                          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between text-white text-[10px] cursor-pointer"
                        >
                          <span className="flex items-center gap-1 font-medium">
                            <Eye size={11} /> Perbesar
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-10 border-2 border-dashed border-slate-200 dark:border-white/10 rounded-ios flex flex-col items-center justify-center text-slate-400 dark:text-slate-600 italic text-xs space-y-2">
                    <Camera size={32} className="opacity-30 mb-1"/>
                    <p>Belum ada foto penyaluran untuk transaksi ini.</p>
                    {canModifyPhotos && (
                      <div className="flex flex-wrap items-center justify-center gap-2 mt-2 not-italic">
                        <label className="relative overflow-hidden inline-flex items-center gap-1.5 px-3.5 py-2 bg-ios-blue-light dark:bg-ios-blue-dark text-white rounded-ios font-bold text-xs cursor-pointer hover:opacity-90 transition-all">
                          <Upload size={13} />
                          <span>Pilih / Ambil Foto</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            onChange={handleUploadFromView}
                            disabled={isProcessing}
                          />
                        </label>
                        <label className="relative overflow-hidden hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 rounded-ios font-bold text-xs cursor-pointer hover:opacity-90 transition-all">
                          <Plus size={13} />
                          <span>Multi Foto</span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            onChange={handleUploadFromView}
                            disabled={isProcessing}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              <div className="border border-slate-100 dark:border-white/5 rounded-ios overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[600px]">
                    <thead className="bg-slate-50 dark:bg-white/5 font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      <tr>
                        <th className="px-5 py-3">Nama Barang</th>
                        <th className="px-5 py-3 text-center">Jumlah</th>
                        <th className="px-5 py-3 text-right">Harga</th>
                        <th className="px-5 py-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                      {viewingTx.items.map(item => {
                        const p = products.find(prod => prod.id === item.productId);
                        const subtotal = item.jumlah * (p?.harga || 0);
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-white/5">
                            <td className="px-5 py-3">
                              <p className="font-bold text-slate-800 dark:text-slate-200">{p?.namaBarang}</p>
                              <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase">{p?.kodeBarang}</p>
                            </td>
                            <td className="px-5 py-3 text-center">
                              <span className="font-bold text-ios-blue-light dark:text-ios-blue-dark">{item.jumlah}</span>
                              <span className="ml-1 text-slate-500 dark:text-slate-400 text-[10px] uppercase">{p?.satuan}</span>
                            </td>
                            <td className="px-5 py-3 text-right text-slate-500 dark:text-slate-500 font-semibold">Rp {(p?.harga || 0).toLocaleString('id-ID')}</td>
                            <td className="px-5 py-3 text-right font-bold text-slate-900 dark:text-slate-100">Rp {subtotal.toLocaleString('id-ID')}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="p-6 bg-slate-50 dark:bg-white/5 flex justify-end shrink-0">
              <button onClick={() => { setViewingTx(null); setPreviewImage(null); }} className="px-8 py-2.5 bg-slate-900 dark:bg-ios-blue-dark text-white font-bold rounded-ios text-xs">Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox / Full-screen Preview with Delete Button */}
      {previewImage && (
        <div 
          className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[150] flex flex-col items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setPreviewImage(null)}
        >
          <div 
            className="w-full max-w-4xl flex items-center justify-between text-white mb-3 px-1"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">Preview Foto Penyaluran</span>
              {viewingTx && viewingTx.images && (
                <span className="text-xs text-white/60">
                  (Foto {viewingTx.images.indexOf(previewImage) + 1} dari {viewingTx.images.length})
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {canModifyPhotos && viewingTx && (
                <button
                  type="button"
                  onClick={() => {
                    const idx = viewingTx.images?.indexOf(previewImage) ?? -1;
                    if (idx !== -1) {
                      handleDeletePhoto(idx);
                    }
                  }}
                  title="Hapus foto ini"
                  className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-1.5 rounded-ios shadow-sm transition-all cursor-pointer active:scale-95"
                >
                  <Trash2 size={13} />
                  <span>Hapus Foto Ini</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-full transition-all cursor-pointer"
                title="Tutup"
              >
                <X size={20} />
              </button>
            </div>
          </div>
          <div 
            className="max-w-4xl max-h-[80vh] flex items-center justify-center overflow-hidden rounded-2xl shadow-2xl bg-black/50 border border-white/10 p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewImage}
              alt="Preview Dokumentasi"
              className="max-w-full max-h-[75vh] object-contain rounded-xl"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-ios-bg-light dark:bg-ios-bg-dark rounded-ios-lg w-full max-w-4xl max-h-[95vh] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in duration-300 border dark:border-white/5">
            <div className="flex items-center justify-between p-6 border-b dark:border-white/5 shrink-0">
              <h3 className="text-lg font-bold tracking-tight dark:text-slate-100">{editingTx ? 'Edit Transaksi' : 'Transaksi Baru'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-full text-slate-400"><X size={24}/></button>
            </div>
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto scrollbar-hide p-6 space-y-6">
              {/* Tarik Data Korban dari Pelaporan Bencana */}
              {(() => {
                const availableReports = disasterReports
                  .filter(r => !selectedYear || (r.tanggalKejadian || '').startsWith(selectedYear) || r.id === generalData.disasterReportId)
                  .sort((a, b) => (b.tanggalKejadian || '').localeCompare(a.tanggalKejadian || ''));
                const selectedReport = availableReports.find(r => r.id === generalData.disasterReportId);
                const victimRows = (selectedReport?.dampakBencana || []).filter(d => d.namaKorban && d.namaKorban.trim());
                const existingRecipientsForReport = new Set(
                  outbound
                    .filter(o =>
                      (o.disasterReportId === selectedReport?.id || (selectedReport?.outboundIds || []).includes(o.id)) &&
                      o.id !== editingTx?.id
                    )
                    .map(o => (o.penerima || '').trim().toLowerCase())
                );

                const buildVictimAddress = (wilayah?: string) => {
                  if (!selectedReport) return generalData.alamat;
                  const parts = [
                    wilayah?.trim(),
                    selectedReport.desa ? `Ds. ${selectedReport.desa}` : '',
                    selectedReport.kecamatan ? `Kec. ${selectedReport.kecamatan}` : ''
                  ].filter(Boolean);
                  return parts.join(', ');
                };

                return (
                  <div className="bg-blue-50/80 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-800/40 rounded-ios p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
                        <div>
                          <label className="block text-[10px] font-extrabold text-blue-900 dark:text-blue-200 uppercase tracking-wide">
                            Tarik Nama Korban dari Pelaporan Bencana (Opsional)
                          </label>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            Pilih laporan bencana untuk menarik daftar nama korban, atau lewati untuk mengetik manual.
                          </p>
                        </div>
                      </div>
                      {selectedReport && (
                        <button
                          type="button"
                          onClick={() => setGeneralData(prev => ({ ...prev, disasterReportId: '' }))}
                          className="text-[10px] font-bold text-slate-500 hover:text-rose-600 dark:text-slate-400 cursor-pointer shrink-0"
                        >
                          Lepas Tautan
                        </button>
                      )}
                    </div>

                    <select
                      className="w-full bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/40 rounded-ios px-3.5 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/20"
                      value={generalData.disasterReportId}
                      onChange={(e) => {
                        const reportId = e.target.value;
                        const rep = availableReports.find(r => r.id === reportId);
                        if (!rep) {
                          setGeneralData(prev => ({ ...prev, disasterReportId: '' }));
                          return;
                        }
                        const mappedCat = mapReportJenisToCategories(rep.jenisBencana);
                        const baseAddress = [
                          rep.desa ? `Ds. ${rep.desa}` : '',
                          rep.kecamatan ? `Kec. ${rep.kecamatan}` : ''
                        ].filter(Boolean).join(', ');
                        const firstVictim = (rep.dampakBencana || []).find(d => d.namaKorban?.trim());
                        const shouldAutoFillPenerima = !generalData.penerima.trim() && (rep.dampakBencana || []).filter(d => d.namaKorban?.trim()).length === 1;
                        setGeneralData(prev => ({
                          ...prev,
                          disasterReportId: reportId,
                          penerima: shouldAutoFillPenerima && firstVictim ? firstVictim.namaKorban.trim() : prev.penerima,
                          alamat: !prev.alamat.trim() || availableReports.some(ar => prev.alamat.includes(ar.desa))
                            ? (shouldAutoFillPenerima && firstVictim?.wilayah
                                ? `${firstVictim.wilayah.trim()}, ${baseAddress}`
                                : baseAddress)
                            : prev.alamat,
                          jenisBencana: mappedCat.jenisBencana || prev.jenisBencana,
                          subJenisBencana: mappedCat.subJenisBencana || prev.subJenisBencana,
                          keteranganBencana: mappedCat.keteranganBencana
                        }));
                      }}
                    >
                      <option value="">-- Input Manual (Tidak Tertaut Laporan Bencana) --</option>
                      {availableReports.map(r => {
                        const count = (r.dampakBencana || []).filter(d => d.namaKorban?.trim()).length;
                        return (
                          <option key={r.id} value={r.id}>
                            {formatIndoDate(r.tanggalKejadian)} — {r.jenisBencana} — Ds. {r.desa}, Kec. {r.kecamatan} ({count} korban)
                          </option>
                        );
                      })}
                    </select>

                    {selectedReport && (
                      <div className="space-y-2 pt-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                            <Users size={12} /> Daftar Korban dari Laporan ({victimRows.length}):
                          </span>
                          {victimRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const allNames = victimRows.map(v => v.namaKorban.trim()).join(', ');
                                setGeneralData(prev => ({
                                  ...prev,
                                  penerima: allNames,
                                  alamat: buildVictimAddress()
                                }));
                              }}
                              className="text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-700/50 px-2.5 py-1 rounded-lg hover:bg-blue-600 hover:text-white transition-all cursor-pointer"
                            >
                              Tarik Semua Nama ({victimRows.length})
                            </button>
                          )}
                        </div>

                        {victimRows.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {victimRows.map((row) => {
                              const vName = row.namaKorban.trim();
                              const isSelectedExact = generalData.penerima.trim().toLowerCase() === vName.toLowerCase();
                              const isIncluded = generalData.penerima
                                .split(',')
                                .map(s => s.trim().toLowerCase())
                                .includes(vName.toLowerCase());
                              const alreadyDelivered = existingRecipientsForReport.has(vName.toLowerCase());

                              return (
                                <div key={row.id} className="inline-flex items-center rounded-xl overflow-hidden border border-blue-200 dark:border-blue-700/50 bg-white dark:bg-slate-900 shadow-xs">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setGeneralData(prev => ({
                                        ...prev,
                                        penerima: vName,
                                        alamat: buildVictimAddress(row.wilayah)
                                      }));
                                    }}
                                    className={`px-3 py-1.5 text-left transition-all flex items-center gap-1.5 cursor-pointer ${
                                      isSelectedExact
                                        ? 'bg-blue-600 text-white'
                                        : isIncluded
                                          ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200'
                                          : 'hover:bg-blue-50 dark:hover:bg-white/5 text-slate-800 dark:text-slate-100'
                                    }`}
                                    title="Klik untuk mengisi Nama Penerima & Alamat"
                                  >
                                    {isIncluded && <Check size={12} className="shrink-0" />}
                                    <div>
                                      <span className="text-xs font-bold block leading-tight">{vName}</span>
                                      {(row.wilayah || alreadyDelivered) && (
                                        <span className={`text-[9px] block ${isSelectedExact ? 'text-blue-100' : 'text-slate-400'}`}>
                                          {row.wilayah ? row.wilayah : ''}
                                          {row.wilayah && alreadyDelivered ? ' • ' : ''}
                                          {alreadyDelivered ? 'Sudah disalurkan' : ''}
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                  {generalData.penerima.trim() && !isIncluded && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setGeneralData(prev => ({
                                          ...prev,
                                          penerima: prev.penerima.trim() ? `${prev.penerima.trim()}, ${vName}` : vName
                                        }));
                                      }}
                                      className="px-2 py-1.5 bg-slate-50 dark:bg-white/5 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-600 dark:text-blue-300 border-l border-blue-200 dark:border-blue-700/50 text-[10px] font-black cursor-pointer"
                                      title={`Tambahkan "${vName}" ke kolom Penerima`}
                                    >
                                      +
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] text-amber-700 dark:text-amber-300 italic">
                            Belum ada nama korban pada tabel Dampak Bencana di laporan ini. Silakan ketik nama penerima secara manual di bawah.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between ml-1">
                    <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      Penerima* (Tarik dari Laporan atau Ketik Manual)
                    </label>
                    {generalData.penerima && (
                      <button
                        type="button"
                        onClick={() => setGeneralData(prev => ({ ...prev, penerima: '' }))}
                        className="text-[9px] font-bold text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Pilih korban di atas atau ketik nama penerima manual..."
                    className="w-full bg-ios-secondary-light dark:bg-ios-secondary-dark border border-slate-200 dark:border-white/5 rounded-ios px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-ios-blue-light/20 dark:focus:ring-ios-blue-dark/20"
                    value={generalData.penerima}
                    onChange={(e) => setGeneralData({...generalData, penerima: e.target.value})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide ml-1">Tanggal</label>
                  <input type="date" required className="w-full bg-ios-secondary-light dark:bg-ios-secondary-dark border border-slate-200 dark:border-white/5 rounded-ios px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-ios-blue-light/20 dark:focus:ring-ios-blue-dark/20" value={generalData.tanggal} onChange={(e) => setGeneralData({...generalData, tanggal: e.target.value})} />
                </div>
                <div className="md:col-span-2 space-y-1">
                  <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide ml-1">Alamat Tujuan</label>
                  <input type="text" className="w-full bg-ios-secondary-light dark:bg-ios-secondary-dark border border-slate-200 dark:border-white/5 rounded-ios px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-ios-blue-light/20 dark:focus:ring-ios-blue-dark/20" value={generalData.alamat} onChange={(e) => setGeneralData({...generalData, alamat: e.target.value})} />
                </div>

                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide ml-1">Jenis Bencana*</label>
                  <select 
                    required 
                    className="w-full bg-ios-secondary-light dark:bg-ios-secondary-dark border border-slate-200 dark:border-white/5 rounded-ios px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-ios-blue-light/20 dark:focus:ring-ios-blue-dark/20" 
                    value={generalData.jenisBencana} 
                    onChange={(e) => setGeneralData({...generalData, jenisBencana: e.target.value, subJenisBencana: '', keteranganBencana: ''})}
                  >
                    <option value="">Pilih Jenis Bencana</option>
                    {disasterCategories.map(cat => (
                      <option key={cat.name} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide ml-1">Detail Bencana*</label>
                  <select 
                    required 
                    disabled={!generalData.jenisBencana}
                    className="w-full bg-ios-secondary-light dark:bg-ios-secondary-dark border border-slate-200 dark:border-white/5 rounded-ios px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-ios-blue-light/20 dark:focus:ring-ios-blue-dark/20 disabled:opacity-50" 
                    value={generalData.subJenisBencana} 
                    onChange={(e) => setGeneralData({...generalData, subJenisBencana: e.target.value})}
                  >
                    <option value="">Pilih Detail</option>
                    {disasterCategories.find(c => c.name === generalData.jenisBencana)?.subs.map(sub => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>

                {generalData.subJenisBencana === 'lainnya (sebutkan)' && (
                  <div className="md:col-span-2 space-y-1 animate-in slide-in-from-top-2 duration-300">
                    <label className="block text-[9px] font-bold text-ios-blue-light dark:text-ios-blue-dark uppercase tracking-wide ml-1">Sebutkan Bencana Lainnya*</label>
                    <input 
                      type="text" 
                      required 
                      placeholder="Masukkan detail bencana..."
                      className="w-full bg-ios-secondary-light dark:bg-ios-secondary-dark border border-ios-blue-light/30 dark:border-ios-blue-dark/30 rounded-ios px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-ios-blue-light/20 dark:focus:ring-ios-blue-dark/20" 
                      value={generalData.keteranganBencana} 
                      onChange={(e) => setGeneralData({...generalData, keteranganBencana: e.target.value})} 
                    />
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Daftar Barang</h4>
                  <button type="button" onClick={handleAddItemRow} className="text-[10px] font-bold text-ios-blue-light dark:text-ios-blue-dark bg-ios-blue-light/10 dark:bg-ios-blue-dark/10 px-4 py-2 rounded-full hover:bg-ios-blue-light/20 transition-all uppercase">+ Baris</button>
                </div>
                <div className="space-y-3">
                  {items.map((item) => {
                    const originalQty = editingTx ? editingTx.items.find(i => i.productId === item.productId)?.jumlah || 0 : 0;
                    const stock = item.productId ? calculateStock(item.productId) + originalQty : 0;
                    const isOverStock = item.jumlah > stock;
                    const selectedIds = items.filter(it => it.id !== item.id).map(it => it.productId);
                    const selectedProduct = products.find(p => p.id === item.productId);
                    const query = searchQueries[item.id] || '';
                    const isSearchActive = activeSearchId === item.id;
                    const results = getFilteredAvailableProducts(item.id).filter(p => {
                      const match = p.namaBarang.toLowerCase().includes(query.toLowerCase()) || p.kodeBarang.toLowerCase().includes(query.toLowerCase());
                      return match && !selectedIds.includes(p.id);
                    });
                    return (
                      <div key={item.id} className="grid grid-cols-12 gap-3 bg-ios-secondary-light dark:bg-ios-secondary-dark p-4 rounded-ios border border-slate-200 dark:border-white/5 relative">
                        <div className="col-span-12 md:col-span-7 relative">
                          <label className="block text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1 ml-1">Cari Barang</label>
                          <div className="relative">
                            <input type="text" className="w-full text-xs bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-ios pl-10 pr-4 py-2.5 font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-ios-blue-light/20 dark:focus:ring-ios-blue-dark/20" placeholder="Ketik nama atau kode..." value={isSearchActive ? query : (selectedProduct?.namaBarang || '')} onFocus={() => setActiveSearchId(item.id)} onChange={(e) => setSearchQueries({...searchQueries, [item.id]: e.target.value})} />
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={14} />
                          </div>
                          {isSearchActive && (
                            <>
                              <div className="fixed inset-0 z-[110]" onClick={() => setActiveSearchId(null)}></div>
                              <div className="absolute top-full left-0 w-full mt-2 bg-white dark:bg-ios-bg-dark rounded-ios shadow-2xl border border-slate-200 dark:border-white/10 z-[120] max-h-48 overflow-y-auto scrollbar-hide py-1">
                                {results.length > 0 ? results.map(p => {
                                  const sisa = calculateStock(p.id);
                                  return (
                                    <button key={p.id} type="button" className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-white/5 border-b border-slate-50 dark:border-white/5 last:border-0" onClick={() => { handleItemChange(item.id, 'productId', p.id); setSearchQueries({...searchQueries, [item.id]: p.namaBarang}); setActiveSearchId(null); }}>
                                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{p.namaBarang}</p>
                                      <div className="flex justify-between items-center mt-1">
                                        <p className="text-[9px] font-bold text-ios-blue-light dark:text-ios-blue-dark uppercase">{p.kodeBarang}</p>
                                        <span className="text-[8px] px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-full font-bold">STOK: {sisa}</span>
                                      </div>
                                    </button>
                                  );
                                }) : <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400 italic">Tidak ditemukan.</div>}
                              </div>
                            </>
                          )}
                        </div>
                        <div className="col-span-8 md:col-span-3">
                          <label className="block text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1 ml-1">Jumlah</label>
                          <input type="number" min="1" required className={`w-full text-xs bg-white dark:bg-white/5 border rounded-ios px-4 py-2.5 font-bold outline-none ${isOverStock ? 'border-red-500 ring-2 ring-red-100 dark:ring-red-900/20' : 'border-slate-200 dark:border-white/5'} dark:text-slate-200`} value={item.jumlah} onChange={(e) => handleItemChange(item.id, 'jumlah', parseInt(e.target.value) || 0)} />
                        </div>
                        <div className="col-span-4 md:col-span-2 flex items-end justify-center pb-2">
                          <button type="button" onClick={() => setItems(items.length > 1 ? items.filter(it => it.id !== item.id) : items)} className="p-2.5 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-ios transition-all"><Trash2 size={18}/></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3 pt-6 shrink-0">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 text-slate-500 dark:text-slate-400 font-bold text-sm">Batal</button>
                <button type="submit" className="flex-2 py-3 text-white font-bold rounded-ios shadow-sm text-sm transition-all active:scale-95" style={{ backgroundColor: settings.themeColor }}>Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Barcode / QR Code Pintu Gudang */}
      <QrPintuGudangModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        appName={settings.appName}
        warehouseName={settings.warehouseName}
      />
    </div>
  );
};

export default BarangKeluar;
