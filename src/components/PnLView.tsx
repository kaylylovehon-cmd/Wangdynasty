import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calculator,
  CalendarRange,
  CheckCircle2,
  Crown,
  Eye,
  Image as ImageIcon,
  LayoutDashboard,
  Package,
  PieChart,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings2,
  ShoppingBag,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  BAG_UNIT_PRICE,
  STOCK_STORES,
  buildEqualSplitPercents,
  getDefaultWeeklyShareRuleConfigs,
  splitShopOrderRevenue,
} from '../data/catalogs';
import type {
  BagLog,
  PnLDatePreset,
  ShopOrder,
  StaffUser,
  StockDeleteLog,
  StockLog,
  WeeklyPosSaleSubmission,
  WeeklyProfitShare,
  WeeklyProfitShareRecipientBreakdown,
  WeeklyProfitShareRecipientTotal,
  WeeklyProfitShareRuleConfig,
  WeeklyProfitShareStoreEntry,
} from '../types';
import {
  formatThaiDateFromDateKey,
  getPreviousSunSatWeekBounds,
  getSunSatWeekBounds,
  parseFlexibleDateStr,
  toLocalDateStr as payrollToLocalDateStr,
} from '../utils/payroll';
import { StoreLogo } from './StoreLogo';

type PnLSidebarTab =
  | 'overview'
  | 'pos_sale'
  | 'bill_stock'
  | 'event_cost'
  | 'weekly_share';

interface WeeklyShareDraft {
  startDate: string;
  endDate: string;
  rangeLabel: string;
  stores: WeeklyProfitShareStoreEntry[];
  recipientTotals: WeeklyProfitShareRecipientTotal[];
  totalPosRevenue: number;
  totalStockCost: number;
  totalBagCost: number;
  totalNetProfit: number;
}

interface PnLViewProps {
  allowedStores: string[] | 'all' | null;
  shopOrders: ShopOrder[];
  stockLogs: StockLog[];
  stockDeleteLogs: StockDeleteLog[];
  bagLogs: BagLog[];
  weeklyProfitShares: WeeklyProfitShare[];
  weeklyPosSaleSubmissions: WeeklyPosSaleSubmission[];
  weeklyShareRules: WeeklyProfitShareRuleConfig[];
  users: StaffUser[];
  isFullAdmin: boolean;
  pnlDatePreset: PnLDatePreset;
  onSetDatePreset: (preset: PnLDatePreset) => void;
  onEditShopOrder: (orderId: number) => void;
  onDeleteShopOrder: (orderId: number) => void;
  onApproveDeleteStockLog: (logId: number) => void;
  onCancelPendingStockLog: (logId: number) => void;
  onRequestDeleteStockLog: (logId: number) => void;
  onViewStockReceipt: (logId: number) => void;
  onAddBagLog: (
    storeId: string,
    bagCount: number,
    dateKey: string,
    note: string
  ) => void;
  onDeleteBagLog: (logId: number) => void;
  onConfirmWeeklyProfitShare: (
    draft: Omit<WeeklyProfitShare, 'id' | 'confirmedBy' | 'confirmedAt'>
  ) => Promise<boolean>;
  onDeleteWeeklyProfitShare: (shareId: number) => void;
  onSaveWeeklyShareRules: (rules: WeeklyProfitShareRuleConfig[]) => void;
  onSubmitWeeklyPosSale: (payload: {
    orders: ShopOrder[];
    weekLabel: string;
    startDate: string;
    endDate: string;
    storeId: string;
    storeName: string;
    note?: string;
    targetSubmissionId?: number | null;
  }) => Promise<boolean>;
  onDeleteWeeklyPosSale: (submissionId: number) => Promise<void> | void;
  onPreviewWeeklyPosSaleImage: (submission: WeeklyPosSaleSubmission) => void;
}

