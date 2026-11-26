import { splitShopOrderRevenue } from '../data/catalogs';
import type {
  GoldTaelConfig,
  GoldTaelRedemption,
  Member,
  ShopOrder,
} from '../types';
import {
  formatThaiDateFromDateKey,
  getPreviousSunSatWeekBounds,
  getSunSatWeekBounds,
  toLocalDateStr,
} from './payroll';

export type CustomerAccumulationPeriodPreset =
  | 'all'
  | 'today'
  | 'this_week'
  | 'prev_week'
  | 'month'
  | 'custom';

export interface MemberPeriodOrderDetail {
  order: ShopOrder;
  posSpend: number;
  excludedMemberFee: number;
  dateKey: string;
  timestampMs: number;
}

export interface MemberStoreBreakdownRow {
  storeId: string;
  storeName: string;
  orderCount: number;
  totalSpend: number;
}

export interface MemberAccumulationRow {
  rank: number;
  member: Member;
  periodPosSpend: number;
  periodExcludedMemberFee: number;
  periodOrderCount: number;
  periodEarnedTaels: number;
  periodOrders: MemberPeriodOrderDetail[];
  periodStoreBreakdown: MemberStoreBreakdownRow[];
  lastOrderIso: string;
  lifetimePosSpend: number;
  lifetimeOrderCount: number;
  lifetimeEarnedTaels: number;
  redeemedTaels: number;
  remainingTaels: number;
  remainderBahtTowardNextTael: number;
  bahtNeededForNextTael: number;
}

export function resolveAccumulationPeriodBounds(
  preset: CustomerAccumulationPeriodPreset,
  customStart: string,
  customEnd: string
): { startDate: string; endDate: string; label: string } {
  const now = new Date();
  const todayStr = toLocalDateStr(now);

  if (preset === 'today') {
    return {
      startDate: todayStr,
      endDate: todayStr,
      label: `วันนี้ (${formatThaiDateFromDateKey(todayStr)})`,
    };
  }
  if (preset === 'this_week') {
    const wb = getSunSatWeekBounds(now);
    return {
      startDate: wb.startKey,
      endDate: wb.endKey,
      label: `สัปดาห์นี้ (${wb.thaiRangeLabel})`,
    };
  }
  if (preset === 'prev_week') {
    const pb = getPreviousSunSatWeekBounds(now);
    return {
      startDate: pb.startKey,
      endDate: pb.endKey,
      label: `สัปดาห์ก่อน (${pb.thaiRangeLabel})`,
    };
  }
  if (preset === 'month') {
    const firstDay = toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
    return {
      startDate: firstDay,
      endDate: todayStr,
      label: `เดือนนี้ (${formatThaiDateFromDateKey(firstDay)} - ${formatThaiDateFromDateKey(todayStr)})`,
    };
  }
  if (preset === 'custom') {
    const start = customStart || '';
    const end = customEnd || '';
    const label =
      start && end
        ? `${formatThaiDateFromDateKey(start)} - ${formatThaiDateFromDateKey(end)}`
        : start
          ? `ตั้งแต่ ${formatThaiDateFromDateKey(start)}`
          : end
            ? `ถึง ${formatThaiDateFromDateKey(end)}`
            : 'กำหนดช่วงวันที่เอง (ทั้งหมด)';
    return { startDate: start, endDate: end, label };
  }

  return {
    startDate: '',
    endDate: '',
    label: 'สะสมทั้งหมดทุกช่วงเวลา',
  };
}

export function getOrderDateKeyAndMs(ord: Pick<ShopOrder, 'paidAt' | 'createdAt'>): {
  dateKey: string;
  timestampMs: number;
} {
  const iso = ord.paidAt || ord.createdAt;
  if (!iso) return { dateKey: '', timestampMs: 0 };
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return { dateKey: '', timestampMs: 0 };
  return {
    dateKey: toLocalDateStr(parsed),
    timestampMs: parsed.getTime(),
  };
}

