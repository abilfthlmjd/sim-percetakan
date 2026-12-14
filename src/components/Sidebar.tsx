import React from 'react';
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingBag,
  CreditCard,
  Cog,
  FileBarChart2,
  LogOut,
  Layers,
  KeyRound,
} from 'lucide-react';
import { MenuType } from '../types';

interface SidebarProps {
  activeMenu: MenuType;
  onSelectMenu: (menu: MenuType) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  pendingProductionCount: number;
  unpaidOrdersCount: number;
  pendingConfirmCount?: number;
  userName: string;
  userRole: string;
  onOpenAccountSettings?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeMenu,
  onSelectMenu,
  isOpenMobile,
  onCloseMobile,
  pendingProductionCount,
  unpaidOrdersCount,
  pendingConfirmCount = 0,
  userName,
  userRole,
  onOpenAccountSettings,
}) => {
  const primaryMenuItems = [
    { id: 'dashboard' as MenuType, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'pelanggan' as MenuType, label: 'Pelanggan', icon: Users },
    { id: 'produk' as MenuType, label: 'Produk & Layanan', icon: Package },
    {
      id: 'pesanan' as MenuType,
      label: 'Pesanan',
      icon: ShoppingBag,
      badge: pendingConfirmCount > 0 ? pendingConfirmCount : undefined,
    },
    {
      id: 'pembayaran' as MenuType,
      label: 'Pembayaran',
      icon: CreditCard,
      badge: unpaidOrdersCount > 0 ? unpaidOrdersCount : undefined,
    },
    {
      id: 'produksi' as MenuType,
      label: 'Produksi',
      icon: Cog,
      badge: pendingProductionCount > 0 ? pendingProductionCount : undefined,
    },
    { id: 'laporan' as MenuType, label: 'Laporan', icon: FileBarChart2 },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs md:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 left-0 bottom-0 z-40 w-64 bg-white text-slate-700 flex flex-col border-r border-slate-200 transition-transform duration-200 ease-in-out md:translate-x-0 no-print ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center gap-3 px-5 border-b border-slate-200 shrink-0 bg-blue-900 text-white">
          <div className="w-9 h-9 rounded-lg bg-white text-blue-900 flex items-center justify-center font-extrabold text-lg shrink-0">
            K
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-extrabold tracking-tight text-white truncate">
              KANAN PRINTING
            </h1>
            <p className="text-[11px] text-blue-200 truncate">
              Copying &amp; Printing
            </p>
          </div>
        </div>

        {/* Active Staff Card */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span className="text-slate-500 text-[11px] block">
                {userRole}
              </span>
              <p className="font-bold text-slate-900 truncate">{userName}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (onOpenAccountSettings) onOpenAccountSettings();
                else onSelectMenu('pengaturan');
                onCloseMobile();
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 shrink-0 transition-colors cursor-pointer"
              title="Pengaturan profil dan akun Admin"
            >
              Akun
            </button>
          </div>
        </div>

        {/* Navigation Section */}
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          <div className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
            Menu Utama
          </div>

          {primaryMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectMenu(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left group cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-blue-600'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded-md font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Inventori Stok Bahan */}
          <div className="pt-4 px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
            Inventori
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectMenu('stok');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left group cursor-pointer ${
              activeMenu === 'stok'
                ? 'bg-blue-600 text-white font-semibold shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <Layers
                className={`w-4 h-4 shrink-0 transition-colors ${
                  activeMenu === 'stok'
                    ? 'text-white'
                    : 'text-slate-400 group-hover:text-blue-600'
                }`}
              />
              <span className="truncate">Stok Bahan</span>
            </div>
          </button>

          {/* Pengaturan Akun */}
          <div className="pt-4 px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
            Akun &amp; Keamanan
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectMenu('pengaturan');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left group cursor-pointer ${
              activeMenu === 'pengaturan'
                ? 'bg-blue-600 text-white font-semibold shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <KeyRound
                className={`w-4 h-4 shrink-0 transition-colors ${
                  activeMenu === 'pengaturan'
                    ? 'text-white'
                    : 'text-slate-400 group-hover:text-blue-600'
                }`}
              />
              <span className="truncate">Pengaturan Akun</span>
            </div>
          </button>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70 shrink-0">
          <button
            type="button"
            onClick={() => {
              onSelectMenu('logout');
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <LogOut className="w-4 h-4 text-rose-600" />
              <span>Logout</span>
            </div>
          </button>
        </div>
      </aside>
    </>
  );
};