function getDateRangeForPnLPreset(preset: PnLDatePreset): {
  startDate: string;
  endDate: string;
} {
  const now = new Date();
  if (preset === 'today') {
    const today = payrollToLocalDateStr(now);
    return { startDate: today, endDate: today };
  }
  if (preset === '7d') {
    const past = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    return {
      startDate: payrollToLocalDateStr(past),
      endDate: payrollToLocalDateStr(now),
    };
  }
  if (preset === 'month') {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return {
      startDate: payrollToLocalDateStr(firstDay),
      endDate: payrollToLocalDateStr(now),
    };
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
  const dStr = payrollToLocalDateStr(parsed);
  if (startDateStr && dStr < startDateStr) return false;
  if (endDateStr && dStr > endDateStr) return false;
  return true;
}

function isDateKeyInRange(
  dateKey: string | undefined,
  startDateStr: string,
  endDateStr: string
): boolean {
  if (!startDateStr && !endDateStr) return true;
  const parsedKey = parseFlexibleDateStr(dateKey);
  if (!parsedKey) return true;
  if (startDateStr && parsedKey < startDateStr) return false;
  if (endDateStr && parsedKey > endDateStr) return false;
  return true;
}

function formatMoney(val: number): string {
  return Number(val || 0).toLocaleString('th-TH', {
    maximumFractionDigits: 2,
  });
}

export const PnLView: React.FC<PnLViewProps> = ({
  allowedStores,
  shopOrders,
  stockLogs,
  stockDeleteLogs,
  bagLogs,
  weeklyProfitShares,
  weeklyPosSaleSubmissions,
  weeklyShareRules,
  users,
  isFullAdmin,
  pnlDatePreset,
  onSetDatePreset,
  onEditShopOrder,
  onDeleteShopOrder,
  onApproveDeleteStockLog,
  onCancelPendingStockLog,
  onRequestDeleteStockLog,
  onViewStockReceipt,
  onAddBagLog,
  onDeleteBagLog,
  onConfirmWeeklyProfitShare,
  onDeleteWeeklyProfitShare,
  onSaveWeeklyShareRules,
  onSubmitWeeklyPosSale,
  onDeleteWeeklyPosSale,
  onPreviewWeeklyPosSaleImage,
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

  // Guard: strictly disallow non-full-admins from weekly_share tab
  useEffect(() => {
    if (!isFullAdmin && activeTab === 'weekly_share') {
      setActiveTab('overview');
    }
  }, [isFullAdmin, activeTab]);

  const [storeFilter, setStoreFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'revenue' | 'cost'>('all');

  // POS Sale specific filters
  const [posSelectedName, setPosSelectedName] = useState('all');
  const [posSearchQuery, setPosSearchQuery] = useState('');

  // Bill Stock specific filters
  const [stockSelectedName, setStockSelectedName] = useState('all');
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [billStockSubView, setBillStockSubView] = useState<
    'all' | 'pending' | 'deleted'
  >('all');

  const permittedStores = useMemo(() => {
    if (allowedStores === 'all') return STOCK_STORES;
    if (Array.isArray(allowedStores) && allowedStores.length > 0) {
      return STOCK_STORES.filter((s) => allowedStores.includes(s.id));
    }
    return [];
  }, [allowedStores]);

  const permittedStoreIds = useMemo(
    () => new Set(permittedStores.map((s) => s.id)),
    [permittedStores]
  );

  const canSelectMultipleStores = permittedStores.length > 1;

  // Standalone Bag Expense Form
  const defaultBagStoreId = permittedStores[0]?.id || STOCK_STORES[0].id;
  const [bagStoreId, setBagStoreId] = useState(defaultBagStoreId);
  const [bagInputCount, setBagInputCount] = useState(1);
  const [bagInputDate, setBagInputDate] = useState(() =>
    payrollToLocalDateStr(new Date())
  );
  const [bagInputNote, setBagInputNote] = useState('');

  useEffect(() => {
    if (permittedStores.length > 0 && !permittedStoreIds.has(bagStoreId)) {
      setBagStoreId(permittedStores[0].id);
    }
    if (storeFilter !== 'all' && !permittedStoreIds.has(storeFilter)) {
      setStoreFilter('all');
    }
  }, [permittedStores, permittedStoreIds, bagStoreId, storeFilter]);

  // Weekly Profit-Sharing Draft Preview & Rule Editor (Admin only)
  const [shareDraft, setShareDraft] = useState<WeeklyShareDraft | null>(null);
  const [confirmDeleteShare, setConfirmDeleteShare] =
    useState<WeeklyProfitShare | null>(null);
  const [showRuleEditor, setShowRuleEditor] = useState(false);
  const [draftShareRules, setDraftShareRules] = useState<
    WeeklyProfitShareRuleConfig[]
  >(() => getDefaultWeeklyShareRuleConfigs());
  const [selectedAddUserByStore, setSelectedAddUserByStore] = useState<
    Record<string, string>
  >({});
  const [addStoreSelection, setAddStoreSelection] = useState('');
  const [quickAddPosStoreId, setQuickAddPosStoreId] = useState('');
  const [ruleEditorError, setRuleEditorError] = useState('');
  const [isSavingWeeklyShare, setIsSavingWeeklyShare] = useState(false);
  const weeklyHistoryRef = useRef<HTMLDivElement | null>(null);

  // Clear stale draft whenever date filters change
  useEffect(() => {
    setShareDraft(null);
  }, [startDate, endDate]);

  const effectiveShareRules = useMemo<WeeklyProfitShareRuleConfig[]>(() => {
    if (Array.isArray(weeklyShareRules) && weeklyShareRules.length > 0) {
      return weeklyShareRules.map((r) => ({
        storeId: r.storeId,
        storeName:
          r.storeName ||
          STOCK_STORES.find((s) => s.id === r.storeId)?.name ||
          r.storeId,
        isEqualSplit: r.isEqualSplit !== false,
        recipients: Array.isArray(r.recipients) ? r.recipients : [],
      }));
    }
    return getDefaultWeeklyShareRuleConfigs();
  }, [weeklyShareRules]);

  const allPosStores = useMemo(() => {
    const map = new Map<string, (typeof STOCK_STORES)[number]>();
    STOCK_STORES.forEach((s) => map.set(s.id, s));
    [...(shopOrders || []), ...(stockLogs || []), ...(bagLogs || [])].forEach(
      (rec) => {
        if (rec.storeId && !map.has(rec.storeId)) {
          map.set(rec.storeId, {
            id: rec.storeId,
            name: rec.storeName || rec.storeId,
            icon: '🏪',
            logo: '',
            desc: 'ร้านค้าในระบบ POS',
            vatExempt: false,
          });
        }
      }
    );
    return Array.from(map.values());
  }, [shopOrders, stockLogs, bagLogs]);

  const sortedSystemUsers = useMemo(
    () =>
      [...(users || [])].sort((a, b) =>
        String(a.name || '').localeCompare(String(b.name || ''), 'en')
      ),
    [users]
  );

  // Modals
  const [confirmDeleteBill, setConfirmDeleteBill] = useState<ShopOrder | null>(
    null
  );
  const [confirmDeleteStockLog, setConfirmDeleteStockLog] =
    useState<StockLog | null>(null);

  // Weekly POS Sale Submission State
  const [selectedPosBillIds, setSelectedPosBillIds] = useState<number[]>([]);
  const [showWeeklyPosSubmitModal, setShowWeeklyPosSubmitModal] =
    useState(false);
  const [weeklyPosTargetSubmissionId, setWeeklyPosTargetSubmissionId] =
    useState<number | null>(null);
  const [weeklyPosWeekLabel, setWeeklyPosWeekLabel] = useState('');
  const [weeklyPosNote, setWeeklyPosNote] = useState('');
  const [weeklyPosModalSearch, setWeeklyPosModalSearch] = useState('');
  const [weeklyPosModalScope, setWeeklyPosModalScope] = useState<
    'filtered' | 'unsubmitted' | 'selected' | 'all_permitted'
  >('unsubmitted');
  const [isSubmittingWeeklyPos, setIsSubmittingWeeklyPos] = useState(false);
  const [confirmDeletePosSubmission, setConfirmDeletePosSubmission] =
    useState<WeeklyPosSaleSubmission | null>(null);

  const effectiveStoreFilter = canSelectMultipleStores
    ? storeFilter === 'all' || permittedStoreIds.has(storeFilter)
      ? storeFilter
      : 'all'
    : permittedStores[0]?.id || 'all';
  const targetStores = useMemo(
    () =>
      effectiveStoreFilter === 'all'
        ? permittedStores
        : permittedStores.filter((s) => s.id === effectiveStoreFilter),
    [effectiveStoreFilter, permittedStores]
  );
  const targetStoreIds = useMemo(
    () => new Set(targetStores.map((s) => s.id)),
    [targetStores]
  );

  const allPermittedPaidBills = useMemo(
    () =>
      (shopOrders || [])
        .filter((o) => o.status === 'paid' && permittedStoreIds.has(o.storeId))
        .sort((a, b) => Number(b.id) - Number(a.id)),
    [shopOrders, permittedStoreIds]
  );

  const allPermittedPaidBillById = useMemo(() => {
    const map = new Map<number, ShopOrder>();
    allPermittedPaidBills.forEach((o) => {
      map.set(Number(o.id), o);
    });
    return map;
  }, [allPermittedPaidBills]);

  const submittedOrderSubmissionMap = useMemo(() => {
    const map = new Map<number, WeeklyPosSaleSubmission[]>();
    (weeklyPosSaleSubmissions || []).forEach((sub) => {
      (sub.orderIds || []).forEach((oid) => {
        const numId = Number(oid);
        const list = map.get(numId) || [];
        list.push(sub);
        map.set(numId, list);
      });
    });
    return map;
  }, [weeklyPosSaleSubmissions]);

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

  if (!allowedStores || permittedStores.length === 0) return null;

  const handlePresetClick = (preset: PnLDatePreset) => {
    setIsManualDateRange(false);
    onSetDatePreset(preset);
    const next = getDateRangeForPnLPreset(preset);
    setStartDate(next.startDate);
    setEndDate(next.endDate);
  };

  const handleSelectWeekBounds = (which: 'current' | 'previous') => {
    const wb =
      which === 'current'
        ? getSunSatWeekBounds(new Date())
        : getPreviousSunSatWeekBounds(new Date());
    setIsManualDateRange(true);
    setStartDate(wb.startKey);
    setEndDate(wb.endKey);
  };

  let totalRev = 0;
  let totalStockCost = 0;
  let totalEventCost = 0;
  let totalEventCount = 0;
  let totalBagCost = 0;
  let totalBagCount = 0;
  let totalMemberNewRev = 0;
  let totalMemberNewCount = 0;
  let totalMemberRenewRev = 0;
  let totalMemberRenewCount = 0;
  let totalMemberRev = 0;
  let totalUnsubmittedOrdersCount = 0;
  let totalUnsubmittedPosStoreRev = 0;
  let totalUnsubmittedMemberRev = 0;
  let totalUnsubmittedGrandTotal = 0;
  const unsubmittedOrdersList: ShopOrder[] = [];

  const storeStats = targetStores.map((st) => {
    const scopedStorePaidOrders = (shopOrders || []).filter(
      (o) =>
        o.storeId === st.id &&
        o.status === 'paid' &&
        isIsoInDateRange(o.paidAt || o.createdAt, startDate, endDate)
    );
    const paidOrders = scopedStorePaidOrders.filter((o) =>
      submittedOrderSubmissionMap.has(Number(o.id))
    );
    const unsubmittedOrders = scopedStorePaidOrders.filter(
      (o) => !submittedOrderSubmissionMap.has(Number(o.id))
    );
    unsubmittedOrdersList.push(...unsubmittedOrders);

    const stockPurchases = (stockLogs || []).filter(
      (l) =>
        l.storeId === st.id &&
        !l.isEventPurchase &&
        isIsoInDateRange(l.createdAt, startDate, endDate)
    );
    const eventStockPurchases = (stockLogs || []).filter(
      (l) =>
        l.storeId === st.id &&
        Boolean(l.isEventPurchase) &&
        isIsoInDateRange(l.createdAt, startDate, endDate)
    );
    const storeBagEntries = (bagLogs || []).filter(
      (b) => b.storeId === st.id && isDateKeyInRange(b.dateKey, startDate, endDate)
    );

    const posBagCount = paidOrders.reduce(
      (s, o) => s + Number(o.bagCount || 0),
      0
    );
    const posBagCost = paidOrders.reduce(
      (s, o) =>
        s +
        Number(
          o.bagCost !== undefined
            ? o.bagCost
            : Number(o.bagCount || 0) * BAG_UNIT_PRICE
        ),
      0
    );
    const manualBagCount = storeBagEntries.reduce(
      (s, b) => s + Number(b.bagCount || 0),
      0
    );
    const manualBagCost = storeBagEntries.reduce(
      (s, b) => s + Number(b.totalCost || 0),
      0
    );

    const orderSplitTotals = paidOrders.reduce(
      (acc, o) => {
        const sp = splitShopOrderRevenue(o);
        acc.posStoreRevenue += sp.posStoreRevenue;
        acc.memberNewRevenue += sp.memberNewRevenue;
        acc.memberRenewRevenue += sp.memberRenewRevenue;
        acc.memberTotalRevenue += sp.memberTotalRevenue;
        acc.memberNewCount += sp.memberNewCount;
        acc.memberRenewCount += sp.memberRenewCount;
        return acc;
      },
      {
        posStoreRevenue: 0,
        memberNewRevenue: 0,
        memberRenewRevenue: 0,
        memberTotalRevenue: 0,
        memberNewCount: 0,
        memberRenewCount: 0,
      }
    );

    const unsubmittedTotals = unsubmittedOrders.reduce(
      (acc, o) => {
        const sp = splitShopOrderRevenue(o);
        acc.posStoreRevenue += sp.posStoreRevenue;
        acc.memberTotalRevenue += sp.memberTotalRevenue;
        acc.grandTotal += Number(o.grandTotal || 0);
        return acc;
      },
      {
        posStoreRevenue: 0,
        memberTotalRevenue: 0,
        grandTotal: 0,
      }
    );

    const rev = typeFilter === 'cost' ? 0 : orderSplitTotals.posStoreRevenue;
    const memberNewRev =
      typeFilter === 'cost' ? 0 : orderSplitTotals.memberNewRevenue;
    const memberNewCount =
      typeFilter === 'cost' ? 0 : orderSplitTotals.memberNewCount;
    const memberRenewRev =
      typeFilter === 'cost' ? 0 : orderSplitTotals.memberRenewRevenue;
    const memberRenewCount =
      typeFilter === 'cost' ? 0 : orderSplitTotals.memberRenewCount;
    const memberTotalRev =
      typeFilter === 'cost' ? 0 : orderSplitTotals.memberTotalRevenue;

    const stockCost =
      typeFilter === 'revenue'
        ? 0
        : stockPurchases.reduce((s, l) => s + Number(l.grandTotal || 0), 0);
    const eventCost =
      typeFilter === 'revenue'
        ? 0
        : eventStockPurchases.reduce((s, l) => s + Number(l.grandTotal || 0), 0);
    const bagCount = typeFilter === 'revenue' ? 0 : posBagCount + manualBagCount;
    const bagCost = typeFilter === 'revenue' ? 0 : posBagCost + manualBagCost;
    const combinedCost = stockCost + bagCost;
    const profit = rev - combinedCost;

    totalRev += rev;
    totalStockCost += stockCost;
    totalEventCost += eventCost;
    totalEventCount += eventStockPurchases.length;
    totalBagCost += bagCost;
    totalBagCount += bagCount;
    totalMemberNewRev += memberNewRev;
    totalMemberNewCount += memberNewCount;
    totalMemberRenewRev += memberRenewRev;
    totalMemberRenewCount += memberRenewCount;
    totalMemberRev += memberTotalRev;

    totalUnsubmittedOrdersCount += unsubmittedOrders.length;
    totalUnsubmittedPosStoreRev += unsubmittedTotals.posStoreRevenue;
    totalUnsubmittedMemberRev += unsubmittedTotals.memberTotalRevenue;
    totalUnsubmittedGrandTotal += unsubmittedTotals.grandTotal;

    return {
      store: st,
      paidOrdersCount: paidOrders.length,
      unsubmittedCount: unsubmittedOrders.length,
      unsubmittedPosStoreRev: unsubmittedTotals.posStoreRevenue,
      unsubmittedMemberRev: unsubmittedTotals.memberTotalRevenue,
      unsubmittedGrandTotal: unsubmittedTotals.grandTotal,
      stockPurchasesCount: stockPurchases.length,
      eventPurchasesCount: eventStockPurchases.length,
      eventCost,
      bagCount,
      bagCost,
      rev,
      memberNewRev,
      memberNewCount,
      memberRenewRev,
      memberRenewCount,
      memberTotalRev,
      stockCost,
      cost: combinedCost,
      profit,
    };
  });

  unsubmittedOrdersList.sort((a, b) => Number(b.id) - Number(a.id));

  const totalCost = totalStockCost + totalBagCost;
  const netProfit = totalRev - totalCost;

  // Filtered Bag Logs for table
  const filteredBagLogs = (bagLogs || []).filter(
    (b) =>
      targetStoreIds.has(b.storeId) &&
      isDateKeyInRange(b.dateKey, startDate, endDate)
  );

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
  const totalPosStoreOnlySales = filteredPaidBills.reduce(
    (s, o) => s + splitShopOrderRevenue(o).posStoreRevenue,
    0
  );
  const totalPosMemberSales = filteredPaidBills.reduce(
    (s, o) => s + splitShopOrderRevenue(o).memberTotalRevenue,
    0
  );
  const totalPosDiscounts = filteredPaidBills.reduce(
    (s, o) => s + Number(o.discountAmount || 0),
    0
  );
  const totalPosBagCost = filteredPaidBills.reduce(
    (s, o) =>
      s +
      Number(
        o.bagCost !== undefined
          ? o.bagCost
          : Number(o.bagCount || 0) * BAG_UNIT_PRICE
      ),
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

  const totalRegularStockSpend = filteredStockLogs
    .filter((l) => !l.isEventPurchase)
    .reduce((s, l) => s + Number(l.grandTotal || 0), 0);
  const totalEventStockInBillView = filteredStockLogs
    .filter((l) => Boolean(l.isEventPurchase))
    .reduce((s, l) => s + Number(l.grandTotal || 0), 0);

  // Scoped & Filtered Event Stock Bills (for ต้นทุน Event tab)
  const scopedEventStockLogs = (stockLogs || []).filter(
    (l) =>
      Boolean(l.isEventPurchase) &&
      targetStoreIds.has(l.storeId) &&
      isIsoInDateRange(l.createdAt, startDate, endDate)
  );

  const filteredEventStockLogs = scopedEventStockLogs.filter((l) => {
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

  const totalEventCostTab = filteredEventStockLogs.reduce(
    (s, l) => s + Number(l.grandTotal || 0),
    0
  );
  const totalEventPiecesTab = filteredEventStockLogs.reduce(
    (s, l) => s + Number(l.totalPieces || 0),
    0
  );
  const eventStoreBreakdown = targetStores
    .map((st) => {
      const logs = filteredEventStockLogs.filter((l) => l.storeId === st.id);
      return {
        store: st,
        count: logs.length,
        pieces: logs.reduce((s, l) => s + Number(l.totalPieces || 0), 0),
        cost: logs.reduce((s, l) => s + Number(l.grandTotal || 0), 0),
      };
    })
    .filter((row) => row.count > 0);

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

  // Weekly Share Rule Editor Helpers
  const openRuleEditor = () => {
    setDraftShareRules(structuredClone(effectiveShareRules));
    setSelectedAddUserByStore({});
    setAddStoreSelection('');
    setRuleEditorError('');
    setShowRuleEditor(true);
  };

  const handleToggleStoreSplitMode = (
    storeId: string,
    isEqualSplit: boolean
  ) => {
    setRuleEditorError('');
    setDraftShareRules((prev) =>
      prev.map((rule) => {
        if (rule.storeId !== storeId) return rule;
        if (isEqualSplit) {
          const percents = buildEqualSplitPercents(rule.recipients.length);
          return {
            ...rule,
            isEqualSplit: true,
            recipients: rule.recipients.map((rec, idx) => ({
              ...rec,
              percent: percents[idx] ?? 0,
            })),
          };
        }
        return {
          ...rule,
          isEqualSplit: false,
        };
      })
    );
  };

  const handleEqualizeStorePercents = (storeId: string) => {
    setRuleEditorError('');
    setDraftShareRules((prev) =>
      prev.map((rule) => {
        if (rule.storeId !== storeId) return rule;
        const percents = buildEqualSplitPercents(rule.recipients.length);
        return {
          ...rule,
          recipients: rule.recipients.map((rec, idx) => ({
            ...rec,
            percent: percents[idx] ?? 0,
          })),
        };
      })
    );
  };

  const handleUpdateRecipientPercent = (
    storeId: string,
    recipientName: string,
    nextVal: number
  ) => {
    setRuleEditorError('');
    const safePct = Math.max(
      0,
      Math.min(100, Math.round((Number(nextVal) || 0) * 100) / 100)
    );
    setDraftShareRules((prev) =>
      prev.map((rule) => {
        if (rule.storeId !== storeId) return rule;
        return {
          ...rule,
          isEqualSplit: false,
          recipients: rule.recipients.map((rec) =>
            rec.name === recipientName ? { ...rec, percent: safePct } : rec
          ),
        };
      })
    );
  };

  const handleAddRecipientToStore = (storeId: string, pickedName?: string) => {
    const targetName = String(
      pickedName ?? selectedAddUserByStore[storeId] ?? ''
    ).trim();
    if (!targetName) return;
    setRuleEditorError('');
    setDraftShareRules((prev) =>
      prev.map((rule) => {
        if (rule.storeId !== storeId) return rule;
        if (
          rule.recipients.some(
            (r) => r.name.toLowerCase() === targetName.toLowerCase()
          )
        ) {
          return rule;
        }
        const currentSum = rule.recipients.reduce(
          (s, r) => s + Number(r.percent || 0),
          0
        );
        const remainingPct = Math.max(
          0,
          Math.round((100 - currentSum) * 100) / 100
        );
        const nextRecipients = [
          ...rule.recipients,
          { name: targetName, percent: remainingPct },
        ];
        if (rule.isEqualSplit) {
          const percents = buildEqualSplitPercents(nextRecipients.length);
          return {
            ...rule,
            recipients: nextRecipients.map((r, idx) => ({
              ...r,
              percent: percents[idx] ?? 0,
            })),
          };
        }
        return {
          ...rule,
          recipients: nextRecipients,
        };
      })
    );
    setSelectedAddUserByStore((prev) => ({ ...prev, [storeId]: '' }));
  };

  const handleRemoveRecipientFromStore = (
    storeId: string,
    recipientName: string
  ) => {
    setRuleEditorError('');
    setDraftShareRules((prev) =>
      prev.map((rule) => {
        if (rule.storeId !== storeId) return rule;
        if (rule.recipients.length <= 1) {
          setRuleEditorError(
            `ร้าน ${rule.storeName} ต้องมีผู้รับเงินส่วนแบ่งอย่างน้อย 1 คน`
          );
          return rule;
        }
        const nextRecipients = rule.recipients.filter(
          (r) => r.name !== recipientName
        );
        if (rule.isEqualSplit) {
          const percents = buildEqualSplitPercents(nextRecipients.length);
          return {
            ...rule,
            recipients: nextRecipients.map((r, idx) => ({
              ...r,
              percent: percents[idx] ?? 0,
            })),
          };
        }
        return {
          ...rule,
          recipients: nextRecipients,
        };
      })
    );
  };

  const handleAddStoreToRules = (targetStoreId?: string) => {
    const storeIdToAdd = targetStoreId || addStoreSelection;
    if (!storeIdToAdd) return;
    const storeDef = allPosStores.find((s) => s.id === storeIdToAdd);
    if (!storeDef) return;
    if (draftShareRules.some((r) => r.storeId === storeDef.id)) return;
    const defaultStaff =
      sortedSystemUsers.find((u) => u.name === 'Jacky Wang')?.name ||
      sortedSystemUsers[0]?.name ||
      'Jacky Wang';
    setRuleEditorError('');
    setDraftShareRules((prev) => [
      ...prev,
      {
        storeId: storeDef.id,
        storeName: storeDef.name,
        isEqualSplit: true,
        recipients: [{ name: defaultStaff, percent: 100 }],
      },
    ]);
    if (!targetStoreId) setAddStoreSelection('');
  };

  const handleQuickAddPosStore = (storeIdToAdd: string) => {
    if (!storeIdToAdd) return;
    const storeDef = allPosStores.find((s) => s.id === storeIdToAdd);
    if (!storeDef) return;
    const defaultStaff =
      sortedSystemUsers.find((u) => u.name === 'Jacky Wang')?.name ||
      sortedSystemUsers[0]?.name ||
      'Jacky Wang';
    const newRule: WeeklyProfitShareRuleConfig = {
      storeId: storeDef.id,
      storeName: storeDef.name,
      isEqualSplit: true,
      recipients: [{ name: defaultStaff, percent: 100 }],
    };

    if (showRuleEditor) {
      if (!draftShareRules.some((r) => r.storeId === storeDef.id)) {
        setDraftShareRules((prev) => [...prev, newRule]);
      }
      setQuickAddPosStoreId('');
      setRuleEditorError('');
      return;
    }

    if (effectiveShareRules.some((r) => r.storeId === storeDef.id)) {
      setQuickAddPosStoreId('');
      return;
    }

    const nextRules = [...structuredClone(effectiveShareRules), newRule];
    onSaveWeeklyShareRules(nextRules);
    setDraftShareRules(nextRules);
    setShowRuleEditor(true);
    setShareDraft(null);
    setQuickAddPosStoreId('');
    setRuleEditorError('');
  };

  const handleRemoveStoreFromRules = (storeId: string) => {
    if (draftShareRules.length <= 1) {
      setRuleEditorError('ต้องมีร้านค้าในระบบคำนวณส่วนแบ่งอย่างน้อย 1 ร้าน');
      return;
    }
    setRuleEditorError('');
    setDraftShareRules((prev) => prev.filter((r) => r.storeId !== storeId));
  };

  const handleSaveRuleEditor = () => {
    for (const rule of draftShareRules) {
      if (!rule.recipients || rule.recipients.length === 0) {
        setRuleEditorError(
          `ร้าน ${rule.storeName}: กรุณาเลือกผู้รับส่วนแบ่งอย่างน้อย 1 คน`
        );
        return;
      }
      if (!rule.isEqualSplit) {
        const sumPct = rule.recipients.reduce(
          (s, r) => s + Number(r.percent || 0),
          0
        );
        if (Math.abs(sumPct - 100) > 0.05) {
          setRuleEditorError(
            `ร้าน ${rule.storeName}: สัดส่วนเปอร์เซ็นต์รวมปัจจุบันคือ ${Math.round(sumPct * 100) / 100}% (ต้องรวมเท่ากับ 100%)`
          );
          return;
        }
      }
    }

    const sanitizedRules: WeeklyProfitShareRuleConfig[] = draftShareRules.map(
      (rule) => {
        if (rule.isEqualSplit) {
          const percents = buildEqualSplitPercents(rule.recipients.length);
          return {
            storeId: rule.storeId,
            storeName: rule.storeName,
            isEqualSplit: true,
            recipients: rule.recipients.map((r, idx) => ({
              name: r.name,
              percent: percents[idx] ?? 0,
            })),
          };
        }
        return {
          storeId: rule.storeId,
          storeName: rule.storeName,
          isEqualSplit: false,
          recipients: rule.recipients.map((r) => ({
            name: r.name,
            percent: Math.round(Number(r.percent || 0) * 100) / 100,
          })),
        };
      }
    );

    setRuleEditorError('');
    onSaveWeeklyShareRules(sanitizedRules);
    setShowRuleEditor(false);
    setShareDraft(null);
  };

  // Weekly Share Calculation Handler (Preview only, requires Admin confirmation to persist)
  const handleCalculateWeeklySharePreview = () => {
    const rangeLabel =
      startDate && endDate
        ? `${formatThaiDateFromDateKey(startDate)} - ${formatThaiDateFromDateKey(endDate)}`
        : startDate
          ? `ตั้งแต่ ${formatThaiDateFromDateKey(startDate)}`
          : endDate
            ? `ถึง ${formatThaiDateFromDateKey(endDate)}`
            : 'ทั้งหมดในระบบ';

    const recipientMap = new Map<string, WeeklyProfitShareRecipientTotal>();
    let sumRev = 0;
    let sumStock = 0;
    let sumBag = 0;
    let sumNet = 0;

    const stores: WeeklyProfitShareStoreEntry[] = effectiveShareRules.map(
      (rule) => {
        const paidOrders = (shopOrders || []).filter(
          (o) =>
            o.storeId === rule.storeId &&
            o.status === 'paid' &&
            submittedOrderSubmissionMap.has(Number(o.id)) &&
            isIsoInDateRange(o.paidAt || o.createdAt, startDate, endDate)
        );
        const stockPurchases = (stockLogs || []).filter(
          (l) =>
            l.storeId === rule.storeId &&
            !l.isEventPurchase &&
            isIsoInDateRange(l.createdAt, startDate, endDate)
        );
        const manualBags = (bagLogs || []).filter(
          (b) =>
            b.storeId === rule.storeId &&
            isDateKeyInRange(b.dateKey, startDate, endDate)
        );

        const posRevenue = paidOrders.reduce(
          (s, o) => s + splitShopOrderRevenue(o).posStoreRevenue,
          0
        );
        const stockCost = stockPurchases.reduce(
          (s, l) => s + Number(l.grandTotal || 0),
          0
        );
        const posBagCount = paidOrders.reduce(
          (s, o) => s + Number(o.bagCount || 0),
          0
        );
        const posBagCost = paidOrders.reduce(
          (s, o) =>
            s +
            Number(
              o.bagCost !== undefined
                ? o.bagCost
                : Number(o.bagCount || 0) * BAG_UNIT_PRICE
            ),
          0
        );
        const manualBagCount = manualBags.reduce(
          (s, b) => s + Number(b.bagCount || 0),
          0
        );
        const manualBagCost = manualBags.reduce(
          (s, b) => s + Number(b.totalCost || 0),
          0
        );

        const bagCount = posBagCount + manualBagCount;
        const bagCost = posBagCost + manualBagCost;
        const totalStoreCost = stockCost + bagCost;
        const storeNetProfit = posRevenue - totalStoreCost;
        const recipientsList =
          rule.recipients.length > 0
            ? rule.recipients
            : [{ name: 'Jacky Wang', percent: 100 }];
        const divisor = recipientsList.length;

        const equalPercents = buildEqualSplitPercents(divisor);
        const equalAmount = Math.round((storeNetProfit / divisor) * 100) / 100;

        const recipientShares: WeeklyProfitShareRecipientBreakdown[] =
          rule.isEqualSplit
            ? recipientsList.map((rec, idx) => ({
                name: rec.name,
                percent: equalPercents[idx] ?? 0,
                amount: equalAmount,
              }))
            : recipientsList.map((rec) => {
                const pct = Math.max(
                  0,
                  Math.min(100, Math.round(Number(rec.percent || 0) * 100) / 100)
                );
                return {
                  name: rec.name,
                  percent: pct,
                  amount: Math.round(storeNetProfit * (pct / 100) * 100) / 100,
                };
              });

        const sharePerPerson = rule.isEqualSplit
          ? equalAmount
          : recipientShares[0]?.amount ?? 0;

        sumRev += posRevenue;
        sumStock += stockCost;
        sumBag += bagCost;
        sumNet += storeNetProfit;

        recipientShares.forEach((rs) => {
          const cur = recipientMap.get(rs.name) || {
            name: rs.name,
            totalShare: 0,
            breakdown: [],
          };
          cur.totalShare =
            Math.round((cur.totalShare + rs.amount) * 100) / 100;
          cur.breakdown.push({
            storeId: rule.storeId,
            storeName: `${rule.storeName} (${rs.percent}%)`,
            amount: rs.amount,
          });
          recipientMap.set(rs.name, cur);
        });

        return {
          storeId: rule.storeId,
          storeName: rule.storeName,
          posRevenue,
          stockCost,
          bagCost,
          bagCount,
          totalCost: totalStoreCost,
          netProfit: storeNetProfit,
          divisor,
          sharePerPerson,
          recipients: recipientShares.map((r) => r.name),
          isEqualSplit: rule.isEqualSplit,
          recipientShares,
        };
      }
    );

    const recipientTotals = Array.from(recipientMap.values()).sort(
      (a, b) => b.totalShare - a.totalShare
    );

    setShareDraft({
      startDate,
      endDate,
      rangeLabel,
      stores,
      recipientTotals,
      totalPosRevenue: sumRev,
      totalStockCost: sumStock,
      totalBagCost: sumBag,
      totalNetProfit: sumNet,
    });
  };

  const handleBagSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeCount = Math.max(
      1,
      Math.min(10000, Math.floor(Number(bagInputCount) || 0))
    );
    const chosenStore = permittedStoreIds.has(bagStoreId)
      ? bagStoreId
      : permittedStores[0]?.id || STOCK_STORES[0].id;
    onAddBagLog(
      chosenStore,
      safeCount,
      bagInputDate || payrollToLocalDateStr(new Date()),
      bagInputNote.trim()
    );
    setBagInputCount(1);
    setBagInputNote('');
  };

  const datePresets: { key: PnLDatePreset; label: string }[] = [
    { key: 'today', label: 'วันนี้' },
    { key: '7d', label: 'สัปดาห์' },
    { key: 'month', label: 'รายเดือน' },
    { key: 'all', label: 'ทั้งหมด' },
  ];

  const renderProportionalStoreCard = (st: WeeklyProfitShareStoreEntry) => {
    const posRev = Math.max(0, Number(st.posRevenue || 0));
    const stockCost = Math.max(0, Number(st.stockCost || 0));
    const bagCost = Math.max(0, Number(st.bagCost || 0));
    const totalVolume = Math.max(1, posRev, stockCost + bagCost);
    const stockPct = Math.min(100, Math.round((stockCost / totalVolume) * 100));
    const bagPct = Math.min(100 - stockPct, Math.round((bagCost / totalVolume) * 100));
    const profitPct =
      st.netProfit > 0
        ? Math.max(0, 100 - stockPct - bagPct)
        : 0;
    const storeDef =
      allPosStores.find((s) => s.id === st.storeId) || STOCK_STORES[0];

    const displayShares: WeeklyProfitShareRecipientBreakdown[] =
      Array.isArray(st.recipientShares) && st.recipientShares.length > 0
        ? st.recipientShares
        : (() => {
            const pcts = buildEqualSplitPercents((st.recipients || []).length);
            return (st.recipients || []).map((name, idx) => ({
              name,
              percent: pcts[idx] ?? 0,
              amount: st.sharePerPerson,
            }));
          })();
    const isCustomRatio = st.isEqualSplit === false;

    return (
      <div
        key={st.storeId}
        className="rounded-3xl bg-[#fffdf8] border-2 border-amber-300/80 p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-200/70">
          <div className="flex items-center gap-3">
            <StoreLogo store={storeDef} sizeClass="w-11 h-11" />
            <div>
              <h4 className="text-base font-extrabold text-red-950">
                {st.storeName}
              </h4>
              <p className="text-[11px] font-bold text-stone-500">
                {isCustomRatio
                  ? `แบ่งตามอัตราส่วน % (${st.divisor} คน)`
                  : `หารเท่ากัน ${st.divisor} คน จากกำไรสุทธิ`}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#240707] text-amber-300 border border-amber-500/40 text-xs font-extrabold tabular-nums">
            {isCustomRatio
              ? `อัตราส่วนกำหนดเอง (${st.divisor} คน)`
              : `คนละ ${formatMoney(st.sharePerPerson)} ฿`}
          </span>
        </div>

        {/* Proportional Horizontal Stacked Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-stone-600">
            <span>สัดส่วนรายได้ vs ต้นทุน (Stock + ถุง)</span>
            <span className="tabular-nums">
              กำไร {posRev > 0 ? `${Math.round((st.netProfit / posRev) * 100)}%` : '0%'}
            </span>
          </div>
          <div className="w-full h-3.5 rounded-full bg-stone-200 overflow-hidden flex border border-amber-200">
            {stockPct > 0 && (
              <div
                style={{ width: `${stockPct}%` }}
                className="bg-red-600 h-full"
                title={`ต้นทุน Stock: ${formatMoney(stockCost)} ฿`}
              />
            )}
            {bagPct > 0 && (
              <div
                style={{ width: `${bagPct}%` }}
                className="bg-amber-500 h-full"
                title={`ต้นทุนถุง: ${formatMoney(bagCost)} ฿`}
              />
            )}
            {profitPct > 0 && (
              <div
                style={{ width: `${profitPct}%` }}
                className="bg-emerald-600 h-full"
                title={`กำไรสุทธิ: ${formatMoney(st.netProfit)} ฿`}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold text-stone-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-600" />
              Stock ({stockPct}%)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              ถุง ({bagPct}%)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              กำไรสุทธิ ({profitPct}%)
            </span>
          </div>
        </div>

        {/* Accounting Proportional Statement Lines */}
        <div className="rounded-2xl bg-amber-50/60 border border-amber-200/80 p-3.5 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="font-semibold text-stone-600">รายได้จาก POS:</span>
            <span className="font-extrabold text-emerald-700 tabular-nums">
              +{formatMoney(st.posRevenue)} ฿
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-semibold text-stone-600">ต้นทุนจาก Stock:</span>
            <span className="font-extrabold text-red-700 tabular-nums">
              -{formatMoney(st.stockCost)} ฿
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-semibold text-stone-600">
              ต้นทุนถุง ({st.bagCount} ใบ × {BAG_UNIT_PRICE} ฿):
            </span>
            <span className="font-extrabold text-amber-800 tabular-nums">
              -{formatMoney(st.bagCost)} ฿
            </span>
          </div>
          <div className="flex justify-between pt-1.5 border-t border-amber-300/70">
            <span className="font-extrabold text-red-950">กำไรสุทธิร้าน:</span>
            <span
              className={`font-extrabold text-sm tabular-nums ${
                st.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {formatMoney(st.netProfit)} ฿
            </span>
          </div>
        </div>

        {/* Recipients Breakdown */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-extrabold text-red-950 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-amber-600" />
            <span>ผู้รับส่วนแบ่ง ({displayShares.length} คน):</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {displayShares.map((rs) => (
              <div
                key={rs.name}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs"
              >
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="font-bold text-stone-800 truncate">
                    {rs.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 font-extrabold text-[10px] tabular-nums shrink-0">
                    {rs.percent}%
                  </span>
                </div>
                <span
                  className={`font-extrabold tabular-nums shrink-0 ${
                    rs.amount >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatMoney(rs.amount)} ฿
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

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

          <nav className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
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
                  รายได้ · ต้นทุน Stock · ต้นทุนถุง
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

            <button
              type="button"
              onClick={() => setActiveTab('event_cost')}
              className={`w-full text-left px-3.5 py-3 rounded-2xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                activeTab === 'event_cost'
                  ? 'bg-red-700 border-amber-400 text-amber-100 shadow-md'
                  : 'bg-[#380b0b] border-amber-500/25 text-amber-100/80 hover:bg-red-900/70 hover:text-amber-200'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-black/25 flex items-center justify-center shrink-0">
                  <CalendarRange className="w-4 h-4 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold leading-tight">
                    ต้นทุน Event
                  </p>
                  <p className="text-[11px] opacity-80 truncate mt-0.5">
                    ยอดบิล Stock ซื้อออกอีเว้น
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-red-950 text-[11px] font-extrabold shrink-0 tabular-nums">
                {scopedEventStockLogs.length}
              </span>
            </button>

            {isFullAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('weekly_share')}
                className={`w-full text-left px-3.5 py-3 rounded-2xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                  activeTab === 'weekly_share'
                    ? 'bg-gradient-to-r from-red-800 to-amber-700 border-amber-300 text-amber-100 shadow-md'
                    : 'bg-[#380b0b] border-amber-500/35 text-amber-200 hover:bg-red-900/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-black/25 flex items-center justify-center shrink-0">
                    <PieChart className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold leading-tight">
                      งบกำไรขาดทุน Week
                    </p>
                    <p className="text-[11px] opacity-80 truncate mt-0.5">
                      ส่วนแบ่งรายได้ · Admin เท่านั้น
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-red-950 text-[10px] font-extrabold shrink-0 tabular-nums">
                  {(weeklyProfitShares || []).length}
                </span>
              </button>
            )}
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
                {activeTab === 'event_cost' &&
                  'ต้นทุน Event — ยอดรวมและรายการบิล Stock ที่ซื้อออกอีเว้น'}
                {activeTab === 'weekly_share' &&
                  'งบกำไรขาดทุน Week'}
              </h1>
              <p className="text-sm text-stone-600 mt-0.5">
                {activeTab === 'overview' &&
                  'สรุปยอดขายจากบิล POS ที่ส่งยอดแล้ว หักต้นทุน Stock และต้นทุนถุง (ใบละ 200 ฿) แยกรายร้าน (ไม่รวมบิลซื้อออก Event และบิล POS ที่ยังไม่ได้ส่งยอด)'}
                {activeTab === 'pos_sale' &&
                  'เลือกกรองรายชื่อลูกค้า/พนักงาน เลือกช่วงวันที่ ติ๊กเลือกบิล (หรือติ๊กทั้งหมด) เพื่อส่งยอดขาย POS ประจำสัปดาห์ และส่งบิลเพิ่มเติมได้'}
                {activeTab === 'bill_stock' &&
                  'ตรวจสอบประวัติซื้อ Stock อนุมัติคำขอลบบิล และดูบันทึกการยกเลิก/ลบ Bill Stock ย้อนหลัง'}
                {activeTab === 'event_cost' &&
                  'รวมยอดบิล Stock ที่ติ๊ก "ซื้อออก Event" แยกต่างหากจากต้นทุนร้าน สามารถเลือกดูตามช่วงวันที่ได้'}
                {activeTab === 'weekly_share' &&
                  'คำนวณจากบิล POS ที่ส่งยอดแล้วเท่านั้น — เลือกช่วงวันที่แล้วกด "คำนวณส่วนแบ่ง" เพื่อตรวจสอบยอดแบ่งตามสัดส่วนแต่ละร้าน ก่อนกดยืนยันยอดบันทึกจริง'}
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
                  {(activeTab === 'weekly_share' || activeTab === 'pos_sale') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSelectWeekBounds('current')}
                        className="px-3 py-2 rounded-xl bg-red-800/80 hover:bg-red-700 text-amber-200 cursor-pointer"
                      >
                        สัปดาห์นี้ (อา.-ส.)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectWeekBounds('previous')}
                        className="px-3 py-2 rounded-xl bg-red-900/70 hover:bg-red-800 text-amber-200 cursor-pointer"
                      >
                        สัปดาห์ก่อน (อา.-ส.)
                      </button>
                    </>
                  )}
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

              {activeTab !== 'weekly_share' && (
                <div>
                  <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
                    ร้านค้า
                  </label>
                  <select
                    value={effectiveStoreFilter}
                    disabled={!canSelectMultipleStores}
                    onChange={(e) => setStoreFilter(e.target.value)}
                    className="bg-[#380b0b] border border-amber-500/40 rounded-xl px-3.5 py-2 text-xs font-bold text-amber-100 focus:outline-none cursor-pointer disabled:opacity-70"
                  >
                    {canSelectMultipleStores && (
                      <option value="all">
                        {allowedStores === 'all'
                          ? 'ทุกร้านค้า'
                          : `ทุกร้านที่มีสิทธิ์ (${permittedStores.length} ร้าน)`}
                      </option>
                    )}
                    {permittedStores.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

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
                    <option value="cost">เฉพาะต้นทุน (Stock & ถุง)</option>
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

            {/* Name Filter Row for Bill Stock & Event Cost */}
            {(activeTab === 'bill_stock' || activeTab === 'event_cost') && (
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
                {activeTab === 'bill_stock' && (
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
                )}
              </div>
            )}
          </div>

          {/* ==================== TAB 1: OVERVIEW ==================== */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    รายได้รวมจากระบบ POS (ส่งยอดแล้ว)
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-2 tabular-nums">
                    +{formatMoney(totalRev)} ฿
                  </p>
                  <p className="text-[11px] font-semibold text-stone-500 mt-1">
                    นับเฉพาะบิล POS ที่กดส่งยอดแล้วเท่านั้น
                  </p>
                </div>
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    ต้นทุนวัตถุดิบ Stock
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-red-700 mt-2 tabular-nums">
                    -{formatMoney(totalStockCost)} ฿
                  </p>
                </div>
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    ต้นทุนถุง (ค่าใช้จ่าย · {totalBagCount} ใบ)
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-amber-700 mt-2 tabular-nums">
                    -{formatMoney(totalBagCost)} ฿
                  </p>
                </div>
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    กำไร / ขาดทุนสุทธิ
                  </p>
                  <p
                    className={`text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums ${
                      netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatMoney(netProfit)} ฿
                  </p>
                  <p className="text-[11px] font-semibold text-stone-500 mt-1">
                    คำนวณจากยอด POS ที่ส่งยอดแล้ว
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('event_cost')}
                  className="text-left bg-[#fffdf8] hover:bg-rose-50/40 rounded-3xl border border-rose-300/80 p-5 shadow-xs transition-colors cursor-pointer"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-800">
                    ต้นทุน Event ({totalEventCount} บิล)
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-rose-700 mt-2 tabular-nums">
                    {formatMoney(totalEventCost)} ฿
                  </p>
                  <p className="text-[11px] font-semibold text-stone-500 mt-1">
                    แยกจากต้นทุนร้าน · กดดูรายละเอียด
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pos_sale')}
                  className="text-left bg-amber-50/90 hover:bg-amber-100/80 rounded-3xl border-2 border-amber-400/90 p-5 shadow-xs transition-colors cursor-pointer"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                    ยอด POS ที่ยังไม่ได้ส่งบิล ({totalUnsubmittedOrdersCount} บิล)
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-amber-800 mt-2 tabular-nums">
                    {formatMoney(totalUnsubmittedGrandTotal)} ฿
                  </p>
                  <p className="text-[11px] font-bold text-amber-800/85 mt-1 tabular-nums">
                    POS ร้าน {formatMoney(totalUnsubmittedPosStoreRev)} ฿
                    {totalUnsubmittedMemberRev > 0
                      ? ` · Member ${formatMoney(totalUnsubmittedMemberRev)} ฿`
                      : ''}{' '}
                    · กดไปส่งยอด
                  </p>
                </button>
              </div>

              {/* Unsubmitted POS Bills Summary Section */}
              <div className="bg-[#fffdf8] rounded-3xl border-2 border-amber-400/80 p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500 text-red-950 flex items-center justify-center shrink-0 border border-amber-300">
                      <Receipt className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-red-950">
                        ยอด POS ที่ยังไม่ได้ส่งบิล (ยังไม่นำเข้ารายได้งบกำไรขาดทุน)
                      </h3>
                      <p className="text-xs text-stone-500">
                        บิลที่รับชำระเงินแล้วแต่ยังไม่ได้กดส่งยอดขาย POS ประจำสัปดาห์ จะยังไม่ถูกนำไปรวมในภาพรวมงบกำไรขาดทุนและงบกำไรขาดทุน Week
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pos_sale')}
                    className="px-4 py-2.5 rounded-2xl bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/50 text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs shrink-0"
                  >
                    <Send className="w-4 h-4 text-amber-300" />
                    <span>
                      ไปหน้า POS Sale เพื่อส่งยอด
                      {totalUnsubmittedOrdersCount > 0
                        ? ` (${totalUnsubmittedOrdersCount} บิล)`
                        : ''}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                    <div className="text-xs font-bold text-stone-600">
                      จำนวนบิลที่ยังไม่ได้ส่งบิล
                    </div>
                    <p className="text-2xl font-extrabold text-red-950 mt-1.5 tabular-nums">
                      {totalUnsubmittedOrdersCount.toLocaleString('th-TH')} บิล
                    </p>
                  </div>
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                    <div className="text-xs font-bold text-stone-600">
                      ยอด POS ร้านที่ยังไม่ได้ส่งบิล
                    </div>
                    <p className="text-2xl font-extrabold text-amber-800 mt-1.5 tabular-nums">
                      {formatMoney(totalUnsubmittedPosStoreRev)} ฿
                    </p>
                  </div>
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                    <div className="text-xs font-bold text-stone-600">
                      ยอด Member ในบิลที่ยังไม่ได้ส่ง
                    </div>
                    <p className="text-2xl font-extrabold text-red-900 mt-1.5 tabular-nums">
                      {formatMoney(totalUnsubmittedMemberRev)} ฿
                    </p>
                  </div>
                  <div className="rounded-2xl border border-amber-500/60 bg-[#240707] text-amber-50 p-4">
                    <div className="text-xs font-bold text-amber-200/90">
                      รวมยอดเงินที่ยังไม่ได้ส่งบิล
                    </div>
                    <p className="text-2xl font-extrabold text-amber-300 mt-1.5 tabular-nums">
                      {formatMoney(totalUnsubmittedGrandTotal)} ฿
                    </p>
                  </div>
                </div>

                {totalUnsubmittedOrdersCount === 0 ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span>
                      ไม่มีบิล POS ค้างส่งยอดในช่วงวันที่และร้านค้าที่เลือก — บิลที่รับชำระเงินทั้งหมดถูกส่งยอดเรียบร้อยแล้ว
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-stone-500">
                        แยกตามร้านที่ยังไม่ได้ส่งบิล:
                      </span>
                      {storeStats
                        .filter((r) => r.unsubmittedCount > 0)
                        .map((r) => (
                          <span
                            key={`unsub-store-${r.store.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100/80 border border-amber-300 text-red-950 font-bold tabular-nums"
                          >
                            <StoreLogo store={r.store} sizeClass="w-4 h-4" />
                            <span>
                              {r.store.name}: {r.unsubmittedCount} บิล · รวม {formatMoney(r.unsubmittedGrandTotal)} ฿
                              {r.unsubmittedMemberRev > 0
                                ? ` (POS ${formatMoney(r.unsubmittedPosStoreRev)} ฿)`
                                : ''}
                            </span>
                          </span>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-amber-200/70">
                      <span className="text-[11px] font-bold text-stone-500 mr-1">
                        บิลที่ยังไม่ได้ส่งยอด:
                      </span>
                      {unsubmittedOrdersList.slice(0, 14).map((ord) => (
                        <span
                          key={`unsub-ord-${ord.id}`}
                          className="px-2 py-0.5 rounded-md bg-white border border-amber-300 text-[11px] font-bold text-stone-700 tabular-nums"
                        >
                          {ord.billNo} ({ord.storeName} · {formatMoney(Number(ord.grandTotal || 0))} ฿)
                        </span>
                      ))}
                      {unsubmittedOrdersList.length > 14 && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-200 text-red-950 text-[11px] font-extrabold">
                          + อีก {unsubmittedOrdersList.length - 14} บิล
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Dedicated Member Revenue Section (Excluded from Store POS & Quest) */}
              <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-red-950 text-amber-300 flex items-center justify-center shrink-0 border border-amber-500/40">
                      <Crown className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-red-950">
                        สรุปยอด Member (แยกจากยอด POS ร้าน &amp; ระบบ Quest)
                      </h3>
                      <p className="text-xs text-stone-500">
                        รายการ Member ใหม่ (30,000 ฿) และ ต่ออายุ Member (20,000 ฿) จะไม่ถูกนับรวมในยอดรายได้ POS ของร้านและไม่ถูกนับใน Quest
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
                    <div className="flex items-center justify-between text-xs font-bold text-stone-600">
                      <span>Member ใหม่ (30,000 ฿)</span>
                      <span className="tabular-nums text-amber-800">
                        {totalMemberNewCount.toLocaleString('th-TH')} รายการ
                      </span>
                    </div>
                    <p className="text-2xl font-extrabold text-amber-800 mt-1.5 tabular-nums">
                      +{formatMoney(totalMemberNewRev)} ฿
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
                    <div className="flex items-center justify-between text-xs font-bold text-stone-600">
                      <span>ต่ออายุ Member (20,000 ฿)</span>
                      <span className="tabular-nums text-red-900">
                        {totalMemberRenewCount.toLocaleString('th-TH')} รายการ
                      </span>
                    </div>
                    <p className="text-2xl font-extrabold text-red-900 mt-1.5 tabular-nums">
                      +{formatMoney(totalMemberRenewRev)} ฿
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-400/70 bg-gradient-to-br from-red-950 to-red-900 text-amber-50 p-4">
                    <div className="flex items-center justify-between text-xs font-bold text-amber-200/90">
                      <span>รวมยอด Member</span>
                      <span className="tabular-nums">
                        {(totalMemberNewCount + totalMemberRenewCount).toLocaleString('th-TH')} รายการรวม
                      </span>
                    </div>
                    <p className="text-2xl font-extrabold text-amber-300 mt-1.5 tabular-nums">
                      +{formatMoney(totalMemberRev)} ฿
                    </p>
                  </div>
                </div>

                {storeStats.some((r) => r.memberTotalRev > 0) && (
                  <div className="pt-2 border-t border-amber-200/70 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-stone-500">แยกตามจุดรับบิล:</span>
                    {storeStats
                      .filter((r) => r.memberTotalRev > 0)
                      .map((r) => (
                        <span
                          key={`member-store-${r.store.id}`}
                          className="px-2.5 py-1 rounded-lg bg-amber-100/70 border border-amber-200 text-red-950 font-bold tabular-nums"
                        >
                          {r.store.name}: ใหม่ {r.memberNewCount} · ต่ออายุ {r.memberRenewCount} (+{formatMoney(r.memberTotalRev)} ฿)
                        </span>
                      ))}
                  </div>
                )}
              </div>

              <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold text-red-950">
                    ยอดขายของ POS, ต้นทุน Stock และค่าถุงแต่ละร้าน
                  </h3>
                  <p className="text-xs text-stone-500">
                    สรุปรายได้จากการรับชำระเงินใน POS หักด้วยต้นทุน Stock และค่าใช้จ่ายถุง (ใบละ {BAG_UNIT_PRICE} ฿) แยกรายร้าน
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
                          <span className="text-stone-500">ยอดขาย POS (ส่งยอดแล้ว):</span>
                          <span className="font-extrabold text-emerald-700 tabular-nums">
                            +{formatMoney(row.rev)} ฿
                          </span>
                        </div>
                        {row.unsubmittedCount > 0 && (
                          <div className="flex justify-between">
                            <span className="text-amber-800 font-semibold">
                              ยังไม่ส่งบิล ({row.unsubmittedCount} บิล):
                            </span>
                            <span className="font-bold text-amber-800 tabular-nums">
                              {formatMoney(row.unsubmittedGrandTotal)} ฿
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-stone-500">ยอดซื้อ Stock:</span>
                          <span className="font-extrabold text-red-700 tabular-nums">
                            -{formatMoney(row.stockCost)} ฿
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500">
                            ต้นทุนถุง ({row.bagCount} ใบ):
                          </span>
                          <span className="font-extrabold text-amber-800 tabular-nums">
                            -{formatMoney(row.bagCost)} ฿
                          </span>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-amber-200/60">
                          <span className="font-bold text-stone-700">คงเหลือสุทธิ:</span>
                          <span
                            className={`font-extrabold tabular-nums ${
                              row.profit >= 0 ? 'text-red-950' : 'text-red-700'
                            }`}
                          >
                            {formatMoney(row.profit)} ฿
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
                        <th className="py-3 px-3 text-right">บิลที่ส่งยอดแล้ว</th>
                        <th className="py-3 px-3 text-right">รายได้ (POS)</th>
                        <th className="py-3 px-3 text-right">ต้นทุน (Stock)</th>
                        <th className="py-3 px-3 text-right">ต้นทุนถุง (ค่าใช้จ่าย)</th>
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
                            <div>{row.paidOrdersCount} บิล</div>
                            {row.unsubmittedCount > 0 && (
                              <div className="text-[11px] font-bold text-amber-700">
                                ยังไม่ส่ง {row.unsubmittedCount} บิล ({formatMoney(row.unsubmittedGrandTotal)} ฿)
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-right font-extrabold text-emerald-700 tabular-nums">
                            +{formatMoney(row.rev)} ฿
                          </td>
                          <td className="py-3.5 px-3 text-right font-extrabold text-red-700 tabular-nums">
                            -{formatMoney(row.stockCost)} ฿
                          </td>
                          <td className="py-3.5 px-3 text-right font-extrabold text-amber-800 tabular-nums">
                            -{formatMoney(row.bagCost)} ฿{' '}
                            <span className="text-[11px] font-semibold text-stone-400">
                              ({row.bagCount} ใบ)
                            </span>
                          </td>
                          <td
                            className={`py-3.5 px-3 text-right font-extrabold tabular-nums ${
                              row.profit >= 0 ? 'text-red-950' : 'text-red-700'
                            }`}
                          >
                            {formatMoney(row.profit)} ฿
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Standalone Bag Expense Entry & History */}
              <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/40 flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base text-red-950">
                        บันทึกค่าใช้จ่ายถุงเพิ่มเติม (ราคา {BAG_UNIT_PRICE} ฿ / ใบ)
                      </h3>
                      <p className="text-xs text-stone-500">
                        เลือกร้านค้าและจำนวนถุงเพื่อบันทึกเป็นต้นทุนค่าใช้จ่ายในงบกำไรขาดทุน (รวมอัตโนมัติกับถุงที่เลือกในบิล POS)
                      </p>
                    </div>
                  </div>
                  <span className="px-3.5 py-1.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 text-xs font-extrabold tabular-nums">
                    ต้นทุนถุงรวมช่วงนี้: -{formatMoney(totalBagCost)} ฿ ({totalBagCount} ใบ)
                  </span>
                </div>

                <form
                  onSubmit={handleBagSubmit}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-amber-50/60 border border-amber-200 rounded-2xl p-4"
                >
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold text-red-950 mb-1">
                      ร้านค้า
                    </label>
                    <select
                      value={
                        permittedStoreIds.has(bagStoreId)
                          ? bagStoreId
                          : permittedStores[0]?.id || ''
                      }
                      disabled={!canSelectMultipleStores}
                      onChange={(e) => setBagStoreId(e.target.value)}
                      className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 disabled:opacity-70"
                    >
                      {permittedStores.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold text-red-950 mb-1">
                      จำนวนถุง ({BAG_UNIT_PRICE} ฿/ใบ)
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setBagInputCount((c) => Math.max(1, c - 1))
                        }
                        className="w-8 h-8 rounded-lg bg-white border border-amber-300 font-extrabold text-xs cursor-pointer"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min="1"
                        max="10000"
                        required
                        value={bagInputCount}
                        onChange={(e) =>
                          setBagInputCount(
                            Math.max(
                              1,
                              Math.min(10000, Math.floor(Number(e.target.value) || 1))
                            )
                          )
                        }
                        className="w-full text-center rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-xs font-extrabold text-red-950 tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setBagInputCount((c) => Math.min(10000, c + 1))
                        }
                        className="w-8 h-8 rounded-lg bg-red-800 text-amber-200 font-extrabold text-xs cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-red-950 mb-1">
                      วันที่ลงบัญชี
                    </label>
                    <input
                      type="date"
                      required
                      value={bagInputDate}
                      onChange={(e) => setBagInputDate(e.target.value)}
                      className="w-full rounded-xl border border-amber-300 bg-white px-2.5 py-2 text-xs font-bold text-stone-800"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-red-950 mb-1">
                      หมายเหตุ
                    </label>
                    <input
                      type="text"
                      value={bagInputNote}
                      onChange={(e) => setBagInputNote(e.target.value)}
                      placeholder="เช่น เบิกถุงเพิ่ม..."
                      className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-2.5 px-3 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        บันทึก (-{formatMoney(bagInputCount * BAG_UNIT_PRICE)} ฿)
                      </span>
                    </button>
                  </div>
                </form>

                {filteredBagLogs.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-amber-200 text-xs font-bold uppercase text-stone-400">
                          <th className="py-2 px-2">วันที่</th>
                          <th className="py-2 px-2">ร้านค้า</th>
                          <th className="py-2 px-2">ผู้บันทึก</th>
                          <th className="py-2 px-2">หมายเหตุ</th>
                          <th className="py-2 px-2 text-right">จำนวนถุง</th>
                          <th className="py-2 px-2 text-right">ต้นทุนค่าถุง</th>
                          <th className="py-2 px-2 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-100 text-xs">
                        {filteredBagLogs.map((b) => (
                          <tr key={b.id} className="hover:bg-amber-50/40">
                            <td className="py-2.5 px-2 text-stone-600 font-semibold whitespace-nowrap">
                              {formatThaiDateFromDateKey(b.dateKey)}
                            </td>
                            <td className="py-2.5 px-2 font-bold text-red-950">
                              {b.storeName}
                            </td>
                            <td className="py-2.5 px-2 text-stone-700">
                              {b.recordedBy}
                            </td>
                            <td className="py-2.5 px-2 text-stone-500">
                              {b.note || '—'}
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                              {b.bagCount} ใบ
                            </td>
                            <td className="py-2.5 px-2 text-right font-extrabold text-amber-800 tabular-nums">
                              -{formatMoney(b.totalCost)} ฿
                            </td>
                            <td className="py-2.5 px-2 text-right">
                              <button
                                type="button"
                                onClick={() => onDeleteBagLog(b.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>ลบ</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ==================== TAB 2: POS SALE ==================== */}
          {activeTab === 'pos_sale' && (() => {
            const selectedPosBillIdSet = new Set(selectedPosBillIds);
            const selectedPosOrders = selectedPosBillIds
              .map((id) => allPermittedPaidBillById.get(Number(id)))
              .filter((o): o is ShopOrder => Boolean(o));

            const filteredBillIds = filteredPaidBills.map((b) => Number(b.id));
            const selectedInFilteredCount = filteredBillIds.filter((id) =>
              selectedPosBillIdSet.has(id)
            ).length;
            const allFilteredChecked =
              filteredBillIds.length > 0 &&
              selectedInFilteredCount === filteredBillIds.length;
            const someFilteredChecked =
              selectedInFilteredCount > 0 && !allFilteredChecked;

            const unsubmittedFilteredBills = filteredPaidBills.filter(
              (b) => !submittedOrderSubmissionMap.has(Number(b.id))
            );
            const allUnsubmittedPermittedBills = allPermittedPaidBills.filter(
              (b) => !submittedOrderSubmissionMap.has(Number(b.id))
            );

            const toggleSelectAllFiltered = () => {
              if (filteredBillIds.length === 0) return;
              if (allFilteredChecked) {
                const dropSet = new Set(filteredBillIds);
                setSelectedPosBillIds((prev) =>
                  prev.filter((id) => !dropSet.has(Number(id)))
                );
              } else {
                setSelectedPosBillIds((prev) => {
                  const next = new Set(prev.map(Number));
                  filteredBillIds.forEach((id) => next.add(id));
                  return Array.from(next);
                });
              }
            };

            const toggleSinglePosBill = (billId: number) => {
              const numId = Number(billId);
              setSelectedPosBillIds((prev) =>
                prev.includes(numId)
                  ? prev.filter((id) => id !== numId)
                  : [...prev, numId]
              );
            };

            const selectOnlyUnsubmittedFiltered = () => {
              setSelectedPosBillIds(
                unsubmittedFilteredBills.map((b) => Number(b.id))
              );
            };

            const getDefaultWeekRangeLabel = () => {
              if (startDate && endDate) {
                return `${formatThaiDateFromDateKey(startDate)} - ${formatThaiDateFromDateKey(endDate)}`;
              }
              const wb = getSunSatWeekBounds(new Date());
              return `${formatThaiDateFromDateKey(wb.startKey)} - ${formatThaiDateFromDateKey(wb.endKey)}`;
            };

            const openWeeklyPosSubmitModal = (
              targetSubId: number | null = null
            ) => {
              setWeeklyPosTargetSubmissionId(targetSubId);
              setWeeklyPosModalSearch('');
              setWeeklyPosNote('');
              if (targetSubId) {
                const sub = weeklyPosSaleSubmissions.find(
                  (s) => Number(s.id) === Number(targetSubId)
                );
                setWeeklyPosWeekLabel(sub?.weekLabel || getDefaultWeekRangeLabel());
                setWeeklyPosModalScope(
                  selectedPosOrders.length > 0
                    ? 'selected'
                    : allUnsubmittedPermittedBills.length > 0
                      ? 'unsubmitted'
                      : 'all_permitted'
                );
              } else {
                setWeeklyPosWeekLabel(getDefaultWeekRangeLabel());
                if (selectedPosOrders.length > 0) {
                  setWeeklyPosModalScope('selected');
                } else if (filteredPaidBills.length > 0) {
                  setWeeklyPosModalScope('filtered');
                } else {
                  setWeeklyPosModalScope('unsubmitted');
                }
              }
              setShowWeeklyPosSubmitModal(true);
            };

            const selectedPosStoreRevenue = selectedPosOrders.reduce(
              (s, o) => s + splitShopOrderRevenue(o).posStoreRevenue,
              0
            );
            const selectedPosMemberRevenue = selectedPosOrders.reduce(
              (s, o) => s + splitShopOrderRevenue(o).memberTotalRevenue,
              0
            );
            const selectedPosGrandTotal = selectedPosOrders.reduce(
              (s, o) => s + Number(o.grandTotal || 0),
              0
            );

            const scopedWeeklySubmissions = (
              weeklyPosSaleSubmissions || []
            ).filter((sub) => {
              if (effectiveStoreFilter === 'all') {
                return (
                  sub.storeId === 'all' ||
                  targetStoreIds.has(sub.storeId) ||
                  (sub.storeBreakdown || []).some((st) =>
                    targetStoreIds.has(st.storeId)
                  )
                );
              }
              return (
                sub.storeId === effectiveStoreFilter ||
                (sub.storeBreakdown || []).some(
                  (st) => st.storeId === effectiveStoreFilter
                )
              );
            });

            return (
              <div className="space-y-6">
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold text-lg text-red-950">
                        ประวัติบิลที่รับชำระเงินแล้ว (POS)
                      </h3>
                      <p className="text-xs text-stone-500">
                        พบ {filteredPaidBills.length} บิล ตามช่วงวันที่ ร้านค้า และรายชื่อที่เลือก
                        {unsubmittedFilteredBills.length > 0 && (
                          <span className="ml-1.5 font-bold text-amber-700">
                            · ยังไม่ส่งยอด {unsubmittedFilteredBills.length} บิล
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {unsubmittedFilteredBills.length > 0 && (
                        <button
                          type="button"
                          onClick={selectOnlyUnsubmittedFiltered}
                          className="px-3.5 py-2.5 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4 text-amber-700" />
                          <span>
                            เลือกเฉพาะยังไม่ส่งยอด ({unsubmittedFilteredBills.length})
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openWeeklyPosSubmitModal(null)}
                        className="px-4 py-2.5 rounded-2xl bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/60 text-xs font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
                      >
                        <Send className="w-4 h-4 text-amber-300" />
                        <span>
                          ส่งยอดขาย POS ประจำสัปดาห์
                          {selectedPosOrders.length > 0
                            ? ` (${selectedPosOrders.length} บิลที่เลือก)`
                            : ''}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Summary Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold tabular-nums">
                      ต้นทุนถุงจาก POS: -{formatMoney(totalPosBagCost)} ฿
                    </span>
                    <span className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold tabular-nums">
                      ส่วนลดรวม: -{formatMoney(totalPosDiscounts)} ฿
                    </span>
                    <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold tabular-nums">
                      ยอดขาย POS ร้าน: {formatMoney(totalPosStoreOnlySales)} ฿
                    </span>
                    <span className="px-3 py-1.5 rounded-lg bg-red-950 text-amber-200 border border-amber-500/40 text-xs font-extrabold tabular-nums">
                      ยอด Member แยก: {formatMoney(totalPosMemberSales)} ฿
                    </span>
                    <span className="px-3 py-1.5 rounded-lg bg-stone-100 text-stone-800 border border-stone-200 text-xs font-extrabold tabular-nums">
                      รวมยอดบิลทั้งหมด: {formatMoney(totalPosSales)} ฿
                    </span>
                  </div>

                  {/* Selection Control Toolbar */}
                  <div className="rounded-2xl bg-amber-50/80 border border-amber-300/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          ref={(el) => {
                            if (el) el.indeterminate = someFilteredChecked;
                          }}
                          checked={allFilteredChecked}
                          disabled={filteredPaidBills.length === 0}
                          onChange={toggleSelectAllFiltered}
                          className="w-4 h-4 rounded border-amber-500 text-red-800 focus:ring-amber-500 cursor-pointer accent-red-800"
                        />
                        <span className="text-xs font-extrabold text-red-950">
                          ติ๊กทั้งหมด ({filteredPaidBills.length} บิลที่แสดง)
                        </span>
                      </label>
                      {selectedPosOrders.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedPosBillIds([])}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
                        >
                          ล้างที่ติ๊กทั้งหมด ({selectedPosOrders.length})
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {selectedPosOrders.length > 0 ? (
                        <>
                          <span className="font-extrabold text-red-950 tabular-nums">
                            เลือกแล้ว {selectedPosOrders.length} บิล
                          </span>
                          <span className="text-stone-400">|</span>
                          <span className="font-bold text-emerald-700 tabular-nums">
                            POS ร้าน {formatMoney(selectedPosStoreRevenue)} ฿
                          </span>
                          {selectedPosMemberRevenue > 0 && (
                            <>
                              <span className="text-stone-400">·</span>
                              <span className="font-bold text-red-900 tabular-nums">
                                Member {formatMoney(selectedPosMemberRevenue)} ฿
                              </span>
                            </>
                          )}
                          <span className="text-stone-400">·</span>
                          <span className="font-extrabold text-stone-800 tabular-nums">
                            รวมสุทธิ {formatMoney(selectedPosGrandTotal)} ฿
                          </span>
                        </>
                      ) : (
                        <span className="text-stone-500 font-semibold">
                          ติ๊กเลือกบิลที่ต้องการส่งยอด หรือกด &quot;ส่งยอดขาย POS ประจำสัปดาห์&quot; เพื่อเลือก/ส่งบิลเพิ่มเติม
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-400">
                          <th className="py-2.5 px-2 w-12">
                            <label
                              className="inline-flex items-center gap-1 cursor-pointer select-none"
                              title="ติ๊กทั้งหมด"
                            >
                              <input
                                type="checkbox"
                                ref={(el) => {
                                  if (el) el.indeterminate = someFilteredChecked;
                                }}
                                checked={allFilteredChecked}
                                disabled={filteredPaidBills.length === 0}
                                onChange={toggleSelectAllFiltered}
                                className="w-4 h-4 rounded border-amber-500 text-red-800 focus:ring-amber-500 cursor-pointer accent-red-800"
                              />
                              <span className="text-[10px] font-extrabold text-slate-500">
                                ทั้งหมด
                              </span>
                            </label>
                          </th>
                          <th className="py-2.5 px-2">เลขบิล / เวลา</th>
                          <th className="py-2.5 px-2">ร้านค้า</th>
                          <th className="py-2.5 px-2">ลูกค้า</th>
                          <th className="py-2.5 px-2">พนักงานรับบิล</th>
                          <th className="py-2.5 px-2">รายการ & ถุง</th>
                          <th className="py-2.5 px-2 text-right">ส่วนลด</th>
                          <th className="py-2.5 px-2 text-right">ยอดชำระสุทธิ</th>
                          <th className="py-2.5 px-2 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredPaidBills.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="py-10 text-center text-slate-400">
                              ไม่พบประวัติบิล POS Sale ที่ตรงกับเงื่อนไขที่เลือก
                            </td>
                          </tr>
                        ) : (
                          filteredPaidBills.map((b) => {
                            const ordBagCount = Number(b.bagCount || 0);
                            const ordBagCost = Number(
                              b.bagCost !== undefined
                                ? b.bagCost
                                : ordBagCount * BAG_UNIT_PRICE
                            );
                            const billSplit = splitShopOrderRevenue(b);
                            const isChecked = selectedPosBillIdSet.has(Number(b.id));
                            const billSubmissions =
                              submittedOrderSubmissionMap.get(Number(b.id)) || [];
                            return (
                              <tr
                                key={b.id}
                                className={`transition-colors ${
                                  isChecked
                                    ? 'bg-amber-50/85 hover:bg-amber-100/60'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="py-2.5 px-2 align-top">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleSinglePosBill(b.id)}
                                    aria-label={`เลือกบิล ${b.billNo}`}
                                    className="w-4 h-4 mt-0.5 rounded border-amber-500 text-red-800 focus:ring-amber-500 cursor-pointer accent-red-800"
                                  />
                                </td>
                                <td className="py-2.5 px-2 font-bold text-slate-900 whitespace-nowrap">
                                  <div>
                                    {b.billNo}{' '}
                                    <span className="text-slate-400 font-normal">
                                      ({b.createdTime || ''})
                                    </span>
                                  </div>
                                  <div className="mt-1">
                                    {billSubmissions.length > 0 ? (
                                      <span
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold"
                                        title={billSubmissions
                                          .map((s) => s.weekLabel)
                                          .join(', ')}
                                      >
                                        <CheckCircle2 className="w-3 h-3" />
                                        ส่งยอดแล้ว ({billSubmissions[0].weekLabel})
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                        ยังไม่ส่งยอด
                                      </span>
                                    )}
                                  </div>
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
                                  <div>
                                    {(b.items || [])
                                      .map((i) => `${i.name} ×${i.qty}`)
                                      .join(', ')}
                                  </div>
                                  {ordBagCount > 0 && (
                                    <span className="inline-block mt-1 mr-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-[10px]">
                                      ถุง (ใบละ {BAG_UNIT_PRICE}) × {ordBagCount} ใบ (+{formatMoney(ordBagCost)} ฿ ในบิล · ต้นทุนร้าน -{formatMoney(ordBagCost)} ฿)
                                    </span>
                                  )}
                                  {billSplit.memberTotalRevenue > 0 && (
                                    <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-red-950 text-amber-200 font-bold text-[10px] tabular-nums">
                                      Member แยกบัญชี +{formatMoney(billSplit.memberTotalRevenue)} ฿ (ไม่รวมยอด POS ร้าน &amp; Quest)
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-2 text-right text-rose-600 font-bold whitespace-nowrap tabular-nums">
                                  -{formatMoney(Number(b.discountAmount || 0))} ฿
                                </td>
                                <td className="py-2.5 px-2 text-right font-extrabold text-emerald-700 whitespace-nowrap tabular-nums">
                                  <div>{formatMoney(Number(b.grandTotal || 0))} ฿</div>
                                  {billSplit.memberTotalRevenue > 0 && (
                                    <div className="text-[10px] font-semibold text-stone-500">
                                      POS ร้าน {formatMoney(billSplit.posStoreRevenue)} ฿ · Member {formatMoney(billSplit.memberTotalRevenue)} ฿
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 px-2 text-right">
                                  <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                                    {b.pendingDelete && (
                                      <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-extrabold">
                                        รออนุมัติลบ
                                      </span>
                                    )}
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
                                      <span>{isFullAdmin ? 'ลบบิล' : b.pendingDelete ? 'รออนุมัติ' : 'แจ้งลบบิล'}</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* History of Weekly POS Sales Submissions */}
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold text-lg text-red-950 flex items-center gap-2">
                        <Receipt className="w-5 h-5 text-amber-600" />
                        <span>
                          ประวัติการส่งยอดขาย POS ประจำสัปดาห์ ({scopedWeeklySubmissions.length} รอบ)
                        </span>
                      </h3>
                      <p className="text-xs text-stone-500">
                        สามารถกด &quot;+ เลือกบิลส่งเพิ่มเติม&quot; เพื่อเพิ่มบิลตกหล่นเข้ารอบที่ส่งแล้ว หรือเปิดดู/คัดลอกรูปสรุปส่งไลน์ได้ทันที
                      </p>
                    </div>
                  </div>

                  {scopedWeeklySubmissions.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/40 py-8 text-center text-xs text-stone-500 font-semibold">
                      ยังไม่มีประวัติการส่งยอดขาย POS ประจำสัปดาห์ — ติ๊กเลือกบิลด้านบนแล้วกด &quot;ส่งยอดขาย POS ประจำสัปดาห์&quot; ได้เลย
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {scopedWeeklySubmissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2.5 py-0.5 rounded-lg bg-[#240707] text-amber-300 text-xs font-extrabold">
                                  {sub.weekLabel}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold">
                                  {sub.storeName}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-extrabold tabular-nums">
                                  {sub.billCount} บิล
                                </span>
                                {sub.hasAdditionalBills && (
                                  <span className="px-2.5 py-0.5 rounded-lg bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-bold">
                                    มีส่งบิลเพิ่มเติมโดย {sub.lastAddedBy || '-'} ({sub.lastAddedAt || ''})
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-stone-500 font-semibold">
                                ส่งยอดโดย <span className="text-stone-800 font-bold">{sub.submittedBy}</span> · เมื่อ {sub.submittedAt}
                                {sub.note ? (
                                  <span className="ml-2 text-amber-800">
                                    · หมายเหตุ: {sub.note}
                                  </span>
                                ) : null}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openWeeklyPosSubmitModal(sub.id)}
                                className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>เลือกบิลส่งเพิ่มเติม</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onPreviewWeeklyPosSaleImage(sub)}
                                className="px-3 py-1.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-100 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ImageIcon className="w-3.5 h-3.5 text-amber-300" />
                                <span>ดูรูปสรุป &amp; คัดลอกรูป</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePosSubmission(sub)}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                title="ลบประวัตินี้"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>ลบ</span>
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                            <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-3 py-2">
                              <div className="text-[10px] font-bold text-emerald-700">
                                ยอดขาย POS ร้าน
                              </div>
                              <div className="font-extrabold text-emerald-900 tabular-nums">
                                {formatMoney(sub.posStoreRevenue)} ฿
                              </div>
                            </div>
                            <div className="rounded-xl bg-red-950 text-amber-100 border border-amber-500/40 px-3 py-2">
                              <div className="text-[10px] font-bold text-amber-300">
                                ยอด Member แยก
                              </div>
                              <div className="font-extrabold tabular-nums">
                                {formatMoney(sub.memberRevenue)} ฿
                              </div>
                            </div>
                            <div className="rounded-xl bg-rose-50/80 border border-rose-200 px-3 py-2">
                              <div className="text-[10px] font-bold text-rose-700">
                                ส่วนลดรวม
                              </div>
                              <div className="font-extrabold text-rose-800 tabular-nums">
                                -{formatMoney(sub.discountAmount)} ฿
                              </div>
                            </div>
                            <div className="rounded-xl bg-amber-50/80 border border-amber-200 px-3 py-2">
                              <div className="text-[10px] font-bold text-amber-800">
                                ค่าถุง ({sub.bagCount} ใบ)
                              </div>
                              <div className="font-extrabold text-amber-900 tabular-nums">
                                {formatMoney(sub.bagCost)} ฿
                              </div>
                            </div>
                            <div className="rounded-xl bg-stone-100 border border-stone-300 px-3 py-2">
                              <div className="text-[10px] font-bold text-stone-600">
                                ยอดชำระสุทธิรวม
                              </div>
                              <div className="font-extrabold text-red-950 tabular-nums">
                                {formatMoney(sub.grandTotal)} ฿
                              </div>
                            </div>
                          </div>

                          {Array.isArray(sub.storeBreakdown) &&
                            sub.storeBreakdown.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {sub.storeBreakdown.map((sb) => (
                                  <span
                                    key={sb.storeId}
                                    className="px-2.5 py-1 rounded-lg bg-stone-50 border border-stone-200 text-[11px] font-semibold text-stone-700 tabular-nums"
                                  >
                                    {sb.storeName}: {sb.billCount} บิล · POS {formatMoney(sb.posStoreRevenue)} ฿
                                    {sb.memberRevenue > 0
                                      ? ` · Member ${formatMoney(sb.memberRevenue)} ฿`
                                      : ''}
                                  </span>
                                ))}
                              </div>
                            )}

                          {Array.isArray(sub.billNos) && sub.billNos.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-100">
                              <span className="text-[11px] font-bold text-stone-500 mr-1">
                                เลขบิลที่ส่ง:
                              </span>
                              {sub.billNos.slice(0, 24).map((bno, idx) => (
                                <span
                                  key={`${bno}-${idx}`}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold tabular-nums"
                                >
                                  {bno}
                                </span>
                              ))}
                              {sub.billNos.length > 24 && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                                  + อีก {sub.billNos.length - 24} บิล
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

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
                                {formatMoney(Number(log.grandTotal || 0))} ฿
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
                    <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold tabular-nums">
                      <span className="text-amber-800">
                        ต้นทุน Stock ร้าน: {formatMoney(totalRegularStockSpend)} ฿
                      </span>
                      {totalEventStockInBillView > 0 && (
                        <>
                          <span className="text-stone-300">·</span>
                          <span className="text-rose-700">
                            ซื้อออก Event (ไม่รวมต้นทุนร้าน):{' '}
                            {formatMoney(totalEventStockInBillView)} ฿
                          </span>
                        </>
                      )}
                    </div>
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
                                <span>{log.storeName}</span>
                                {log.isEventPurchase && (
                                  <span className="block text-[10px] font-bold text-rose-700 mt-0.5">
                                    ซื้อออก Event (ไม่หักต้นทุนร้าน)
                                  </span>
                                )}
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
                                  {formatMoney(Number(log.grandTotal || 0))} ฿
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
                                        ภาษี 5% (+{formatMoney(taxDiff)} ฿)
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
                              {formatMoney(Number(d.grandTotal || 0))} ฿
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

          {/* ==================== TAB 4: EVENT COST ==================== */}
          {activeTab === 'event_cost' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#fffdf8] rounded-3xl border border-rose-300/80 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-800">
                    ยอดรวมต้นทุน Event (ช่วงวันที่ที่เลือก)
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-rose-700 mt-2 tabular-nums">
                    {formatMoney(totalEventCostTab)} ฿
                  </p>
                  <p className="text-[11px] font-semibold text-stone-500 mt-1">
                    จาก {filteredEventStockLogs.length} บิล · ไม่ถูกหักเป็นต้นทุนร้านในงบกำไรขาดทุน
                  </p>
                </div>

                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    จำนวนวัตถุดิบรวมเพื่อออก Event
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-red-950 mt-2 tabular-nums">
                    {totalEventPiecesTab.toLocaleString('th-TH')} ชิ้น
                  </p>
                  <p className="text-[11px] font-semibold text-stone-500 mt-1">
                    รวมทุกบิลที่ติ๊ก &quot;ซื้อออก Event&quot;
                  </p>
                </div>

                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    ร้านค้าที่มีการเบิกออก Event
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-amber-700 mt-2 tabular-nums">
                    {eventStoreBreakdown.length} ร้าน
                  </p>
                  <p className="text-[11px] font-semibold text-stone-500 mt-1">
                    จากสิทธิ์การดูทั้งหมด {permittedStores.length} ร้าน
                  </p>
                </div>
              </div>

              {eventStoreBreakdown.length > 0 && (
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-5 shadow-xs space-y-3">
                  <h3 className="font-extrabold text-base text-red-950">
                    ยอดรวมต้นทุน Event แยกตามร้านค้า
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {eventStoreBreakdown.map((row) => (
                      <div
                        key={`event-store-${row.store.id}`}
                        className="rounded-2xl border border-rose-200 bg-rose-50/40 p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <StoreLogo store={row.store} sizeClass="w-8 h-8" />
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-red-950 truncate">
                              {row.store.name}
                            </p>
                            <p className="text-[11px] text-stone-500 tabular-nums">
                              {row.count} บิล · {row.pieces} ชิ้น
                            </p>
                          </div>
                        </div>
                        <p className="text-base font-extrabold text-rose-700 tabular-nums pt-1 border-t border-rose-200/70">
                          {formatMoney(row.cost)} ฿
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-lg text-red-950">
                      รายการบิล Stock ที่ซื้อออก Event
                    </h3>
                    <p className="text-xs text-slate-500">
                      พบ {filteredEventStockLogs.length} รายการ ตามช่วงวันที่ ร้านค้า และรายชื่อที่เลือก
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-rose-700 tabular-nums">
                    รวมยอด Event: {formatMoney(totalEventCostTab)} ฿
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
                      {filteredEventStockLogs.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-slate-400">
                            ไม่พบบิล Stock ที่ติ๊ก &quot;ซื้อออก Event&quot; ในช่วงวันที่ที่เลือก
                          </td>
                        </tr>
                      ) : (
                        filteredEventStockLogs.map((log) => (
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
                            <td className="py-2.5 px-2 text-right font-bold whitespace-nowrap tabular-nums">
                              {log.totalPieces} ชิ้น
                            </td>
                            <td className="py-2.5 px-2 text-right font-extrabold text-rose-700 whitespace-nowrap tabular-nums">
                              <div>
                                {formatMoney(Number(log.grandTotal || 0))} ฿
                              </div>
                              {log.vatExempt ? (
                                <span className="block text-[10px] font-bold text-emerald-600">
                                  ยกเว้นภาษี 5%
                                </span>
                              ) : null}
                            </td>
                            <td className="py-2.5 px-2 text-center whitespace-nowrap">
                              {log.pendingDelete ? (
                                <span className="text-rose-700 font-bold text-[11px]">
                                  รออนุมัติลบ
                                </span>
                              ) : (
                                <span className="text-rose-700 font-bold text-[11px]">
                                  ซื้อออก Event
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
            </div>
          )}

          {/* ==================== TAB 5: WEEKLY PROFIT SHARE (ADMIN ONLY) ==================== */}
          {activeTab === 'weekly_share' && isFullAdmin && (() => {
            const ruleStoreIds = new Set(
              effectiveShareRules.map((r) => r.storeId)
            );
            const weeklyUnsubmittedOrders = (shopOrders || []).filter(
              (o) =>
                ruleStoreIds.has(o.storeId) &&
                o.status === 'paid' &&
                !submittedOrderSubmissionMap.has(Number(o.id)) &&
                isIsoInDateRange(o.paidAt || o.createdAt, startDate, endDate)
            );
            const weeklyUnsubmittedPosRev = weeklyUnsubmittedOrders.reduce(
              (s, o) => s + splitShopOrderRevenue(o).posStoreRevenue,
              0
            );
            const weeklyUnsubmittedGrandTotal = weeklyUnsubmittedOrders.reduce(
              (s, o) => s + Number(o.grandTotal || 0),
              0
            );
            return (
            <div className="space-y-6">
              {/* Control Card: Configure Rules, Quick Add POS Store & Calculate Button */}
              <div className="bg-[#fffdf8] rounded-3xl border-2 border-amber-400/75 p-6 shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CalendarRange className="w-5 h-5 text-red-800" />
                      <h2 className="text-lg font-extrabold text-red-950">
                        งบกำไรขาดทุน Week ({effectiveShareRules.length} ร้าน)
                      </h2>
                    </div>
                    <p className="text-xs text-stone-600">
                      ช่วงวันที่ที่เลือก:{' '}
                      <strong className="text-red-900">
                        {startDate && endDate
                          ? `${formatThaiDateFromDateKey(startDate)} - ${formatThaiDateFromDateKey(endDate)}`
                          : startDate
                            ? `ตั้งแต่ ${formatThaiDateFromDateKey(startDate)}`
                            : endDate
                              ? `ถึง ${formatThaiDateFromDateKey(endDate)}`
                              : 'ทั้งหมดในระบบ'}
                      </strong>{' '}
                      · คำนวณเฉพาะบิล POS ที่กดส่งยอดแล้วเท่านั้น · เพิ่มร้านจากใน POS ตั้งค่าอัตราส่วนแบ่ง (%) และเลือกผู้รับเงินจากรายชื่อในระบบได้
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (showRuleEditor) {
                          setShowRuleEditor(false);
                        } else {
                          openRuleEditor();
                        }
                      }}
                      className={`px-4 py-3 rounded-2xl border text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer transition-all ${
                        showRuleEditor
                          ? 'bg-[#240707] text-amber-300 border-amber-400'
                          : 'bg-amber-50 hover:bg-amber-100 text-red-950 border-amber-400'
                      }`}
                    >
                      <Settings2 className="w-4 h-4" />
                      <span>
                        {showRuleEditor
                          ? 'ปิดหน้าตั้งค่าส่วนแบ่ง'
                          : 'ตั้งค่าอัตราส่วนแบ่ง & รายชื่อ'}
                      </span>
                    </button>
                    {shareDraft && (
                      <button
                        type="button"
                        onClick={() => setShareDraft(null)}
                        className="px-4 py-3 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                      >
                        ล้างตัวอย่าง
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCalculateWeeklySharePreview}
                      className="px-6 py-3 rounded-2xl bg-gradient-to-r from-red-800 via-red-700 to-red-800 hover:from-red-700 hover:to-red-600 text-amber-100 border border-amber-400/60 text-sm font-extrabold flex items-center gap-2 shadow-md cursor-pointer"
                    >
                      <Calculator className="w-4 h-4 text-amber-300" />
                      <span>คำนวณส่วนแบ่ง</span>
                    </button>
                  </div>
                </div>

                {weeklyUnsubmittedOrders.length > 0 && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        ช่วงวันที่นี้มีบิล POS ที่ยังไม่ได้ส่งยอด {weeklyUnsubmittedOrders.length} บิล (POS ร้าน {formatMoney(weeklyUnsubmittedPosRev)} ฿ · รวมบิล {formatMoney(weeklyUnsubmittedGrandTotal)} ฿) — ระบบจะไม่นำยอดบิลเหล่านี้มารวมในงบกำไรขาดทุน Week จนกว่าจะกดส่งยอด
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('pos_sale')}
                      className="px-3 py-1.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-100 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 text-amber-300" />
                      <span>ไปส่งยอด POS Sale</span>
                    </button>
                  </div>
                )}

                {/* Active POS Stores Bar + Quick Add POS Store */}
                <div className="pt-3.5 border-t border-amber-200/80 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-extrabold text-red-950 mr-1">
                      ร้านค้าจาก POS ที่คำนวณอยู่:
                    </span>
                    {effectiveShareRules.map((r) => {
                      const sDef =
                        allPosStores.find((s) => s.id === r.storeId) ||
                        STOCK_STORES[0];
                      return (
                        <span
                          key={r.storeId}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-300 text-xs font-extrabold text-red-950"
                        >
                          <StoreLogo store={sDef} sizeClass="w-4 h-4" />
                          <span>{r.storeName}</span>
                          <span className="text-[10px] font-bold text-stone-500">
                            ({r.recipients.length} คน)
                          </span>
                        </span>
                      );
                    })}
                  </div>

                  {allPosStores.some(
                    (s) => !effectiveShareRules.some((r) => r.storeId === s.id)
                  ) && (
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                      <select
                        value={quickAddPosStoreId}
                        onChange={(e) => setQuickAddPosStoreId(e.target.value)}
                        className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-red-950"
                      >
                        <option value="">
                          -- เลือกร้านจากใน POS เพื่อเพิ่ม (
                          {
                            allPosStores.filter(
                              (s) =>
                                !effectiveShareRules.some(
                                  (r) => r.storeId === s.id
                                )
                            ).length
                          }
                          ) --
                        </option>
                        {allPosStores
                          .filter(
                            (s) =>
                              !effectiveShareRules.some(
                                (r) => r.storeId === s.id
                              )
                          )
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={!quickAddPosStoreId}
                        onClick={() => handleQuickAddPosStore(quickAddPosStoreId)}
                        className="px-3.5 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-40 disabled:cursor-not-allowed text-amber-200 border border-amber-400/50 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>เพิ่มร้านจาก POS</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Editable Profit-Share Ratio & System Recipient Configurator */}
              {showRuleEditor && (
                <div className="rounded-3xl bg-[#240707] text-amber-50 border-2 border-amber-500/60 p-6 shadow-xl space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-amber-500/35">
                    <div>
                      <h3 className="text-lg font-extrabold text-amber-300 flex items-center gap-2">
                        <Settings2 className="w-5 h-5" />
                        <span>
                          ตั้งค่าอัตราส่วนแบ่งกำไรขาดทุน &amp; รายชื่อผู้รับเงินส่วนแบ่ง
                        </span>
                      </h3>
                      <p className="text-xs text-amber-100/75 mt-0.5">
                        เพิ่มร้านค้าจากใน POS เลือกรูปแบบหารเท่ากันหรือกำหนด % เอง (รวม 100%) และเลือกผู้รับเงินจากรายชื่อพนักงานในระบบเท่านั้น
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftShareRules(getDefaultWeeklyShareRuleConfigs());
                          setRuleEditorError('');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#380b0b] hover:bg-red-900 text-amber-200 border border-amber-500/40 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>รีเซ็ตค่าเริ่มต้น</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveRuleEditor}
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-300/60 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-md cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>บันทึกกติกาส่วนแบ่ง</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick 1-Click Add POS Stores Inside Editor */}
                  {allPosStores.some(
                    (s) => !draftShareRules.some((r) => r.storeId === s.id)
                  ) && (
                    <div className="rounded-2xl bg-[#380b0b] border border-amber-400/50 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-extrabold text-amber-300">
                          เพิ่มร้านค้าจากระบบ POS เข้ารายการแบ่งกำไรขาดทุน:
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={addStoreSelection}
                            onChange={(e) => setAddStoreSelection(e.target.value)}
                            className="rounded-xl border border-amber-500/40 bg-[#240707] text-amber-100 px-3 py-1.5 text-xs font-bold"
                          >
                            <option value="">-- เลือกร้านค้าใน POS --</option>
                            {allPosStores
                              .filter(
                                (s) =>
                                  !draftShareRules.some(
                                    (r) => r.storeId === s.id
                                  )
                              )
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            disabled={!addStoreSelection}
                            onClick={() => handleAddStoreToRules()}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-red-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>เพิ่มร้านที่เลือก</span>
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {allPosStores
                          .filter(
                            (s) =>
                              !draftShareRules.some((r) => r.storeId === s.id)
                          )
                          .map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => handleAddStoreToRules(s.id)}
                              className="px-3 py-1.5 rounded-xl bg-[#240707] hover:bg-red-800 text-amber-200 border border-amber-500/40 text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                            >
                              <StoreLogo store={s} sizeClass="w-5 h-5" />
                              <span>+ {s.name}</span>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  {ruleEditorError && (
                    <div className="p-3.5 rounded-2xl bg-rose-950/90 border border-rose-400 text-rose-100 text-xs font-extrabold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                      <span>{ruleEditorError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 text-stone-900">
                    {draftShareRules.map((rule) => {
                      const storeDef =
                        allPosStores.find((s) => s.id === rule.storeId) ||
                        STOCK_STORES[0];
                      const existingNamesLower = new Set(
                        rule.recipients.map((r) => r.name.trim().toLowerCase())
                      );
                      const availableUsers = sortedSystemUsers.filter(
                        (u) =>
                          !existingNamesLower.has(
                            String(u.name || '').trim().toLowerCase()
                          )
                      );
                      const pctSum =
                        Math.round(
                          rule.recipients.reduce(
                            (s, r) => s + Number(r.percent || 0),
                            0
                          ) * 100
                        ) / 100;
                      const isPctValid =
                        rule.isEqualSplit || Math.abs(pctSum - 100) <= 0.05;

                      return (
                        <div
                          key={rule.storeId}
                          className="rounded-3xl bg-[#fffdf8] border-2 border-amber-300 p-5 space-y-4 shadow-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-200">
                            <div className="flex items-center gap-3">
                              <StoreLogo store={storeDef} sizeClass="w-10 h-10" />
                              <div>
                                <h4 className="text-base font-extrabold text-red-950">
                                  {rule.storeName}
                                </h4>
                                <p className="text-[11px] font-bold text-stone-500">
                                  ร้านจาก POS · ผู้รับส่วนแบ่ง {rule.recipients.length} คน
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {draftShareRules.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveStoreFromRules(rule.storeId)
                                  }
                                  className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
                                  title="นำร้านนี้ออกจากการคำนวณส่วนแบ่ง"
                                >
                                  นำร้านออก
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Split Mode Selector */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex rounded-xl bg-amber-100/80 p-1 border border-amber-300">
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleStoreSplitMode(rule.storeId, true)
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                                  rule.isEqualSplit
                                    ? 'bg-red-800 text-amber-200 shadow-xs'
                                    : 'text-stone-700 hover:text-red-950'
                                }`}
                              >
                                แบ่งเท่ากันอัตโนมัติ
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleStoreSplitMode(
                                    rule.storeId,
                                    false
                                  )
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                                  !rule.isEqualSplit
                                    ? 'bg-red-800 text-amber-200 shadow-xs'
                                    : 'text-stone-700 hover:text-red-950'
                                }`}
                              >
                                กำหนดสัดส่วน (%) เอง
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              {!rule.isEqualSplit && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleEqualizeStorePercents(rule.storeId)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold cursor-pointer"
                                >
                                  เฉลี่ยเท่ากัน
                                </button>
                              )}
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold tabular-nums border ${
                                  isPctValid
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : 'bg-rose-100 text-rose-800 border-rose-300'
                                }`}
                              >
                                รวม {rule.isEqualSplit ? 100 : pctSum}%
                              </span>
                            </div>
                          </div>

                          {/* Recipients List with Editable % */}
                          <div className="space-y-2">
                            {rule.recipients.map((rec) => (
                              <div
                                key={`${rule.storeId}_${rec.name}`}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50/55 border border-amber-200"
                              >
                                <span className="text-xs sm:text-sm font-extrabold text-red-950 truncate flex-1">
                                  {rec.name}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    disabled={rule.isEqualSplit}
                                    value={Number(rec.percent || 0)}
                                    onChange={(e) =>
                                      handleUpdateRecipientPercent(
                                        rule.storeId,
                                        rec.name,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-20 text-right rounded-lg border border-amber-300 bg-white disabled:bg-stone-100 disabled:text-stone-600 px-2 py-1 text-xs font-extrabold text-red-950 tabular-nums"
                                  />
                                  <span className="text-xs font-bold text-stone-500">
                                    %
                                  </span>
                                  <button
                                    type="button"
                                    disabled={rule.recipients.length <= 1}
                                    onClick={() =>
                                      handleRemoveRecipientFromStore(
                                        rule.storeId,
                                        rec.name
                                      )
                                    }
                                    className="p-1.5 rounded-lg text-stone-400 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                    title="นำรายชื่อนี้ออก"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Add Recipient Strictly From System Users */}
                          <div className="pt-2 border-t border-amber-200/80 flex flex-wrap sm:flex-nowrap items-center gap-2">
                            <select
                              value={selectedAddUserByStore[rule.storeId] || ''}
                              onChange={(e) =>
                                setSelectedAddUserByStore((prev) => ({
                                  ...prev,
                                  [rule.storeId]: e.target.value,
                                }))
                              }
                              className="flex-1 min-w-0 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-stone-800"
                            >
                              <option value="">
                                -- เลือกรายชื่อพนักงานในระบบเพื่อเพิ่ม ({availableUsers.length}) --
                              </option>
                              {availableUsers.map((u) => (
                                <option key={String(u.id)} value={u.name}>
                                  {u.name} ({u.role})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!selectedAddUserByStore[rule.storeId]}
                              onClick={() =>
                                handleAddRecipientToStore(rule.storeId)
                              }
                              className="px-3.5 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-40 disabled:cursor-not-allowed text-amber-200 text-xs font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>เพิ่มผู้รับเงิน</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Draft Preview (Before Admin Confirmation) */}
              {shareDraft && (
                <div className="rounded-3xl bg-[#240707] text-amber-50 border-2 border-amber-400 p-6 shadow-xl space-y-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-amber-500/35">
                    <div>
                      <span className="inline-block px-3 py-1 rounded-full bg-amber-400 text-red-950 text-[11px] font-extrabold mb-2">
                        ตัวอย่างก่อนบันทึกจริง — รอ Admin กดยืนยันยอด
                      </span>
                      <h3 className="text-xl font-extrabold text-amber-200">
                        งบส่วนแบ่งตามสัดส่วน ({shareDraft.rangeLabel})
                      </h3>
                      <p className="text-xs text-amber-100/75 mt-0.5">
                        ตรวจสอบรายได้ POS ต้นทุน Stock ต้นทุนถุง และส่วนแบ่งของแต่ละร้านให้เรียบร้อยก่อนกด &quot;ยืนยันยอด&quot;
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isSavingWeeklyShare}
                      onClick={async () => {
                        if (isSavingWeeklyShare) return;
                        setIsSavingWeeklyShare(true);
                        try {
                          const ok = await onConfirmWeeklyProfitShare({
                            startDate: shareDraft.startDate,
                            endDate: shareDraft.endDate,
                            rangeLabel: shareDraft.rangeLabel,
                            stores: shareDraft.stores,
                            recipientTotals: shareDraft.recipientTotals,
                            totalPosRevenue: shareDraft.totalPosRevenue,
                            totalStockCost: shareDraft.totalStockCost,
                            totalBagCost: shareDraft.totalBagCost,
                            totalNetProfit: shareDraft.totalNetProfit,
                          });
                          if (ok) {
                            setShareDraft(null);
                            setTimeout(() => {
                              weeklyHistoryRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            }, 80);
                          }
                        } finally {
                          setIsSavingWeeklyShare(false);
                        }
                      }}
                      className="px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed text-white border border-emerald-300/60 text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg shrink-0 cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>
                        {isSavingWeeklyShare
                          ? 'กำลังบันทึกข้อมูล...'
                          : 'ยืนยันยอด (บันทึกข้อมูลจริง)'}
                      </span>
                    </button>
                  </div>

                  {/* Summary Totals Bar */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-[#380b0b] border border-amber-500/30 p-4">
                      <p className="text-[11px] font-bold text-amber-200/75">
                        รายได้ POS รวม ({shareDraft.stores.length} ร้าน)
                      </p>
                      <p className="text-xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                        +{formatMoney(shareDraft.totalPosRevenue)} ฿
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#380b0b] border border-amber-500/30 p-4">
                      <p className="text-[11px] font-bold text-amber-200/75">
                        ต้นทุน Stock รวม
                      </p>
                      <p className="text-xl font-extrabold text-rose-400 mt-1 tabular-nums">
                        -{formatMoney(shareDraft.totalStockCost)} ฿
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#380b0b] border border-amber-500/30 p-4">
                      <p className="text-[11px] font-bold text-amber-200/75">
                        ต้นทุนถุงรวม
                      </p>
                      <p className="text-xl font-extrabold text-amber-300 mt-1 tabular-nums">
                        -{formatMoney(shareDraft.totalBagCost)} ฿
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#380b0b] border border-amber-400/50 p-4">
                      <p className="text-[11px] font-bold text-amber-200/75">
                        กำไรสุทธิรวมรอแบ่ง
                      </p>
                      <p
                        className={`text-xl font-extrabold mt-1 tabular-nums ${
                          shareDraft.totalNetProfit >= 0
                            ? 'text-emerald-300'
                            : 'text-rose-400'
                        }`}
                      >
                        {formatMoney(shareDraft.totalNetProfit)} ฿
                      </p>
                    </div>
                  </div>

                  {/* Proportional Store Cards */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 text-stone-900">
                    {shareDraft.stores.map((st) => renderProportionalStoreCard(st))}
                  </div>

                  {/* Per-Recipient Aggregate Payout Summary */}
                  <div className="rounded-2xl bg-[#fffdf8] text-stone-900 border border-amber-300 p-5 space-y-3">
                    <h4 className="font-extrabold text-base text-red-950 flex items-center gap-2">
                      <Users className="w-4 h-4 text-red-700" />
                      <span>สรุปรายได้ส่วนแบ่งรวมรายบุคคล (ตัวอย่างก่อนยืนยัน)</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {shareDraft.recipientTotals.map((rec) => (
                        <div
                          key={rec.name}
                          className="rounded-2xl border border-amber-200 bg-amber-50/45 p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-sm text-red-950 truncate">
                              {rec.name}
                            </span>
                            <span
                              className={`text-sm font-extrabold tabular-nums shrink-0 ${
                                rec.totalShare >= 0
                                  ? 'text-emerald-700'
                                  : 'text-red-700'
                              }`}
                            >
                              {formatMoney(rec.totalShare)} ฿
                            </span>
                          </div>
                          <div className="space-y-1 pt-1.5 border-t border-amber-200/70 text-[11px]">
                            {rec.breakdown.map((b) => (
                              <div
                                key={`${rec.name}_${b.storeId}`}
                                className="flex justify-between text-stone-600"
                              >
                                <span>{b.storeName}:</span>
                                <span className="font-bold tabular-nums">
                                  {formatMoney(b.amount)} ฿
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Confirmed Saved History */}
              {(() => {
                const activeWeeklyShares = (weeklyProfitShares || []).filter(
                  (s) => !s.isDeleted
                );
                const deletedWeeklyShares = (weeklyProfitShares || []).filter(
                  (s) => Boolean(s.isDeleted)
                );
                return (
                  <>
                    <div
                      ref={weeklyHistoryRef}
                      className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-extrabold text-lg text-red-950">
                            ประวัติงบกำไรขาดทุน Week (บันทึกยืนยันแล้ว)
                          </h3>
                          <p className="text-xs text-stone-500">
                            รายการทั้งหมด {activeWeeklyShares.length} รอบที่ Admin กดยืนยันยอดแล้ว
                          </p>
                        </div>
                      </div>

                      {activeWeeklyShares.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-amber-300 py-12 text-center text-sm text-stone-400 font-semibold">
                          ยังไม่มีงบกำไรขาดทุน Week ที่ยืนยันยอดแล้ว — กด &quot;คำนวณส่วนแบ่ง&quot; ด้านบนแล้วกด &quot;ยืนยันยอด&quot;
                        </div>
                      ) : (
                        <div className="space-y-5">
                          {activeWeeklyShares.map((share) => (
                            <div
                              key={share.id}
                              className="rounded-3xl border-2 border-amber-300/80 bg-amber-50/30 p-5 space-y-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-amber-200">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-extrabold">
                                      ยืนยันยอดแล้ว
                                    </span>
                                    <h4 className="text-base font-extrabold text-red-950">
                                      รอบวันที่ {share.rangeLabel}
                                    </h4>
                                  </div>
                                  <p className="text-xs text-stone-500 mt-0.5">
                                    ยืนยันโดย <strong>{share.confirmedBy}</strong> เมื่อ{' '}
                                    {share.confirmedAt}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-3 py-1 rounded-xl bg-white border border-amber-200 text-xs font-extrabold text-red-950 tabular-nums">
                                    กำไรสุทธิรวม: {formatMoney(share.totalNetProfit)} ฿
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteShare(share)}
                                    className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>ลบประวัติ</span>
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                                {(share.stores || []).map((st) =>
                                  renderProportionalStoreCard(st)
                                )}
                              </div>

                              <div className="rounded-2xl bg-white border border-amber-200 p-4 space-y-2.5">
                                <p className="text-xs font-extrabold text-red-950">
                                  สรุปยอดรับสุทธิรายบุคคลในรอบนี้
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                                  {(share.recipientTotals || []).map((rec) => (
                                    <div
                                      key={`${share.id}_${rec.name}`}
                                      className="rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                                    >
                                      <span className="font-bold text-stone-800 truncate">
                                        {rec.name}
                                      </span>
                                      <span
                                        className={`font-extrabold tabular-nums shrink-0 ${
                                          rec.totalShare >= 0
                                            ? 'text-emerald-700'
                                            : 'text-red-700'
                                        }`}
                                      >
                                        {formatMoney(rec.totalShare)} ฿
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Deleted Weekly Profit Share Audit Trail */}
                    <div className="bg-[#fffdf8] rounded-3xl border border-rose-200 p-6 shadow-xs space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
                            <UserCheck className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-base text-red-950">
                              ประวัติการลบงบกำไรขาดทุน Week ({deletedWeeklyShares.length} รายการ)
                            </h3>
                            <p className="text-xs text-stone-500">
                              แสดงรายการที่ถูกลบออก พร้อมชื่อผู้ดำเนินการลบและวันเวลาที่ลบ
                            </p>
                          </div>
                        </div>
                      </div>

                      {deletedWeeklyShares.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-rose-200 py-8 text-center text-xs text-stone-400 font-semibold">
                          ยังไม่มีประวัติการลบงบกำไรขาดทุน Week
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {deletedWeeklyShares.map((share) => (
                            <div
                              key={`deleted_${share.id}`}
                              className="rounded-2xl border border-rose-200 bg-rose-50/45 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                            >
                              <div className="space-y-1 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 font-extrabold text-[11px]">
                                    ลบ โดย {share.deletedBy || 'Admin'}
                                  </span>
                                  <span className="font-extrabold text-sm text-red-950">
                                    รอบวันที่ {share.rangeLabel}
                                  </span>
                                  {share.deletedAt && (
                                    <span className="text-stone-500 font-semibold">
                                      ลบเมื่อ {share.deletedAt}
                                    </span>
                                  )}
                                </div>
                                <p className="text-stone-600">
                                  ยืนยันเดิมโดย <strong>{share.confirmedBy}</strong> ({share.confirmedAt}) · จำนวน {(share.stores || []).length} ร้าน
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                                <span className="px-2.5 py-1 rounded-xl bg-white border border-amber-200 font-bold text-emerald-700 tabular-nums">
                                  POS +{formatMoney(share.totalPosRevenue)} ฿
                                </span>
                                <span className="px-2.5 py-1 rounded-xl bg-white border border-amber-200 font-bold text-red-700 tabular-nums">
                                  ต้นทุน -{formatMoney(share.totalStockCost + share.totalBagCost)} ฿
                                </span>
                                <span className="px-3 py-1 rounded-xl bg-white border border-rose-200 font-extrabold text-red-950 tabular-nums">
                                  สุทธิ {formatMoney(share.totalNetProfit)} ฿
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
            );
          })()}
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
                  {formatMoney(Number(confirmDeleteBill.grandTotal || 0))} ฿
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
                  {formatMoney(Number(confirmDeleteStockLog.grandTotal || 0))} ฿ ({confirmDeleteStockLog.totalPieces} ชิ้น)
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

      {/* Confirm Delete Saved Weekly Profit Share Modal */}
      {confirmDeleteShare && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-red-400 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-700 border border-red-200 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-red-950">
                    ยืนยันการลบประวัติสรุปงบรายสัปดาห์
                  </h3>
                  <p className="text-xs text-stone-500">
                    รอบวันที่ {confirmDeleteShare.rangeLabel} · ระบบจะบันทึกชื่อผู้ลบไว้ในประวัติการลบ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteShare(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteShare(null)}
                className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = confirmDeleteShare.id;
                  setConfirmDeleteShare(null);
                  onDeleteWeeklyProfitShare(targetId);
                }}
                className="px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-amber-100 border border-amber-400/50 text-xs font-extrabold cursor-pointer"
              >
                ยืนยันลบประวัติ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Weekly POS Sale Submit & Additional Bills Modal */}
      {showWeeklyPosSubmitModal && (() => {
        const selectedSet = new Set(selectedPosBillIds);
        const existingTargetSub = weeklyPosTargetSubmissionId
          ? weeklyPosSaleSubmissions.find(
              (s) => Number(s.id) === Number(weeklyPosTargetSubmissionId)
            ) || null
          : null;
        const alreadyInTargetIds = new Set<number>(
          (existingTargetSub?.orderIds || []).map(Number)
        );

        const baseScopeBills = (() => {
          if (weeklyPosModalScope === 'filtered') return filteredPaidBills;
          if (weeklyPosModalScope === 'unsubmitted') {
            return allPermittedPaidBills.filter(
              (b) => !submittedOrderSubmissionMap.has(Number(b.id))
            );
          }
          if (weeklyPosModalScope === 'selected') {
            return allPermittedPaidBills.filter((b) =>
              selectedSet.has(Number(b.id))
            );
          }
          return allPermittedPaidBills;
        })();

        const modalVisibleBills = baseScopeBills.filter((b) => {
          if (!weeklyPosModalSearch.trim()) return true;
          const q = weeklyPosModalSearch.trim().toLowerCase();
          return (
            String(b.billNo || '').toLowerCase().includes(q) ||
            String(b.customerName || '').toLowerCase().includes(q) ||
            String(b.staffName || '').toLowerCase().includes(q) ||
            String(b.storeName || '').toLowerCase().includes(q)
          );
        });

        const selectableModalBills = modalVisibleBills.filter(
          (b) => !alreadyInTargetIds.has(Number(b.id))
        );
        const checkedSelectableCount = selectableModalBills.filter((b) =>
          selectedSet.has(Number(b.id))
        ).length;
        const allModalChecked =
          selectableModalBills.length > 0 &&
          checkedSelectableCount === selectableModalBills.length;
        const someModalChecked =
          checkedSelectableCount > 0 && !allModalChecked;

        const toggleAllInModal = () => {
          if (selectableModalBills.length === 0) return;
          const ids = selectableModalBills.map((b) => Number(b.id));
          if (allModalChecked) {
            const drop = new Set(ids);
            setSelectedPosBillIds((prev) =>
              prev.filter((id) => !drop.has(Number(id)))
            );
          } else {
            setSelectedPosBillIds((prev) => {
              const next = new Set(prev.map(Number));
              ids.forEach((id) => next.add(id));
              return Array.from(next);
            });
          }
        };

        const chosenOrdersForSubmit = selectedPosBillIds
          .map((id) => allPermittedPaidBillById.get(Number(id)))
          .filter((o): o is ShopOrder => Boolean(o))
          .filter((o) => !alreadyInTargetIds.has(Number(o.id)));

        const chosenPosStoreRev = chosenOrdersForSubmit.reduce(
          (s, o) => s + splitShopOrderRevenue(o).posStoreRevenue,
          0
        );
        const chosenMemberRev = chosenOrdersForSubmit.reduce(
          (s, o) => s + splitShopOrderRevenue(o).memberTotalRevenue,
          0
        );
        const chosenDiscount = chosenOrdersForSubmit.reduce(
          (s, o) => s + Number(o.discountAmount || 0),
          0
        );
        const chosenBagCost = chosenOrdersForSubmit.reduce(
          (s, o) =>
            s +
            Number(
              o.bagCost !== undefined
                ? o.bagCost
                : Number(o.bagCount || 0) * BAG_UNIT_PRICE
            ),
          0
        );
        const chosenGrandTotal = chosenOrdersForSubmit.reduce(
          (s, o) => s + Number(o.grandTotal || 0),
          0
        );

        const handleConfirmWeeklyPosSubmit = async () => {
          if (isSubmittingWeeklyPos || chosenOrdersForSubmit.length === 0) {
            return;
          }
          setIsSubmittingWeeklyPos(true);
          try {
            const targetStoreName =
              effectiveStoreFilter === 'all'
                ? 'ทุกร้านค้า'
                : targetStores[0]?.name || effectiveStoreFilter;
            const ok = await onSubmitWeeklyPosSale({
              orders: chosenOrdersForSubmit,
              weekLabel: weeklyPosWeekLabel,
              startDate,
              endDate,
              storeId: effectiveStoreFilter,
              storeName: targetStoreName,
              note: weeklyPosNote,
              targetSubmissionId: existingTargetSub ? existingTargetSub.id : null,
            });
            if (ok) {
              setSelectedPosBillIds([]);
              setShowWeeklyPosSubmitModal(false);
              setWeeklyPosTargetSubmissionId(null);
              setWeeklyPosNote('');
            }
          } finally {
            setIsSubmittingWeeklyPos(false);
          }
        };

        const unsubmittedCount = allPermittedPaidBills.filter(
          (b) => !submittedOrderSubmissionMap.has(Number(b.id))
        ).length;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
            <div className="bg-[#fffdf8] w-full max-w-3xl max-h-[92vh] rounded-3xl border-2 border-amber-400 shadow-2xl flex flex-col overflow-hidden">
              <div className="px-6 py-4 bg-[#240707] text-amber-50 border-b border-amber-500/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500 text-red-950 flex items-center justify-center shrink-0">
                    <Send className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-amber-200">
                      {existingTargetSub
                        ? 'เลือกบิลส่งเพิ่มเติม (ยอดขาย POS ประจำสัปดาห์)'
                        : 'ส่งยอดขาย POS ประจำสัปดาห์'}
                    </h3>
                    <p className="text-xs text-amber-100/75">
                      เลือกบิลที่ต้องการส่ง หรือกด &quot;ติ๊กทั้งหมด&quot; แล้วระบบจะสรุปยอดและสร้างรูปส่งไลน์ให้อัตโนมัติ
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWeeklyPosSubmitModal(false)}
                  className="p-1.5 rounded-xl text-amber-200/70 hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4">
                {/* Mode Toggle: New Round vs Append to Existing Round */}
                {weeklyPosSaleSubmissions.length > 0 && (
                  <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setWeeklyPosTargetSubmissionId(null)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                          !existingTargetSub
                            ? 'bg-red-800 text-amber-100 shadow-xs'
                            : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
                        }`}
                      >
                        ส่งยอดรอบใหม่
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWeeklyPosTargetSubmissionId(
                            weeklyPosTargetSubmissionId ||
                              weeklyPosSaleSubmissions[0]?.id ||
                              null
                          )
                        }
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                          existingTargetSub
                            ? 'bg-red-800 text-amber-100 shadow-xs'
                            : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
                        }`}
                      >
                        ส่งบิลเพิ่มเติมเข้ารอบเดิม ({weeklyPosSaleSubmissions.length} รอบ)
                      </button>
                    </div>

                    {existingTargetSub && (
                      <div>
                        <label className="block text-[11px] font-bold text-stone-600 mb-1">
                          เลือกรอบส่งยอดที่จะเพิ่มบิลเข้าไป
                        </label>
                        <select
                          value={existingTargetSub.id}
                          onChange={(e) =>
                            setWeeklyPosTargetSubmissionId(Number(e.target.value))
                          }
                          className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-red-950 focus:outline-none"
                        >
                          {weeklyPosSaleSubmissions.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.weekLabel} · {s.storeName} (มีแล้ว {s.billCount} บิล · {formatMoney(s.grandTotal)} ฿)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {/* Week Label & Note */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {!existingTargetSub ? (
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-extrabold text-red-950">
                          ชื่อรอบสัปดาห์ / ช่วงวันที่ส่งยอด
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const wb = getSunSatWeekBounds(new Date());
                              setWeeklyPosWeekLabel(
                                `${formatThaiDateFromDateKey(wb.startKey)} - ${formatThaiDateFromDateKey(wb.endKey)}`
                              );
                            }}
                            className="px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-[10px] font-bold text-amber-900 cursor-pointer"
                          >
                            สัปดาห์นี้
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const wb = getPreviousSunSatWeekBounds(new Date());
                              setWeeklyPosWeekLabel(
                                `${formatThaiDateFromDateKey(wb.startKey)} - ${formatThaiDateFromDateKey(wb.endKey)}`
                              );
                            }}
                            className="px-2 py-0.5 rounded-md bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700 cursor-pointer"
                          >
                            สัปดาห์ก่อน
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={weeklyPosWeekLabel}
                        onChange={(e) => setWeeklyPosWeekLabel(e.target.value)}
                        placeholder="เช่น สัปดาห์ 1 (1 - 7 ธ.ค. 69)"
                        className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-xs">
                      <div className="font-extrabold text-sky-900">
                        กำลังส่งเพิ่มเติมเข้ารอบ: {existingTargetSub.weekLabel}
                      </div>
                      <div className="text-[11px] text-sky-700 mt-0.5">
                        มีบิลในรอบนี้แล้ว {existingTargetSub.billCount} บิล · ระบบจะคำนวณยอดรวมใหม่ให้อัตโนมัติ
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-extrabold text-red-950 mb-1">
                      หมายเหตุเพิ่มเติม (ถ้ามี)
                    </label>
                    <input
                      type="text"
                      value={weeklyPosNote}
                      onChange={(e) => setWeeklyPosNote(e.target.value)}
                      placeholder="เช่น ส่งครบทุกร้านแล้ว / เพิ่มบิลค้างส่ง"
                      className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                </div>

                {/* Bill Picker Scope & Search */}
                <div className="rounded-2xl border border-amber-300/80 bg-white overflow-hidden">
                  <div className="p-3 bg-stone-50 border-b border-stone-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setWeeklyPosModalScope('unsubmitted')}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                            weeklyPosModalScope === 'unsubmitted'
                              ? 'bg-[#240707] text-amber-300'
                              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          ยังไม่เคยส่งยอด ({unsubmittedCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setWeeklyPosModalScope('filtered')}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                            weeklyPosModalScope === 'filtered'
                              ? 'bg-[#240707] text-amber-300'
                              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          ตามตัวกรองหน้าหลัก ({filteredPaidBills.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setWeeklyPosModalScope('selected')}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                            weeklyPosModalScope === 'selected'
                              ? 'bg-[#240707] text-amber-300'
                              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          ที่ติ๊กไว้ ({chosenOrdersForSubmit.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setWeeklyPosModalScope('all_permitted')}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                            weeklyPosModalScope === 'all_permitted'
                              ? 'bg-[#240707] text-amber-300'
                              : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          ทั้งหมดในร้านที่มีสิทธิ์ ({allPermittedPaidBills.length})
                        </button>
                      </div>

                      <div className="relative w-full sm:w-56">
                        <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={weeklyPosModalSearch}
                          onChange={(e) => setWeeklyPosModalSearch(e.target.value)}
                          placeholder="ค้นหาเลขบิล, ลูกค้า, ร้าน..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          ref={(el) => {
                            if (el) el.indeterminate = someModalChecked;
                          }}
                          checked={allModalChecked}
                          disabled={selectableModalBills.length === 0}
                          onChange={toggleAllInModal}
                          className="w-4 h-4 rounded border-amber-500 text-red-800 focus:ring-amber-500 cursor-pointer accent-red-800"
                        />
                        <span className="text-xs font-extrabold text-red-950">
                          ติ๊กทั้งหมดในรายการนี้ ({selectableModalBills.length} บิล)
                        </span>
                      </label>

                      {selectedPosBillIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedPosBillIds([])}
                          className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          ล้างที่ติ๊กทั้งหมด
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto divide-y divide-stone-100">
                    {modalVisibleBills.length === 0 ? (
                      <div className="py-8 text-center text-xs text-stone-400 font-semibold">
                        ไม่พบบิลในหมวดที่เลือก
                      </div>
                    ) : (
                      modalVisibleBills.map((b) => {
                        const isAlreadyInTarget = alreadyInTargetIds.has(
                          Number(b.id)
                        );
                        const isChecked =
                          isAlreadyInTarget || selectedSet.has(Number(b.id));
                        const otherSubs =
                          submittedOrderSubmissionMap.get(Number(b.id)) || [];
                        const billSplit = splitShopOrderRevenue(b);
                        return (
                          <label
                            key={b.id}
                            className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs ${
                              isAlreadyInTarget
                                ? 'bg-slate-50 opacity-65 cursor-not-allowed'
                                : isChecked
                                  ? 'bg-amber-50/75 hover:bg-amber-100/60 cursor-pointer'
                                  : 'hover:bg-stone-50 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                disabled={isAlreadyInTarget}
                                onChange={() => {
                                  if (isAlreadyInTarget) return;
                                  const numId = Number(b.id);
                                  setSelectedPosBillIds((prev) =>
                                    prev.includes(numId)
                                      ? prev.filter((id) => id !== numId)
                                      : [...prev, numId]
                                  );
                                }}
                                className="w-4 h-4 mt-0.5 rounded border-amber-500 text-red-800 focus:ring-amber-500 accent-red-800"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-extrabold text-slate-900">
                                    {b.billNo}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-700 text-[10px] font-bold">
                                    {b.storeName}
                                  </span>
                                  {isAlreadyInTarget ? (
                                    <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-extrabold">
                                      อยู่ในรอบนี้แล้ว
                                    </span>
                                  ) : otherSubs.length > 0 ? (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                      ส่งแล้ว ({otherSubs[0].weekLabel})
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                      ยังไม่ส่งยอด
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-stone-500 truncate">
                                  ลูกค้า: {b.customerName} · รับบิล: {b.staffName || '-'} · {b.createdTime || ''}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <div className="font-extrabold text-emerald-700">
                                {formatMoney(Number(b.grandTotal || 0))} ฿
                              </div>
                              {billSplit.memberTotalRevenue > 0 && (
                                <div className="text-[10px] text-stone-500 font-semibold">
                                  POS {formatMoney(billSplit.posStoreRevenue)} ฿ · Mem {formatMoney(billSplit.memberTotalRevenue)} ฿
                                </div>
                              )}
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Live Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  <div className="rounded-xl bg-[#240707] text-amber-100 px-3 py-2">
                    <div className="text-[10px] text-amber-300/80 font-bold">
                      {existingTargetSub ? 'บิลที่เลือกเพิ่ม' : 'บิลที่เลือกส่ง'}
                    </div>
                    <div className="font-extrabold text-sm tabular-nums">
                      {chosenOrdersForSubmit.length} บิล
                      {existingTargetSub
                        ? ` (รวม ${existingTargetSub.billCount + chosenOrdersForSubmit.length})`
                        : ''}
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2">
                    <div className="text-[10px] text-emerald-700 font-bold">
                      ยอดขาย POS ร้าน
                    </div>
                    <div className="font-extrabold text-emerald-900 tabular-nums">
                      {formatMoney(chosenPosStoreRev)} ฿
                    </div>
                  </div>
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2">
                    <div className="text-[10px] text-red-700 font-bold">
                      ยอด Member แยก
                    </div>
                    <div className="font-extrabold text-red-900 tabular-nums">
                      {formatMoney(chosenMemberRev)} ฿
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
                    <div className="text-[10px] text-amber-800 font-bold">
                      ส่วนลด / ค่าถุง
                    </div>
                    <div className="font-extrabold text-amber-950 tabular-nums">
                      -{formatMoney(chosenDiscount)} / {formatMoney(chosenBagCost)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-stone-100 border border-stone-300 px-3 py-2">
                    <div className="text-[10px] text-stone-600 font-bold">
                      รวมชำระสุทธิ
                    </div>
                    <div className="font-extrabold text-red-950 tabular-nums">
                      {formatMoney(chosenGrandTotal)} ฿
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold text-stone-500">
                  {chosenOrdersForSubmit.length > 500
                    ? 'จำกัดสูงสุด 500 บิลต่อ 1 รอบส่งยอด กรุณาลดจำนวนบิลหรือแยกส่งรอบใหม่'
                    : 'กดยืนยันเพื่อบันทึกประวัติลงระบบและสร้างรูปสรุปยอดขาย POS ประจำสัปดาห์'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowWeeklyPosSubmitModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={
                      isSubmittingWeeklyPos ||
                      chosenOrdersForSubmit.length === 0 ||
                      chosenOrdersForSubmit.length > 500
                    }
                    onClick={handleConfirmWeeklyPosSubmit}
                    className="px-5 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-50 disabled:cursor-not-allowed text-amber-100 border border-amber-400/60 text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Send className="w-4 h-4 text-amber-300" />
                    <span>
                      {isSubmittingWeeklyPos
                        ? 'กำลังบันทึก...'
                        : existingTargetSub
                          ? `ยืนยันส่งบิลเพิ่มเติม (${chosenOrdersForSubmit.length} บิล)`
                          : `ยืนยันส่งยอดขาย POS (${chosenOrdersForSubmit.length} บิล)`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Confirm Delete Weekly POS Sale Submission Modal */}
      {confirmDeletePosSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-red-400 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-700 border border-red-200 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-red-950">
                    ยืนยันการลบประวัติส่งยอดขาย POS
                  </h3>
                  <p className="text-xs text-stone-500">
                    {confirmDeletePosSubmission.weekLabel} · {confirmDeletePosSubmission.storeName} ({confirmDeletePosSubmission.billCount} บิล)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeletePosSubmission(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeletePosSubmission(null)}
                className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = confirmDeletePosSubmission.id;
                  setConfirmDeletePosSubmission(null);
                  onDeleteWeeklyPosSale(targetId);
                }}
                className="px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-amber-100 border border-amber-400/50 text-xs font-extrabold cursor-pointer"
              >
                ยืนยันลบประวัติ
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
