import React from 'react';
import { Menu, Plus, Calendar as CalendarIcon, KeyRound } from 'lucide-react';
import { MenuType } from '../types';

interface HeaderProps {
  activeMenu: MenuType;
  onOpenMobile: () => void;
  onQuickNewOrder: () => void;
  onOpenAccountSettings?: () => void;
  userName?: string;
  userRole?: string;
}

export const Header: React.FC<HeaderProps> = ({
  activeMenu,
  onOpenMobile,
  onQuickNewOrder,
  onOpenAccountSettings,
  userName = 'Majid Pratama',
  userRole = 'Admin',
}) => {
  const getPageTitle = (menu: MenuType): { title: string; category: string } => {
    switch (menu) {
      case 'dashboard':
        return { title: 'Dashboard Utama', category: 'Ringkasan' };
      case 'pelanggan':
        return { title: 'Data Pelanggan', category: 'Pelanggan' };
      case 'produk':
        return { title: 'Produk & Layanan', category: 'Katalog' };
      case 'pesanan':
        return { title: 'Daftar Pesanan', category: 'Transaksi' };
      case 'pembayaran':
        return { title: 'Pembayaran', category: 'Keuangan' };
      case 'produksi':
        return { title: 'Daftar Pekerjaan Produksi', category: 'Produksi' };
      case 'laporan':
        return { title: 'Laporan', category: 'Rekapitulasi' };
      case 'stok':
        return { title: 'Stok Bahan Baku', category: 'Inventori' };
      case 'pengaturan':
        return { title: 'Pengaturan Akun & Sandi', category: 'Keamanan' };
      case 'logout':
        return { title: 'Keluar Sistem', category: 'Autentikasi' };
      default:
        return { title: 'Sistem Informasi', category: 'KANAN' };
    }
  };

  const { title, category } = getPageTitle(activeMenu);

  const todayStr = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 md:px-8 flex items-center justify-between no-print text-slate-900">
      {/* Left: Mobile hamburger + Page Title */}
      <div className="flex items-center gap-3.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="md:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Buka menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="font-medium text-blue-700">{category}</span>
            <span aria-hidden="true">/</span>
            <span className="truncate">KANAN Copying &amp; Printing</span>
          </div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight leading-tight truncate">
            {title}
          </h2>
        </div>
      </div>

      {/* Right: Date, Quick Action, Profile */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 font-mono">
          <CalendarIcon className="w-3.5 h-3.5 text-blue-600" />
          <span>{todayStr}</span>
        </div>

        {/* Quick New Order Button */}
        {activeMenu !== 'pesanan' && (
          <button
            type="button"
            onClick={onQuickNewOrder}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Pesanan Baru</span>
          </button>
        )}

        {/* User Profile Button */}
        <button
          type="button"
          onClick={onOpenAccountSettings}
          className="flex items-center gap-2.5 pl-3 border-l border-slate-200 hover:bg-slate-50 p-1.5 rounded-xl transition-colors cursor-pointer group text-left"
          title="Pengaturan Akun & Sandi"
        >
          <div className="w-9 h-9 rounded-lg bg-blue-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
            {userName.charAt(0)}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-bold text-slate-900 group-hover:text-blue-700 leading-tight transition-colors">
              {userName}
            </p>
            <p className="text-[11px] text-slate-500 leading-tight flex items-center gap-1">
              <span>{userRole}</span>
              <KeyRound className="w-3 h-3 text-blue-600" />
            </p>
          </div>
        </button>
      </div>
    </header>
  );
};
