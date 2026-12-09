
import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useInventory } from '../App';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ReferenceLine 
} from 'recharts';
import { 
  Package, 
  ArrowDownCircle, 
  ArrowUpCircle, 
  ArrowUpRight,
  AlertOctagon,
  BarChart3,
  MapPin,
  Box,
  Inbox,
  TrendingUp,
  X,
  History,
  Smartphone,
  Info,
  ChevronRight,
  Users,
  Calendar,
  Activity,
  Search,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { formatIndoDate } from '../types';

// 16 Canonical Sub-districts (Kecamatan) of Blora
const CANONICAL_KECAMATAN = [
  'Todanan', 'Japah', 'Tunjungan', 'Blora', 'Bogorejo', 
  'Jepon', 'Jiken', 'Sambong', 'Cepu', 'Kedungtuban', 
  'Kradenan', 'Randublatung', 'Jati', 'Kunduran', 'Ngawen', 'Banjarejo'
];

const getCanonicalKecamatan = (address: string | undefined): string => {
  if (!address) return 'Lainnya';
  const lowercase = address.toLowerCase();
  
  // Direct matches
  if (lowercase.includes('todanan')) return 'Todanan';
  if (lowercase.includes('japah')) return 'Japah';
  if (lowercase.includes('tunjungan')) return 'Tunjungan';
  if (lowercase.includes('bogorejo')) return 'Bogorejo';
  if (lowercase.includes('jepon')) return 'Jepon';
  if (lowercase.includes('jiken')) return 'Jiken';
  if (lowercase.includes('sambong')) return 'Sambong';
  if (lowercase.includes('cepu')) return 'Cepu';
  if (lowercase.includes('kedungtuban') || lowercase.includes('kedung tuban')) return 'Kedungtuban';
  if (lowercase.includes('kradenan')) return 'Kradenan';
  if (lowercase.includes('randublatung') || lowercase.includes('randu blatung')) return 'Randublatung';
  if (lowercase.includes('jati')) return 'Jati';
  if (lowercase.includes('kunduran')) return 'Kunduran';
  if (lowercase.includes('ngawen')) return 'Ngawen';
  if (lowercase.includes('banjarejo')) return 'Banjarejo';
  if (lowercase.includes('blora') || lowercase.includes('kota blora')) return 'Blora';
  
  // Regex fallback: "Kec. XX" or "Kecamatan XX"
  const match = address.match(/(Kec\.\s+|Kecamatan\s+)([A-Za-z]+)/i);
  if (match) {
    const rawName = match[2].trim();
    const capitalized = rawName.charAt(0).toUpperCase() + rawName.slice(1).toLowerCase();
    const cleanList = CANONICAL_KECAMATAN.map(v => v.toLowerCase());
    const matchedIndex = cleanList.indexOf(capitalized.toLowerCase());
    if (matchedIndex !== -1) {
      return CANONICAL_KECAMATAN[matchedIndex];
    }
    return capitalized;
  }
  
  return 'Lainnya';
};

// 16 Kecamatan Blora with representative geographic SVG paths and colors mapped closely to the map image
// Represented as a perfectly aligned, clean geographic cartogram grid to solve overlapping curves
const BLORA_KECAMATAN_DATA = [
  { id: 'todanan', name: 'Todanan', path: 'M 25,30 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 65, labelY: 70, originalColor: '#059669' }, // Emerald
  { id: 'japah', name: 'Japah', path: 'M 145,30 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 185, labelY: 70, originalColor: '#047857' }, // Green
  { id: 'tunjungan', name: 'Tunjungan', path: 'M 265,30 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 305, labelY: 70, originalColor: '#1d4ed8' }, // Blue
  { id: 'bogorejo', name: 'Bogorejo', path: 'M 385,30 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 425, labelY: 70, originalColor: '#7c3aed' }, // Purple

  { id: 'kunduran', name: 'Kunduran', path: 'M 25,130 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 65, labelY: 170, originalColor: '#0284c7' }, // Light Blue
  { id: 'ngawen', name: 'Ngawen', path: 'M 145,130 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 185, labelY: 170, originalColor: '#ec4899' }, // Pink
  { id: 'banjarejo', name: 'Banjarejo', path: 'M 265,130 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 305, labelY: 170, originalColor: '#d97706' }, // Amber
  { id: 'blora', name: 'Blora', path: 'M 385,130 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 425, labelY: 170, originalColor: '#f43f5e' }, // Rose

  { id: 'jati', name: 'Jati', path: 'M 25,230 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 65, labelY: 270, originalColor: '#84cc16' }, // Lime
  { id: 'randublatung', name: 'Randublatung', path: 'M 145,230 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 185, labelY: 270, originalColor: '#ea580c' }, // Orange
  { id: 'jepon', name: 'Jepon', path: 'M 265,230 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 305, labelY: 270, originalColor: '#14b8a6' }, // Teal
  { id: 'jiken', name: 'Jiken', path: 'M 385,230 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 425, labelY: 270, originalColor: '#06b6d4' }, // Cyan

  { id: 'kradenan', name: 'Kradenan', path: 'M 25,330 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 65, labelY: 370, originalColor: '#65a30d' }, // Dark Olive
  { id: 'kedungtuban', name: 'Kedungtuban', path: 'M 145,330 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 185, labelY: 370, originalColor: '#4f46e5' }, // Indigo
  { id: 'sambong', name: 'Sambong', path: 'M 265,330 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 305, labelY: 370, originalColor: '#b45309' }, // Brown
  { id: 'cepu', name: 'Cepu', path: 'M 385,330 h 80 a 10,10 0 0 1 10,10 v 60 a 10,10 0 0 1 -10,10 h -80 a 10,10 0 0 1 -10,-10 v -60 a 10,10 0 0 1 10,-10 Z', labelX: 425, labelY: 370, originalColor: '#dc2626' } // Red
];

const Dashboard: React.FC = () => {
  const { products, inbound, outbound, calculateStock, settings } = useInventory();
  const [selectedKecName, setSelectedKecName] = useState<string | null>(null);
  const [hoveredKecId, setHoveredKecId] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<'stok' | 'distribusi'>('distribusi');

  // 1. Statistik Utama
  const stats = useMemo(() => {
    const jenisLogistik = products.length;
    const totalMasuk = inbound.reduce((acc, i) => acc + (i.jumlah || 0), 0);
    const totalKeluar = outbound.reduce((acc, tx) => 
      acc + (tx.items || []).reduce((sum, item) => sum + (item.jumlah || 0), 0), 0
    );
    const totalSisaBarang = products.reduce((acc, p) => acc + calculateStock(p.id), 0);

    const totalMasukRp = inbound.reduce((acc, i) => {
      const p = products.find(prod => prod.id === i.productId);
      return acc + ((i.jumlah || 0) * (p?.harga || 0));
    }, 0);

    const totalKeluarRp = outbound.reduce((acc, tx) => 
      acc + (tx.items || []).reduce((sum, item) => {
        const p = products.find(prod => prod.id === item.productId);
        return sum + ((item.jumlah || 0) * (p?.harga || 0));
      }, 0), 0
    );

    const totalStokRp = products.reduce((acc, p) => acc + (calculateStock(p.id) * (p.harga || 0)), 0);

    return [
      {
        label: 'Jenis Logistik',
        value: jenisLogistik,
        subValue: 'Varian Terdaftar',
        icon: <Package size={18} />,
        iconWrap: 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-500/25',
        deltaColor: 'text-blue-600 dark:text-blue-400',
        glow: 'from-blue-600/10 to-transparent'
      },
      {
        label: 'Total Unit Masuk',
        value: totalMasuk,
        subValue: `Rp ${totalMasukRp.toLocaleString('id-ID')}`,
        icon: <ArrowDownCircle size={18} />,
        iconWrap: 'bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-100 dark:border-sky-500/25',
        deltaColor: 'text-sky-600 dark:text-sky-400',
        glow: 'from-sky-500/10 to-transparent'
      },
      {
        label: 'Total Unit Keluar',
        value: totalKeluar,
        subValue: `Rp ${totalKeluarRp.toLocaleString('id-ID')}`,
        icon: <ArrowUpCircle size={18} />,
        iconWrap: 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-500/25',
        deltaColor: 'text-indigo-600 dark:text-indigo-400',
        glow: 'from-indigo-500/10 to-transparent'
      },
      {
        label: 'Saldo Akhir',
        value: totalSisaBarang,
        subValue: `Rp ${totalStokRp.toLocaleString('id-ID')}`,
        icon: <TrendingUp size={18} />,
        iconWrap: 'bg-blue-950/10 dark:bg-blue-400/15 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-400/25',
        deltaColor: 'text-emerald-600 dark:text-emerald-400',
        glow: 'from-blue-700/10 to-transparent'
      },
    ];
  }, [products, inbound, outbound, calculateStock]);

  // 2. Data Grafik Ketersediaan Stok (UTAMA & BESAR)
  const stockAvailabilityData = useMemo(() => {
    return products
      .map(p => ({ 
        id: p.id,
        name: p.namaBarang, 
        stock: calculateStock(p.id),
        code: p.kodeBarang,
        satuan: p.satuan
      }))
      .sort((a, b) => b.stock - a.stock);
  }, [products, calculateStock]);

  // 3. Data Grafik Distribusi Per Kecamatan (Tampilkan SEMUA - Orange)
  const distributionByKecamatan = useMemo(() => {
    const map = new Map<string, number>();
    
    outbound.forEach(tx => {
      const kecName = getCanonicalKecamatan(tx.alamat);
      map.set(kecName, (map.get(kecName) || 0) + 1);
    });

    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [outbound]);

  const maxDist = Math.max(...distributionByKecamatan.map(d => d.value), 1);

  // 4. Barang Stok Habis (Format Grid Card)
  const outOfStockItems = useMemo(() => {
    return products.filter(p => calculateStock(p.id) <= 0);
  }, [products, calculateStock]);

  // 5. Rincian Per Kecamatan
  const kecamatanDetails = useMemo(() => {
    if (!selectedKecName) return [];
    return outbound.filter(tx => {
      const name = getCanonicalKecamatan(tx.alamat);
      return name.toLowerCase() === selectedKecName.toLowerCase();
    }).sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());
  }, [selectedKecName, outbound]);

  // 6. Trend Pergerakan Bantuan (Berdasarkan Nama Penerima di Menu Keluar)
  const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    const current = new Date().getFullYear();
    years.add(current);
    outbound.forEach(tx => {
      if (tx.tanggal) {
        const y = new Date(tx.tanggal).getFullYear();
        if (!isNaN(y) && y > 2000 && y < 2100) years.add(y);
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [outbound]);

  const [selectedYear, setSelectedYear] = useState<number>(() => {
    return new Date().getFullYear();
  });

  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number | null>(null);
  const [monthSearchQuery, setMonthSearchQuery] = useState('');

  // Perhitungan Data Trend Bulanan Berdasarkan Jumlah Nama Penerima di Menu Keluar
  const monthlyTrendData = useMemo(() => {
    return MONTH_LABELS.map((name, index) => {
      const monthTxs = outbound.filter(tx => {
        if (!tx.tanggal) return false;
        const d = new Date(tx.tanggal);
        if (isNaN(d.getTime())) return false;
        return d.getFullYear() === selectedYear && d.getMonth() === index;
      });

      // Validasi penerima di menu keluar
      const validTxs = monthTxs.filter(tx => tx.penerima && tx.penerima.trim().length > 0);
      const recipientNames = Array.from(new Set(validTxs.map(tx => tx.penerima.trim())));

      const penerimaCount = validTxs.length;
      const totalTransaksi = monthTxs.length;
      const totalItems = monthTxs.reduce((sum, tx) => 
        sum + (tx.items || []).reduce((iSum, it) => iSum + (it.jumlah || 0), 0), 0
      );

      return {
        month: name,
        monthIndex: index,
        penerima: penerimaCount,
        uniquePenerima: recipientNames.length,
        transaksi: totalTransaksi,
        totalItems,
        recipientList: recipientNames,
        transactions: monthTxs
      };
    });
  }, [outbound, selectedYear]);

  // Statistik Ringkasan Trend
  const trendStats = useMemo(() => {
    const totalPenerima = monthlyTrendData.reduce((acc, curr) => acc + curr.penerima, 0);
    const totalTransaksi = monthlyTrendData.reduce((acc, curr) => acc + curr.transaksi, 0);
    const totalLogistik = monthlyTrendData.reduce((acc, curr) => acc + curr.totalItems, 0);
    const avgPenerima = totalPenerima > 0 ? Number((totalPenerima / 12).toFixed(1)) : 0;
    
    let peak = monthlyTrendData[0];
    monthlyTrendData.forEach(m => {
      if (m.penerima > peak.penerima) peak = m;
    });

    return {
      totalPenerima,
      totalTransaksi,
      totalLogistik,
      avgPenerima,
      peakMonth: peak.penerima > 0 ? peak : null
    };
  }, [monthlyTrendData]);

  // 7. Kalkulasi Gauge untuk Pusat Data Gudang
  const gaugeStats = useMemo(() => {
    const totalVariants = products.length;
    const readyVariants = stockAvailabilityData.filter(item => item.stock > 0).length;
    const stockPercent = totalVariants > 0 ? Math.round((readyVariants / totalVariants) * 100) : 0;

    const coveredKec = BLORA_KECAMATAN_DATA.filter(kec =>
      distributionByKecamatan.some(
        d => (d.name.toLowerCase() === kec.name.toLowerCase() || d.name.toLowerCase().includes(kec.name.toLowerCase())) && d.value > 0
      )
    ).length;
    const coveragePercent = Math.round((coveredKec / BLORA_KECAMATAN_DATA.length) * 100);

    return {
      totalVariants,
      readyVariants,
      stockPercent,
      coveredKec,
      coveragePercent,
      totalUnitsRemaining: stockAvailabilityData.reduce((acc, curr) => acc + curr.stock, 0)
    };
  }, [products.length, stockAvailabilityData, distributionByKecamatan]);

  const activeGaugePercent = sidebarTab === 'stok' ? gaugeStats.stockPercent : gaugeStats.coveragePercent;
  const arcLength = 251.2; // semi-circle circumference with radius 80 (pi * 80)
  const arcOffset = arcLength - (arcLength * Math.min(Math.max(activeGaugePercent, 0), 100)) / 100;

  return (
    <div className="space-y-5 md:space-y-6 pb-4 md:pb-6">
      
      {/* Section Header */}
      <div className="hidden md:flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl lg:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Monitoring Realtime
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Ringkasan stok, pergerakan bantuan, dan distribusi wilayah Kabupaten Blora
          </p>
        </div>
      </div>

      {/* CRM V10 Style Hero KPI Cards (2x2 Rows on Mobile, 4 Columns on Desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 md:gap-4">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -5, transition: { duration: 0.18, ease: 'easeOut' } }}
            className="bg-white dark:bg-[#0f1a34] p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-[0_6px_20px_rgba(15,23,42,0.03)] hover:shadow-[0_14px_30px_rgba(37,99,235,0.12)] hover:border-blue-300/80 dark:hover:border-blue-500/35 transition-colors relative overflow-hidden group flex flex-col justify-between"
          >
            <div className={`absolute -right-6 -top-6 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br ${s.glow} opacity-60 pointer-events-none group-hover:scale-125 transition-transform duration-500`} />
            
            <div className="relative z-10 flex items-center justify-between gap-1.5 mb-2.5 sm:mb-3">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 leading-tight">
                {s.label}
              </span>
              <div className={`w-7 h-7 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center shrink-0 ${s.iconWrap}`}>
                {React.cloneElement(s.icon as React.ReactElement, { size: 15 })}
              </div>
            </div>

            <div className="relative z-10">
              <h3 className="text-xl sm:text-2xl lg:text-[28px] font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums leading-none">
                {s.value.toLocaleString('id-ID')}
              </h3>
              <div className={`mt-2 sm:mt-2.5 flex items-start sm:items-center gap-1 text-[10px] sm:text-[11px] font-bold tabular-nums leading-tight ${s.deltaColor}`}>
                <ArrowUpRight size={13} className="shrink-0 mt-0.5 sm:mt-0" />
                <span className="break-all sm:break-normal sm:truncate">{s.subValue}</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main Analytics 8 / 4 Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        
        {/* Left (8 Cols): Trend Pergerakan Bantuan AreaChart */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-8 bg-white dark:bg-[#0f1a34] p-5 md:p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-[0_6px_24px_rgba(15,23,42,0.03)] flex flex-col justify-between relative overflow-hidden"
        >
          {/* Subtle blue ambient glow */}
          <div className="absolute -top-20 right-10 w-72 h-72 bg-blue-500/[0.06] dark:bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Header inside Chart Card */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 relative z-10">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-100 dark:border-blue-500/20">
                  <TrendingUp size={16} />
                </span>
                Trend Pergerakan Bantuan
              </h3>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                Pergerakan penerima bantuan dan frekuensi penyaluran per bulan
              </p>
            </div>

            <div className="flex items-center flex-wrap gap-3">
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                  <span className="text-slate-600 dark:text-slate-300">Penerima</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                  <span className="text-slate-600 dark:text-slate-300">Transaksi</span>
                </div>
              </div>

              {availableYears.length > 1 && (
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-bold rounded-xl px-2.5 py-1.5 text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  {availableYears.map(year => (
                    <option key={year} value={year} className="bg-white dark:bg-slate-900">Tahun {year}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Chart Container */}
          <div className="w-full relative z-10">
            <div className="h-[250px] sm:h-[310px] md:h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={monthlyTrendData}
                  margin={{ top: 20, right: 12, left: -22, bottom: 4 }}
                  onClick={(data: any) => {
                    if (data && data.activePayload && data.activePayload.length > 0) {
                      setSelectedMonthIdx(data.activePayload[0].payload.monthIndex);
                    }
                  }}
                >
                  <defs>
                    <linearGradient id="colorTrendPenerima" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.38} />
                      <stop offset="55%" stopColor="#3b82f6" stopOpacity={0.14} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid 
                    strokeDasharray="4 4" 
                    vertical={false} 
                    stroke="currentColor" 
                    className="text-slate-200/80 dark:text-white/5" 
                  />

                  <XAxis 
                    dataKey="month" 
                    fontSize={11} 
                    fontWeight={700} 
                    tick={{ fill: '#64748b' }} 
                    axisLine={false} 
                    tickLine={false} 
                    dy={8} 
                  />

                  <YAxis 
                    fontSize={10} 
                    fontWeight={700} 
                    tick={{ fill: '#64748b' }} 
                    axisLine={false} 
                    tickLine={false} 
                    dx={-4}
                    domain={[0, (dataMax: number) => Math.max(Math.ceil(dataMax * 1.25), 10)]}
                    allowDecimals={false}
                  />

                  {trendStats.avgPenerima > 0 && (
                    <ReferenceLine 
                      y={trendStats.avgPenerima} 
                      stroke="#94a3b8" 
                      strokeDasharray="4 4" 
                      strokeOpacity={0.7} 
                      label={{ 
                        value: `Rata-rata (${trendStats.avgPenerima})`, 
                        fill: '#94a3b8', 
                        fontSize: 9, 
                        fontWeight: 700, 
                        position: 'insideTopRight' 
                      }} 
                    />
                  )}

                  <Tooltip 
                    content={({ active, payload, label }: any) => {
                      if (active && payload && payload.length) {
                        const data = payload[0]?.payload;
                        const penerimaVal = payload.find((p: any) => p.dataKey === 'penerima')?.value ?? 0;
                        const transaksiVal = payload.find((p: any) => p.dataKey === 'transaksi')?.value ?? 0;

                        return (
                          <div className="flex flex-col items-center pointer-events-none select-none z-50">
                            <div className="mb-2 bg-gradient-to-r from-blue-700 to-blue-500 text-white text-[11px] font-extrabold px-3.5 py-1 rounded-full shadow-lg shadow-blue-600/35 border border-blue-400/40 flex items-center gap-1.5">
                              <span className="tabular-nums">{penerimaVal}</span>
                              <span className="text-[9px] font-bold opacity-85 uppercase tracking-wider">Penerima</span>
                            </div>

                            <div className="bg-[#050d22]/95 text-white p-3.5 rounded-2xl shadow-2xl border border-white/15 text-xs min-w-[210px] backdrop-blur-xl space-y-2">
                              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-1.5">
                                <span className="font-extrabold uppercase text-[10px] tracking-wider text-slate-300">
                                  Bulan {label} {selectedYear}
                                </span>
                                <span className="text-[9px] bg-blue-500/20 text-blue-300 font-bold px-2 py-0.5 rounded-md">
                                  Penyaluran
                                </span>
                              </div>

                              <div className="space-y-1.5 text-[11px]">
                                <div className="flex items-center justify-between gap-3">
                                  <span className="flex items-center gap-1.5 text-blue-300 font-semibold">
                                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                    Penerima Bantuan:
                                  </span>
                                  <span className="font-bold text-white tabular-nums">{penerimaVal} Nama</span>
                                </div>

                                <div className="flex items-center justify-between gap-3">
                                  <span className="flex items-center gap-1.5 text-rose-300 font-semibold">
                                    <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                                    Frekuensi Penyaluran:
                                  </span>
                                  <span className="font-bold text-white tabular-nums">{transaksiVal} Transaksi</span>
                                </div>

                                {data?.totalItems > 0 && (
                                  <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/10 text-[10px] text-slate-400">
                                    <span>Total Barang Keluar:</span>
                                    <span className="font-bold text-slate-200 tabular-nums">{data.totalItems.toLocaleString('id-ID')} Unit</span>
                                  </div>
                                )}
                              </div>

                              {data?.recipientList && data.recipientList.length > 0 && (
                                <div className="pt-1.5 border-t border-white/10">
                                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mb-1">
                                    Penerima di Bulan Ini:
                                  </p>
                                  <div className="space-y-0.5 text-[10px] text-blue-200">
                                    {data.recipientList.slice(0, 2).map((rName: string, idx: number) => (
                                      <p key={idx} className="truncate max-w-[190px]">• {rName}</p>
                                    ))}
                                    {data.recipientList.length > 2 && (
                                      <p className="text-[9px] text-slate-400 italic">
                                        +{data.recipientList.length - 2} penerima lainnya
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}

                              <div className="text-[9px] text-blue-300/80 pt-1 text-center font-medium border-t border-white/10">
                                Klik titik untuk rincian lengkap
                              </div>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }} 
                    cursor={{ stroke: '#3b82f6', strokeWidth: 1.5 }} 
                  />

                  <Area 
                    type="monotone" 
                    dataKey="penerima" 
                    name="Jumlah Penerima" 
                    stroke="#2563eb" 
                    strokeWidth={3} 
                    fillOpacity={1} 
                    fill="url(#colorTrendPenerima)" 
                    activeDot={{ r: 6, stroke: '#ffffff', strokeWidth: 2.5, fill: '#2563eb' }} 
                  />

                  <Line 
                    type="monotone" 
                    dataKey="transaksi" 
                    name="Total Penyaluran" 
                    stroke="#f43f5e" 
                    strokeWidth={2.25} 
                    dot={false} 
                    activeDot={{ r: 5, stroke: '#ffffff', strokeWidth: 2, fill: '#f43f5e' }} 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bottom Summary Strip */}
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10">
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-100 dark:border-white/5">
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Total Penerima ({selectedYear})</p>
              <p className="text-base font-extrabold text-blue-600 dark:text-blue-400 mt-0.5 tabular-nums">
                {trendStats.totalPenerima.toLocaleString('id-ID')} <span className="text-[10px] font-medium text-slate-400">Nama</span>
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-100 dark:border-white/5">
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Rata-rata Bulanan</p>
              <p className="text-base font-extrabold text-slate-800 dark:text-slate-100 mt-0.5 tabular-nums">
                {trendStats.avgPenerima} <span className="text-[10px] font-medium text-slate-400">Penerima</span>
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-100 dark:border-white/5">
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Puncak Penyaluran</p>
              <p className="text-base font-extrabold text-rose-500 mt-0.5 truncate tabular-nums">
                {trendStats.peakMonth ? `${trendStats.peakMonth.month} (${trendStats.peakMonth.penerima})` : '-'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-100 dark:border-white/5">
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Logistik Keluar</p>
              <p className="text-base font-extrabold text-blue-700 dark:text-sky-400 mt-0.5 tabular-nums">
                {trendStats.totalLogistik.toLocaleString('id-ID')} <span className="text-[10px] font-medium text-slate-400">Unit</span>
              </p>
            </div>
          </div>

          <div className="mt-3 text-center text-[10px] text-slate-400 font-medium flex items-center justify-center gap-1.5">
            <Info size={12} /> Klik titik bulan pada grafik untuk melihat rincian daftar penerima
          </div>
        </motion.div>

        {/* Right (4 Cols): Pusat Data Gudang with Animated Radial Gauge & Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-4 bg-white dark:bg-[#0f1a34] p-5 md:p-6 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-[0_6px_24px_rgba(15,23,42,0.03)] flex flex-col justify-between"
        >
          <div>
            {/* Header + Animated Segmented Tabs */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                  Pusat Data Gudang
                </h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                  {sidebarTab === 'stok' ? 'Ketersediaan stok siap salur' : 'Sebaran 16 Kecamatan Blora'}
                </p>
              </div>

              <div className="relative flex bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200/70 dark:border-white/10 text-[10px] font-bold shrink-0">
                <button 
                  onClick={() => setSidebarTab('stok')}
                  className={`relative px-3 py-1 rounded-lg transition-colors z-10 cursor-pointer whitespace-nowrap ${
                    sidebarTab === 'stok' ? 'text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {sidebarTab === 'stok' && (
                    <motion.div
                      layoutId="gudang-tab-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-700 to-blue-500 shadow-sm -z-10"
                    />
                  )}
                  Stok
                </button>
                <button 
                  onClick={() => setSidebarTab('distribusi')}
                  className={`relative px-3 py-1 rounded-lg transition-colors z-10 cursor-pointer whitespace-nowrap ${
                    sidebarTab === 'distribusi' ? 'text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {sidebarTab === 'distribusi' && (
                    <motion.div
                      layoutId="gudang-tab-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-700 to-blue-500 shadow-sm -z-10"
                    />
                  )}
                  Distribusi
                </button>
              </div>
            </div>

            {/* Animated Semi-Circular Gauge matching CRM V10 Quarter Forecast */}
            <div className="bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/10 rounded-2xl p-4 mb-4 flex flex-col items-center">
              <div className="relative w-44 h-24 flex items-end justify-center">
                <svg viewBox="0 0 200 110" className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="gaugeBlueGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#1d4ed8" />
                      <stop offset="100%" stopColor="#3b82f6" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 20 100 A 80 80 0 0 1 180 100"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="16"
                    strokeLinecap="round"
                    className="text-slate-200 dark:text-white/10"
                  />
                  <motion.path
                    d="M 20 100 A 80 80 0 0 1 180 100"
                    fill="none"
                    stroke="url(#gaugeBlueGrad)"
                    strokeWidth="16"
                    strokeLinecap="round"
                    strokeDasharray={arcLength}
                    initial={{ strokeDashoffset: arcLength }}
                    animate={{ strokeDashoffset: arcOffset }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  />
                </svg>
                <div className="absolute bottom-1 text-center">
                  <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums leading-none">
                    {activeGaugePercent}%
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {sidebarTab === 'stok' ? 'Item Siap Salur' : 'Wilayah Terjangkau'}
                  </p>
                </div>
              </div>

              <div className="w-full grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10 text-center">
                <div>
                  <p className="text-[10px] text-slate-400 font-medium">
                    {sidebarTab === 'stok' ? 'Total Sisa Stok' : 'Total Penyaluran'}
                  </p>
                  <p className="text-xs font-extrabold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
                    {sidebarTab === 'stok'
                      ? `${gaugeStats.totalUnitsRemaining.toLocaleString('id-ID')} Unit`
                      : `${outbound.length.toLocaleString('id-ID')} Kali`}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-medium">
                    {sidebarTab === 'stok' ? 'Varian Tersedia' : 'Kecamatan Aktif'}
                  </p>
                  <p className="text-xs font-extrabold text-slate-800 dark:text-slate-200 tabular-nums mt-0.5">
                    {sidebarTab === 'stok'
                      ? `${gaugeStats.readyVariants} / ${gaugeStats.totalVariants}`
                      : `${gaugeStats.coveredKec} / 16`}
                  </p>
                </div>
              </div>
            </div>

            {/* Animated Tab List Content */}
            <AnimatePresence mode="wait">
              {sidebarTab === 'stok' ? (
                <motion.div
                  key="tab-stok"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3 max-h-[250px] overflow-y-auto pr-1 scrollbar-hide"
                >
                  {stockAvailabilityData.map((item, idx) => {
                    const maxVal = stockAvailabilityData[0]?.stock || 1;
                    const percent = (item.stock / maxVal) * 100;
                    const isLow = item.stock < 10 && item.stock > 0;
                    const isEmpty = item.stock <= 0;

                    return (
                      <div key={item.id} className="space-y-1.5 group">
                        <div className="flex justify-between items-end gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                              {item.name}
                            </p>
                            <p className="text-[9px] font-mono text-slate-400 uppercase tracking-wider">{item.code}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className={`text-xs font-extrabold tabular-nums ${isEmpty ? 'text-rose-500' : isLow ? 'text-amber-500' : 'text-blue-600 dark:text-blue-400'}`}>
                              {item.stock.toLocaleString('id-ID')} <span className="text-[9px] font-semibold text-slate-400 uppercase">{item.satuan}</span>
                            </p>
                          </div>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(percent, isEmpty ? 0 : 3)}%` }}
                            transition={{ duration: 0.6, delay: Math.min(idx * 0.03, 0.3), ease: [0.16, 1, 0.3, 1] }}
                            className={`h-full rounded-full ${isEmpty ? 'bg-rose-500' : isLow ? 'bg-amber-500' : 'bg-gradient-to-r from-blue-600 to-sky-400'}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </motion.div>
              ) : (
                <motion.div
                  key="tab-distribusi"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-1.5 max-h-[250px] overflow-y-auto pr-1 scrollbar-hide"
                >
                  {BLORA_KECAMATAN_DATA.map((kec, idx) => {
                    const value = distributionByKecamatan.find(
                      d => d.name.toLowerCase() === kec.name.toLowerCase() || 
                           d.name.toLowerCase().includes(kec.name.toLowerCase())
                    )?.value || 0;

                    const percent = (value / maxDist) * 100;

                    return (
                      <button
                        key={kec.id}
                        onClick={() => setSelectedKecName(kec.name)}
                        className="w-full flex flex-col gap-1 text-left hover:bg-slate-50 dark:hover:bg-white/5 p-2 rounded-xl transition-all active:scale-[0.98] group cursor-pointer"
                      >
                        <div className="flex justify-between items-center text-[11px] font-bold">
                          <span className="text-slate-700 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: kec.originalColor }}></span>
                            {kec.name}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                            value > 0 ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400' : 'bg-slate-100 dark:bg-white/5 text-slate-400'
                          }`}>
                            {value} Kali
                          </span>
                        </div>
                        {value > 0 ? (
                          <div className="h-1.5 w-full bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${percent}%` }}
                              transition={{ duration: 0.5, delay: Math.min(idx * 0.02, 0.25) }}
                              className="h-full bg-gradient-to-r from-blue-600 to-sky-400 rounded-full"
                            />
                          </div>
                        ) : (
                          <span className="text-[9px] text-slate-400/70 italic">Belum ada penyaluran</span>
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/10 text-center text-[10px] text-slate-400 font-medium flex items-center justify-center gap-1.5">
            <Info size={12} /> {sidebarTab === 'stok' ? 'Monitoring sisa unit di gudang penyimpanan' : 'Klik kecamatan untuk melihat tanda terima'}
          </div>
        </motion.div>
      </div>

      {/* STOK HABIS / PERINGATAN LOGISTIK (Desktop Only — Hidden on Mobile) */}
      <div className="hidden md:block space-y-3.5">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider px-1 flex items-center gap-2">
          <AlertOctagon size={15} className="text-rose-500" /> Status Ketersediaan Logistik
        </h3>
        {outOfStockItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {outOfStockItems.map((item, idx) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.04, 0.25), duration: 0.3 }}
                whileHover={{ y: -4 }}
                className="bg-white dark:bg-[#0f1a34] p-5 rounded-2xl border border-rose-200/80 dark:border-rose-500/20 shadow-xs hover:shadow-md transition-all group overflow-hidden relative"
              >
                <div className="absolute -right-4 -bottom-4 text-rose-500 opacity-5 group-hover:scale-125 transition-transform duration-500">
                  <Inbox size={105} />
                </div>
                <div className="relative z-10 flex flex-col gap-3">
                  <div className="flex justify-between items-start">
                    <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center">
                      <Inbox size={18} />
                    </div>
                    <span className="bg-rose-600 text-white text-[9px] font-bold px-2.5 py-1 rounded-lg uppercase">
                      Stok Habis
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                      {item.namaBarang}
                    </h4>
                    <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 tracking-wide mt-0.5">
                      {item.kodeBarang}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex justify-between items-center text-[10px] font-bold uppercase">
                    <span className="text-slate-400">Status</span>
                    <span className="text-rose-500">Segera Isi Ulang</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-r from-[#061539] via-[#0b276b] to-[#1d4ed8] p-6 rounded-2xl text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg shadow-blue-900/20 border border-blue-400/20"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/15 rounded-2xl flex items-center justify-center backdrop-blur-md shrink-0 border border-white/20">
                <CheckCircle2 size={24} className="text-blue-200" />
              </div>
              <div>
                <p className="text-sm font-extrabold uppercase tracking-wide">Logistik Tercukupi</p>
                <p className="text-xs text-blue-100/80 mt-0.5">Seluruh varian logistik tersedia di gudang penyimpanan.</p>
              </div>
            </div>
            <span className="text-xs font-bold bg-white/15 border border-white/20 px-3.5 py-1.5 rounded-xl whitespace-nowrap tabular-nums">
              {products.length} Varian Aktif
            </span>
          </motion.div>
        )}
      </div>

      {/* MODAL KECAMATAN */}
      <AnimatePresence>
        {selectedKecName && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[200] flex items-end md:items-center justify-center p-0 md:p-6"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#f8fafc] dark:bg-[#0b1428] w-full max-w-4xl h-[90vh] md:h-auto md:max-h-[85vh] rounded-t-3xl md:rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-white/10"
            >
              <div className="p-6 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#061332] to-[#1d4ed8] text-white shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center border border-white/20">
                    <MapPin size={22} />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold tracking-tight">{selectedKecName}</h3>
                    <p className="text-[10px] font-bold text-blue-200 uppercase tracking-wider">Detail Penyaluran Logistik</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedKecName(null)}
                  className="p-2.5 bg-white/10 rounded-xl hover:bg-white/20 transition-all active:scale-90 cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto scrollbar-hide p-4 md:p-7">
                {kecamatanDetails.length > 0 ? (
                  <div className="space-y-4">
                    {kecamatanDetails.map((tx) => (
                      <div key={tx.id} className="bg-white dark:bg-[#101c38] rounded-2xl p-5 border border-slate-200/80 dark:border-white/10 space-y-4 shadow-xs">
                        <div className="flex justify-between items-start gap-4">
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                              <History size={12} /> Waktu Transaksi
                            </p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{formatIndoDate(tx.tanggal)}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Penerima Bantuan</p>
                            <p className="text-sm font-bold text-blue-600 dark:text-blue-400 truncate max-w-[200px]">{tx.penerima}</p>
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left">
                            <thead className="text-[10px] font-bold text-slate-400 uppercase tracking-wide border-b border-slate-100 dark:border-white/10">
                              <tr>
                                <th className="pb-2.5">Nama Logistik</th>
                                <th className="pb-2.5 text-right">Jumlah</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                              {(tx.items || []).map((item, idx) => {
                                const p = products.find(prod => prod.id === item.productId);
                                return (
                                  <tr key={idx}>
                                    <td className="py-2.5">
                                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{p?.namaBarang || '-'}</p>
                                      <p className="text-[10px] font-medium text-slate-400 uppercase">{p?.kodeBarang || '-'}</p>
                                    </td>
                                    <td className="py-2.5 text-right tabular-nums">
                                      <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{item.jumlah}</span>
                                      <span className="text-[10px] text-slate-400 ml-1 uppercase">{p?.satuan || 'Unit'}</span>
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
                ) : (
                  <div className="py-20 text-center opacity-40">
                    <p className="text-base font-bold uppercase tracking-widest">Belum Ada Data Penyaluran</p>
                  </div>
                )}
              </div>

              <div className="p-5 bg-white dark:bg-[#0f1a34] border-t border-slate-200/80 dark:border-white/10 flex justify-end shrink-0">
                <button 
                  onClick={() => setSelectedKecName(null)}
                  className="w-full md:w-auto px-8 py-3 bg-gradient-to-r from-blue-700 to-blue-500 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-600/20 active:scale-95 transition-all cursor-pointer"
                >
                  Tutup Rincian
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL RINCIAN PENERIMA BULANAN */}
      <AnimatePresence>
        {selectedMonthIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[200] flex items-end md:items-center justify-center p-0 md:p-6"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#f8fafc] dark:bg-[#0b1428] w-full max-w-4xl h-[90vh] md:h-auto md:max-h-[85vh] rounded-t-3xl md:rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-white/10"
            >
              {/* Modal Header */}
              <div className="p-5 md:p-6 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#061332] to-[#1d4ed8] text-white shrink-0">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20">
                    <Users size={22} />
                  </div>
                  <div>
                    <h3 className="text-lg md:text-xl font-extrabold tracking-tight">
                      Rincian Penerima: Bulan {MONTH_LABELS[selectedMonthIdx]} {selectedYear}
                    </h3>
                    <p className="text-[10px] font-bold text-blue-200 uppercase tracking-widest mt-0.5 tabular-nums">
                      {monthlyTrendData[selectedMonthIdx]?.penerima || 0} Nama Penerima • {monthlyTrendData[selectedMonthIdx]?.transaksi || 0} Transaksi Penyaluran
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => { setSelectedMonthIdx(null); setMonthSearchQuery(''); }}
                  className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-all active:scale-95 cursor-pointer"
                  title="Tutup"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Search Filter Box */}
              <div className="p-3.5 md:px-6 border-b border-slate-200/70 dark:border-white/10 bg-white dark:bg-[#0f1a34]">
                <div className="relative">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    type="text"
                    value={monthSearchQuery}
                    onChange={(e) => setMonthSearchQuery(e.target.value)}
                    placeholder="Cari nama penerima bantuan, alamat, atau jenis bencana..."
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Modal Content */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3.5 scrollbar-hide">
                {(() => {
                  const monthTxs = (monthlyTrendData[selectedMonthIdx]?.transactions || []).filter(tx => {
                    if (!monthSearchQuery) return true;
                    const q = monthSearchQuery.toLowerCase();
                    return (
                      tx.penerima?.toLowerCase().includes(q) ||
                      tx.alamat?.toLowerCase().includes(q) ||
                      tx.jenisBencana?.toLowerCase().includes(q)
                    );
                  });

                  if (monthTxs.length === 0) {
                    return (
                      <div className="py-16 text-center space-y-2.5">
                        <div className="w-14 h-14 rounded-full bg-slate-100 dark:bg-white/5 text-slate-400 flex items-center justify-center mx-auto">
                          <Users size={24} />
                        </div>
                        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                          {monthSearchQuery ? 'Tidak ditemukan data penerima yang cocok dengan pencarian.' : 'Belum ada transaksi penyaluran bantuan di bulan ini.'}
                        </p>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto">
                          Setiap transaksi penyaluran yang dicatat pada menu Keluar dengan nama penerima akan otomatis ditampilkan di sini.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-3">
                      {monthTxs.map((tx, idx) => (
                        <div 
                          key={tx.id || idx} 
                          className="bg-white dark:bg-[#101c38] rounded-2xl p-4 border border-slate-200/80 dark:border-white/10 space-y-2.5 shadow-xs"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-b border-slate-100 dark:border-white/10 pb-2.5">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0"></span>
                                <h4 className="text-sm md:text-base font-extrabold text-slate-900 dark:text-slate-100">
                                  {tx.penerima || 'Penerima Tanpa Nama'}
                                </h4>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 ml-4.5">
                                {tx.alamat || 'Alamat tidak terdata'}
                              </p>
                            </div>
                            <div className="flex sm:flex-col sm:items-end justify-between">
                              <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 px-2.5 py-0.5 rounded-md uppercase tracking-wider">
                                {formatIndoDate(tx.tanggal)}
                              </span>
                              {tx.jenisBencana && (
                                <span className="text-[9px] font-bold text-rose-500 dark:text-rose-400 mt-1 uppercase">
                                  {tx.jenisBencana}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-left">
                              <thead className="text-[9px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-white/5">
                                <tr>
                                  <th className="pb-1.5">Logistik Bantuan</th>
                                  <th className="pb-1.5 text-right">Jumlah</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                                {(tx.items || []).map((item, itemIdx) => {
                                  const p = products.find(prod => prod.id === item.productId);
                                  return (
                                    <tr key={itemIdx}>
                                      <td className="py-1.5">
                                        <span className="font-bold text-slate-800 dark:text-slate-200">{p?.namaBarang || 'Item Logistik'}</span>
                                        {p?.kodeBarang && <span className="text-[10px] font-mono text-slate-400 ml-1.5">({p.kodeBarang})</span>}
                                      </td>
                                      <td className="py-1.5 text-right font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                                        {item.jumlah.toLocaleString('id-ID')} <span className="text-[10px] font-semibold text-slate-400 uppercase">{p?.satuan || 'Unit'}</span>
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
                  );
                })()}
              </div>

              {/* Modal Footer */}
              <div className="p-4 bg-white dark:bg-[#0f1a34] border-t border-slate-200/80 dark:border-white/10 flex justify-end shrink-0">
                <button 
                  onClick={() => { setSelectedMonthIdx(null); setMonthSearchQuery(''); }}
                  className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-blue-700 to-blue-500 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-600/20 active:scale-95 transition-all cursor-pointer"
                >
                  Tutup Rincian
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
