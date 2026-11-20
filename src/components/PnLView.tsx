import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Eye,
  LayoutDashboard,
  Package,
  Receipt,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { STOCK_STORES } from '../data/catalogs';
import type { PnLDatePreset, ShopOrder, StockDeleteLog, StockLog } from '../types';
import { StoreLogo } from './StoreLogo';

type PnLSidebarTab = 'overview' | 'pos_sale' | 'bill_stock';

interface PnLViewProps {
  allowedStore: string | null;
  shopOrders: ShopOrder[];
  stockLogs: StockLog[];
  stockDeleteLogs: StockDeleteLog[];
  isFullAdmin: boolean;
  pnlDatePreset: PnLDatePreset;
  onSetDatePreset: (preset: PnLDatePreset) => void;
  onEditShopOrder: (orderId: number) => void;
  onDeleteShopOrder: (orderId: number) => void;
  onApproveDeleteStockLog: (logId: number) => void;
  onCancelPendingStockLog: (logId: number) => void;
  onRequestDeleteStockLog: (logId: number) => void;
  onViewStockReceipt: (logId: number) => void;
}

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDateRangeForPnLPreset(preset: PnLDatePreset): {
  startDate: string;
  endDate: string;
} {
  const now = new Date();
  if (preset === 'today') {
    const today = toLocalDateStr(now);
    return { startDate: today, endDate: today };
  }
  if (preset === '7d') {
    const past = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    return { startDate: toLocalDateStr(past), endDate: toLocalDateStr(now) };
  }
  if (preset === 'month') {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return { startDate: toLocalDateStr(firstDay), endDate: toLocalDateStr(now) };
  }
  return { startDate: '', endDate: '' };
}

function isIsoInDateRange(
  isoStr: string | undefined,
  startDateStr: string,
  endDateStr: string
): boolean {
  if (!startDateStr && !endDateStr) return true;
  if (!isoStr) return true;
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return true;
  const dStr = toLocalDateStr(parsed);
  if (startDateStr && dStr < startDateStr) return false;
  if (endDateStr && dStr > endDateStr) return false;
  return true;
}

