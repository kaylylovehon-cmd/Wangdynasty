import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import { getStoreObj } from '../data/catalogs';
import type { AppViewName, OpenShopSession } from '../types';

interface NavbarProps {
  currentView: AppViewName;
  onNavigate: (view: AppViewName) => void;
  currentUser: { name: string } | null;
  activeRole: string;
  availableRoles: string[];
  isFullAdmin: boolean;
  canAccessPnL: boolean;
  canAccessQuest: boolean;
  openShopSessions: Record<string, OpenShopSession>;
  onSwitchRole: (newRole: string) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  currentUser,
  activeRole,
  availableRoles,
  isFullAdmin,
  canAccessPnL,
  canAccessQuest,
  openShopSessions,
  onSwitchRole,
  onLogout,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openEntries = Object.entries(openShopSessions || {}).filter(
    ([, info]) => info && info.storeId
  );

  const navItems: { key: AppViewName; label: string; visible: boolean }[] = [
    { key: 'home', label: 'หน้าแรก', visible: true },
    { key: 'shop', label: 'POS', visible: true },
    { key: 'quest', label: 'Quest', visible: canAccessQuest },
    { key: 'stock', label: 'Stock', visible: true },
    { key: 'member', label: 'Member', visible: true },
    { key: 'wangdynasty', label: 'Wangdynasty', visible: isFullAdmin },
    { key: 'pnl', label: 'งบกำไรขาดทุน', visible: canAccessPnL },
    { key: 'admin', label: 'พนักงาน', visible: isFullAdmin },
  ];

  const handleNav = (view: AppViewName) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <>
      {openEntries.length > 0 && (
        <div className="bg-[#450a0a] border-b border-amber-500/40 text-amber-100 px-4 py-2 text-xs font-extrabold shadow-xs z-40">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-2">
            <span className="uppercase tracking-wider text-amber-300">สถานะหน้าร้าน:</span>
            <div className="flex flex-wrap items-center gap-2">
              {openEntries.map(([storeId, info]) => {
                const st = getStoreObj(storeId);
                return (
                  <span
                    key={storeId}
                    className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-red-900/80 border border-amber-400/40"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>
                      {st.icon} ร้าน {st.name} Open
                    </span>
                    <span className="text-amber-200/80 font-normal">
                      (โดย {info.staffName || 'พนักงาน'})
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#240707]/95 backdrop-blur-md border-b border-amber-500/45 shadow-md">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex md:grid md:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3">
          {/* Left: Brand Logo */}
          <div
            className="flex items-center gap-3 cursor-pointer justify-self-start min-w-0 shrink-0"
            onClick={() => handleNav('home')}
          >
            <img
              src="https://i.postimg.cc/MZhryJfC/image.png"
              alt="Wangdynasty Logo"
              className="w-10 h-10 object-contain drop-shadow-[0_2px_8px_rgba(251,191,36,0.35)] shrink-0"
            />
            <div className="hidden sm:block">
              <span className="font-extrabold text-base lg:text-lg tracking-wider text-amber-300 block leading-none">
                WANGDYNASTY
              </span>
              <span className="text-[10px] font-bold text-amber-100/75 tracking-widest uppercase">
                Imperial System
              </span>
            </div>
          </div>

          {/* Center: Horizontally Centered Navigation */}
          <nav className="hidden md:flex items-center justify-center gap-1 bg-[#160404]/80 p-1 rounded-2xl border border-amber-500/35 justify-self-center">
            {navItems
              .filter((n) => n.visible)
              .map((n) => {
                const isActive = currentView === n.key;
                return (
                  <button
                    key={n.key}
                    type="button"
                    onClick={() => handleNav(n.key)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-red-950 shadow-sm'
                        : 'text-amber-100/85 hover:bg-red-900/70 hover:text-amber-200'
                    }`}
                  >
                    {n.label}
                  </button>
                );
              })}
          </nav>

          {/* Right: User Profile & Actions */}
          <div className="flex items-center gap-2 justify-self-end shrink-0">
            {currentUser?.name && (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2 bg-[#380b0b] px-3 py-1.5 rounded-xl border border-amber-500/35">
                  <span className="text-xs font-extrabold text-amber-200 whitespace-nowrap max-w-[130px] truncate">
                    {currentUser.name}
                  </span>
                  <select
                    value={activeRole}
                    onChange={(e) => onSwitchRole(e.target.value)}
                    className="bg-[#1b0505] border border-amber-500/40 rounded-lg px-2 py-0.5 text-[11px] font-bold text-amber-100 focus:outline-none cursor-pointer"
                  >
                    {availableRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-3 py-2 rounded-xl bg-red-800 hover:bg-red-700 text-amber-100 border border-amber-400/40 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ออกงาน
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-xl bg-red-900/80 border border-amber-500/40 text-amber-200 cursor-pointer"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-amber-500/30 bg-[#240707] px-4 py-3 space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              {navItems
                .filter((n) => n.visible)
                .map((n) => {
                  const isActive = currentView === n.key;
                  return (
                    <button
                      key={n.key}
                      type="button"
                      onClick={() => handleNav(n.key)}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold text-left cursor-pointer ${
                        isActive
                          ? 'bg-amber-500 text-red-950'
                          : 'text-amber-100 hover:bg-red-900/70'
                      }`}
                    >
                      {n.label}
                    </button>
                  );
                })}
            </div>

            {currentUser?.name && (
              <div className="pt-2 border-t border-amber-500/20 flex items-center justify-between gap-2">
                <select
                  value={activeRole}
                  onChange={(e) => onSwitchRole(e.target.value)}
                  className="flex-1 rounded-xl border border-amber-500/40 px-3 py-2 text-xs font-bold bg-[#160404] text-amber-100"
                >
                  {availableRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-3.5 py-2 rounded-xl bg-red-800 text-amber-100 border border-amber-400/40 text-xs font-extrabold cursor-pointer"
                >
                  ออกงาน
                </button>
              </div>
            )}
          </div>
        )}
      </header>
    </>
  );
};
