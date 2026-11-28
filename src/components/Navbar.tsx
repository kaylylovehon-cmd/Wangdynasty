import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  CheckCheck,
  KeyRound,
  Menu,
  PackageX,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';
import { getStoreObj } from '../data/catalogs';
import type {
  AdminNotification,
  AppViewName,
  GoldTaelQuestSubmission,
  OpenShopSession,
  ShopOrder,
  StockLog,
} from '../types';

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
  adminNotifications: AdminNotification[];
  pendingStockDeleteLogs: StockLog[];
  pendingPosDeleteOrders: ShopOrder[];
  pendingQuestSubmissions: GoldTaelQuestSubmission[];
  onSwitchRole: (newRole: string) => void;
  onLogout: () => void;
  onResolveNotification: (notifId: number) => void;
  onResolveAllNotifications: () => void;
  onQuickResetMemberPinFromBell: (memberId: number, newPin: string, notifId?: number) => Promise<boolean>;
  onGoToMemberView: () => void;
  onOpenQuestSubmissionsFromBell: () => void;
  onOpenStockDeleteFromBell: (logId: number) => void;
  onApprovePosDeleteFromBell: (orderId: number) => void;
  onCancelPosDeleteFromBell: (orderId: number) => void;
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
  adminNotifications,
  pendingStockDeleteLogs,
  pendingPosDeleteOrders,
  pendingQuestSubmissions,
  onSwitchRole,
  onLogout,
  onResolveNotification,
  onResolveAllNotifications,
  onQuickResetMemberPinFromBell,
  onGoToMemberView,
  onOpenQuestSubmissionsFromBell,
  onOpenStockDeleteFromBell,
  onApprovePosDeleteFromBell,
  onCancelPosDeleteFromBell,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [quickPinTargetNotifId, setQuickPinTargetNotifId] = useState<number | null>(null);
  const [quickPinValue, setQuickPinValue] = useState('');
  const [quickPinBusy, setQuickPinBusy] = useState(false);
  const bellWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!bellOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        bellWrapperRef.current &&
        !bellWrapperRef.current.contains(e.target as Node)
      ) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [bellOpen]);

  const openEntries = Object.entries(openShopSessions || {}).filter(
    ([, info]) => info && info.storeId
  );

  // Deduplicate live pending Stock, POS & Quest submission items against unresolved notifications so count stays exact
  const pendingStockIds = new Set(pendingStockDeleteLogs.map((l) => Number(l.id)));
  const pendingPosIds = new Set(pendingPosDeleteOrders.map((o) => Number(o.id)));
  const pendingSubmissionIds = new Set(pendingQuestSubmissions.map((s) => Number(s.id)));

  const unresolvedPinAlerts = (adminNotifications || []).filter(
    (n) => !n.isResolved && n.type === 'member_pin_reset'
  );
  const extraUnresolvedNotifs = (adminNotifications || []).filter((n) => {
    if (n.isResolved) return false;
    if (n.type === 'member_pin_reset') return false;
    if (n.type === 'stock_delete_request' && n.targetId && pendingStockIds.has(Number(n.targetId))) {
      return false;
    }
    if (n.type === 'pos_delete_request' && n.targetId && pendingPosIds.has(Number(n.targetId))) {
      return false;
    }
    if (
      n.type === 'quest_submission_review' &&
      n.targetId &&
      pendingSubmissionIds.has(Number(n.targetId))
    ) {
      return false;
    }
    return true;
  });

  const totalBellCount =
    unresolvedPinAlerts.length +
    pendingStockDeleteLogs.length +
    pendingPosDeleteOrders.length +
    pendingQuestSubmissions.length +
    extraUnresolvedNotifs.length;

  const isPublicMemberPortal =
    currentView === 'member_portal' && !currentUser?.name;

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
    setBellOpen(false);
    onNavigate(view);
  };

  if (isPublicMemberPortal) {
    return (
      <header className="sticky top-0 z-30 bg-[#240707]/95 backdrop-blur-md border-b border-amber-500/45 shadow-md">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => handleNav('home')}
          >
            <img
              src="https://i.postimg.cc/MZhryJfC/image.png"
              alt="Wangdynasty Logo"
              className="w-10 h-10 object-contain drop-shadow-[0_2px_8px_rgba(251,191,36,0.35)] shrink-0"
            />
            <div>
              <span className="font-extrabold text-base lg:text-lg tracking-wider text-amber-300 block leading-none">
                WANGDYNASTY
              </span>
              <span className="text-[10px] font-bold text-amber-100/75 tracking-widest uppercase">
                Member Portal
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleNav('home')}
            className="px-3.5 py-2 rounded-xl bg-red-800 hover:bg-red-700 text-amber-100 border border-amber-400/40 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>หน้าแรก</span>
          </button>
        </div>
      </header>
    );
  }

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

          {/* Right: Admin Bell, User Profile & Actions */}
          <div className="flex items-center gap-2 justify-self-end shrink-0">
            {isFullAdmin && currentUser?.name && (
              <div className="relative" ref={bellWrapperRef}>
                <button
                  type="button"
                  onClick={() => setBellOpen((prev) => !prev)}
                  className={`relative p-2 rounded-xl border transition-colors cursor-pointer ${
                    totalBellCount > 0
                      ? 'bg-red-800 hover:bg-red-700 text-amber-200 border-amber-400/70'
                      : 'bg-[#380b0b] hover:bg-red-900 text-amber-200/80 border-amber-500/35'
                  }`}
                  aria-label="กระดิ่งแจ้งเตือน Admin"
                  title="กระดิ่งแจ้งเตือน Admin"
                >
                  <Bell className="w-5 h-5" />
                  {totalBellCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-amber-400 text-red-950 border border-[#240707] text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-sm">
                      {totalBellCount > 99 ? '99+' : totalBellCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-[340px] sm:w-[410px] max-w-[92vw] rounded-2xl bg-[#fffdf8] border-2 border-amber-400/80 shadow-2xl z-50 overflow-hidden text-red-950">
                    <div className="bg-[#240707] text-amber-100 px-4 py-3 flex items-center justify-between gap-2 border-b border-amber-500/40">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-amber-300" />
                        <span className="text-xs sm:text-sm font-extrabold">
                          แจ้งเตือน Admin ({totalBellCount})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {unresolvedPinAlerts.length + extraUnresolvedNotifs.length > 0 && (
                          <button
                            type="button"
                            onClick={onResolveAllNotifications}
                            className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCheck className="w-3 h-3" />
                            <span>รับทราบทั้งหมด</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setBellOpen(false)}
                          className="p-1 rounded-lg text-amber-200/70 hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="max-h-[70vh] overflow-y-auto divide-y divide-amber-200/70">
                      {totalBellCount === 0 ? (
                        <div className="py-10 px-4 text-center text-xs text-stone-500">
                          ไม่มีรายการแจ้งเตือนค้างตรวจสอบในขณะนี้
                        </div>
                      ) : (
                        <>
                          {/* 1. Member PIN Reset Alerts */}
                          {unresolvedPinAlerts.map((n) => {
                            const isEditingQuickPin = quickPinTargetNotifId === n.id;
                            return (
                              <div
                                key={`notif_${n.id}`}
                                className="p-3.5 bg-amber-50/70 space-y-2"
                              >
                                <div className="flex items-start gap-2.5">
                                  <span className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-800 flex items-center justify-center shrink-0">
                                    <KeyRound className="w-4 h-4" />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-extrabold text-amber-900">
                                        {n.title}
                                      </span>
                                      <span className="text-[10px] text-stone-400 whitespace-nowrap">
                                        {n.requestedAt}
                                      </span>
                                    </div>
                                    <p className="text-xs font-bold text-red-950 mt-0.5">
                                      {n.memberName || n.requestedBy}{' '}
                                      {n.memberCode ? (
                                        <span className="text-stone-500 font-normal">
                                          ({n.memberCode})
                                        </span>
                                      ) : null}
                                    </p>
                                    <p className="text-[11px] text-stone-600 mt-0.5">
                                      {n.message}
                                    </p>
                                  </div>
                                </div>

                                {isEditingQuickPin && n.memberId ? (
                                  <div className="flex flex-wrap items-center gap-1.5 pl-10">
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      maxLength={4}
                                      value={quickPinValue}
                                      onChange={(e) =>
                                        setQuickPinValue(
                                          e.target.value.replace(/\D/g, '').slice(0, 4)
                                        )
                                      }
                                      placeholder="PIN 4 หลักใหม่"
                                      className="w-28 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-extrabold text-center tracking-widest text-red-950"
                                    />
                                    <button
                                      type="button"
                                      disabled={quickPinBusy || quickPinValue.length !== 4}
                                      onClick={async () => {
                                        if (!n.memberId || quickPinValue.length !== 4) return;
                                        setQuickPinBusy(true);
                                        try {
                                          const ok = await onQuickResetMemberPinFromBell(
                                            n.memberId,
                                            quickPinValue,
                                            n.id
                                          );
                                          if (ok) {
                                            setQuickPinTargetNotifId(null);
                                            setQuickPinValue('');
                                          }
                                        } finally {
                                          setQuickPinBusy(false);
                                        }
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-extrabold cursor-pointer"
                                    >
                                      บันทึก PIN
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setQuickPinTargetNotifId(null);
                                        setQuickPinValue('');
                                      }}
                                      className="px-2 py-1 rounded-lg bg-stone-200 text-stone-700 text-[11px] font-bold cursor-pointer"
                                    >
                                      ยกเลิก
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-1.5 pl-10">
                                    {n.memberId && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setQuickPinTargetNotifId(n.id);
                                            setQuickPinValue('');
                                          }}
                                          className="px-2.5 py-1 rounded-lg bg-red-800 hover:bg-red-900 text-amber-100 text-[11px] font-extrabold cursor-pointer"
                                        >
                                          ตั้ง PIN ใหม่ทันที
                                        </button>
                                        <button
                                          type="button"
                                          disabled={quickPinBusy}
                                          onClick={async () => {
                                            if (!n.memberId) return;
                                            setQuickPinBusy(true);
                                            try {
                                              await onQuickResetMemberPinFromBell(
                                                n.memberId,
                                                '',
                                                n.id
                                              );
                                            } finally {
                                              setQuickPinBusy(false);
                                            }
                                          }}
                                          className="px-2.5 py-1 rounded-lg bg-amber-200 hover:bg-amber-300 text-red-950 text-[11px] font-extrabold cursor-pointer"
                                        >
                                          ล้าง PIN (ให้ลูกค้าตั้งใหม่)
                                        </button>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setBellOpen(false);
                                        onGoToMemberView();
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 border border-amber-300 text-stone-700 text-[11px] font-bold cursor-pointer"
                                    >
                                      ไปหน้า Member
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onResolveNotification(n.id)}
                                      className="px-2 py-1 rounded-lg text-stone-500 hover:bg-stone-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>ปิด</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {/* 2. Pending Stock Bill Delete Requests */}
                          {pendingStockDeleteLogs.map((log) => (
                            <div
                              key={`stock_req_${log.id}`}
                              className="p-3.5 bg-rose-50/70 space-y-2"
                            >
                              <div className="flex items-start gap-2.5">
                                <span className="w-8 h-8 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 flex items-center justify-center shrink-0">
                                  <PackageX className="w-4 h-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-extrabold text-rose-800">
                                      พนักงานแจ้งลบบิล Stock
                                    </span>
                                    <span className="text-[10px] text-stone-400 whitespace-nowrap">
                                      {log.dateTime}
                                    </span>
                                  </div>
                                  <p className="text-xs font-extrabold text-red-950 mt-0.5">
                                    {log.storeName} · ผู้เบิก: {log.requester}
                                  </p>
                                  <p className="text-[11px] text-stone-600 tabular-nums">
                                    ยอดบิล {Number(log.grandTotal || 0).toLocaleString('th-TH')} ฿ ({log.totalPieces} ชิ้น)
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 pl-10">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBellOpen(false);
                                    onOpenStockDeleteFromBell(log.id);
                                  }}
                                  className="px-3 py-1 rounded-lg bg-red-800 hover:bg-red-900 text-amber-100 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>ตรวจสอบ &amp; อนุมัติลบบิล Stock</span>
                                </button>
                              </div>
                            </div>
                          ))}

                          {/* 3. Pending POS Bill Delete Requests */}
                          {pendingPosDeleteOrders.map((ord) => (
                            <div
                              key={`pos_req_${ord.id}`}
                              className="p-3.5 bg-red-50/70 space-y-2"
                            >
                              <div className="flex items-start gap-2.5">
                                <span className="w-8 h-8 rounded-xl bg-red-100 border border-red-300 text-red-700 flex items-center justify-center shrink-0">
                                  <Receipt className="w-4 h-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-extrabold text-red-800">
                                      พนักงานแจ้งลบบิล POS
                                    </span>
                                    <span className="text-[10px] text-stone-400 whitespace-nowrap">
                                      {ord.deleteRequestedAt || ord.createdTime}
                                    </span>
                                  </div>
                                  <p className="text-xs font-extrabold text-red-950 mt-0.5">
                                    {ord.storeName} · {ord.billNo} ({ord.customerName})
                                  </p>
                                  <p className="text-[11px] text-stone-600 tabular-nums">
                                    แจ้งโดย: {ord.deleteRequestedBy || ord.staffName} · ยอด{' '}
                                    {Number(ord.grandTotal || 0).toLocaleString('th-TH')} ฿
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 pl-10">
                                <button
                                  type="button"
                                  onClick={() => onApprovePosDeleteFromBell(ord.id)}
                                  className="px-3 py-1 rounded-lg bg-red-800 hover:bg-red-900 text-amber-100 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>อนุมัติลบบิล POS</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onCancelPosDeleteFromBell(ord.id)}
                                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 text-[11px] font-bold cursor-pointer"
                                >
                                  ยกเลิกคำขอ
                                </button>
                              </div>
                            </div>
                          ))}

                          {/* 3.5 Pending Quest Proof Submissions Requiring Admin Approval */}
                          {pendingQuestSubmissions.map((sub) => (
                            <div
                              key={`quest_sub_${sub.id}`}
                              className="p-3.5 bg-amber-50/75 space-y-2"
                            >
                              <div className="flex items-start gap-2.5">
                                {sub.photoDataUrl ? (
                                  <img
                                    src={sub.photoDataUrl}
                                    alt={sub.questTitle}
                                    className="w-10 h-10 rounded-xl object-cover border border-amber-300 shrink-0"
                                  />
                                ) : (
                                  <span className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
                                    <Camera className="w-4 h-4" />
                                  </span>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-extrabold text-amber-900">
                                      ลูกค้าส่งหลักฐานเควส (รออนุมัติ)
                                    </span>
                                    <span className="text-[10px] text-stone-400 whitespace-nowrap">
                                      {sub.submittedAt}
                                    </span>
                                  </div>
                                  <p className="text-xs font-extrabold text-red-950 mt-0.5 truncate">
                                    {sub.memberName}{' '}
                                    {sub.memberCode ? (
                                      <span className="text-stone-500 font-normal">
                                        ({sub.memberCode})
                                      </span>
                                    ) : null}
                                  </p>
                                  <p className="text-[11px] text-stone-600 truncate">
                                    {sub.questTitle} (
                                    {sub.questType === 'daily' ? 'รายวัน 00:00' : 'ประจำรอบ'})
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 pl-10">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBellOpen(false);
                                    onOpenQuestSubmissionsFromBell();
                                  }}
                                  className="px-3 py-1 rounded-lg bg-red-800 hover:bg-red-900 text-amber-100 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Camera className="w-3 h-3" />
                                  <span>ไปตรวจรูป &amp; ยืนยันเควส</span>
                                </button>
                              </div>
                            </div>
                          ))}

                          {/* 4. Extra history notifications (fallback if bill already handled) */}
                          {extraUnresolvedNotifs.map((n) => (
                            <div key={`extra_${n.id}`} className="p-3.5 bg-white space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-extrabold text-red-900">
                                  {n.title}
                                </span>
                                <span className="text-[10px] text-stone-400">
                                  {n.requestedAt}
                                </span>
                              </div>
                              <p className="text-xs text-stone-700">{n.message}</p>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => onResolveNotification(n.id)}
                                  className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold cursor-pointer"
                                >
                                  รับทราบ
                                </button>
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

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