export const PnLView: React.FC<PnLViewProps> = ({
  allowedStore,
  shopOrders,
  stockLogs,
  stockDeleteLogs,
  isFullAdmin,
  pnlDatePreset,
  onSetDatePreset,
  onEditShopOrder,
  onDeleteShopOrder,
  onApproveDeleteStockLog,
  onCancelPendingStockLog,
  onRequestDeleteStockLog,
  onViewStockReceipt,
}) => {
  const [activeTab, setActiveTab] = useState<PnLSidebarTab>('overview');
  const initialRange = getDateRangeForPnLPreset(pnlDatePreset);
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [isManualDateRange, setIsManualDateRange] = useState(false);

  useEffect(() => {
    if (!isManualDateRange) {
      const next = getDateRangeForPnLPreset(pnlDatePreset);
      setStartDate(next.startDate);
      setEndDate(next.endDate);
    }
  }, [pnlDatePreset, isManualDateRange]);
  const [storeFilter, setStoreFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'revenue' | 'cost'>('all');

  // POS Sale specific filters
  const [posSelectedName, setPosSelectedName] = useState('all');
  const [posSearchQuery, setPosSearchQuery] = useState('');

  // Bill Stock specific filters
  const [stockSelectedName, setStockSelectedName] = useState('all');
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [billStockSubView, setBillStockSubView] = useState<'all' | 'pending' | 'deleted'>('all');

  // Modals
  const [confirmDeleteBill, setConfirmDeleteBill] = useState<ShopOrder | null>(null);
  const [confirmDeleteStockLog, setConfirmDeleteStockLog] = useState<StockLog | null>(null);

  const effectiveStoreFilter = allowedStore === 'all' ? storeFilter : allowedStore || 'all';
  const targetStores = useMemo(
    () =>
      effectiveStoreFilter === 'all'
        ? STOCK_STORES
        : STOCK_STORES.filter((s) => s.id === effectiveStoreFilter),
    [effectiveStoreFilter]
  );
  const targetStoreIds = useMemo(
    () => new Set(targetStores.map((s) => s.id)),
    [targetStores]
  );

  // Unique names for dropdowns
  const posNameOptions = useMemo(() => {
    const names = new Set<string>();
    (shopOrders || []).forEach((o) => {
      if (o.status === 'paid' && targetStoreIds.has(o.storeId)) {
        if (o.customerName) names.add(o.customerName);
        if (o.staffName) names.add(o.staffName);
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'th'));
  }, [shopOrders, targetStoreIds]);

  const stockNameOptions = useMemo(() => {
    const names = new Set<string>();
    (stockLogs || []).forEach((l) => {
      if (targetStoreIds.has(l.storeId) && l.requester) {
        names.add(l.requester);
      }
    });
    (stockDeleteLogs || []).forEach((d) => {
      if (targetStoreIds.has(d.storeId)) {
        if (d.requester) names.add(d.requester);
        if (d.cancelledBy) names.add(d.cancelledBy);
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'th'));
  }, [stockLogs, stockDeleteLogs, targetStoreIds]);

  if (!allowedStore) return null;

  const handlePresetClick = (preset: PnLDatePreset) => {
    setIsManualDateRange(false);
    onSetDatePreset(preset);
    const next = getDateRangeForPnLPreset(preset);
    setStartDate(next.startDate);
    setEndDate(next.endDate);
  };

  let totalRev = 0;
  let totalCost = 0;

  const storeStats = targetStores.map((st) => {
    const paidOrders = (shopOrders || []).filter(
      (o) =>
        o.storeId === st.id &&
        o.status === 'paid' &&
        isIsoInDateRange(o.paidAt || o.createdAt, startDate, endDate)
    );
    const stockPurchases = (stockLogs || []).filter(
      (l) => l.storeId === st.id && isIsoInDateRange(l.createdAt, startDate, endDate)
    );

    const rev =
      typeFilter === 'cost'
        ? 0
        : paidOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const cost =
      typeFilter === 'revenue'
        ? 0
        : stockPurchases.reduce((s, l) => s + Number(l.grandTotal || 0), 0);
    const profit = rev - cost;

    totalRev += rev;
    totalCost += cost;

    return {
      store: st,
      paidOrdersCount: paidOrders.length,
      stockPurchasesCount: stockPurchases.length,
      rev,
      cost,
      profit,
    };
  });

  const netProfit = totalRev - totalCost;

  // Filtered POS Sale bills
  const scopedPaidBills = (shopOrders || []).filter(
    (o) =>
      o.status === 'paid' &&
      targetStoreIds.has(o.storeId) &&
      isIsoInDateRange(o.paidAt || o.createdAt, startDate, endDate)
  );

  const filteredPaidBills = scopedPaidBills.filter((b) => {
    if (posSelectedName !== 'all') {
      const matchPick =
        b.customerName === posSelectedName || b.staffName === posSelectedName;
      if (!matchPick) return false;
    }
    if (posSearchQuery.trim()) {
      const q = posSearchQuery.trim().toLowerCase();
      const hit =
        String(b.customerName || '').toLowerCase().includes(q) ||
        String(b.staffName || '').toLowerCase().includes(q) ||
        String(b.billNo || '').toLowerCase().includes(q) ||
        String(b.storeName || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const totalPosSales = filteredPaidBills.reduce(
    (s, o) => s + Number(o.grandTotal || 0),
    0
  );
  const totalPosDiscounts = filteredPaidBills.reduce(
    (s, o) => s + Number(o.discountAmount || 0),
    0
  );

  // Scoped & Filtered Bill Stock
  const pendingDeleteStockLogs = (stockLogs || []).filter(
    (l) => l.pendingDelete && targetStoreIds.has(l.storeId)
  );

  const scopedStockLogs = (stockLogs || []).filter(
    (l) =>
      targetStoreIds.has(l.storeId) &&
      isIsoInDateRange(l.createdAt, startDate, endDate)
  );

  const filteredStockLogs = scopedStockLogs.filter((l) => {
    if (billStockSubView === 'pending' && !l.pendingDelete) return false;
    if (stockSelectedName !== 'all' && l.requester !== stockSelectedName) {
      return false;
    }
    if (stockSearchQuery.trim()) {
      const q = stockSearchQuery.trim().toLowerCase();
      const hit =
        String(l.requester || '').toLowerCase().includes(q) ||
        String(l.storeName || '').toLowerCase().includes(q) ||
        String(l.dateTime || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const totalStockSpend = filteredStockLogs.reduce(
    (s, l) => s + Number(l.grandTotal || 0),
    0
  );

  const filteredStockDeleteLogs = (stockDeleteLogs || []).filter((d) => {
    if (!targetStoreIds.has(d.storeId)) return false;
    if (stockSelectedName !== 'all') {
      const matchName =
        d.requester === stockSelectedName || d.cancelledBy === stockSelectedName;
      if (!matchName) return false;
    }
    if (stockSearchQuery.trim()) {
      const q = stockSearchQuery.trim().toLowerCase();
      const hit =
        String(d.requester || '').toLowerCase().includes(q) ||
        String(d.cancelledBy || '').toLowerCase().includes(q) ||
        String(d.storeName || '').toLowerCase().includes(q) ||
        String(d.note || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const datePresets: { key: PnLDatePreset; label: string }[] = [
    { key: 'today', label: 'วันนี้' },
    { key: '7d', label: 'สัปดาห์' },
    { key: 'month', label: 'รายเดือน' },
    { key: 'all', label: 'ทั้งหมด' },
  ];

  return (
    <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Sidebar Navigation */}
        <aside className="w-full lg:w-72 shrink-0 rounded-3xl bg-[#240707] text-amber-50 border border-amber-500/45 p-4 shadow-lg space-y-4 lg:sticky lg:top-20">
          <div className="px-2 pt-1 pb-2 border-b border-amber-500/30">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
              เมนูระบบบัญชี
            </p>
            <h2 className="text-base font-extrabold text-amber-200 mt-0.5">
              งบกำไรขาดทุน & ประวัติบิล
            </h2>
          </div>

          <nav className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`w-full text-left px-3.5 py-3 rounded-2xl border transition-all flex items-center gap-3 cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-red-700 border-amber-400 text-amber-100 shadow-md'
                  : 'bg-[#380b0b] border-amber-500/25 text-amber-100/80 hover:bg-red-900/70 hover:text-amber-200'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-black/25 flex items-center justify-center shrink-0">
                <LayoutDashboard className="w-4 h-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold leading-tight">
                  ภาพรวมงบกำไรขาดทุน
                </p>
                <p className="text-[11px] opacity-80 truncate mt-0.5">
                  สรุปรายได้ · ต้นทุน · กำไรสุทธิ
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pos_sale')}
              className={`w-full text-left px-3.5 py-3 rounded-2xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                activeTab === 'pos_sale'
                  ? 'bg-red-700 border-amber-400 text-amber-100 shadow-md'
                  : 'bg-[#380b0b] border-amber-500/25 text-amber-100/80 hover:bg-red-900/70 hover:text-amber-200'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-black/25 flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold leading-tight">POS Sale</p>
                  <p className="text-[11px] opacity-80 truncate mt-0.5">
                    ประวัติบิลที่รับชำระเงินแล้ว (POS)
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-red-950 text-[11px] font-extrabold shrink-0 tabular-nums">
                {scopedPaidBills.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('bill_stock');
                setBillStockSubView('all');
              }}
              className={`w-full text-left px-3.5 py-3 rounded-2xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                activeTab === 'bill_stock'
                  ? 'bg-amber-500 border-amber-300 text-red-950 shadow-md'
                  : 'bg-[#380b0b] border-amber-500/25 text-amber-100/80 hover:bg-red-900/70 hover:text-amber-200'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold leading-tight">Bill Stock</p>
                  <p className="text-[11px] opacity-80 truncate mt-0.5">
                    ประวัติการซื้อของ Stock
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {pendingDeleteStockLogs.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-extrabold animate-pulse">
                    {pendingDeleteStockLogs.length}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-black/25 text-[11px] font-extrabold tabular-nums">
                  {scopedStockLogs.length}
                </span>
              </div>
            </button>
          </nav>

          {/* Pending Delete Approval Notification Menu inside Sidebar */}
          {pendingDeleteStockLogs.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setActiveTab('bill_stock');
                setBillStockSubView('pending');
              }}
              className="w-full text-left rounded-2xl bg-red-600/25 hover:bg-red-600/35 border border-red-400/70 p-3.5 space-y-1.5 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <BellRing className="w-4 h-4 animate-bounce" />
                  <span>แจ้งเตือนขออนุมัติลบบิล</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-extrabold">
                  {pendingDeleteStockLogs.length}
                </span>
              </div>
              <p className="text-[11px] text-amber-100/90 leading-snug">
                มีพนักงานแจ้งขอลบ Bill Stock กดเพื่อตรวจสอบและอนุมัติ
              </p>
            </button>
          ) : (
            <div className="rounded-2xl bg-[#380b0b]/70 border border-amber-500/25 p-3 flex items-center gap-2.5 text-[11px] text-amber-200/75">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>ไม่มีคำขออนุมัติลบ Bill Stock ค้างอยู่</span>
            </div>
          )}
        </aside>

        {/* Main Right Content Area */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Header Banner */}
          <div className="bg-[#fffdf8]/95 backdrop-blur-md rounded-3xl border border-amber-300/80 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-red-950">
                {activeTab === 'overview' &&
                  'งบกำไรขาดทุน (Profit & Loss) & ภาพรวมร้านค้า'}
                {activeTab === 'pos_sale' &&
                  'POS Sale — ประวัติบิลที่รับชำระเงินแล้ว (POS)'}
                {activeTab === 'bill_stock' &&
                  'Bill Stock — ประวัติการซื้อของ Stock & แจ้งเตือนอนุมัติลบบิล'}
              </h1>
              <p className="text-sm text-stone-600 mt-0.5">
                {activeTab === 'overview' &&
                  'สรุปยอดขายของ POS และต้นทุน Stock แต่ละร้านพร้อมกำไรขาดทุนสุทธิ'}
                {activeTab === 'pos_sale' &&
                  'เลือกกรองรายชื่อลูกค้า/พนักงาน เลือกช่วงวันที่ วันนี้ สัปดาห์ รายเดือน ทั้งหมด แก้ไขหรือลบบิลได้'}
                {activeTab === 'bill_stock' &&
                  'ตรวจสอบประวัติซื้อ Stock อนุมัติคำขอลบบิล และดูบันทึกการยกเลิก/ลบ Bill Stock ย้อนหลัง'}
              </p>
            </div>
            {pendingDeleteStockLogs.length > 0 && activeTab !== 'bill_stock' && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('bill_stock');
                  setBillStockSubView('pending');
                }}
                className="px-4 py-2.5 rounded-2xl bg-red-700 hover:bg-red-800 text-amber-100 border border-amber-400/50 text-xs font-extrabold flex items-center gap-2 shrink-0 cursor-pointer shadow-sm"
              >
                <BellRing className="w-4 h-4 text-amber-300" />
                <span>รออนุมัติลบ Stock ({pendingDeleteStockLogs.length})</span>
              </button>
            )}
          </div>

          {/* Filter Bar */}
          <div className="rounded-3xl bg-[#240707] text-amber-50 p-5 shadow-md border border-amber-500/45 space-y-4">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
                  ช่วงวันที่
                </label>
                <div className="flex flex-wrap items-center bg-[#380b0b] p-1 rounded-2xl border border-amber-500/30 text-xs font-extrabold gap-1">
                  {datePresets.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => handlePresetClick(p.key)}
                      className={`px-3.5 py-2 rounded-xl cursor-pointer transition-colors ${
                        !isManualDateRange && pnlDatePreset === p.key
                          ? 'bg-amber-500 text-red-950'
                          : 'text-amber-100/80 hover:text-amber-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
                  ตั้งแต่วันที่
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setIsManualDateRange(true);
                    setStartDate(e.target.value);
                  }}
                  className="bg-[#380b0b] border border-amber-500/40 rounded-xl px-3.5 py-2 text-xs font-bold text-amber-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
                  ถึงวันที่
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setIsManualDateRange(true);
                    setEndDate(e.target.value);
                  }}
                  className="bg-[#380b0b] border border-amber-500/40 rounded-xl px-3.5 py-2 text-xs font-bold text-amber-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
                  ร้านค้า
                </label>
                <select
                  value={effectiveStoreFilter}
                  disabled={allowedStore !== 'all'}
                  onChange={(e) => setStoreFilter(e.target.value)}
                  className="bg-[#380b0b] border border-amber-500/40 rounded-xl px-3.5 py-2 text-xs font-bold text-amber-100 focus:outline-none cursor-pointer disabled:opacity-70"
                >
                  {allowedStore === 'all' && <option value="all">ทุกร้านค้า</option>}
                  {(allowedStore === 'all'
                    ? STOCK_STORES
                    : STOCK_STORES.filter((s) => s.id === allowedStore)
                  ).map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              {activeTab === 'overview' && (
                <div>
                  <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
                    ประเภทรายการ
                  </label>
                  <select
                    value={typeFilter}
                    onChange={(e) =>
                      setTypeFilter(e.target.value as 'all' | 'revenue' | 'cost')
                    }
                    className="bg-[#380b0b] border border-amber-500/40 rounded-xl px-3.5 py-2 text-xs font-bold text-amber-100 focus:outline-none cursor-pointer"
                  >
                    <option value="all">ทุกประเภท (รายได้ & ต้นทุน)</option>
                    <option value="revenue">เฉพาะรายได้ (POS)</option>
                    <option value="cost">เฉพาะต้นทุน (Stock)</option>
                  </select>
                </div>
              )}
            </div>

            {/* Name Filter Row for POS Sale */}
            {activeTab === 'pos_sale' && (
              <div className="pt-3 border-t border-amber-500/30 flex flex-wrap items-end gap-3">
                <div className="min-w-[210px]">
                  <label className="block text-[11px] font-bold text-amber-300 mb-1">
                    เลือกรายชื่อ (ลูกค้า / พนักงาน)
                  </label>
                  <select
                    value={posSelectedName}
                    onChange={(e) => setPosSelectedName(e.target.value)}
                    className="w-full bg-[#380b0b] border border-amber-500/45 rounded-xl px-3.5 py-2 text-xs font-bold text-amber-100 focus:outline-none cursor-pointer"
                  >
                    <option value="all">ทุกรายชื่อ ({posNameOptions.length})</option>
                    {posNameOptions.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[220px]">
                  <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
                    ค้นหาชื่อ / เลขบิล
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-amber-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={posSearchQuery}
                      onChange={(e) => setPosSearchQuery(e.target.value)}
                      placeholder="พิมพ์ชื่อลูกค้า, ชื่อพนักงาน หรือเลขบิล..."
                      className="w-full bg-[#380b0b] border border-amber-500/40 rounded-xl pl-9 pr-3.5 py-2 text-xs text-amber-100 placeholder:text-amber-200/50 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
                {(posSelectedName !== 'all' || posSearchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPosSelectedName('all');
                      setPosSearchQuery('');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-red-800 hover:bg-red-700 text-xs font-bold text-amber-100 cursor-pointer"
                  >
                    ล้างตัวกรองชื่อ
                  </button>
                )}
              </div>
            )}

            {/* Name Filter Row for Bill Stock */}
            {activeTab === 'bill_stock' && (
              <div className="pt-3 border-t border-amber-500/30 flex flex-wrap items-end gap-3">
                <div className="min-w-[210px]">
                  <label className="block text-[11px] font-bold text-amber-300 mb-1">
                    เลือกรายชื่อ (ผู้เบิกซื้อ / ผู้ยกเลิก)
                  </label>
                  <select
                    value={stockSelectedName}
                    onChange={(e) => setStockSelectedName(e.target.value)}
                    className="w-full bg-[#380b0b] border border-amber-500/45 rounded-xl px-3.5 py-2 text-xs font-bold text-amber-100 focus:outline-none cursor-pointer"
                  >
                    <option value="all">ทุกรายชื่อ ({stockNameOptions.length})</option>
                    {stockNameOptions.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[220px]">
                  <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
                    ค้นหารายชื่อ / ร้านค้า
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-amber-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={stockSearchQuery}
                      onChange={(e) => setStockSearchQuery(e.target.value)}
                      placeholder="พิมพ์ชื่อผู้เบิกซื้อ, ผู้ยกเลิก หรือชื่อร้าน..."
                      className="w-full bg-[#380b0b] border border-amber-500/40 rounded-xl pl-9 pr-3.5 py-2 text-xs text-amber-100 placeholder:text-amber-200/50 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
                <div className="flex items-center bg-[#380b0b] p-1 rounded-xl border border-amber-500/30 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setBillStockSubView('all')}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                      billStockSubView === 'all'
                        ? 'bg-amber-500 text-red-950'
                        : 'text-amber-100/80 hover:text-amber-200'
                    }`}
                  >
                    ทั้งหมด
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillStockSubView('pending')}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                      billStockSubView === 'pending'
                        ? 'bg-red-700 text-amber-100'
                        : 'text-amber-100/80 hover:text-amber-200'
                    }`}
                  >
                    รออนุมัติลบ ({pendingDeleteStockLogs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillStockSubView('deleted')}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                      billStockSubView === 'deleted'
                        ? 'bg-red-950 text-amber-200 border border-amber-500/40'
                        : 'text-amber-100/80 hover:text-amber-200'
                    }`}
                  >
                    ประวัติการลบ ({filteredStockDeleteLogs.length})
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ==================== TAB 1: OVERVIEW ==================== */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    รายได้รวมจากระบบ POS
                  </p>
                  <p className="text-3xl font-extrabold text-emerald-700 mt-2 tabular-nums">
                    +{totalRev.toLocaleString('th-TH')} ฿
                  </p>
                </div>
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    ต้นทุนวัตถุดิบรวมจากระบบ Stock
                  </p>
                  <p className="text-3xl font-extrabold text-red-700 mt-2 tabular-nums">
                    -{totalCost.toLocaleString('th-TH')} ฿
                  </p>
                </div>
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    กำไร / ขาดทุนสุทธิ
                  </p>
                  <p
                    className={`text-3xl font-extrabold mt-2 tabular-nums ${
                      netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {netProfit.toLocaleString('th-TH')} ฿
                  </p>
                </div>
              </div>

              <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold text-red-950">
                    ยอดขายของ POS และ Stock แต่ละร้าน
                  </h3>
                  <p className="text-xs text-stone-500">
                    สรุปรายได้จากการรับชำระเงินในระบบ POS และต้นทุนซื้อวัตถุดิบจากระบบ Stock แยกรายร้าน
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {storeStats.map((row) => (
                    <div
                      key={row.store.id}
                      className="rounded-2xl border border-amber-200/90 bg-amber-50/35 p-4 space-y-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <StoreLogo store={row.store} sizeClass="w-10 h-10" />
                        <div className="min-w-0">
                          <h4 className="font-extrabold text-sm text-red-950 truncate">
                            {row.store.name}
                          </h4>
                          <p className="text-[11px] text-stone-500 truncate">
                            {row.store.desc}
                          </p>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-amber-200/60 space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-stone-500">ยอดขาย POS:</span>
                          <span className="font-extrabold text-emerald-700 tabular-nums">
                            +{row.rev.toLocaleString('th-TH')} ฿
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500">ยอดซื้อ Stock:</span>
                          <span className="font-extrabold text-red-700 tabular-nums">
                            -{row.cost.toLocaleString('th-TH')} ฿
                          </span>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-amber-200/60">
                          <span className="font-bold text-stone-700">คงเหลือสุทธิ:</span>
                          <span
                            className={`font-extrabold tabular-nums ${
                              row.profit >= 0 ? 'text-red-950' : 'text-red-700'
                            }`}
                          >
                            {row.profit.toLocaleString('th-TH')} ฿
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                <h3 className="font-extrabold text-base text-red-950">
                  สรุปงบกำไรขาดทุนแยกตามแต่ละร้าน
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-amber-200 text-xs font-bold uppercase text-stone-500">
                        <th className="py-3 px-3">ร้านค้า</th>
                        <th className="py-3 px-3 text-right">จำนวนบิลขาย</th>
                        <th className="py-3 px-3 text-right">รายได้ (POS)</th>
                        <th className="py-3 px-3 text-right">จำนวนเบิกซื้อ</th>
                        <th className="py-3 px-3 text-right">ต้นทุน (Stock)</th>
                        <th className="py-3 px-3 text-right">กำไร / ขาดทุนสุทธิ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100 text-sm">
                      {storeStats.map((row) => (
                        <tr key={row.store.id} className="hover:bg-amber-50/50">
                          <td className="py-3.5 px-3 font-extrabold text-red-950">
                            <div className="flex items-center gap-2">
                              <StoreLogo store={row.store} sizeClass="w-7 h-7" />
                              <span>{row.store.name}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-right text-stone-600 font-semibold tabular-nums">
                            {row.paidOrdersCount} บิล
                          </td>
                          <td className="py-3.5 px-3 text-right font-extrabold text-emerald-700 tabular-nums">
                            +{row.rev.toLocaleString('th-TH')} ฿
                          </td>
                          <td className="py-3.5 px-3 text-right text-stone-600 font-semibold tabular-nums">
                            {row.stockPurchasesCount} ครั้ง
                          </td>
                          <td className="py-3.5 px-3 text-right font-extrabold text-red-700 tabular-nums">
                            -{row.cost.toLocaleString('th-TH')} ฿
                          </td>
                          <td
                            className={`py-3.5 px-3 text-right font-extrabold tabular-nums ${
                              row.profit >= 0 ? 'text-red-950' : 'text-red-700'
                            }`}
                          >
                            {row.profit.toLocaleString('th-TH')} ฿
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ==================== TAB 2: POS SALE ==================== */}
          {activeTab === 'pos_sale' && (
            <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-extrabold text-lg text-red-950">
                    ประวัติบิลที่รับชำระเงินแล้ว (POS)
                  </h3>
                  <p className="text-xs text-stone-500">
                    พบ {filteredPaidBills.length} บิล ตามช่วงวันที่ ร้านค้า และรายชื่อที่เลือก
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3.5 py-1.5 rounded-full bg-rose-50 text-rose-700 text-xs font-extrabold">
                    ส่วนลดรวม: -{totalPosDiscounts.toLocaleString('th-TH')} ฿
                  </span>
                  <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-extrabold">
                    ยอดขายรวม: {totalPosSales.toLocaleString('th-TH')} ฿
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-400">
                      <th className="py-2.5 px-2">เลขบิล / เวลา</th>
                      <th className="py-2.5 px-2">ร้านค้า</th>
                      <th className="py-2.5 px-2">ลูกค้า</th>
                      <th className="py-2.5 px-2">พนักงานรับบิล</th>
                      <th className="py-2.5 px-2">รายการ</th>
                      <th className="py-2.5 px-2 text-right">ส่วนลด</th>
                      <th className="py-2.5 px-2 text-right">ยอดชำระสุทธิ</th>
                      <th className="py-2.5 px-2 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredPaidBills.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-400">
                          ไม่พบประวัติบิล POS Sale ที่ตรงกับเงื่อนไขที่เลือก
                        </td>
                      </tr>
                    ) : (
                      filteredPaidBills.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-2 font-bold text-slate-900 whitespace-nowrap">
                            {b.billNo}{' '}
                            <span className="text-slate-400 font-normal">
                              ({b.createdTime || ''})
                            </span>
                          </td>
                          <td className="py-2.5 px-2 font-semibold text-slate-700">
                            {b.storeName}
                          </td>
                          <td className="py-2.5 px-2 font-bold text-slate-900">
                            {b.customerName}
                          </td>
                          <td className="py-2.5 px-2 text-slate-600 font-semibold">
                            {b.staffName || '—'}
                          </td>
                          <td className="py-2.5 px-2 text-slate-600 max-w-xs">
                            {(b.items || []).map((i) => `${i.name} ×${i.qty}`).join(', ')}
                          </td>
                          <td className="py-2.5 px-2 text-right text-rose-600 font-bold whitespace-nowrap">
                            -{Number(b.discountAmount || 0).toLocaleString('th-TH')} ฿
                          </td>
                          <td className="py-2.5 px-2 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                            {Number(b.grandTotal || 0).toLocaleString('th-TH')} ฿
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onEditShopOrder(b.id)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
                              >
                                แก้ไขบิล
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBill(b)}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 font-bold text-rose-600 inline-flex items-center gap-1 cursor-pointer"
                                title="ลบบิล"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>ลบบิล</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: BILL STOCK ==================== */}
          {activeTab === 'bill_stock' && (
            <div className="space-y-6">
              {/* Alert Queue: Pending Delete Approvals */}
              {(pendingDeleteStockLogs.length > 0 || billStockSubView === 'pending') && (
                <div className="rounded-3xl bg-rose-50 border-2 border-rose-300 p-5 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                        <BellRing className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-base text-rose-950">
                          แจ้งเตือนคำขออนุมัติลบบิล Stock ({pendingDeleteStockLogs.length} รายการ)
                        </h3>
                        <p className="text-xs text-rose-800">
                          เมื่ออนุมัติลบบิล ระบบจะลบบิล Stock และบันทึกประวัติผู้ยกเลิกไว้ด้านล่างอัตโนมัติ
                        </p>
                      </div>
                    </div>
                  </div>

                  {pendingDeleteStockLogs.length === 0 ? (
                    <div className="rounded-2xl bg-white/80 border border-rose-200 py-6 text-center text-xs text-rose-700 font-semibold">
                      ไม่มีคำขออนุมัติลบ Bill Stock ที่ค้างอยู่
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {pendingDeleteStockLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-2xl bg-white border border-rose-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-extrabold text-[11px]">
                                รออนุมัติลบ
                              </span>
                              <span className="font-extrabold text-slate-900 text-sm">
                                {log.storeName}
                              </span>
                              <span className="text-slate-500">{log.dateTime}</span>
                            </div>
                            <div className="text-slate-700">
                              ผู้เบิกซื้อ: <strong>{log.requester}</strong> · จำนวน{' '}
                              <strong>{log.totalPieces} ชิ้น</strong> · ยอดสุทธิ{' '}
                              <strong className="text-rose-700">
                                {Number(log.grandTotal || 0).toLocaleString('th-TH')} ฿
                              </strong>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onViewStockReceipt(log.id)}
                              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>ดูใบเสร็จ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onCancelPendingStockLog(log.id)}
                              className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
                            >
                              ยกเลิกคำขอลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteStockLog(log)}
                              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>อนุมัติลบบิล</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Purchase History Table */}
              {billStockSubView !== 'deleted' && (
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-extrabold text-lg text-red-950">
                        ประวัติการซื้อของ Stock
                      </h3>
                      <p className="text-xs text-slate-500">
                        พบ {filteredStockLogs.length} รายการ ตามช่วงวันที่ ร้านค้า และรายชื่อที่เลือก
                      </p>
                    </div>
                    <span className="px-3.5 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold">
                      ยอดซื้อ Stock รวม: {totalStockSpend.toLocaleString('th-TH')} ฿
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-400">
                          <th className="py-2.5 px-2">วันเวลา</th>
                          <th className="py-2.5 px-2">ร้านค้า</th>
                          <th className="py-2.5 px-2">ผู้เบิกซื้อ</th>
                          <th className="py-2.5 px-2">รายการวัตถุดิบ</th>
                          <th className="py-2.5 px-2 text-right">จำนวน</th>
                          <th className="py-2.5 px-2 text-right">ยอดสุทธิ</th>
                          <th className="py-2.5 px-2 text-center">สถานะ</th>
                          <th className="py-2.5 px-2 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredStockLogs.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-10 text-center text-slate-400">
                              ไม่พบประวัติการซื้อของ Stock ในช่วงที่เลือก
                            </td>
                          </tr>
                        ) : (
                          filteredStockLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap">
                                {log.dateTime}
                              </td>
                              <td className="py-2.5 px-2 font-bold text-slate-900">
                                {log.storeName}
                              </td>
                              <td className="py-2.5 px-2 font-bold text-slate-800">
                                {log.requester}
                              </td>
                              <td className="py-2.5 px-2 text-slate-600 max-w-xs">
                                {(log.items || [])
                                  .map((it) => `${it.name} ×${it.qty}`)
                                  .join(', ')}
                              </td>
                              <td className="py-2.5 px-2 text-right font-bold whitespace-nowrap">
                                {log.totalPieces} ชิ้น
                              </td>
                              <td className="py-2.5 px-2 text-right font-extrabold text-amber-700 whitespace-nowrap">
                                <div>
                                  {Number(log.grandTotal || 0).toLocaleString('th-TH')} ฿
                                </div>
                                {(() => {
                                  const itemsSub = (log.items || []).reduce(
                                    (sum, it) => sum + Number(it.lineTotal || 0),
                                    0
                                  );
                                  const taxDiff = log.vatExempt
                                    ? 0
                                    : Math.max(0, Number(log.grandTotal || 0) - itemsSub);
                                  if (log.vatExempt) {
                                    return (
                                      <span className="block text-[10px] font-bold text-emerald-600">
                                        ยกเว้นภาษี 5%
                                      </span>
                                    );
                                  }
                                  if (taxDiff > 0) {
                                    return (
                                      <span className="block text-[10px] font-bold text-slate-500">
                                        ภาษี 5% (+{taxDiff.toLocaleString('th-TH')} ฿)
                                      </span>
                                    );
                                  }
                                  return null;
                                })()}
                              </td>
                              <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                {log.pendingDelete ? (
                                  <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-bold text-[11px]">
                                    รออนุมัติลบ
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[11px]">
                                    บันทึกแล้ว
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => onViewStockReceipt(log.id)}
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>ใบเสร็จ</span>
                                  </button>
                                  {log.pendingDelete ? (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteStockLog(log)}
                                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 font-extrabold text-white inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>อนุมัติลบ</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onRequestDeleteStockLog(log.id)}
                                      className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 font-bold text-rose-600 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                      <span>แจ้งขอลบบิล</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Cancelled / Deleted Bill Stock Audit Log */}
              <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base text-red-950">
                        บันทึกการยกเลิก / ลบ Bill Stock ({filteredStockDeleteLogs.length} รายการ)
                      </h3>
                      <p className="text-xs text-stone-500">
                        ประวัติการอนุมัติลบบิล Stock พร้อมชื่อผู้ดำเนินการลบ
                      </p>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-400">
                        <th className="py-2.5 px-2">วันเวลาที่ลบ</th>
                        <th className="py-2.5 px-2">ร้านค้า</th>
                        <th className="py-2.5 px-2">ผู้เบิกซื้อเดิม (วันเวลาบิล)</th>
                        <th className="py-2.5 px-2 text-right">จำนวน / ยอดบิล</th>
                        <th className="py-2.5 px-2">บันทึกการลบ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredStockDeleteLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-400">
                            ยังไม่มีประวัติการลบ Bill Stock
                          </td>
                        </tr>
                      ) : (
                        filteredStockDeleteLogs.map((d) => (
                          <tr key={d.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-2 text-slate-600 font-semibold whitespace-nowrap">
                              {d.cancelledAt}
                            </td>
                            <td className="py-2.5 px-2 font-bold text-slate-900">
                              {d.storeName}
                            </td>
                            <td className="py-2.5 px-2 text-slate-700">
                              <strong>{d.requester}</strong>{' '}
                              <span className="text-slate-400">({d.dateTime})</span>
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold text-slate-800 whitespace-nowrap">
                              {d.totalPieces} ชิ้น ·{' '}
                              {Number(d.grandTotal || 0).toLocaleString('th-TH')} ฿
                            </td>
                            <td className="py-2.5 px-2">
                              <span className="inline-flex items-center px-3 py-1 rounded-full bg-rose-100 text-rose-800 font-extrabold text-[11px]">
                                {d.note}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirm Delete POS Sale Bill Modal */}
      {confirmDeleteBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-red-400 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-700 border border-red-200 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-red-950">
                    ยืนยันการลบบิลจากงบกำไรขาดทุน
                  </h3>
                  <p className="text-xs text-stone-500">
                    การลบจะหักยอดขายของบิลนี้ออกจากสรุปรายได้ทันที
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteBill(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-red-50/60 border border-red-200 p-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">เลขบิล:</span>
                <span className="font-extrabold text-red-950">
                  {confirmDeleteBill.billNo}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">ร้านค้า:</span>
                <span className="font-bold text-stone-800">
                  {confirmDeleteBill.storeName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">ลูกค้า:</span>
                <span className="font-bold text-stone-800">
                  {confirmDeleteBill.customerName}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-red-200">
                <span className="font-bold text-stone-600">ยอดชำระสุทธิ:</span>
                <span className="font-extrabold text-red-700 text-sm tabular-nums">
                  {Number(confirmDeleteBill.grandTotal || 0).toLocaleString('th-TH')} ฿
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteBill(null)}
                className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = confirmDeleteBill.id;
                  setConfirmDeleteBill(null);
                  onDeleteShopOrder(targetId);
                }}
                className="px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-amber-100 border border-amber-400/50 text-xs font-extrabold cursor-pointer"
              >
                ยืนยันลบบิล
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Approve Delete Bill Stock Modal */}
      {confirmDeleteStockLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-red-400 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-700 border border-red-200 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-red-950">
                    อนุมัติลบ Bill Stock ถาวร
                  </h3>
                  <p className="text-xs text-stone-500">
                    ระบบจะลบบิลนี้ออกและบันทึกประวัติ &quot;ยกเลิก โดย ...&quot; ไว้ในระบบ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteStockLog(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-red-50/60 border border-red-200 p-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">ร้านค้า:</span>
                <span className="font-extrabold text-red-950">
                  {confirmDeleteStockLog.storeName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">ผู้เบิกซื้อ:</span>
                <span className="font-bold text-stone-800">
                  {confirmDeleteStockLog.requester} ({confirmDeleteStockLog.dateTime})
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-red-200">
                <span className="font-bold text-stone-600">ยอดรวมสุทธิ:</span>
                <span className="font-extrabold text-red-700 text-sm tabular-nums">
                  {Number(confirmDeleteStockLog.grandTotal || 0).toLocaleString('th-TH')} ฿ ({confirmDeleteStockLog.totalPieces} ชิ้น)
                </span>
              </div>
            </div>

            {!isFullAdmin && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold">
                ⚠️ เฉพาะตำแหน่ง Admin เท่านั้นที่สามารถกดอนุมัติลบบิลถาวรได้
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteStockLog(null)}
                className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ปิด
              </button>
              <button
                type="button"
                disabled={!isFullAdmin}
                onClick={() => {
                  const targetId = confirmDeleteStockLog.id;
                  setConfirmDeleteStockLog(null);
                  onApproveDeleteStockLog(targetId);
                }}
                className="px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed text-amber-100 border border-amber-400/50 text-xs font-extrabold cursor-pointer"
              >
                อนุมัติลบบิล & บันทึกประวัติ
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
