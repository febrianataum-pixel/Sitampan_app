import React, { useState, useEffect, createContext, useContext, useRef } from 'react';
import { HashRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

import { 
  Database, 
  ArrowDownCircle, 
  ArrowUpCircle, 
  FileText, 
  BarChart3, 
  PieChart,
  Package, 
  Menu, 
  X,
  LayoutDashboard,
  CalendarDays,
  UserCircle,
  WifiOff,
  Home,
  Sun,
  Moon,
  ShieldAlert,
  CloudUpload,
  Mail,
  Lock,
  Boxes,
  Layers,
  Send,
  ScrollText,
  Archive,
  Bell,
  LogOut,
  Sparkles,
  LayoutGrid,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  AlertTriangle
} from 'lucide-react';

import { initializeApp, getApp, getApps } from 'firebase/app';
import { getFirestore, collection, onSnapshot, doc, setDoc, deleteDoc, writeBatch, getDoc, query, where, getDocs } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged, User, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import firebaseConfig from './firebase-applet-config.json';

import Dashboard from './pages/Dashboard';
import DatabaseBarang from './pages/DatabaseBarang';
import BarangMasuk from './pages/BarangMasuk';
import BarangKeluar from './pages/BarangKeluar';
import CetakBeritaAcara from './pages/CetakBeritaAcara';
import StokBarang from './pages/StokBarang';
import RekapBulanan from './pages/RekapBulanan';
import Profile from './pages/Profile';
import LaporanBlora from './pages/LaporanBlora';
import Dokumen from './pages/Dokumen';
import RekapIndikator from './pages/RekapIndikator';
import ScanAmbilBarang from './pages/ScanAmbilBarang';
import PelaporanBencana from './pages/PelaporanBencana';

import { Product, InboundEntry, OutboundTransaction, AppSettings, formatIndoDate, ArchiveDocument, DisasterReport } from './types';
import { saveStateToIDB, getStateFromIDB } from './utils/idb';

// Initialize Firebase singleton at module-scope
const firebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(firebaseApp);
export const firebaseStorage = getStorage(firebaseApp);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface InventoryContextType {
  products: Product[];
  setProducts: (data: Product[] | ((prev: Product[]) => Product[])) => void;
  inbound: InboundEntry[];
  setInbound: (data: InboundEntry[] | ((prev: InboundEntry[]) => InboundEntry[])) => void;
  outbound: OutboundTransaction[];
  setOutbound: (data: OutboundTransaction[] | ((prev: OutboundTransaction[]) => OutboundTransaction[])) => void;
  disasterReports: DisasterReport[];
  setDisasterReports: (data: DisasterReport[] | ((prev: DisasterReport[]) => DisasterReport[])) => void;
  documents: ArchiveDocument[];
  setDocuments: (data: ArchiveDocument[] | ((prev: ArchiveDocument[]) => ArchiveDocument[])) => void;
  settings: AppSettings;
  setSettings: (newSettings: AppSettings) => void;
  selectedYear: string;
  setSelectedYear: (year: string) => void;
  calculateStock: (productId: string) => number;
  isCloudConnected: boolean;
  isRescuing: boolean;
  toggleTheme: () => void;
  syncError: string | null;
  storage: FirebaseStorage | null;
  user: User | null;
  logout: () => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  userPermissions: any;
  hasPermission: (menuKey: string, actionKey?: 'view' | 'add' | 'edit' | 'delete') => boolean;
}

const InventoryContext = createContext<InventoryContextType | undefined>(undefined);

export const useInventory = () => {
  const context = useContext(InventoryContext);
  if (!context) throw new Error('useInventory must be used within InventoryProvider');
  return context;
};

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
  const { settings, isCloudConnected, isRescuing, toggleTheme, syncError, user, logout, hasPermission, selectedYear, setSelectedYear } = useInventory();
  const location = useLocation();
  const todayFormatted = formatIndoDate(new Date().toISOString().split('T')[0]);

  const isSpecialUser = user?.email && ['febrianataum@gmail.com', 'febridesain19@gmail.com'].includes(user.email.toLowerCase().trim());

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return 'Selamat pagi';
    if (hour >= 11 && hour < 15) return 'Selamat siang';
    if (hour >= 15 && hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  };

  const firstName = user?.displayName ? user.displayName.split(' ')[0] : (settings.adminName ? settings.adminName.split(' ')[0] : 'Admin');

  const allMenuItems = [
    { name: 'Dashboard', fullName: 'Dashboard Monitoring', path: '/dashboard', icon: <LayoutDashboard size={19} />, key: 'dashboard' },
    { name: 'Database', fullName: 'Database Barang', path: '/dashboard/database', icon: <Database size={19} />, key: 'database' },
    { name: 'Masuk', fullName: 'Barang Masuk', path: '/dashboard/masuk', icon: <ArrowDownCircle size={19} />, key: 'masuk' },
    { name: 'Pelaporan Bencana', fullName: 'Pelaporan Bencana', path: '/dashboard/pelaporan-bencana', icon: <AlertTriangle size={19} />, key: 'pelaporan_bencana' },
    { name: 'Keluar', fullName: 'Barang Keluar', path: '/dashboard/keluar', icon: <ArrowUpCircle size={19} />, key: 'keluar' },
    { name: 'Berita Acara', fullName: 'Berita Acara', path: '/dashboard/berita-acara', icon: <FileText size={19} />, key: 'berita_acara' },
    { name: 'Stok', fullName: 'Stok Barang', path: '/dashboard/stok', icon: <BarChart3 size={19} />, key: 'stok' },
    { name: 'Laporan', fullName: 'Laporan Logistik', path: '/dashboard/laporan-blora', icon: <FileText size={19} />, key: 'laporan' },
    { name: 'Dokumen', fullName: 'Dokumen & Lampiran', path: '/dashboard/dokumen', icon: <Package size={19} />, key: 'dokumen' },
    { name: 'Rekap', fullName: 'Rekapitulasi Bulanan', path: '/dashboard/rekap', icon: <CalendarDays size={19} />, key: 'rekap' },
    { name: 'Indikator', fullName: 'Indikator Kinerja', path: '/dashboard/rekap-indikator', icon: <PieChart size={19} />, key: 'indikator' },
    { name: 'Profil', fullName: 'Profil Pengguna', path: '/dashboard/profile', icon: <UserCircle size={19} />, key: 'profile' },
  ];

  const menuItems = allMenuItems.filter(item => {
    if (isSpecialUser) return true;
    return hasPermission(item.key, 'view');
  });

  const mobileMenuConfig = [
    { name: 'Pelaporan Bencana', shortName: 'Bencana', path: '/dashboard/pelaporan-bencana', icon: <AlertTriangle size={18} />, key: 'pelaporan_bencana' },
    { name: 'Keluar', shortName: 'Keluar', path: '/dashboard/keluar', icon: <ArrowUpCircle size={18} />, key: 'keluar' },
    { name: 'Dashboard', shortName: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard size={18} />, key: 'dashboard' },
    { name: 'Berita Acara', shortName: 'Berita Acara', path: '/dashboard/berita-acara', icon: <ScrollText size={18} />, key: 'berita_acara' },
    { name: 'Laporan', shortName: 'Laporan', path: '/dashboard/laporan-blora', icon: <BarChart3 size={18} />, key: 'laporan' },
  ];

  const mobileMenuItems = mobileMenuConfig.filter(item => {
    if (isSpecialUser) return true;
    return hasPermission(item.key, 'view');
  });

  const currentMenuItem = allMenuItems.find(item => 
    location.pathname === item.path || 
    (item.path !== '/dashboard' && location.pathname.startsWith(item.path))
  ) || (location.pathname === '/' || location.pathname === '/dashboard' ? allMenuItems[0] : null) || allMenuItems[0];

  const isRouteActive = (path: string) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname === '/';
    }
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <div className="flex h-screen overflow-hidden relative bg-[radial-gradient(circle_at_88%_12%,rgba(37,99,235,0.42)_0%,transparent_45%),radial-gradient(circle_at_12%_85%,rgba(29,78,216,0.28)_0%,transparent_50%),linear-gradient(135deg,#02050d_0%,#061332_45%,#0c2666_100%)] text-slate-900 dark:text-slate-100 font-sans p-2 sm:p-3 md:p-3.5 gap-0 transition-colors duration-300 print:p-0 print:bg-white print:block print:h-auto print:overflow-visible">
      
      {/* Desktop Dark Blue-Black Frosted Sidebar Rail (Flush with Main Panel) */}
      <aside className={`no-print hidden md:flex flex-col justify-between bg-[#040c21]/72 backdrop-blur-2xl rounded-l-[28px] py-4 border-y border-l border-white/10 shadow-[0_20px_50px_rgba(2,6,23,0.45)] shrink-0 z-30 transition-all duration-300 ease-out ${
        isSidebarExpanded ? 'w-[242px] pl-3.5 pr-0' : 'w-[76px] pl-2.5 pr-0'
      }`}>
        {/* Top: Brand Header, Search & Navigation */}
        <div className="flex flex-col gap-3 w-full min-h-0 flex-1">
          {/* Brand Logo + Collapse Toggle */}
          <div className={`flex items-center ${isSidebarExpanded ? 'justify-between pl-1 pr-3.5' : 'justify-center pr-2.5'} gap-2`}>
            <NavLink 
              to="/dashboard" 
              className={`flex items-center gap-2.5 group relative ${isSidebarExpanded ? 'min-w-0' : 'justify-center'}`}
            >
              {settings.logo ? (
                <img src={settings.logo} className="w-9 h-9 rounded-xl object-cover shadow-md border border-white/15 shrink-0" referrerPolicy="no-referrer" alt="Logo" />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-blue-500 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-blue-600/35 shrink-0">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="8" cy="8" r="4.5" fill="currentColor" fillOpacity="0.95" />
                    <circle cx="16" cy="8" r="4.5" fill="currentColor" fillOpacity="0.7" />
                    <circle cx="8" cy="16" r="4.5" fill="currentColor" fillOpacity="0.7" />
                    <circle cx="16" cy="16" r="4.5" fill="currentColor" fillOpacity="0.95" />
                  </svg>
                </div>
              )}
              {isSidebarExpanded && (
                <div className="flex flex-col min-w-0">
                  <h2 className="font-extrabold text-sm text-white tracking-tight leading-tight truncate">{settings.appName}</h2>
                  <p className="text-[10px] text-blue-200/65 font-medium truncate">Logistik Kebencanaan</p>
                </div>
              )}
            </NavLink>

            {isSidebarExpanded && (
              <button
                onClick={() => setIsSidebarExpanded(false)}
                title="Kecilkan Sidebar"
                className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <ChevronLeft size={15} />
              </button>
            )}
          </div>

          {!isSidebarExpanded && (
            <div className="pr-2.5 flex justify-center">
              <button
                onClick={() => setIsSidebarExpanded(true)}
                title="Buka Menu Lengkap"
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}

          {/* Navigation Menu Links with White Seamlessly Connected Active Tab */}
          <nav className="flex flex-col gap-1 overflow-y-auto overflow-x-hidden scrollbar-hide flex-1 py-4 pr-0">
            {menuItems.map((item) => {
              const active = isRouteActive(item.path);
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  title={!isSidebarExpanded ? item.fullName : undefined}
                  className={`relative group flex items-center transition-colors duration-150 select-none ${
                    isSidebarExpanded
                      ? `gap-3 pl-3.5 py-2.5 text-xs ${active ? 'pr-4 font-extrabold' : 'mr-3.5 pr-3.5 rounded-xl font-semibold'}`
                      : `h-11 justify-center ${active ? 'pl-1 pr-2.5' : 'mr-2.5 rounded-xl'}`
                  } ${
                    active
                      ? 'text-slate-900 dark:text-white z-20'
                      : 'text-slate-300/80 hover:text-white hover:bg-white/[0.07]'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="active-sidebar-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 bg-[#f7f9fd] dark:bg-[#091226] rounded-l-2xl pointer-events-none"
                    >
                      {/* Top-Right Concave Curve Connecting to Main Panel */}
                      <svg
                        viewBox="0 0 14 14"
                        className="w-[14px] h-[14px] absolute right-0 -top-[14px] pointer-events-none"
                        aria-hidden="true"
                      >
                        <path
                          d="M14 0 L14 14 L0 14 A 14 14 0 0 0 14 0 Z"
                          className="fill-[#f7f9fd] dark:fill-[#091226]"
                        />
                      </svg>
                      {/* Bottom-Right Concave Curve Connecting to Main Panel */}
                      <svg
                        viewBox="0 0 14 14"
                        className="w-[14px] h-[14px] absolute right-0 -bottom-[14px] pointer-events-none"
                        aria-hidden="true"
                      >
                        <path
                          d="M0 0 L14 0 L14 14 A 14 14 0 0 0 0 0 Z"
                          className="fill-[#f7f9fd] dark:fill-[#091226]"
                        />
                      </svg>
                    </motion.div>
                  )}
                  <span className={`relative z-10 shrink-0 transition-colors ${active ? 'text-blue-600 dark:text-blue-400' : ''}`}>
                    {item.icon}
                  </span>
                  {isSidebarExpanded ? (
                    <span className="relative z-10 truncate whitespace-nowrap">{item.name}</span>
                  ) : (
                    <span className="absolute left-14 px-3 py-1.5 bg-[#06112b] text-white text-[11px] font-bold rounded-xl shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 border border-white/15">
                      {item.name}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Profile Card & Logout */}
        <div className={`pt-3 border-t border-white/10 flex flex-col gap-2 w-full ${isSidebarExpanded ? 'pr-3.5' : 'pr-2.5'}`}>
          {user && (
            <div className={`flex items-center ${isSidebarExpanded ? 'justify-between gap-2 px-2 py-2 bg-white/[0.05] border border-white/10 rounded-2xl' : 'flex-col gap-2 items-center'}`}>
              <NavLink to="/dashboard/profile" className="flex items-center gap-2.5 min-w-0 group">
                <div className="relative shrink-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-8 h-8 rounded-full border border-white/25 object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-blue-600/30 border border-blue-400/30 flex items-center justify-center text-blue-100 font-bold text-[11px]">
                      {firstName.substring(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 border-2 border-[#040c21] rounded-full" />
                </div>
                {isSidebarExpanded && (
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{firstName}</p>
                    <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
                  </div>
                )}
              </NavLink>

              <button
                onClick={() => { if (confirm("Apakah Anda yakin ingin keluar?")) logout(); }}
                title="Keluar Akun"
                className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <LogOut size={16} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Elevated Rounded Main Workspace Canvas (Seamlessly Connected to Active White Menu Tab) */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative rounded-[24px] md:rounded-[28px] bg-[#f7f9fd] dark:bg-[#091226] shadow-[0_24px_60px_rgba(2,6,23,0.45)] transition-colors duration-300 z-10 print:rounded-none print:shadow-none print:border-0 print:bg-white print:overflow-visible">
        
        {/* Clean 1-Row Top Workspace Header */}
        <header className="px-4 md:px-7 pt-4 pb-3 border-b border-slate-200/70 dark:border-white/10 bg-[#f7f9fd]/95 dark:bg-[#091226]/95 backdrop-blur-xl shrink-0 z-30 no-print">
          <div className="flex items-center justify-between gap-3">
            
            {/* Mobile Header */}
            <div className="flex md:hidden items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 text-white flex items-center justify-center shadow-md shadow-blue-600/25 shrink-0">
                {currentMenuItem?.icon ? React.cloneElement(currentMenuItem.icon as React.ReactElement, { size: 17 }) : <Package size={17} />}
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                  {currentMenuItem?.fullName || currentMenuItem?.name || 'Dashboard'}
                </h1>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold truncate">
                  {todayFormatted}
                </p>
              </div>
            </div>

            {/* Desktop Greeting & Subtitle */}
            <div className="hidden md:flex flex-col min-w-0">
              <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-400">
                {todayFormatted} <span className="mx-1.5 opacity-40">•</span> {settings.warehouseName || 'Gudang Logistik'}
              </p>
              <h1 className="text-xl lg:text-[22px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                {getGreeting()}, <span className="text-blue-600 dark:text-blue-400">{firstName}</span>
              </h1>
            </div>

            {/* Right Controls (Single-line compact toolbar) */}
            <div className="flex items-center gap-2 shrink-0">
              
              {/* Year Selector */}
              <div className="relative flex items-center bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-2.5 py-1.5 shadow-xs hover:border-blue-400 dark:hover:border-blue-500/50 transition-colors whitespace-nowrap shrink-0">
                <CalendarDays size={13} className="text-blue-600 dark:text-blue-400 shrink-0 mr-1.5" />
                <select
                  id="year-select-dropdown"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 outline-none cursor-pointer pr-4 appearance-none"
                  title="Pilih Tahun"
                >
                  <option value="2026" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-bold">2026</option>
                  <option value="2027" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-bold">2027</option>
                </select>
                <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 shrink-0" />
              </div>

              {/* Cloud Sync Indicator */}
              <div className="hidden sm:flex items-center whitespace-nowrap shrink-0">
                {isRescuing ? (
                  <div className="flex items-center gap-1.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 px-3 py-1.5 rounded-xl text-[11px] font-bold border border-blue-500/20">
                    <CloudUpload size={13} className="animate-bounce" />
                    <span>Rescuing</span>
                  </div>
                ) : isCloudConnected ? (
                  <div className="flex items-center gap-1.5 bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 px-3 py-1.5 rounded-xl text-[11px] font-bold border border-blue-200/80 dark:border-blue-500/25">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>Live Sync</span>
                  </div>
                ) : syncError ? (
                  <div className="flex items-center gap-1.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 px-3 py-1.5 rounded-xl text-[11px] font-bold border border-rose-500/20">
                    <ShieldAlert size={13} />
                    <span>Error</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 bg-slate-500/10 text-slate-600 dark:text-slate-400 px-3 py-1.5 rounded-xl text-[11px] font-bold border border-slate-500/20">
                    <WifiOff size={13} />
                    <span>Offline</span>
                  </div>
                )}
              </div>

              {/* Theme Toggle */}
              <button 
                onClick={toggleTheme} 
                title="Ganti Tema"
                className="w-9 h-9 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 transition-all cursor-pointer shrink-0"
              >
                {settings.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>

              {/* Mobile User Avatar */}
              <NavLink 
                to="/dashboard/profile"
                className="flex md:hidden items-center group shrink-0"
              >
                {user?.photoURL ? (
                  <img 
                    src={user.photoURL} 
                    alt={user.displayName || "User"} 
                    className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/15 object-cover" 
                    referrerPolicy="no-referrer" 
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                    {firstName.substring(0, 2).toUpperCase()}
                  </div>
                )}
              </NavLink>
            </div>
          </div>
        </header>

        {/* Scrollable Viewport Content with Smooth Route Transition */}
        <main className="flex-1 overflow-y-auto px-3.5 sm:px-5 md:px-7 py-4 md:py-5 pb-24 md:pb-8 scrollbar-hide print:overflow-visible print:p-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full mx-auto"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile Floating Dock Navigation (Blue-to-Black Gradient, Icon-Only, High-Contrast Selection) */}
        <nav className="md:hidden fixed bottom-3.5 left-4 right-4 mx-auto max-w-sm z-50 no-print">
          <div className="relative flex items-center justify-around bg-[linear-gradient(135deg,#020612_0%,#07173f_52%,#113285_100%)] rounded-full h-[58px] px-2 shadow-[0_14px_34px_rgba(2,6,23,0.55)] border border-blue-400/20 backdrop-blur-xl">
            {mobileMenuItems.map((item) => {
              const active = isRouteActive(item.path);
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  title={item.name}
                  aria-label={item.name}
                  className="relative flex-1 h-full flex flex-col items-center justify-center select-none group"
                >
                  {active && (
                    <motion.div
                      layoutId="mobile-dock-circle"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute -top-[20px] w-[52px] h-[52px] rounded-full bg-[#f7f9fd] dark:bg-[#091226] p-[4.5px] pointer-events-none shadow-[0_4px_12px_rgba(2,6,23,0.2)]"
                    >
                      <div className="w-full h-full rounded-full bg-gradient-to-tr from-blue-600 via-sky-500 to-cyan-300 border border-white/45 shadow-[0_6px_20px_rgba(56,189,248,0.65)]" />
                    </motion.div>
                  )}

                  {active ? (
                    <>
                      <motion.div
                        initial={{ scale: 0.75, y: 6 }}
                        animate={{ scale: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 26 }}
                        className="absolute -top-[20px] w-[52px] h-[52px] flex items-center justify-center text-white drop-shadow-sm z-20 pointer-events-none"
                      >
                        {React.cloneElement(item.icon as React.ReactElement, { size: 20, strokeWidth: 2.3 })}
                      </motion.div>
                      <motion.span
                        layoutId="mobile-dock-dot"
                        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                        className="mt-5 w-1.5 h-1.5 rounded-full bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.95)]"
                      />
                    </>
                  ) : (
                    <div className="text-slate-300/80 group-hover:text-white transition-colors">
                      {React.cloneElement(item.icon as React.ReactElement, { size: 20 })}
                    </div>
                  )}
                </NavLink>
              );
            })}
          </div>
        </nav>

      </div>
    </div>
  );
};

const SplashLoading: React.FC<{ appName: string; appLogo?: string }> = ({ appName, appLogo }) => {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_40%,rgba(37,99,235,0.28)_0%,transparent_55%),linear-gradient(135deg,#02050d_0%,#061332_50%,#0b225c_100%)] text-slate-100 font-sans">
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="space-y-4 text-center"
      >
        <div className="w-16 h-16 bg-blue-600/15 rounded-2xl mx-auto flex items-center justify-center border border-blue-400/25 shadow-lg shadow-blue-600/20">
          {appLogo ? (
            <img src={appLogo} alt={appName} className="w-10 h-10 object-contain" />
          ) : (
            <Package size={28} className="text-blue-400" />
          )}
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-black tracking-widest text-white uppercase">{appName}</h2>
          <p className="text-[10px] text-blue-200/70 font-bold uppercase tracking-widest">Sistem Logistik Kebencanaan</p>
        </div>
      </motion.div>
    </div>
  );
};

interface LoginGateProps {
  loginWithGoogle: () => Promise<void>;
  appName: string;
  appSubtitle?: string;
  appLogo?: string;
}

const LoginGate: React.FC<LoginGateProps> = ({ loginWithGoogle, appName, appSubtitle, appLogo }) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Custom Email/Password Authentication States
  const isAndroidWebView = typeof window !== 'undefined' && (
    /wv|Android.*Version\/[0-9.]+/i.test(navigator.userAgent) ||
    (window as any).Android !== undefined
  );

  const [useEmail, setUseEmail] = useState(isAndroidWebView);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await loginWithGoogle();
    } catch (e: any) {
      console.error("Google Login Error:", e);
      let msg = "Gagal login dengan Google.";
      if (e?.code === 'auth/unauthorized-domain') {
        msg = `Domain (${window.location.hostname}) belum didaftarkan di Firebase Authentication > Settings > Authorized domains.`;
      } else if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/cancelled-popup-request' || e?.message?.includes('popup')) {
        msg = "Popup Google diblokir oleh WebView APK Android. Silakan gunakan tab 'Email & Password' di atas untuk masuk.";
      } else if (e?.message?.includes('disallowed_useragent') || e?.code === 'auth/disallowed-useragent') {
        msg = "Google memblokir login OAuth di dalam WebView APK Android (disallowed_useragent). Silakan gunakan tab 'Email & Password' atau install lewat Google Chrome (PWA).";
      } else {
        msg = `Gagal login Google (${e?.code || e?.message || 'Error'}). Untuk pengguna APK HP, silakan gunakan tab 'Email & Password' di atas.`;
      }
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg("Email dan password wajib diisi.");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Password minimal harus 6 karakter.");
      return;
    }
    if (isSignUp && !displayName) {
      setErrorMsg("Nama Lengkap wajib diisi untuk pendaftaran.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      if (isSignUp) {
        // Sign Up Flow
        const newUserCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (newUserCredential.user) {
          await updateProfile(newUserCredential.user, { displayName: displayName.trim() });
          // Force a state update
          window.location.reload();
        }
      } else {
        // Sign In Flow
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (error: any) {
      console.error("Email Auth Error:", error);
      let msg = "Terjadi kesalahan saat otentikasi.";
      if (error.code === 'auth/user-not-found') {
        msg = "Email belum terdaftar. Silakan klik teks 'Belum punya akun? Daftar gratis disini' di bawah.";
      } else if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        msg = "Password salah atau kredensial tidak sesuai. Jika belum mendaftar, silakan klik 'Daftar gratis disini'.";
      } else if (error.code === 'auth/invalid-email') {
        msg = "Format email tidak valid. Masukkan alamat email yang benar.";
      } else if (error.code === 'auth/email-already-in-use') {
        msg = "Email ini sudah terdaftar. Silakan langsung login atau gunakan kata sandi yang sesuai.";
      } else if (error.code === 'auth/weak-password') {
        msg = "Password terlalu lemah (minimal harus 6 karakter).";
      } else if (error.code === 'auth/operation-not-allowed') {
        msg = "Metode 'Email/Password' belum diaktifkan di Firebase Console. Harap buka Firebase Console > Authentication > Sign-in method dan aktifkan 'Email/Password'.";
      } else if (error.code === 'auth/unauthorized-domain') {
        msg = `Domain (${window.location.hostname}) belum diizinkan. Daftarkan di Firebase Console > Authentication > Settings > Authorized domains.`;
      } else if (error.code === 'auth/network-request-failed') {
        msg = "Koneksi internet gagal. Pastikan APK memiliki izin internet aktif.";
      } else {
        msg = `${error.message || 'Error saat otentikasi'}. Pastikan Email/Password aktif di Firebase Console.`;
      }
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[radial-gradient(circle_at_85%_15%,rgba(37,99,235,0.42)_0%,transparent_45%),radial-gradient(circle_at_15%_85%,rgba(29,78,216,0.28)_0%,transparent_50%),linear-gradient(135deg,#02050d_0%,#061332_45%,#0c2666_100%)] text-slate-100 relative overflow-hidden font-sans">
      {/* Blue-Black Ambient Glow Accents */}
      <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-blue-600/20 blur-[120px]" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-indigo-600/20 blur-[120px]" />

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md p-8 md:p-10 mx-4 bg-[#061029]/75 backdrop-blur-2xl rounded-[28px] border border-white/15 shadow-[0_24px_60px_rgba(2,6,23,0.65)] space-y-6 text-center relative z-10"
      >
        <div className="space-y-3">
          <div className="w-16 h-16 bg-blue-600/10 rounded-3xl mx-auto flex items-center justify-center border border-blue-500/20 shadow-inner">
            {appLogo ? (
              <img src={appLogo} alt={appName} className="w-10 h-10 object-contain font-bold" />
            ) : (
              <Package size={30} className="text-blue-400" />
            )}
          </div>
          <h2 className="text-2xl font-black tracking-tight text-white uppercase">{appName}</h2>
          <p className="text-slate-400 text-[10px] font-black tracking-widest uppercase italic max-w-xs mx-auto leading-normal">
            {appSubtitle || "SISTEM TANGGAP PEMANTAUAN LOGISTIK KEBENCANAAN"}
          </p>
        </div>

        {typeof window !== 'undefined' && (
          window.location.hash.includes('ambil-barang') ||
          window.location.hash.includes('scan-keluar') ||
          window.location.hash.includes('keluar-cepat') ||
          window.location.pathname.includes('ambil-barang')
        ) && (
          <div className="p-3.5 bg-indigo-500/20 border border-indigo-500/40 rounded-2xl text-left flex items-start gap-3 animate-in fade-in duration-300">
            <DoorOpen size={20} className="text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-indigo-300">Scan Barcode Pintu Gudang Terdeteksi</p>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                Silakan masuk untuk mulai mengisi formulir pengambilan barang keluar dari gudang logistik.
              </p>
            </div>
          </div>
        )}

        <div className="w-full h-px bg-white/5" />

        {/* Auth Method Selector Tabs */}
        <div className="grid grid-cols-2 p-1 bg-slate-900/80 rounded-ios border border-white/5 gap-1">
          <button
            onClick={() => { setUseEmail(false); setErrorMsg(null); }}
            className={`py-2 text-xs font-black uppercase tracking-wider rounded-ios transition-all cursor-pointer ${!useEmail ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Google Sign-In
          </button>
          <button
            onClick={() => { setUseEmail(true); setErrorMsg(null); }}
            className={`py-2 text-xs font-black uppercase tracking-wider rounded-ios transition-all cursor-pointer ${useEmail ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Email & Password
          </button>
        </div>

        <div className="space-y-4 text-left">
          {errorMsg && (
            <div className="p-3 bg-red-500/15 border border-red-500/20 text-red-400 text-xs font-bold rounded-ios animate-pulse text-center leading-relaxed">
              {errorMsg}
            </div>
          )}

          {!useEmail ? (
            <div className="space-y-4">
              <p className="text-xs font-medium text-slate-300 text-center">
                Silakan masuk dengan Akun Google resmi Anda untuk mengakses sistem logistik. (Gunakan browser biasa)
              </p>

              <button
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-900 py-3 px-6 rounded-ios font-bold shadow-lg shadow-white/5 active:scale-[0.98] transition-all disabled:opacity-50 text-xs uppercase tracking-wider cursor-pointer mt-2"
              >
                {loading ? (
                  <svg className="animate-spin h-4 w-4 text-slate-900" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22c-.87-2.6-2.87-4.53-5.84-4.53z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                  </svg>
                )}
                {loading ? "Menghubungkan..." : "Masuk dengan Google"}
              </button>

              <div className="bg-blue-950/40 border border-blue-500/20 p-2.5 rounded-ios text-[10px] text-blue-300 space-y-1 mt-4">
                <p className="font-bold uppercase tracking-wider">💡 Pengguna HP Android / APK:</p>
                <p className="leading-relaxed">
                  Jika Anda membuka via APK dan login Google ditolak (disallowed_useragent), silakan klik menu <b>"Email & Password"</b> di atas untuk mendaftarkan akun atau masuk dengan mudah.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleEmailAuth} className="space-y-4">
              <div className="text-[11px] text-slate-400 font-bold uppercase tracking-wider text-center mb-1">
                {isSignUp ? "Pendaftaran Akun Baru" : "Masuk Ke Akun"}
              </div>

              {isSignUp && (
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Nama Lengkap</label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Admin Blora"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 rounded-ios py-2.5 px-3 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none placeholder:text-slate-600 font-bold"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Alamat Email (Gmail Anda)</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500 pointer-events-none">
                    <Mail size={14} />
                  </span>
                  <input
                    type="email"
                    required
                    placeholder="nama@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-ios py-2.5 pl-9 pr-3 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none placeholder:text-slate-600 font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase font-black tracking-wider text-slate-400">Password</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500 pointer-events-none">
                    <Lock size={14} />
                  </span>
                  <input
                    type="password"
                    required
                    placeholder="Min. 6 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-ios py-2.5 pl-9 pr-3 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none placeholder:text-slate-600 font-bold"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-ios text-xs uppercase tracking-wider transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                {loading ? (
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                ) : null}
                {isSignUp ? "Daftar Akun Baru" : "Masuk dengan Email"}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => { setIsSignUp(!isSignUp); setErrorMsg(null); }}
                  className="text-[10px] font-bold uppercase tracking-wider text-blue-400 hover:text-blue-300 transition-colors"
                >
                  {isSignUp ? "Sudah punya akun? Masuk disini" : "Belum punya akun? Daftar gratis disini"}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="text-center pt-2">
          <details className="group text-left bg-slate-900/60 rounded-ios p-3 border border-white/5 text-[11px] text-slate-400">
            <summary className="font-bold text-blue-400 cursor-pointer flex items-center justify-between select-none">
              <span>❓ Bantuan: Mengapa APK tidak bisa login?</span>
              <span className="group-open:rotate-180 transition-transform text-xs">▼</span>
            </summary>
            <div className="mt-2.5 space-y-2 text-slate-300 leading-relaxed border-t border-white/5 pt-2">
              <p>
                <b>1. Google memblokir APK biasa:</b> Google memblokir login akun Google di dalam WebView aplikasi APK (aturan <i>disallowed_useragent</i>).
              </p>
              <p>
                <b>2. Solusi Terbaik (PWA):</b> Buka link web di <b>Google Chrome HP</b> &rarr; klik titik tiga (⋮) di kanan atas &rarr; pilih <b>"Instal aplikasi"</b> atau <b>"Tambahkan ke Layar Utama"</b>. Aplikasi terpasang seperti APK asli dan Login Google berfungsi 100% normal.
              </p>
              <p>
                <b>3. Jika tetap pakai APK:</b> Gunakan tab <b>"Email & Password"</b> di atas. Klik <i>"Daftar gratis disini"</i> untuk membuat akun pertama kali. (Pastikan provider Email/Password sudah diaktifkan di Firebase Console).
              </p>
            </div>
          </details>
        </div>

        <div className="text-[10px] text-slate-500 font-medium tracking-tight mt-6">
          Sistem Keamanan Terenkripsi • SITAMPAN Logistik Kebencanaan
        </div>
      </motion.div>
    </div>
  );
};

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [products, setProductsState] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('inv_products');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [inbound, setInboundState] = useState<InboundEntry[]>(() => {
    try {
      const saved = localStorage.getItem('inv_inbound');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [outbound, setOutboundState] = useState<OutboundTransaction[]>(() => {
    try {
      const saved = localStorage.getItem('inv_outbound');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [documents, setDocumentsState] = useState<ArchiveDocument[]>(() => {
    try {
      const saved = localStorage.getItem('inv_documents');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [disasterReports, setDisasterReportsState] = useState<DisasterReport[]>(() => {
    try {
      const saved = localStorage.getItem('inv_disaster_reports');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [isRescuing, setIsRescuing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [storageState] = useState<FirebaseStorage | null>(firebaseStorage);

  const [selectedYear, setSelectedYear] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('sitampan_selected_year');
      return saved === '2027' ? '2027' : '2026';
    } catch (e) {
      return '2026';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('sitampan_selected_year', selectedYear);
    } catch (e) {}
  }, [selectedYear]);

  const [settings, setSettingsState] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem('inv_settings');
      return saved ? JSON.parse(saved) : {
        appName: "SITAMPAN",
        theme: "light",
        syncEnabled: true,
        themeColor: "#007AFF",
        adminName: "Admin",
        warehouseName: "Gudang"
      };
    } catch (e) {
      return {
        appName: "SITAMPAN",
        theme: "light",
        syncEnabled: true,
        themeColor: "#007AFF",
        adminName: "Admin",
        warehouseName: "Gudang"
      };
    }
  });

  const productsRef = useRef(products);
  const inboundRef = useRef(inbound);
  const outboundRef = useRef(outbound);
  const documentsRef = useRef(documents);
  const disasterReportsRef = useRef(disasterReports);
  const settingsRef = useRef(settings);
  useEffect(() => { productsRef.current = products; }, [products]);
  useEffect(() => { inboundRef.current = inbound; }, [inbound]);
  useEffect(() => { outboundRef.current = outbound; }, [outbound]);
  useEffect(() => { documentsRef.current = documents; }, [documents]);
  useEffect(() => { disasterReportsRef.current = disasterReports; }, [disasterReports]);
  useEffect(() => { settingsRef.current = settings; }, [settings]);

  const isRemoteChange = useRef(false);

  const [userPermissions, setUserPermissions] = useState<any>(null);

  // Helper function to check custom user permissions
  const hasPermission = (menuKey: string, actionKey: 'view' | 'add' | 'edit' | 'delete' = 'view') => {
    const isPrimaryAdmin = user?.email && ['febrianataum@gmail.com', 'febridesain19@gmail.com'].includes(user.email.toLowerCase().trim());
    if (isPrimaryAdmin) return true;
    if (userPermissions && typeof userPermissions === 'object' && userPermissions[menuKey]) {
      return !!userPermissions[menuKey][actionKey];
    }
    return false;
  };

  // Monitor real-time custom user permissions
  useEffect(() => {
    if (!user || !user.email) {
      setUserPermissions(null);
      return;
    }

    const emailClean = user.email.toLowerCase().trim();
    const isPrimaryAdmin = ['febrianataum@gmail.com', 'febridesain19@gmail.com'].includes(emailClean);
    
    if (isPrimaryAdmin) {
      setUserPermissions({
        dashboard: { view: true },
        database: { view: true, add: true, edit: true, delete: true },
        masuk: { view: true, add: true, edit: true, delete: true },
        pelaporan_bencana: { view: true, add: true, edit: true, delete: true },
        keluar: { view: true, add: true, edit: true, delete: true },
        berita_acara: { view: true, add: true, edit: true, delete: true },
        stok: { view: true },
        laporan: { view: true },
        dokumen: { view: true, add: true, edit: true, delete: true },
        rekap: { view: true },
        indikator: { view: true },
        profile: { view: true, edit: true }
      });
      return;
    }

    const userDocRef = doc(db, 'users', user.uid);
    const unsub = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists() && docSnap.data().permissions) {
        setUserPermissions(docSnap.data().permissions);
      } else {
        // Fallback: check matching doc by email if UID doc is not populated yet
        const q = query(collection(db, 'users'), where('email', '==', emailClean));
        getDocs(q).then((querySnap) => {
          if (!querySnap.empty) {
            const docWithPerms = querySnap.docs.find(d => d.data().permissions);
            if (docWithPerms && docWithPerms.data().permissions) {
              const perms = docWithPerms.data().permissions;
              setUserPermissions(perms);
              // Mirror to user's UID doc
              setDoc(userDocRef, {
                uid: user.uid,
                email: emailClean,
                displayName: user.displayName || docWithPerms.data().displayName || 'User',
                photoURL: user.photoURL || docWithPerms.data().photoURL || '',
                lastLogin: new Date().toISOString(),
                permissions: perms
              }, { merge: true }).catch(err => console.warn("Failed mirroring perms to UID doc:", err));
            }
          }
        }).catch(err => console.error("Error fetching permissions by email:", err));
      }
    }, (err) => {
      console.error("Gagal mendengarkan izin pengguna:", err);
    });

    return () => unsub();
  }, [user]);

  // Authentication state watcher
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthLoading(false);
      if (u) {
        setSettingsState(prev => {
          const updated = {
            ...prev,
            adminName: u.displayName || prev.adminName,
            syncEnabled: true
          };
          try {
            localStorage.setItem('inv_settings', JSON.stringify(updated));
          } catch (e) {
            console.warn('localStorage quota exceeded for settings', e);
          }
          return updated;
        });

        // Register user or update lastLogin in Firestore
        // Search by email to support matching pre-seeded/pre-registered user profiles
        const emailClean = (u.email || '').toLowerCase().trim();
        const isPrimaryAdmin = ['febrianataum@gmail.com', 'febridesain19@gmail.com'].includes(emailClean);

        const q = query(collection(db, 'users'), where('email', '==', emailClean));
        getDocs(q).then((querySnap) => {
          let existingPermissions: any = null;
          let tempDocId: string | null = null;
          let existingDisplayName: string | null = null;

          if (!querySnap.empty) {
            for (const docSnap of querySnap.docs) {
              const d = docSnap.data();
              if (d.permissions) {
                existingPermissions = d.permissions;
              }
              if (d.displayName) {
                existingDisplayName = d.displayName;
              }
              if (docSnap.id.startsWith('temp_')) {
                tempDocId = docSnap.id;
              }
            }
          }

          const userRef = doc(db, 'users', u.uid);

          const defaultPermissions = {
            dashboard: { view: true },
            database: { view: false, add: false, edit: false, delete: false },
            masuk: { view: false, add: false, edit: false, delete: false },
            pelaporan_bencana: { view: false, add: false, edit: false, delete: false },
            keluar: { view: false, add: false, edit: false, delete: false },
            berita_acara: { view: false, add: false, edit: false, delete: false },
            stok: { view: true },
            laporan: { view: true },
            dokumen: { view: false, add: false, edit: false, delete: false },
            rekap: { view: true },
            indikator: { view: true },
            profile: { view: false, edit: false }
          };
          
          const adminPermissions = {
            dashboard: { view: true },
            database: { view: true, add: true, edit: true, delete: true },
            masuk: { view: true, add: true, edit: true, delete: true },
            pelaporan_bencana: { view: true, add: true, edit: true, delete: true },
            keluar: { view: true, add: true, edit: true, delete: true },
            berita_acara: { view: true, add: true, edit: true, delete: true },
            stok: { view: true },
            laporan: { view: true },
            dokumen: { view: true, add: true, edit: true, delete: true },
            rekap: { view: true },
            indikator: { view: true },
            profile: { view: true, edit: true }
          };

          const finalPermissions = isPrimaryAdmin ? adminPermissions : (existingPermissions || defaultPermissions);

          const dataToSet = {
            uid: u.uid,
            email: emailClean,
            displayName: u.displayName || existingDisplayName || 'User',
            photoURL: u.photoURL || '',
            lastLogin: new Date().toISOString(),
            permissions: finalPermissions
          };

          setDoc(userRef, dataToSet, { merge: true }).then(() => {
            // If the existing document had a temporary document ID, delete it to keep database pristine
            if (tempDocId && tempDocId !== u.uid) {
              deleteDoc(doc(db, 'users', tempDocId)).catch(err => console.error("Error deleting temp user doc:", err));
            }
          }).catch(err => console.error("Error setting user document:", err));
        }).catch(err => console.error("Error finding user by email:", err));
      }
    });
    return () => unsub();
  }, []);

  // Sync state from IndexedDB to React state on mount
  useEffect(() => {
    const loadFromIndexedDB = async () => {
      try {
        const cachedProducts = await getStateFromIDB('inv_products');
        if (cachedProducts && Array.isArray(cachedProducts)) {
          setProductsState(cachedProducts);
        }
        const cachedInbound = await getStateFromIDB('inv_inbound');
        if (cachedInbound && Array.isArray(cachedInbound)) {
          setInboundState(cachedInbound);
        }
        const cachedOutbound = await getStateFromIDB('inv_outbound');
        if (cachedOutbound && Array.isArray(cachedOutbound)) {
          setOutboundState(cachedOutbound);
        }
        const cachedDocuments = await getStateFromIDB('inv_documents');
        if (cachedDocuments && Array.isArray(cachedDocuments)) {
          setDocumentsState(cachedDocuments);
        }
        const cachedDisasterReports = await getStateFromIDB('inv_disaster_reports');
        if (cachedDisasterReports && Array.isArray(cachedDisasterReports)) {
          setDisasterReportsState(cachedDisasterReports);
        }
      } catch (err) {
        console.error('Failed to load cache from IndexedDB on startup:', err);
      }
    };
    loadFromIndexedDB();
  }, []);

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const rescueDataToCloud = async (colName: string, localData: any[]) => {
    if (localData.length === 0) return;
    setIsRescuing(true);
    try {
      const batch = writeBatch(db);
      localData.forEach(item => batch.set(doc(db, colName, item.id), item));
      await batch.commit();
    } catch (e) { 
      console.error("Rescue failed:", e); 
    } finally { 
      setIsRescuing(false); 
    }
  };

  // Realtime Cloud connections
  useEffect(() => {
    if (!settings.syncEnabled) {
      setIsCloudConnected(false);
      return;
    }
    let unsubs: (() => void)[] = [];
    const connectCloud = async () => {
      try {
        setIsCloudConnected(true);
        setSyncError(null);

        const syncCol = (name: string, ref: React.MutableRefObject<any[]>, setState: Function) => {
          return onSnapshot(collection(db, name), (snap) => {
            if (snap.empty && ref.current.length > 0) {
              if (user) rescueDataToCloud(name, ref.current);
            } else if (!snap.empty) {
              isRemoteChange.current = true;
              const remote = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
              setState(remote);
              try {
                localStorage.setItem(`inv_${name}`, JSON.stringify(remote));
              } catch (e) {
                console.warn(`localStorage quota exceeded for inv_${name}, fallback to memory & IndexedDB`, e);
              }
              saveStateToIDB(`inv_${name}`, remote).catch(err => console.error(err));
              setTimeout(() => { isRemoteChange.current = false; }, 500);
            }
          }, (err) => {
            setSyncError(err.message);
            try {
              handleFirestoreError(err, OperationType.GET, name);
            } catch (handledError) {
              console.error("Handled permissions error:", handledError);
            }
          });
        };

        unsubs.push(syncCol('products', productsRef, setProductsState));
        unsubs.push(syncCol('inbound', inboundRef, setInboundState));
        unsubs.push(syncCol('outbound', outboundRef, setOutboundState));
        if (user) {
          unsubs.push(syncCol('documents', documentsRef, setDocumentsState));
          unsubs.push(syncCol('disaster_reports', disasterReportsRef, setDisasterReportsState));
        }

        // Sync global app settings / profile branding document
        const unsubSettings = onSnapshot(doc(db, 'config', 'app_settings'), (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setSettingsState(prev => {
              const updated = { ...prev, ...data };
              try {
                localStorage.setItem('inv_settings', JSON.stringify(updated));
              } catch (e) {
                console.warn('localStorage quota exceeded for settings', e);
              }
              if (updated.theme) {
                document.documentElement.classList.toggle('dark', updated.theme === 'dark');
              }
              return updated;
            });
          } else {
            // Configuration doesn't exist yet on project db, write the default configuration
            const { fbApiKey, fbProjectId, fbAppId, ...syncable } = settingsRef.current;
            setDoc(doc(db, 'config', 'app_settings'), syncable).catch(err => {
              console.error("Failed to rescue configurations to cloud db:", err);
            });
          }
        }, (err) => {
          try {
            handleFirestoreError(err, OperationType.GET, 'config/app_settings');
          } catch (handledError) {
            console.error("Handled permissions error for config/app_settings:", handledError);
          }
        });
        unsubs.push(unsubSettings);
      } catch (e: any) { 
        setSyncError(e.message); 
      }
    };
    connectCloud();
    return () => unsubs.forEach(u => u());
  }, [user, settings.syncEnabled]);

  const setSettings = async (s: AppSettings) => {
    setSettingsState(s);
    try {
      localStorage.setItem('inv_settings', JSON.stringify(s));
    } catch (e) {
      console.warn('localStorage quota exceeded for settings', e);
    }
    if (isCloudConnected && user) {
      try {
        const { fbApiKey, fbProjectId, fbAppId, ...syncable } = s;
        await setDoc(doc(db, 'config', 'app_settings'), syncable);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'config/app_settings');
      }
    }
  };

  const stripUndefined = (obj: any): any => {
    if (Array.isArray(obj)) return obj.map(stripUndefined);
    if (obj && typeof obj === 'object') {
      const cleaned: any = {};
      for (const [k, v] of Object.entries(obj)) {
        if (v !== undefined) cleaned[k] = stripUndefined(v);
      }
      return cleaned;
    }
    return obj;
  };

  const updateCloud = async (col: string, data: any[], deletedItems?: any[], prevData?: any[]) => {
    const canSync = isCloudConnected && !isRemoteChange.current && (user || col === 'outbound');
    if (canSync) {
      try {
        if (deletedItems && deletedItems.length > 0 && user) {
          for (const del of deletedItems) {
            if (del?.id) {
              await deleteDoc(doc(db, col, del.id));
            }
          }
        }
        const prevMap = new Map((prevData || []).map(item => [item.id, item]));
        if (!user && col === 'outbound') {
          const newItems = data.filter(it => !prevMap.has(it.id));
          for (const it of newItems) {
            await setDoc(doc(db, col, it.id), stripUndefined(it));
          }
        } else if (user) {
          const changedItems = prevData
            ? data.filter(it => !prevMap.has(it.id) || prevMap.get(it.id) !== it)
            : data;
          for (const it of changedItems) {
            await setDoc(doc(db, col, it.id), stripUndefined(it));
          }
        }
      } catch (err: any) {
        console.error(`Firestore sync error (${col}):`, err);
        setSyncError(err?.message || `Gagal sinkronisasi ke ${col}`);
      }
    }
  };

  const setProducts = (newData: any) => {
    const prev = productsRef.current;
    const val = typeof newData === 'function' ? newData(prev) : newData;
    const deleted = prev.filter(p => !val.some((v: any) => v.id === p.id));
    productsRef.current = val;
    setProductsState(val);
    try {
      localStorage.setItem('inv_products', JSON.stringify(val));
    } catch (e) {
      console.warn('localStorage quota exceeded for products', e);
    }
    saveStateToIDB('inv_products', val).catch(err => console.error(err));
    updateCloud('products', val, deleted, prev);
  };

  const setInbound = (newData: any) => {
    const prev = inboundRef.current;
    const val = typeof newData === 'function' ? newData(prev) : newData;
    const deleted = prev.filter(i => !val.some((v: any) => v.id === i.id));
    inboundRef.current = val;
    setInboundState(val);
    try {
      localStorage.setItem('inv_inbound', JSON.stringify(val));
    } catch (e) {
      console.warn('localStorage quota exceeded for inbound', e);
    }
    saveStateToIDB('inv_inbound', val).catch(err => console.error(err));
    updateCloud('inbound', val, deleted, prev);
  };

  const setOutbound = (newData: any) => {
    const prev = outboundRef.current;
    const val = typeof newData === 'function' ? newData(prev) : newData;
    const deleted = prev.filter(o => !val.some((v: any) => v.id === o.id));
    outboundRef.current = val;
    setOutboundState(val);
    try {
      localStorage.setItem('inv_outbound', JSON.stringify(val));
    } catch (e) {
      console.warn('localStorage quota exceeded for outbound', e);
    }
    saveStateToIDB('inv_outbound', val).catch(err => console.error(err));
    updateCloud('outbound', val, deleted, prev);
  };

  const setDocuments = (newData: any) => {
    const prev = documentsRef.current;
    const val = typeof newData === 'function' ? newData(prev) : newData;
    const deleted = prev.filter(d => !val.some((v: any) => v.id === d.id));
    documentsRef.current = val;
    setDocumentsState(val);
    try {
      localStorage.setItem('inv_documents', JSON.stringify(val));
    } catch (e) {
      console.warn('localStorage quota exceeded for documents', e);
    }
    saveStateToIDB('inv_documents', val).catch(err => console.error(err));
    updateCloud('documents', val, deleted, prev);
  };

  const setDisasterReports = (newData: any) => {
    const prev = disasterReportsRef.current;
    const val = typeof newData === 'function' ? newData(prev) : newData;
    const deleted = prev.filter(d => !val.some((v: any) => v.id === d.id));
    disasterReportsRef.current = val;
    setDisasterReportsState(val);
    try {
      localStorage.setItem('inv_disaster_reports', JSON.stringify(val));
    } catch (e) {
      console.warn('localStorage quota exceeded for disasterReports', e);
    }
    saveStateToIDB('inv_disaster_reports', val).catch(err => console.error(err));
    updateCloud('disaster_reports', val, deleted, prev);
  };

  const calculateStock = (productId: string) => {
    const totalIn = inbound.filter(i => i.productId === productId).reduce((acc, i) => acc + (i.jumlah || 0), 0);
    const totalOut = outbound.reduce((acc, tx) => acc + (tx.items?.find(i => i.productId === productId)?.jumlah || 0), 0);
    return totalIn - totalOut;
  };

  const toggleTheme = () => {
    const newTheme = settings.theme === 'dark' ? 'light' : 'dark';
    setSettings({ ...settings, theme: newTheme });
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
  };

const RestrictedAccess: React.FC<{ user: any; logout: () => void }> = ({ user, logout }) => (
  <div className="flex flex-col items-center justify-center min-h-[70vh] p-8 text-center animate-in fade-in duration-300">
    <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-500 flex items-center justify-center mb-4 shadow-sm border border-amber-500/20">
      <ShieldAlert size={32} />
    </div>
    <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 mb-2">Akses Menu Terbatas</h2>
    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
      Akun Anda (<strong>{user?.email}</strong>) saat ini belum memiliki akses ke menu yang dipilih atau sedang menunggu persetujuan otoritas dari Administrator.
    </p>
    <button
      onClick={() => { if (confirm("Apakah Anda yakin ingin keluar?")) logout(); }}
      className="flex items-center gap-2 bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 px-5 py-2.5 rounded-2xl font-bold text-xs transition-all active:scale-95 cursor-pointer"
    >
      <LogOut size={16} /> Keluar Akun
    </button>
  </div>
);

  const isPublicScanRoute = typeof window !== 'undefined' && (
    window.location.hash.includes('ambil-barang') ||
    window.location.hash.includes('scan-keluar') ||
    window.location.hash.includes('keluar-cepat') ||
    window.location.pathname.includes('ambil-barang') ||
    window.location.pathname.includes('scan-keluar') ||
    window.location.pathname.includes('keluar-cepat')
  );

  if (isAuthLoading && !isPublicScanRoute) {
    return <SplashLoading appName={settings.appName} appLogo={settings.appLogo} />;
  }

  const isSpecialUser = user?.email && ['febrianataum@gmail.com', 'febridesain19@gmail.com'].includes(user.email.toLowerCase().trim());

  const getFirstAllowedRoute = () => {
    if (!user) return '/dashboard';
    if (isSpecialUser) return '/dashboard';
    const menuOrder = [
      { key: 'dashboard', path: '/dashboard' },
      { key: 'database', path: '/dashboard/database' },
      { key: 'masuk', path: '/dashboard/masuk' },
      { key: 'pelaporan_bencana', path: '/dashboard/pelaporan-bencana' },
      { key: 'keluar', path: '/dashboard/keluar' },
      { key: 'berita_acara', path: '/dashboard/berita-acara' },
      { key: 'stok', path: '/dashboard/stok' },
      { key: 'laporan', path: '/dashboard/laporan-blora' },
      { key: 'dokumen', path: '/dashboard/dokumen' },
      { key: 'rekap', path: '/dashboard/rekap' },
      { key: 'indikator', path: '/dashboard/rekap-indikator' },
      { key: 'profile', path: '/dashboard/profile' },
    ];
    const allowed = menuOrder.find(m => hasPermission(m.key, 'view'));
    return allowed ? allowed.path : '/dashboard/restricted';
  };

  return (
    <MotionConfig reducedMotion="user">
      <InventoryContext.Provider value={{ products, setProducts, inbound, setInbound, outbound, setOutbound, disasterReports, setDisasterReports, documents, setDocuments, settings, setSettings, selectedYear, setSelectedYear, calculateStock, isCloudConnected, isRescuing, toggleTheme, syncError, storage: storageState, user, logout, loginWithGoogle, userPermissions, hasPermission }}>
        <HashRouter>
          <Routes>
            {/* Link Khusus Barcode Pintu Gudang (Ambil Barang) - TIDAK PERLU LOGIN GOOGLE */}
            <Route path="/ambil-barang" element={<ScanAmbilBarang />} />
            <Route path="/scan-keluar" element={<ScanAmbilBarang />} />
            <Route path="/keluar-cepat" element={<ScanAmbilBarang />} />

            {/* Regular Dashboard Layout Routes - Memerlukan Login Google */}
            <Route path="/*" element={
              !user ? (
                <LoginGate loginWithGoogle={loginWithGoogle} appName={settings.appName} appSubtitle={settings.appSubtitle} appLogo={settings.appLogo} />
              ) : (
                <Layout>
                  <Routes>
                    <Route path="/" element={<Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard" element={hasPermission('dashboard', 'view') ? <Dashboard /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/database" element={hasPermission('database', 'view') ? <DatabaseBarang /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/masuk" element={hasPermission('masuk', 'view') ? <BarangMasuk /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/pelaporan-bencana" element={hasPermission('pelaporan_bencana', 'view') ? <PelaporanBencana /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/keluar" element={hasPermission('keluar', 'view') ? <BarangKeluar /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/berita-acara" element={hasPermission('berita_acara', 'view') ? <CetakBeritaAcara /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/stok" element={hasPermission('stok', 'view') ? <StokBarang /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/laporan-blora" element={hasPermission('laporan', 'view') ? <LaporanBlora /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/dokumen" element={hasPermission('dokumen', 'view') ? <Dokumen /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/rekap" element={hasPermission('rekap', 'view') ? <RekapBulanan /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/rekap-indikator" element={hasPermission('indikator', 'view') ? <RekapIndikator /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/profile" element={hasPermission('profile', 'view') ? <Profile /> : <Navigate to={getFirstAllowedRoute()} replace />} />
                    <Route path="/dashboard/ambil-barang" element={<ScanAmbilBarang />} />
                    <Route path="/dashboard/restricted" element={<RestrictedAccess user={user} logout={logout} />} />
                    <Route path="*" element={<Navigate to={getFirstAllowedRoute()} replace />} />
                  </Routes>
                </Layout>
              )
            } />
          </Routes>
        </HashRouter>
      </InventoryContext.Provider>
    </MotionConfig>
  );
};

export default App;