export function isDateKeyInPeriod(
  dateKey: string,
  startDate: string,
  endDate: string
): boolean {
  if (!startDate && !endDate) return true;
  if (!dateKey) return false;
  if (startDate && dateKey < startDate) return false;
  if (endDate && dateKey > endDate) return false;
  return true;
}

export function matchOrderToMember(
  order: Pick<ShopOrder, 'memberId' | 'customerName'>,
  members: Member[]
): Member | null {
  if (!members || members.length === 0) return null;
  const rawMemberId = String(order.memberId ?? '').trim();
  if (rawMemberId) {
    const byId = members.find((m) => String(m.id) === rawMemberId);
    if (byId) return byId;
  }
  const cleanCustomer = String(order.customerName || '')
    .trim()
    .toLowerCase();
  if (!cleanCustomer) return null;

  const byName = members.find(
    (m) => String(m.name || '').trim().toLowerCase() === cleanCustomer
  );
  if (byName) return byName;

  const byCode = members.find(
    (m) => String(m.code || '').trim().toLowerCase() === cleanCustomer
  );
  return byCode || null;
}

export function calculateEarnedTaels(
  spendAmount: number,
  bahtPerTael: number
): number {
  const rate = Math.max(1, Math.round(Number(bahtPerTael) || 1000));
  const safeSpend = Math.max(0, Number(spendAmount) || 0);
  return Math.floor(safeSpend / rate);
}

