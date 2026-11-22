import { splitShopOrderRevenue } from '../data/catalogs';
import type { ShopOrder, StoreQuestConfig } from '../types';
import {
  formatThaiDateFromDateKey,
  getSunSatWeekBounds,
  toLocalDateStr,
} from './payroll';

export interface StoreQuestMetrics {
  posRevenue: number;
  paidOrderCount: number;
  excludedMemberRevenue: number;
  excludedMemberCount: number;
  periodLabel: string;
  progressPct: number;
  barWidthPct: number;
  isCompleted: boolean;
}

export function resolveQuestDateBounds(cfg: StoreQuestConfig): {
  startDate: string;
  endDate: string;
  label: string;
} {
  const now = new Date();
  const todayStr = toLocalDateStr(now);

  if (cfg.dateScope === 'today') {
    return {
      startDate: todayStr,
      endDate: todayStr,
      label: `วันนี้ (${formatThaiDateFromDateKey(todayStr)})`,
    };
  }
  if (cfg.dateScope === 'month') {
    const firstDay = toLocalDateStr(
      new Date(now.getFullYear(), now.getMonth(), 1)
    );
    return {
      startDate: firstDay,
      endDate: todayStr,
      label: `เดือนนี้ (${formatThaiDateFromDateKey(firstDay)} - ${formatThaiDateFromDateKey(todayStr)})`,
    };
  }
  if (cfg.dateScope === 'all') {
    return {
      startDate: '',
      endDate: '',
      label: 'สะสมทั้งหมดในระบบ',
    };
  }
  if (cfg.dateScope === 'custom') {
    const start = cfg.startDate || '';
    const end = cfg.endDate || '';
    const label =
      start && end
        ? `${formatThaiDateFromDateKey(start)} - ${formatThaiDateFromDateKey(end)}`
        : start
          ? `ตั้งแต่ ${formatThaiDateFromDateKey(start)}`
          : end
            ? `ถึง ${formatThaiDateFromDateKey(end)}`
            : 'กำหนดช่วงวันเอง (ทั้งหมด)';
    return { startDate: start, endDate: end, label };
  }

  const wb = getSunSatWeekBounds(now);
  return {
    startDate: wb.startKey,
    endDate: wb.endKey,
    label: `รอบสัปดาห์นี้ (อา.-ส. · ${wb.thaiRangeLabel})`,
  };
}

export function isOrderIsoInQuestRange(
  isoStr: string | undefined,
  startDate: string,
  endDate: string
): boolean {
  if (!startDate && !endDate) return true;
  if (!isoStr) return true;
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return true;
  const key = toLocalDateStr(parsed);
  if (startDate && key < startDate) return false;
  if (endDate && key > endDate) return false;
  return true;
}

export function computeStoreQuestMetrics(
  cfg: StoreQuestConfig,
  shopOrders: ShopOrder[]
): StoreQuestMetrics {
  const bounds = resolveQuestDateBounds(cfg);
  let posRevenue = 0;
  let paidOrderCount = 0;
  let excludedMemberRevenue = 0;
  let excludedMemberCount = 0;

  (shopOrders || []).forEach((ord) => {
    if (ord.storeId !== cfg.storeId || ord.status !== 'paid') return;
    if (
      !isOrderIsoInQuestRange(
        ord.paidAt || ord.createdAt,
        bounds.startDate,
        bounds.endDate
      )
    ) {
      return;
    }
    const split = splitShopOrderRevenue(ord);
    posRevenue += split.posStoreRevenue;
    excludedMemberRevenue += split.memberTotalRevenue;
    excludedMemberCount += split.memberNewCount + split.memberRenewCount;
    if (split.posStoreRevenue > 0 || split.memberTotalRevenue === 0) {
      paidOrderCount += 1;
    }
  });

  const activeTarget = Math.max(0, Number(cfg.targetAmount || 0));
  const progressPct =
    activeTarget > 0
      ? Math.min(999.9, (posRevenue / activeTarget) * 100)
      : posRevenue > 0
        ? 100
        : 0;
  const barWidthPct = Math.min(100, Math.max(0, progressPct));
  const isCompleted = activeTarget > 0 && posRevenue >= activeTarget;

  return {
    posRevenue,
    paidOrderCount,
    excludedMemberRevenue,
    excludedMemberCount,
    periodLabel: bounds.label,
    progressPct,
    barWidthPct,
    isCompleted,
  };
}