export function buildMemberPosAccumulations(params: {
  members: Member[];
  shopOrders: ShopOrder[];
  redemptions: GoldTaelRedemption[];
  goldTaelConfig: GoldTaelConfig;
  startDate: string;
  endDate: string;
  storeId?: string;
}): MemberAccumulationRow[] {
  const {
    members,
    shopOrders,
    redemptions,
    goldTaelConfig,
    startDate,
    endDate,
    storeId = 'all',
  } = params;

  const rate = Math.max(1, Math.round(Number(goldTaelConfig?.bahtPerTael) || 1000));
  const cycleStartMsRaw = goldTaelConfig?.activeCycleStartIso
    ? new Date(goldTaelConfig.activeCycleStartIso).getTime()
    : 0;
  const cycleStartMs = Number.isFinite(cycleStartMsRaw) ? cycleStartMsRaw : 0;

  const redeemedByMemberId = new Map<number, number>();
  (redemptions || []).forEach((r) => {
    const mid = Number(r.memberId);
    if (!Number.isFinite(mid)) return;
    if (cycleStartMs > 0) {
      const rIso = String(r.redeemedAtIso || '');
      const rMs = rIso ? new Date(rIso).getTime() : 0;
      if (rMs > 0 && rMs < cycleStartMs) return;
      if (!rIso && Number(r.id) > 0 && Number(r.id) < cycleStartMs * 1000) return;
    }
    redeemedByMemberId.set(
      mid,
      (redeemedByMemberId.get(mid) || 0) + Math.max(0, Number(r.taelsSpent || 0))
    );
  });

  const statsMap = new Map<
    number,
    {
      member: Member;
      periodPosSpend: number;
      periodExcludedMemberFee: number;
      periodOrderCount: number;
      periodOrders: MemberPeriodOrderDetail[];
      storeMap: Map<string, MemberStoreBreakdownRow>;
      lastOrderIso: string;
      lastOrderMs: number;
      lifetimePosSpend: number;
      lifetimeOrderCount: number;
    }
  >();

  (members || []).forEach((m) => {
    statsMap.set(m.id, {
      member: m,
      periodPosSpend: 0,
      periodExcludedMemberFee: 0,
      periodOrderCount: 0,
      periodOrders: [],
      storeMap: new Map(),
      lastOrderIso: '',
      lastOrderMs: 0,
      lifetimePosSpend: 0,
      lifetimeOrderCount: 0,
    });
  });

  (shopOrders || []).forEach((ord) => {
    if (ord.status !== 'paid') return;
    if (ord.accumulationDeleted) return;
    const matchedMember = matchOrderToMember(ord, members);
    if (!matchedMember) return;
    const bucket = statsMap.get(matchedMember.id);
    if (!bucket) return;

    const split = splitShopOrderRevenue(ord);
    const posSpend = Math.max(0, Number(split.posStoreRevenue || 0));
    const excludedMemberFee = Math.max(0, Number(split.memberTotalRevenue || 0));

    const { dateKey, timestampMs } = getOrderDateKeyAndMs(ord);

    // Current-cycle totals for Gold Tael balance (resets on Admin-confirmed monthly reset)
    if (posSpend > 0 && (cycleStartMs <= 0 || timestampMs >= cycleStartMs)) {
      bucket.lifetimePosSpend += posSpend;
      bucket.lifetimeOrderCount += 1;
    }

    if (storeId !== 'all' && ord.storeId !== storeId) return;

    if (!isDateKeyInPeriod(dateKey, startDate, endDate)) return;

    if (posSpend > 0) {
      bucket.periodPosSpend += posSpend;
      bucket.periodOrderCount += 1;
    }
    bucket.periodExcludedMemberFee += excludedMemberFee;

    bucket.periodOrders.push({
      order: ord,
      posSpend,
      excludedMemberFee,
      dateKey,
      timestampMs,
    });

    if (posSpend > 0) {
      const existingStore = bucket.storeMap.get(ord.storeId);
      if (existingStore) {
        existingStore.orderCount += 1;
        existingStore.totalSpend += posSpend;
      } else {
        bucket.storeMap.set(ord.storeId, {
          storeId: ord.storeId,
          storeName: ord.storeName || ord.storeId,
          orderCount: 1,
          totalSpend: posSpend,
        });
      }
    }

    if (timestampMs >= bucket.lastOrderMs) {
      bucket.lastOrderMs = timestampMs;
      bucket.lastOrderIso = ord.paidAt || ord.createdAt || '';
    }
  });

  const rows: MemberAccumulationRow[] = Array.from(statsMap.values()).map((b) => {
    const lifetimeEarnedTaels = calculateEarnedTaels(b.lifetimePosSpend, rate);
    const periodEarnedTaels = calculateEarnedTaels(b.periodPosSpend, rate);
    const redeemedTaels = redeemedByMemberId.get(b.member.id) || 0;
    const remainingTaels = Math.max(0, lifetimeEarnedTaels - redeemedTaels);
    const remainderBahtTowardNextTael = b.lifetimePosSpend % rate;
    const bahtNeededForNextTael =
      remainderBahtTowardNextTael === 0
        ? rate
        : rate - remainderBahtTowardNextTael;

    b.periodOrders.sort((x, y) => y.timestampMs - x.timestampMs);
    const periodStoreBreakdown = Array.from(b.storeMap.values()).sort(
      (x, y) => y.totalSpend - x.totalSpend
    );

    return {
      rank: 0,
      member: b.member,
      periodPosSpend: b.periodPosSpend,
      periodExcludedMemberFee: b.periodExcludedMemberFee,
      periodOrderCount: b.periodOrderCount,
      periodEarnedTaels,
      periodOrders: b.periodOrders,
      periodStoreBreakdown,
      lastOrderIso: b.lastOrderIso,
      lifetimePosSpend: b.lifetimePosSpend,
      lifetimeOrderCount: b.lifetimeOrderCount,
      lifetimeEarnedTaels,
      redeemedTaels,
      remainingTaels,
      remainderBahtTowardNextTael,
      bahtNeededForNextTael,
    };
  });

  // Sort by periodPosSpend desc, then periodOrderCount desc, then lifetimePosSpend desc, then name asc
  rows.sort((a, b) => {
    if (b.periodPosSpend !== a.periodPosSpend) {
      return b.periodPosSpend - a.periodPosSpend;
    }
    if (b.periodOrderCount !== a.periodOrderCount) {
      return b.periodOrderCount - a.periodOrderCount;
    }
    if (b.lifetimePosSpend !== a.lifetimePosSpend) {
      return b.lifetimePosSpend - a.lifetimePosSpend;
    }
    return String(a.member.name || '').localeCompare(
      String(b.member.name || ''),
      'th'
    );
  });

  rows.forEach((r, idx) => {
    r.rank = idx + 1;
  });

  return rows;
}
