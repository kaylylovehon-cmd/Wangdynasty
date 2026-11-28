import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Clock,
  Coins,
  Eye,
  Gift,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Trophy,
  UserCheck,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import {
  GoldTaelsTabContent,
  CustomerAccumulationTabContent,
  CustomerRedemptionsTabContent,
} from './WangdynastyGoldCustomerTabs';
import {
  LS_CUSTOMS_CATALOG,
  calculateWeeklyBaseSalary,
  formatRoleRuleSummaryLabel,
  getDefaultRolePaymentRules,
  getRuleHourlyAverage,
  getRuleMidpointAverage,
  mergeRolePaymentRules,
} from '../data/catalogs';
import type {
  AttendanceLog,
  GoldTaelConfig,
  GoldTaelQuestClaim,
  GoldTaelQuestSubmission,
  GoldTaelRedemption,
  GoldTaelResetLog,
  GoldTaelRewardItem,
  Member,
  PayoutCancelLog,
  PayrollCalculationSummary,
  RolePaymentCalcMode,
  RolePaymentRule,
  SalaryRecord,
  ShopOrder,
  StaffUser,
  WangdynastyTab,
} from '../types';
import {
  type EmployeeWorkSummary,
  buildAttendanceShiftRows,
  buildAttendanceWorkSummaries,
  buildPayrollCalculationSummaryFromRecords,
  doesDateOrWeekOverlapRange,
  formatHoursDuration,
  getPreviousSunSatWeekBounds,
  getSunSatWeekBounds,
  isJobPayrollRole,
  normalizeStaffDisplayName,
  parseDateRangeFromLabel,
  toLocalDateStr,
} from '../utils/payroll';

type PayrollDatePreset = 'this_week' | 'prev_week' | 'today' | 'month' | 'all';

interface WangdynastyViewProps {
  activeTab: WangdynastyTab;
  payoutStatusFilter: 'all' | 'paid' | 'unpaid';
  roles: string[];
  rolePaymentRules: RolePaymentRule[];
  users: StaffUser[];
  salaryRecords: SalaryRecord[];
  attendanceLogs: AttendanceLog[];
  payoutCancelLogs: PayoutCancelLog[];
  lsInventoryBalances: Record<string, number>;
  goldTaelConfig: GoldTaelConfig;
  goldTaelRedemptions: GoldTaelRedemption[];
  goldTaelQuestClaims: GoldTaelQuestClaim[];
  goldTaelQuestSubmissions: GoldTaelQuestSubmission[];
  goldTaelResetLogs: GoldTaelResetLog[];
  members: Member[];
  shopOrders: ShopOrder[];
  isFullAdmin: boolean;
  questSubmissionsFocusNonce?: number;
  onReviewGoldTaelQuestSubmission: (payload: {
    submissionId: number;
    decision: 'approved' | 'rejected';
    reviewNote?: string;
  }) => Promise<boolean>;
  onDeleteGoldTaelQuestSubmission: (submissionId: number) => Promise<void>;
  onSwitchTab: (tab: WangdynastyTab) => void;
  onSetPayoutStatusFilter: (filter: 'all' | 'paid' | 'unpaid') => void;
  onSaveRolePaymentRules: (nextRules: RolePaymentRule[]) => Promise<boolean>;
  onSaveGoldTaelConfig: (nextConfig: GoldTaelConfig) => Promise<boolean>;
  onConfirmMonthlyGoldTaelReset: (payload: {
    cycleMonthKey: string;
    cycleMonthLabel: string;
    affectedMembers: number;
    clearedTaels: number;
    note?: string;
  }) => Promise<boolean>;
  onRedeemGoldTaelReward: (payload: {
    member: Member;
    reward: GoldTaelRewardItem;
    note?: string;
  }) => Promise<boolean>;
  onToggleRedemptionFulfilled: (
    redemptionId: number,
    nextFulfilled: boolean
  ) => Promise<void>;
  onDeleteGoldTaelRedemption: (redemptionId: number) => Promise<void>;
  onToggleQuestClaimFulfilled: (
    claimId: number,
    nextFulfilled: boolean
  ) => Promise<void>;
  onDeleteGoldTaelQuestClaim: (claimId: number) => Promise<void>;
  onDeleteCustomerAccumulationRange: (payload: {
    startDate: string;
    endDate: string;
    storeId: string;
    memberId: number | 'all';
    orderIds?: number[];
    includeRedemptions?: boolean;
  }) => Promise<boolean>;
  onCalculateSalaryNow: (
    startDate: string,
    endDate: string,
    selectedName: string
  ) => Promise<PayrollCalculationSummary | null>;
  onAddManualWeeklySalary: (
    name: string,
    role: string,
    hours: number,
    incentive: number,
    weekDateLabel: string
  ) => void;
  onUpdateSalaryRecordHours: (recId: number, newHours: number) => void;
  onUpdateSalaryRecordBaseSalary: (recId: number, newBase: number) => void;
  onUpdateSalaryRecordIncentive: (recId: number, newInc: number) => void;
  onConfirmSendSalaryToSummary: (recIds: number[]) => void;
  onDeleteSalaryRecord: (recId: number) => void;
  onClearAttendanceLogs: () => void;
  onToggleEmployeePayoutPaid: (employeeName: string) => void;
  onStepLsInventory: (itemId: string, delta: number) => void;
  onSetLsInventory: (itemId: string, val: number) => void;
  onSyncAllLsPurchased: () => void;
}

function isRecordSentToSummary(rec: SalaryRecord): boolean {
  if (typeof rec.sentToSummary === 'boolean') return rec.sentToSummary;
  // Backward compatibility: legacy paid records appear in Summary, legacy unpaid stay pending confirmation
  return Boolean(rec.isPaid);
}

export const WangdynastyView: React.FC<WangdynastyViewProps> = ({
  activeTab,
  payoutStatusFilter,
  roles,
  rolePaymentRules,
  users,
  salaryRecords,
  attendanceLogs,
  payoutCancelLogs,
  lsInventoryBalances,
  goldTaelConfig,
  goldTaelRedemptions,
  goldTaelQuestClaims,
  goldTaelQuestSubmissions,
  goldTaelResetLogs,
  members,
  shopOrders,
  isFullAdmin,
  questSubmissionsFocusNonce,
  onReviewGoldTaelQuestSubmission,
  onDeleteGoldTaelQuestSubmission,
  onSwitchTab,
  onSetPayoutStatusFilter,
  onSaveRolePaymentRules,
  onSaveGoldTaelConfig,
  onConfirmMonthlyGoldTaelReset,
  onRedeemGoldTaelReward,
  onToggleRedemptionFulfilled,
  onDeleteGoldTaelRedemption,
  onToggleQuestClaimFulfilled,
  onDeleteGoldTaelQuestClaim,
  onDeleteCustomerAccumulationRange,
  onCalculateSalaryNow,
  onAddManualWeeklySalary,
  onUpdateSalaryRecordHours,
  onUpdateSalaryRecordBaseSalary,
  onUpdateSalaryRecordIncentive,
  onConfirmSendSalaryToSummary,
  onDeleteSalaryRecord,
  onClearAttendanceLogs,
  onToggleEmployeePayoutPaid,
  onStepLsInventory,
  onSetLsInventory,
  onSyncAllLsPurchased,
}) => {
  const currentWeekBounds = useMemo(() => getSunSatWeekBounds(new Date()), []);
  const previousWeekBounds = useMemo(
    () => getPreviousSunSatWeekBounds(new Date()),
    []
  );

  // Role Payment Rules Editor state
  const mergedRoleRules = useMemo(
    () => mergeRolePaymentRules(roles, rolePaymentRules),
    [roles, rolePaymentRules]
  );
  const [draftRules, setDraftRules] = useState<RolePaymentRule[]>(mergedRoleRules);
  const [rulesDirty, setRulesDirty] = useState(false);
  const [isSavingRules, setIsSavingRules] = useState(false);

  useEffect(() => {
    if (!rulesDirty) {
      setDraftRules(mergedRoleRules);
    }
  }, [mergedRoleRules, rulesDirty]);

  // Last explicit calculation summary & loading flag
  const [lastCalcSummary, setLastCalcSummary] =
    useState<PayrollCalculationSummary | null>(null);
  const [isCalculatingPayroll, setIsCalculatingPayroll] = useState(false);

  // Manual weekly summary entry state
  const [selectedStaffValue, setSelectedStaffValue] = useState('');
  const [customStaffName, setCustomStaffName] = useState('');
  const [manualRoleOverride, setManualRoleOverride] = useState('');
  const [manualHours, setManualHours] = useState(4);
  const [manualIncentive, setManualIncentive] = useState(0);
  const [manualWeekChoice, setManualWeekChoice] = useState<'current' | 'prev'>(
    'current'
  );

  // Shared Payroll & Attendance Filters (Default: Current Sun-Sat Week)
  const [datePreset, setDatePreset] = useState<PayrollDatePreset>('this_week');
  const [isManualDateRange, setIsManualDateRange] = useState(false);
  const [startDate, setStartDate] = useState(currentWeekBounds.startKey);
  const [endDate, setEndDate] = useState(currentWeekBounds.endKey);
  const [selectedEmployeeFilter, setSelectedEmployeeFilter] = useState('all');
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState('');
  const [showZeroHourStaff, setShowZeroHourStaff] = useState(false);

  // Detail modal target for employee hourly & job breakdown (stays live with onSnapshot)
  const [detailTarget, setDetailTarget] = useState<{
    employeeName: string;
    startKey: string;
    endKey: string;
    weekLabel?: string;
    salaryRecordId?: number;
  } | null>(null);

  // Clean normalized system staff list
  const normalizedSystemUsers = useMemo(() => {
    const map = new Map<string, StaffUser>();
    (users || []).forEach((u) => {
      const cleanName = normalizeStaffDisplayName(u.name);
      if (!cleanName) return;
      const key = cleanName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, { ...u, name: cleanName });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
    );
  }, [users]);

  const enabledPayrollRoles = useMemo(
    () => mergedRoleRules.filter((r) => r.enabled).map((r) => r.roleName),
    [mergedRoleRules]
  );

  const resolvedManualStaffName =
    selectedStaffValue === '__custom__'
      ? customStaffName.trim()
      : selectedStaffValue.trim();

  const resolvedManualRole = useMemo(() => {
    if (manualRoleOverride) return manualRoleOverride;
    if (!resolvedManualStaffName) return enabledPayrollRoles[0] || 'บอดี้การ์ด';
    const matched = normalizedSystemUsers.find(
      (u) => u.name.toLowerCase() === resolvedManualStaffName.toLowerCase()
    );
    if (matched && isJobPayrollRole(matched.role, mergedRoleRules)) {
      return matched.role;
    }
    return enabledPayrollRoles[0] || 'บอดี้การ์ด';
  }, [
    manualRoleOverride,
    normalizedSystemUsers,
    resolvedManualStaffName,
    mergedRoleRules,
    enabledPayrollRoles,
  ]);

  const previewBase = calculateWeeklyBaseSalary(
    resolvedManualRole,
    manualHours,
    mergedRoleRules
  );
  const previewNet = previewBase + Math.max(0, Number(manualIncentive) || 0);

  // All selectable employee names for filtering
  const filterNameOptions = useMemo(() => {
    const map = new Map<string, string>();
    normalizedSystemUsers.forEach((u) => {
      map.set(u.name.toLowerCase(), u.name);
    });
    (salaryRecords || []).forEach((r) => {
      const clean = normalizeStaffDisplayName(r.employeeName);
      if (clean) map.set(clean.toLowerCase(), clean);
    });
    (attendanceLogs || []).forEach((l) => {
      const clean = normalizeStaffDisplayName(l.userName);
      if (clean) map.set(clean.toLowerCase(), clean);
    });
    return Array.from(map.values()).sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' })
    );
  }, [normalizedSystemUsers, salaryRecords, attendanceLogs]);

  const handleDatePresetClick = (preset: PayrollDatePreset) => {
    setIsManualDateRange(false);
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'this_week') {
      const wb = getSunSatWeekBounds(now);
      setStartDate(wb.startKey);
      setEndDate(wb.endKey);
    } else if (preset === 'prev_week') {
      const wb = getPreviousSunSatWeekBounds(now);
      setStartDate(wb.startKey);
      setEndDate(wb.endKey);
    } else if (preset === 'today') {
      const today = toLocalDateStr(now);
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(toLocalDateStr(firstDay));
      setEndDate(toLocalDateStr(now));
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  // Hourly work summary per person
  const allWorkSummaries = useMemo(
    () =>
      buildAttendanceWorkSummaries(
        attendanceLogs,
        normalizedSystemUsers,
        startDate,
        endDate,
        Date.now(),
        mergedRoleRules
      ),
    [attendanceLogs, normalizedSystemUsers, startDate, endDate, mergedRoleRules]
  );

  const matchesEmployeeFilter = (rawName: string | undefined): boolean => {
    const clean = normalizeStaffDisplayName(rawName);
    if (selectedEmployeeFilter !== 'all') {
      if (clean.toLowerCase() !== selectedEmployeeFilter.toLowerCase()) {
        return false;
      }
    }
    if (employeeSearchQuery.trim()) {
      const q = employeeSearchQuery.trim().toLowerCase();
      if (!clean.toLowerCase().includes(q)) return false;
    }
    return true;
  };

  const filteredWorkSummaries = useMemo(() => {
    return allWorkSummaries.filter((emp) => {
      if (!matchesEmployeeFilter(emp.employeeName)) return false;
      if (
        !showZeroHourStaff &&
        selectedEmployeeFilter === 'all' &&
        !employeeSearchQuery.trim()
      ) {
        return emp.sessionCount > 0 || emp.totalHours > 0;
      }
      return true;
    });
  }, [
    allWorkSummaries,
    selectedEmployeeFilter,
    employeeSearchQuery,
    showZeroHourStaff,
  ]);

  const detailEmployeeSummary: EmployeeWorkSummary | null = useMemo(() => {
    if (!detailTarget) return null;
    const summaries =
      detailTarget.startKey === startDate && detailTarget.endKey === endDate
        ? allWorkSummaries
        : buildAttendanceWorkSummaries(
            attendanceLogs,
            normalizedSystemUsers,
            detailTarget.startKey,
            detailTarget.endKey,
            Date.now(),
            mergedRoleRules
          );
    return (
      summaries.find(
        (e) =>
          e.employeeName.toLowerCase() ===
          detailTarget.employeeName.toLowerCase()
      ) || {
        employeeName: detailTarget.employeeName,
        primaryRole: '',
        totalHours: 0,
        hoursByRole: {},
        estimatedBaseSalary: 0,
        sessionCount: 0,
        activeNow: false,
        sessions: [],
        rawLogs: [],
      }
    );
  }, [
    detailTarget,
    allWorkSummaries,
    attendanceLogs,
    normalizedSystemUsers,
    startDate,
    endDate,
    mergedRoleRules,
  ]);

  // Filtered salary records for Tab 2 (เงินเดือน)
  const filteredSalaryRecords = useMemo(() => {
    return (salaryRecords || []).filter((rec) => {
      if (!matchesEmployeeFilter(rec.employeeName)) return false;
      if (!doesDateOrWeekOverlapRange(rec.date, startDate, endDate)) return false;
      return true;
    });
  }, [salaryRecords, selectedEmployeeFilter, employeeSearchQuery, startDate, endDate]);

  // Precompute attendance work summaries per distinct week label present in filteredSalaryRecords
  const weeklySummariesByRange = useMemo(() => {
    const map = new Map<string, EmployeeWorkSummary[]>();
    map.set(`${startDate}__${endDate}`, allWorkSummaries);
    filteredSalaryRecords.forEach((rec) => {
      const range = parseDateRangeFromLabel(rec.date, startDate, endDate);
      const cacheKey = `${range.startKey}__${range.endKey}`;
      if (!map.has(cacheKey)) {
        map.set(
          cacheKey,
          buildAttendanceWorkSummaries(
            attendanceLogs,
            normalizedSystemUsers,
            range.startKey,
            range.endKey,
            Date.now(),
            mergedRoleRules
          )
        );
      }
    });
    return map;
  }, [
    filteredSalaryRecords,
    allWorkSummaries,
    attendanceLogs,
    normalizedSystemUsers,
    startDate,
    endDate,
    mergedRoleRules,
  ]);

  const getWorkSummaryForRecord = (
    rec: SalaryRecord
  ): EmployeeWorkSummary | null => {
    const range = parseDateRangeFromLabel(rec.date, startDate, endDate);
    const list =
      weeklySummariesByRange.get(`${range.startKey}__${range.endKey}`) || [];
    const targetName = normalizeStaffDisplayName(rec.employeeName).toLowerCase();
    return (
      list.find((item) => item.employeeName.toLowerCase() === targetName) || null
    );
  };

  const detailSalaryRecord: SalaryRecord | null = useMemo(() => {
    if (!detailTarget) return null;
    if (detailTarget.salaryRecordId !== undefined) {
      const byId = (salaryRecords || []).find(
        (r) => r.id === detailTarget.salaryRecordId
      );
      if (byId) return byId;
    }
    return null;
  }, [detailTarget, salaryRecords]);

  const pendingConfirmIds = useMemo(
    () =>
      filteredSalaryRecords
        .filter((rec) => !isRecordSentToSummary(rec))
        .map((rec) => rec.id),
    [filteredSalaryRecords]
  );

  const totalPendingAllCount = useMemo(
    () => (salaryRecords || []).filter((r) => !isRecordSentToSummary(r)).length,
    [salaryRecords]
  );

  const {
    totalFilteredHours,
    totalFilteredBase,
    totalFilteredIncentive,
    totalFilteredPayrollSum,
    pendingConfirmPayrollSum,
    sentToSummaryPayrollSum,
  } = useMemo(() => {
    let hrs = 0;
    let base = 0;
    let inc = 0;
    let pendingSum = 0;
    let sentSum = 0;
    filteredSalaryRecords.forEach((r) => {
      const rHrs = Number(r.hours ?? 0);
      const rBase =
        r.baseSalary !== undefined ? Number(r.baseSalary) : Number(r.amount || 0);
      const rInc = Number(r.incentive || 0);
      const rNet = rBase + rInc;
      hrs += rHrs;
      base += rBase;
      inc += rInc;
      if (isRecordSentToSummary(r)) {
        sentSum += rNet;
      } else {
        pendingSum += rNet;
      }
    });
    return {
      totalFilteredHours: Math.round(hrs * 100) / 100,
      totalFilteredBase: base,
      totalFilteredIncentive: inc,
      totalFilteredPayrollSum: base + inc,
      pendingConfirmPayrollSum: pendingSum,
      sentToSummaryPayrollSum: sentSum,
    };
  }, [filteredSalaryRecords]);

  // Paired Attendance Shift Rows for Tab 3 (การทำงาน)
  const allShiftRows = useMemo(
    () => buildAttendanceShiftRows(attendanceLogs, startDate, endDate),
    [attendanceLogs, startDate, endDate]
  );

  const filteredShiftRows = useMemo(
    () => allShiftRows.filter((row) => matchesEmployeeFilter(row.employeeName)),
    [allShiftRows, selectedEmployeeFilter, employeeSearchQuery]
  );

  const activeWorkersCount = useMemo(
    () =>
      buildAttendanceShiftRows(attendanceLogs, '', '').filter(
        (r) => r.status === 'active'
      ).length,
    [attendanceLogs]
  );

  // Group CONFIRMED payroll records by employee for Tab 1 (สรุปเงินเดือน)
  interface GroupedPayout {
    employeeName: string;
    weekLabels: Set<string>;
    totalHours: number;
    totalBase: number;
    totalIncentive: number;
    totalNet: number;
    allPaid: boolean;
    paidAt: string;
  }

  const confirmedSummaryRecords = useMemo(
    () => (salaryRecords || []).filter((rec) => isRecordSentToSummary(rec)),
    [salaryRecords]
  );

  const groupedMap = new Map<string, GroupedPayout>();
  confirmedSummaryRecords.forEach((rec) => {
    const cleanName = normalizeStaffDisplayName(rec.employeeName);
    const key = cleanName.toLowerCase();
    if (!key) return;
    const baseSal =
      rec.baseSalary !== undefined
        ? Number(rec.baseSalary)
        : Number(rec.amount || 0);
    const inc = Number(rec.incentive || 0);
    const hrs = Number(rec.hours ?? 0);
    const net = baseSal + inc;

    if (!groupedMap.has(key)) {
      groupedMap.set(key, {
        employeeName: cleanName,
        weekLabels: new Set(rec.date ? [rec.date] : []),
        totalHours: hrs,
        totalBase: baseSal,
        totalIncentive: inc,
        totalNet: net,
        allPaid: Boolean(rec.isPaid),
        paidAt: rec.paidAt || '',
      });
    } else {
      const entry = groupedMap.get(key)!;
      if (rec.date) entry.weekLabels.add(rec.date);
      entry.totalHours = Math.round((entry.totalHours + hrs) * 100) / 100;
      entry.totalBase += baseSal;
      entry.totalIncentive += inc;
      entry.totalNet += net;
      entry.allPaid = entry.allPaid && Boolean(rec.isPaid);
      if (rec.paidAt) entry.paidAt = rec.paidAt;
    }
  });

  const groupedList = Array.from(groupedMap.values());
  let totalPaidSum = 0;
  let totalUnpaidSum = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  groupedList.forEach((g) => {
    if (g.allPaid) {
      totalPaidSum += g.totalNet;
      paidCount++;
    } else {
      totalUnpaidSum += g.totalNet;
      unpaidCount++;
    }
  });

  const filteredGroupedList = groupedList.filter((g) => {
    if (payoutStatusFilter === 'paid') return g.allPaid;
    if (payoutStatusFilter === 'unpaid') return !g.allPaid;
    return true;
  });

  const liveRecordAverageSummary = useMemo(() => {
    if (filteredSalaryRecords.length === 0) return null;
    const rangeLabel =
      startDate && endDate
        ? `${startDate} ถึง ${endDate}`
        : currentWeekBounds.thaiRangeLabel;
    return buildPayrollCalculationSummaryFromRecords(
      filteredSalaryRecords,
      weeklySummariesByRange,
      startDate,
      endDate,
      rangeLabel,
      mergedRoleRules
    );
  }, [
    filteredSalaryRecords,
    weeklySummariesByRange,
    startDate,
    endDate,
    currentWeekBounds.thaiRangeLabel,
    mergedRoleRules,
  ]);

  const activeAverageSummary = lastCalcSummary || liveRecordAverageSummary;

  const handleRunCalculateNow = async (
    targetStart: string = startDate,
    targetEnd: string = endDate,
    targetEmployee: string = selectedEmployeeFilter
  ) => {
    if (isCalculatingPayroll) return;
    setIsCalculatingPayroll(true);
    try {
      const summary = await onCalculateSalaryNow(
        targetStart,
        targetEnd,
        targetEmployee
      );
      if (summary) {
        setLastCalcSummary(summary);
      }
    } finally {
      setIsCalculatingPayroll(false);
    }
  };

  const handleUpdateDraftRule = (
    roleName: string,
    patch: Partial<RolePaymentRule>
  ) => {
    setRulesDirty(true);
    setDraftRules((prev) =>
      prev.map((r) => (r.roleName === roleName ? { ...r, ...patch } : r))
    );
  };

  const handleSaveRulesClick = async (calculateAfter: boolean) => {
    if (isSavingRules) return;
    setIsSavingRules(true);
    try {
      const ok = await onSaveRolePaymentRules(draftRules);
      if (ok) {
        setRulesDirty(false);
        if (calculateAfter) {
          onSwitchTab('payroll');
          await handleRunCalculateNow(startDate, endDate, selectedEmployeeFilter);
        }
      }
    } finally {
      setIsSavingRules(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedManualStaffName) return;
    const weekLabel =
      manualWeekChoice === 'prev'
        ? previousWeekBounds.thaiRangeLabel
        : currentWeekBounds.thaiRangeLabel;

    onAddManualWeeklySalary(
      normalizeStaffDisplayName(resolvedManualStaffName),
      resolvedManualRole,
      Math.max(0, Number(manualHours) || 0),
      Math.max(0, Number(manualIncentive) || 0),
      weekLabel
    );
    setSelectedStaffValue('');
    setCustomStaffName('');
    setManualRoleOverride('');
    setManualIncentive(0);
  };

  const datePresets: { key: PayrollDatePreset; label: string }[] = [
    { key: 'this_week', label: 'รอบนี้ (อา. - ส.)' },
    { key: 'prev_week', label: 'รอบที่แล้ว (อา. - ส.)' },
    { key: 'today', label: 'วันนี้' },
    { key: 'month', label: 'รายเดือน' },
    { key: 'all', label: 'ทั้งหมด' },
  ];

  const renderFilterBar = (showCalcButton: boolean) => (
    <div className="rounded-3xl bg-[#240707] text-amber-50 p-5 shadow-md border border-amber-500/45 space-y-4">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3.5">
          <div>
            <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
              รอบคำนวณ (อาทิตย์ - เสาร์) / ช่วงวันที่
            </label>
            <div className="flex flex-wrap items-center bg-[#380b0b] p-1 rounded-2xl border border-amber-500/30 text-xs font-extrabold gap-1">
              {datePresets.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleDatePresetClick(p.key)}
                  className={`px-3 py-2 rounded-xl cursor-pointer transition-colors ${
                    !isManualDateRange && datePreset === p.key
                      ? 'bg-amber-500 text-red-950'
                      : 'text-amber-200/80 hover:text-white'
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
              className="bg-[#380b0b] border border-amber-500/40 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none"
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
              className="bg-[#380b0b] border border-amber-500/40 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none"
            />
          </div>
        </div>

        {showCalcButton && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3.5 py-2 rounded-2xl bg-[#380b0b] border border-amber-500/35 text-[11px] text-amber-100">
              <span className="font-bold text-amber-300">
                รอบสัปดาห์ปัจจุบัน (อา. - ส.)
              </span>
              <span className="block text-amber-50/90 font-semibold">
                {currentWeekBounds.thaiRangeLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSwitchTab('role_rules')}
              className="px-4 py-3 rounded-2xl bg-[#380b0b] hover:bg-[#4e1212] text-amber-200 border border-amber-400/50 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-300" />
              <span>เงื่อนไขตำแหน่ง (ขั้นต่ำ/สูงสุด)</span>
            </button>
            <button
              type="button"
              disabled={isCalculatingPayroll}
              onClick={() => void handleRunCalculateNow()}
              className="px-5 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-red-950 text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm cursor-pointer whitespace-nowrap"
            >
              <Calculator className="w-4 h-4" />
              <span>
                {isCalculatingPayroll
                  ? 'กำลังคำนวณ...'
                  : 'คำนวณตามเงื่อนไข (รอบ อา. - ส.)'}
              </span>
            </button>
          </div>
        )}
      </div>

      {showCalcButton && (
        <div className="pt-2.5 border-t border-amber-500/20 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-amber-100/80">
          <span className="font-bold text-amber-300">เงื่อนไขตำแหน่งที่ใช้งานอยู่:</span>
          {mergedRoleRules
            .filter((r) => r.enabled)
            .map((r) => (
              <span key={r.roleName} className="tabular-nums">
                <strong className="text-white">{r.roleName}</strong>:{' '}
                {formatRoleRuleSummaryLabel(r)}
              </span>
            ))}
        </div>
      )}

      {/* Employee Name Filter Row */}
      <div className="pt-3 border-t border-amber-500/25 flex flex-wrap items-end gap-3">
        <div className="min-w-[230px]">
          <label className="block text-[11px] font-bold text-amber-300 mb-1">
            เลือกรายชื่อพนักงาน (จากฐานระบบ)
          </label>
          <select
            value={selectedEmployeeFilter}
            onChange={(e) => setSelectedEmployeeFilter(e.target.value)}
            className="w-full bg-[#380b0b] border border-amber-500/40 rounded-xl px-3.5 py-2 text-xs font-bold text-white focus:outline-none cursor-pointer"
          >
            <option value="all">
              พนักงานทั้งหมด ({filterNameOptions.length} คน)
            </option>
            {filterNameOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[220px]">
          <label className="block text-[11px] font-bold text-amber-200/80 mb-1">
            ค้นหาชื่อพนักงาน
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-amber-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={employeeSearchQuery}
              onChange={(e) => setEmployeeSearchQuery(e.target.value)}
              placeholder="พิมพ์ชื่อพนักงานเพื่อค้นหา..."
              className="w-full bg-[#380b0b] border border-amber-500/40 rounded-xl pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-amber-200/45 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {(selectedEmployeeFilter !== 'all' || employeeSearchQuery) && (
          <button
            type="button"
            onClick={() => {
              setSelectedEmployeeFilter('all');
              setEmployeeSearchQuery('');
            }}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-amber-100 cursor-pointer"
          >
            ล้างตัวกรองชื่อ
          </button>
        )}
      </div>
    </div>
  );

  return (
    <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="w-full space-y-5">
        <div className="bg-[#240707]/95 backdrop-blur-md rounded-3xl border border-amber-500/45 p-5 shadow-lg flex flex-wrap items-center justify-between gap-3 text-amber-50">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-200">
              ระบบจัดการ Wangdynasty
            </h1>
            <p className="text-xs sm:text-sm text-amber-100/75 mt-0.5">
              สรุปเงินเดือนรอบวันอาทิตย์ - วันเสาร์, ตรวจสอบเวลาทำงานพนักงาน และเช็ค Stock อู่ LS
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {totalPendingAllCount > 0 && (
              <button
                type="button"
                onClick={() => onSwitchTab('payroll')}
                className="px-4 py-2 rounded-2xl bg-red-800 hover:bg-red-700 border border-amber-400/50 text-amber-200 text-xs font-extrabold cursor-pointer"
              >
                รอยืนยันส่งหน้าสรุป {totalPendingAllCount} รายการ
              </button>
            )}
            {unpaidCount > 0 && (
              <button
                type="button"
                onClick={() => onSwitchTab('summary')}
                className="px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs font-extrabold cursor-pointer"
              >
                รอ Admin จ่ายเงิน {unpaidCount} คน ({totalUnpaidSum.toLocaleString('th-TH')} ฿)
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
          {/* LEFT-SIDE MENU SIDEBAR (Order: 1. สรุปเงินเดือน, 2. เงินเดือน, 3. การทำงาน (Admin), 4. LS stock) */}
          <aside className="w-full lg:w-72 shrink-0 bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-4 shadow-sm lg:sticky lg:top-20 space-y-2 order-first">
            <div className="px-3 py-2 border-b border-amber-200/70">
              <p className="text-xs font-extrabold uppercase tracking-wider text-red-900/60">
                เมนูระบบ Wangdynasty
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => onSwitchTab('summary')}
                className={`w-full px-4 py-3.5 rounded-2xl text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between gap-2 text-left ${
                  activeTab === 'summary'
                    ? 'bg-red-800 text-amber-100 border border-amber-400/50 shadow-sm'
                    : 'text-red-950 hover:bg-red-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <CheckSquare
                    className={`w-5 h-5 ${
                      activeTab === 'summary' ? 'text-amber-300' : 'text-red-700'
                    }`}
                  />
                  <span>1. สรุปเงินเดือน</span>
                </span>
                <div className="flex items-center gap-1.5">
                  {unpaidCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-red-950 text-[10px] font-extrabold">
                      {unpaidCount}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 opacity-60 hidden lg:block" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onSwitchTab('payroll')}
                className={`w-full px-4 py-3.5 rounded-2xl text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between gap-2 text-left ${
                  activeTab === 'payroll'
                    ? 'bg-red-800 text-amber-100 border border-amber-400/50 shadow-sm'
                    : 'text-red-950 hover:bg-red-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Wallet
                    className={`w-5 h-5 ${
                      activeTab === 'payroll' ? 'text-amber-300' : 'text-amber-600'
                    }`}
                  />
                  <span>2. เงินเดือน</span>
                </span>
                <div className="flex items-center gap-1.5">
                  {totalPendingAllCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500 text-red-950 text-[10px] font-extrabold">
                      {totalPendingAllCount}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 opacity-60 hidden lg:block" />
                </div>
              </button>

              {isFullAdmin && (
                <button
                  type="button"
                  onClick={() => onSwitchTab('attendance')}
                  className={`w-full px-4 py-3.5 rounded-2xl text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between gap-2 text-left ${
                    activeTab === 'attendance'
                      ? 'bg-red-800 text-amber-100 border border-amber-400/50 shadow-sm'
                      : 'text-red-950 hover:bg-red-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <CalendarClock
                      className={`w-5 h-5 ${
                        activeTab === 'attendance' ? 'text-amber-300' : 'text-red-700'
                      }`}
                    />
                    <span>3. การทำงาน</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {activeWorkersCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold">
                        {activeWorkersCount} ออนไลน์
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 opacity-60 hidden lg:block" />
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => onSwitchTab('ls_stock')}
                className={`w-full px-4 py-3.5 rounded-2xl text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between gap-2 text-left ${
                  activeTab === 'ls_stock'
                    ? 'bg-red-800 text-amber-100 border border-amber-400/50 shadow-sm'
                    : 'text-red-950 hover:bg-red-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Wrench
                    className={`w-5 h-5 ${
                      activeTab === 'ls_stock' ? 'text-amber-300' : 'text-amber-600'
                    }`}
                  />
                  <span>{isFullAdmin ? '4. LS stock' : '3. LS stock'}</span>
                </span>
                <ChevronRight className="w-4 h-4 opacity-60 hidden lg:block" />
              </button>

              {isFullAdmin && (
                <button
                  type="button"
                  onClick={() => onSwitchTab('role_rules')}
                  className={`w-full px-4 py-3.5 rounded-2xl text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between gap-2 text-left ${
                    activeTab === 'role_rules'
                      ? 'bg-red-800 text-amber-100 border border-amber-400/50 shadow-sm'
                      : 'text-red-950 hover:bg-red-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <SlidersHorizontal
                      className={`w-5 h-5 ${
                        activeTab === 'role_rules' ? 'text-amber-300' : 'text-red-700'
                      }`}
                    />
                    <span>5. เงื่อนไขจ่ายเงิน</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {rulesDirty ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-400 text-red-950 text-[10px] font-extrabold">
                        ยังไม่บันทึก
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-red-900 text-[10px] font-extrabold tabular-nums">
                        {enabledPayrollRoles.length}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 opacity-60 hidden lg:block" />
                  </div>
                </button>
              )}

              {isFullAdmin && (() => {
                const approvalQuestIdSet = new Set(
                  (goldTaelConfig?.quests || [])
                    .filter((q) => Boolean(q.requireAdminApproval))
                    .map((q) => String(q.id))
                );
                const pendingSubmissionsCount = (goldTaelQuestSubmissions || []).filter(
                  (s) => s.status === 'pending' && approvalQuestIdSet.has(String(s.questId))
                ).length;
                return (
                  <button
                    type="button"
                    onClick={() => onSwitchTab('gold_taels')}
                    className={`w-full px-4 py-3.5 rounded-2xl text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between gap-2 text-left ${
                      activeTab === 'gold_taels'
                        ? 'bg-red-800 text-amber-100 border border-amber-400/50 shadow-sm'
                        : 'text-red-950 hover:bg-red-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Coins
                        className={`w-5 h-5 ${
                          activeTab === 'gold_taels' ? 'text-amber-300' : 'text-amber-600'
                        }`}
                      />
                      <span>6. สะสมตำลึงทอง</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {pendingSubmissionsCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400 text-red-950 text-[10px] font-extrabold tabular-nums">
                          ตรวจ {pendingSubmissionsCount}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 opacity-60 hidden lg:block" />
                    </div>
                  </button>
                );
              })()}

              {isFullAdmin && (
                <button
                  type="button"
                  onClick={() => onSwitchTab('customer_accumulation')}
                  className={`w-full px-4 py-3.5 rounded-2xl text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between gap-2 text-left ${
                    activeTab === 'customer_accumulation'
                      ? 'bg-red-800 text-amber-100 border border-amber-400/50 shadow-sm'
                      : 'text-red-950 hover:bg-red-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Trophy
                      className={`w-5 h-5 ${
                        activeTab === 'customer_accumulation'
                          ? 'text-amber-300'
                          : 'text-red-700'
                      }`}
                    />
                    <span>7. ยอดสะสมลูกค้า</span>
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-60 hidden lg:block" />
                </button>
              )}

              {isFullAdmin && (() => {
                const approvalQuestIdSet = new Set(
                  (goldTaelConfig?.quests || [])
                    .filter((q) => Boolean(q.requireAdminApproval))
                    .map((q) => String(q.id))
                );
                const pendingSubmissionsCount = (goldTaelQuestSubmissions || []).filter(
                  (s) => s.status === 'pending' && approvalQuestIdSet.has(String(s.questId))
                ).length;
                const pendingRedemptionsCount =
                  (goldTaelRedemptions || []).filter((r) => !r.isFulfilled).length +
                  (goldTaelQuestClaims || []).filter((c) => !c.isFulfilled).length;
                const totalTab8Badge = pendingRedemptionsCount + pendingSubmissionsCount;
                return (
                  <button
                    type="button"
                    onClick={() => onSwitchTab('reward_redemptions')}
                    className={`w-full px-4 py-3.5 rounded-2xl text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between gap-2 text-left ${
                      activeTab === 'reward_redemptions'
                        ? 'bg-red-800 text-amber-100 border border-amber-400/50 shadow-sm'
                        : 'text-red-950 hover:bg-red-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Gift
                        className={`w-5 h-5 ${
                          activeTab === 'reward_redemptions'
                            ? 'text-amber-300'
                            : 'text-red-700'
                        }`}
                      />
                      <span>8. ลูกค้าแลกของรางวัล</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {totalTab8Badge > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400 text-red-950 text-[10px] font-extrabold tabular-nums">
                          รอ {totalTab8Badge}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 opacity-60 hidden lg:block" />
                    </div>
                  </button>
                );
              })()}
            </div>
          </aside>

          {/* MAIN CONTENT AREA */}
          <div className="flex-1 min-w-0 w-full space-y-6">
            {/* ==================== TAB 1: สรุปเงินเดือน ==================== */}
            {activeTab === 'summary' && (
              <div className="space-y-6">
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-extrabold text-red-950">
                        สรุปรายการจ่ายเงินเดือนพนักงาน (กดติ๊กยืนยันการจ่ายเงิน)
                      </h3>
                      <p className="text-xs text-stone-500">
                        แสดงเฉพาะรายการรายสัปดาห์ที่ Admin กดยืนยันส่งมาจากเมนู &quot;2. เงินเดือน&quot; แล้วเท่านั้น
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-extrabold">
                        จ่ายแล้ว: {totalPaidSum.toLocaleString('th-TH')} ฿
                      </span>
                      <span className="px-3.5 py-1.5 rounded-full bg-amber-50 text-amber-800 text-xs font-extrabold">
                        ค้างจ่าย: {totalUnpaidSum.toLocaleString('th-TH')} ฿
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-amber-200/70">
                    <div className="flex items-center gap-1.5 bg-amber-100/70 p-1 rounded-2xl border border-amber-200">
                      <button
                        type="button"
                        onClick={() => onSetPayoutStatusFilter('all')}
                        className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                          payoutStatusFilter === 'all'
                            ? 'bg-red-800 text-amber-200'
                            : 'text-red-900/70 hover:text-red-950'
                        }`}
                      >
                        ทั้งหมด ({groupedList.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetPayoutStatusFilter('paid')}
                        className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                          payoutStatusFilter === 'paid'
                            ? 'bg-red-800 text-amber-200'
                            : 'text-red-900/70 hover:text-red-950'
                        }`}
                      >
                        จ่ายแล้ว ({paidCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetPayoutStatusFilter('unpaid')}
                        className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                          payoutStatusFilter === 'unpaid'
                            ? 'bg-red-800 text-amber-200'
                            : 'text-red-900/70 hover:text-red-950'
                        }`}
                      >
                        ค้างจ่าย ({unpaidCount})
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-400">
                          <th className="py-3 px-3">ชื่อพนักงาน</th>
                          <th className="py-3 px-3">รอบสัปดาห์ (อา. - ส.)</th>
                          <th className="py-3 px-3 text-right">ชั่วโมงรวม</th>
                          <th className="py-3 px-3 text-right">ฐานเงินเดือนรวม</th>
                          <th className="py-3 px-3 text-right">Incentive รวม</th>
                          <th className="py-3 px-3 text-right">ยอดจ่ายสุทธิ</th>
                          <th className="py-3 px-3 text-center">สถานะ & กดจ่ายเงิน</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredGroupedList.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              className="py-8 text-center text-slate-400"
                            >
                              ยังไม่มีรายการที่ Admin ยืนยันส่งมาหน้าสรุปเงินเดือนในหมวดนี้
                            </td>
                          </tr>
                        ) : (
                          filteredGroupedList.map((g) => (
                            <tr
                              key={g.employeeName}
                              className={`hover:bg-slate-50/80 ${
                                g.allPaid ? 'bg-emerald-50/40' : ''
                              }`}
                            >
                              <td className="py-3.5 px-3 font-extrabold text-slate-900">
                                <div className="flex items-center gap-2">
                                  <span>{g.employeeName}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      let minStart = '';
                                      let maxEnd = '';
                                      Array.from(g.weekLabels).forEach((lbl) => {
                                        const parsed = parseDateRangeFromLabel(
                                          lbl,
                                          '',
                                          ''
                                        );
                                        if (
                                          parsed.startKey &&
                                          (!minStart || parsed.startKey < minStart)
                                        ) {
                                          minStart = parsed.startKey;
                                        }
                                        if (
                                          parsed.endKey &&
                                          (!maxEnd || parsed.endKey > maxEnd)
                                        ) {
                                          maxEnd = parsed.endKey;
                                        }
                                      });
                                      setDetailTarget({
                                        employeeName: g.employeeName,
                                        startKey: minStart,
                                        endKey: maxEnd,
                                        weekLabel:
                                          Array.from(g.weekLabels).join(', ') ||
                                          'ทั้งหมด',
                                      });
                                    }}
                                    className="px-2 py-0.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                    title="ดูรายละเอียดงานที่ทำทั้งหมด"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>ดูงานที่ทำ</span>
                                  </button>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-xs font-bold text-slate-600">
                                {Array.from(g.weekLabels).join(', ') || '—'}
                              </td>
                              <td className="py-3.5 px-3 text-right font-semibold text-slate-700">
                                {Number(g.totalHours.toFixed(2))} ชม.
                              </td>
                              <td className="py-3.5 px-3 text-right font-semibold text-slate-700">
                                {g.totalBase.toLocaleString('th-TH')} ฿
                              </td>
                              <td className="py-3.5 px-3 text-right font-semibold text-amber-700">
                                {g.totalIncentive.toLocaleString('th-TH')} ฿
                              </td>
                              <td className="py-3.5 px-3 text-right font-extrabold text-slate-900">
                                {g.totalNet.toLocaleString('th-TH')} ฿
                              </td>
                              <td className="py-3.5 px-3 text-center">
                                {!g.allPaid ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onToggleEmployeePayoutPaid(g.employeeName)
                                    }
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer bg-slate-100 hover:bg-amber-500 hover:text-slate-950 text-slate-800 border border-slate-200"
                                  >
                                    <span className="w-4 h-4 rounded flex items-center justify-center border bg-white border-slate-300" />
                                    <span>กดจ่ายเงิน</span>
                                  </button>
                                ) : (
                                  <div className="inline-flex flex-col items-center gap-1">
                                    <div className="inline-flex items-center gap-1.5">
                                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-600 text-white shadow-2xs">
                                        <span>✓ จ่ายเงินแล้ว</span>
                                      </span>
                                      {isFullAdmin && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onToggleEmployeePayoutPaid(
                                              g.employeeName
                                            )
                                          }
                                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 transition-colors cursor-pointer"
                                          title="ยกเลิกสถานะจ่ายเงิน (เฉพาะ Admin)"
                                        >
                                          ยกเลิก (Admin)
                                        </button>
                                      )}
                                    </div>
                                    {g.paidAt && (
                                      <div className="text-[10px] text-emerald-700 font-semibold">
                                        เมื่อ {g.paidAt}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Admin Payout Cancellation History Log */}
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                  <div>
                    <h3 className="font-extrabold text-base text-red-950">
                      ประวัติการยกเลิกสถานะจ่ายเงินเดือน (บันทึก ID แอดมินผู้ยกเลิก)
                    </h3>
                    <p className="text-xs text-stone-500">
                      แสดงรายชื่อและ ID แอดมินที่กดยกเลิกสถานะ &quot;จ่ายเงินแล้ว&quot; พร้อมวันเวลาและยอดเงิน
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-amber-200 text-xs font-bold uppercase text-red-900/60">
                          <th className="py-2.5 px-3">วัน / เวลาที่ยกเลิก</th>
                          <th className="py-2.5 px-3">ID / ชื่อแอดมินผู้ยกเลิก</th>
                          <th className="py-2.5 px-3">พนักงานที่ถูกยกเลิก</th>
                          <th className="py-2.5 px-3 text-right">ยอดเงินที่ยกเลิก</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-100 text-xs">
                        {payoutCancelLogs.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-6 text-center text-stone-400"
                            >
                              ยังไม่มีประวัติการยกเลิกการจ่ายเงินเดือน
                            </td>
                          </tr>
                        ) : (
                          payoutCancelLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-amber-50/40">
                              <td className="py-2.5 px-3 text-stone-500 whitespace-nowrap">
                                {log.timestamp}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 font-extrabold mr-1.5">
                                  {log.adminId}
                                </span>
                                <span className="font-bold text-red-950">
                                  {log.adminName}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-bold text-stone-800">
                                {normalizeStaffDisplayName(log.employeeName)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-extrabold text-red-700">
                                {Number(log.amount || 0).toLocaleString('th-TH')} ฿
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

            {/* ==================== TAB 2: เงินเดือน ==================== */}
            {activeTab === 'payroll' && (
              <div className="space-y-6">
                {renderFilterBar(true)}

                {/* Per-Person Hourly Work Summary */}
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
                        <Clock className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-base text-red-950">
                          สรุปการทำงานรายชั่วโมงพนักงาน (รอบอาทิตย์ - เสาร์)
                        </h3>
                        <p className="text-xs text-stone-500">
                          กดปุ่ม &quot;คำนวณเงิน (รอบ อา. - ส.)&quot; ด้านบนเพื่อรวมชั่วโมงทั้งสัปดาห์เข้าตารางสรุปด้านล่าง
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowZeroHourStaff((v) => !v)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          showZeroHourStaff
                            ? 'bg-red-800 text-amber-200 border-amber-400'
                            : 'bg-amber-50/70 text-red-950 border-amber-300 hover:bg-amber-100'
                        }`}
                      >
                        {showZeroHourStaff
                          ? `แสดงพนักงานทั้งหมด (${allWorkSummaries.length})`
                          : 'แสดงเฉพาะผู้มีเวลาเข้างาน'}
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-400">
                          <th className="py-2.5 px-3">ชื่อพนักงาน</th>
                          <th className="py-2.5 px-3 text-center">จำนวนรอบทำงาน</th>
                          <th className="py-2.5 px-3 text-right">ชั่วโมงทำงานรวม</th>
                          <th className="py-2.5 px-3 text-right">ประมาณการฐานเงินเดือน</th>
                          <th className="py-2.5 px-3 text-right">รายละเอียด</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredWorkSummaries.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400">
                              ยังไม่มีข้อมูลการทำงานรายชั่วโมงในช่วงวันที่และรายชื่อที่เลือก
                            </td>
                          </tr>
                        ) : (
                          filteredWorkSummaries.map((emp) => (
                            <tr key={emp.employeeName} className="hover:bg-slate-50">
                              <td className="py-3 px-3 font-extrabold text-slate-900">
                                <div className="flex items-center gap-2">
                                  <span>{emp.employeeName}</span>
                                  {emp.activeNow && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-extrabold">
                                      กำลังทำงานอยู่
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-center font-bold text-slate-700">
                                {emp.sessionCount} รอบ
                              </td>
                              <td className="py-3 px-3 text-right">
                                <div className="font-extrabold text-slate-900">
                                  {emp.totalHours.toFixed(2)} ชม.
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  ({formatHoursDuration(emp.totalHours)})
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right font-extrabold text-emerald-700">
                                {emp.estimatedBaseSalary.toLocaleString('th-TH')} ฿
                              </td>
                              <td className="py-3 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDetailTarget({
                                      employeeName: emp.employeeName,
                                      startKey: startDate,
                                      endKey: endDate,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>ดูรายละเอียด</span>
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Conditional Calculation Average Summary Panel */}
                {activeAverageSummary && activeAverageSummary.employeeCount > 0 && (
                  <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
                          <TrendingUp className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-base text-red-950">
                            สรุปค่าเฉลี่ยจากการคำนวณตามเงื่อนไข
                          </h3>
                          <p className="text-xs text-stone-500">
                            รอบข้อมูล: {activeAverageSummary.rangeLabel}
                            {activeAverageSummary.calculatedAt
                              ? ` · คำนวณล่าสุดเมื่อ ${activeAverageSummary.calculatedAt}`
                              : ' · ค่าเฉลี่ยอัตโนมัติจากรายการเงินเดือนที่แสดง'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSwitchTab('role_rules')}
                        className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-red-900 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>ปรับเงื่อนไขขั้นต่ำ/สูงสุด</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-2xl bg-white border border-amber-200/80">
                        <p className="text-[11px] font-bold text-stone-500">
                          พนักงานที่คำนวณได้
                        </p>
                        <p className="text-lg sm:text-xl font-extrabold text-red-950 mt-0.5 tabular-nums">
                          {activeAverageSummary.employeeCount.toLocaleString('th-TH')} คน
                        </p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200">
                        <p className="text-[11px] font-bold text-emerald-700">
                          ค่าเฉลี่ยเงินเดือน / คน
                        </p>
                        <p className="text-lg sm:text-xl font-extrabold text-emerald-800 mt-0.5 tabular-nums">
                          {activeAverageSummary.avgBaseSalaryPerPerson.toLocaleString('th-TH')} ฿
                        </p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200">
                        <p className="text-[11px] font-bold text-amber-800">
                          ค่าเฉลี่ยชั่วโมงทำงาน / คน
                        </p>
                        <p className="text-lg sm:text-xl font-extrabold text-amber-950 mt-0.5 tabular-nums">
                          {activeAverageSummary.avgHoursPerPerson.toFixed(2)} ชม.
                        </p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200">
                        <p className="text-[11px] font-bold text-indigo-700">
                          ค่าเฉลี่ยอัตราจ่าย / ชม.
                        </p>
                        <p className="text-lg sm:text-xl font-extrabold text-indigo-900 mt-0.5 tabular-nums">
                          {activeAverageSummary.avgHourlyRate.toLocaleString('th-TH')} ฿/ชม.
                        </p>
                      </div>
                    </div>

                    {activeAverageSummary.roleAverages.length > 0 && (
                      <div className="overflow-x-auto border border-amber-200/80 rounded-2xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-amber-50/70 border-b border-amber-200 text-red-900/70 font-bold">
                              <th className="py-2.5 px-3">ตำแหน่ง & เงื่อนไข</th>
                              <th className="py-2.5 px-3 text-center">จำนวนคน</th>
                              <th className="py-2.5 px-3 text-right">ชม.รวม (เฉลี่ย/คน)</th>
                              <th className="py-2.5 px-3 text-right">ยอดรวมตำแหน่ง</th>
                              <th className="py-2.5 px-3 text-right">ค่าเฉลี่ยที่จ่ายได้/คน</th>
                              <th className="py-2.5 px-3 text-right">ช่วงจ่ายจริง (ต่ำสุด–สูงสุด)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-amber-100 bg-white">
                            {activeAverageSummary.roleAverages.map((row) => (
                              <tr key={row.roleName} className="hover:bg-amber-50/40">
                                <td className="py-2.5 px-3">
                                  <div className="font-extrabold text-red-950">
                                    {row.roleName}
                                  </div>
                                  <div className="text-[11px] text-stone-500 tabular-nums">
                                    ขั้นต่ำ {row.configuredMin.toLocaleString('th-TH')} ฿ ·{' '}
                                    {row.configuredMax > 0
                                      ? `สูงสุด ${row.configuredMax.toLocaleString('th-TH')} ฿`
                                      : 'ไม่จำกัดสูงสุด'}{' '}
                                    · ค่าเฉลี่ยช่วง{' '}
                                    {row.configuredMidpointAvg.toLocaleString('th-TH')} ฿
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-center font-bold text-stone-700 tabular-nums">
                                  {row.employeeCount} คน
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums">
                                  <span className="font-bold text-stone-800">
                                    {row.totalHours.toFixed(2)} ชม.
                                  </span>
                                  <span className="block text-[10px] text-stone-500">
                                    เฉลี่ย {row.avgHoursPerPerson.toFixed(2)} ชม./คน
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right font-extrabold text-red-950 tabular-nums">
                                  {row.totalPay.toLocaleString('th-TH')} ฿
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums">
                                  <span className="font-extrabold text-emerald-700">
                                    {row.avgPayPerPerson.toLocaleString('th-TH')} ฿/คน
                                  </span>
                                  <span className="block text-[10px] text-stone-500">
                                    เฉลี่ย {row.avgPayPerHour.toLocaleString('th-TH')} ฿/ชม.
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right font-semibold text-stone-700 tabular-nums whitespace-nowrap">
                                  {row.actualMinPay.toLocaleString('th-TH')} –{' '}
                                  {row.actualMaxPay.toLocaleString('th-TH')} ฿
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* Weekly Payroll Summary Table (No role column, Sun-Sat summary, Admin Confirm to send to Summary) */}
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold text-base text-red-950">
                        รายละเอียดรายการเงินเดือนทั้งหมด (สรุปการทำงานทั้งสัปดาห์ อา. - ส.)
                      </h3>
                      <p className="text-xs text-stone-500">
                        แสดง {filteredSalaryRecords.length} รายการ (รอยืนยันส่งสรุป {pendingConfirmIds.length} รายการ) · กดปุ่ม &quot;ดูรายละเอียด&quot; เพื่อดูว่าแต่ละคนทำงานตำแหน่งใดบ้างและลงเวลากี่รอบ
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-extrabold border border-emerald-200">
                        รวมยอดเงินทั้งหมด: {totalFilteredPayrollSum.toLocaleString('th-TH')} ฿
                      </span>
                      {pendingConfirmIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onConfirmSendSalaryToSummary(pendingConfirmIds)
                          }
                          className="px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            ยืนยันส่งทั้งหมดไปหน้าสรุป ({pendingConfirmIds.length})
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Summary Totals Strip for Weekly Payroll */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
                      <p className="text-[11px] font-bold text-stone-500">ชั่วโมงรวมทั้งสัปดาห์</p>
                      <p className="text-lg sm:text-xl font-extrabold text-red-950 mt-0.5 tabular-nums">
                        {totalFilteredHours.toFixed(2)} ชม.
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
                      <p className="text-[11px] font-bold text-amber-800">ยอดรอยืนยันส่งสรุป</p>
                      <p className="text-lg sm:text-xl font-extrabold text-amber-900 mt-0.5 tabular-nums">
                        {pendingConfirmPayrollSum.toLocaleString('th-TH')} ฿
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200">
                      <p className="text-[11px] font-bold text-indigo-700">ยอดที่ส่งหน้าสรุปแล้ว</p>
                      <p className="text-lg sm:text-xl font-extrabold text-indigo-900 mt-0.5 tabular-nums">
                        {sentToSummaryPayrollSum.toLocaleString('th-TH')} ฿
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                      <p className="text-[11px] font-bold text-emerald-700">รวมยอดเงินสุทธิทั้งหมด</p>
                      <p className="text-lg sm:text-xl font-extrabold text-emerald-700 mt-0.5 tabular-nums">
                        {totalFilteredPayrollSum.toLocaleString('th-TH')} ฿
                      </p>
                    </div>
                  </div>

                  {/* Quick Weekly Summary Entry Form (with configurable role rule selection) */}
                  <form
                    onSubmit={handleManualSubmit}
                    className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          เลือกชื่อพนักงาน (จากฐานระบบ) *
                        </label>
                        <select
                          required
                          value={selectedStaffValue}
                          onChange={(e) => setSelectedStaffValue(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                        >
                          <option value="">-- เลือกพนักงานจากฐานระบบ --</option>
                          {normalizedSystemUsers.map((u) => (
                            <option key={u.name} value={u.name}>
                              {u.name}
                            </option>
                          ))}
                          <option value="__custom__">+ พิมพ์ชื่อเพิ่มเติมเอง...</option>
                        </select>
                        {selectedStaffValue === '__custom__' && (
                          <input
                            type="text"
                            required
                            value={customStaffName}
                            onChange={(e) => setCustomStaffName(e.target.value)}
                            placeholder="ระบุชื่อพนักงาน..."
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                          />
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          ตำแหน่ง (เงื่อนไขคำนวณ)
                        </label>
                        <select
                          value={manualRoleOverride}
                          onChange={(e) => setManualRoleOverride(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                        >
                          <option value="">อัตโนมัติ ({resolvedManualRole})</option>
                          {mergedRoleRules
                            .filter((r) => r.enabled)
                            .map((r) => (
                              <option key={r.roleName} value={r.roleName}>
                                {r.roleName}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          รอบสัปดาห์ (อา. - ส.)
                        </label>
                        <select
                          value={manualWeekChoice}
                          onChange={(e) =>
                            setManualWeekChoice(e.target.value as 'current' | 'prev')
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                        >
                          <option value="current">
                            รอบนี้ ({currentWeekBounds.thaiRangeLabel})
                          </option>
                          <option value="prev">
                            รอบที่แล้ว ({previousWeekBounds.thaiRangeLabel})
                          </option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          ชม.งานรวมทั้งสัปดาห์
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={manualHours}
                          onChange={(e) =>
                            setManualHours(Math.max(0, Number(e.target.value) || 0))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                        />
                      </div>

                      <div className="sm:col-span-1">
                        <label className="block text-[11px] font-bold text-amber-700 mb-1">
                          Inc.
                        </label>
                        <input
                          type="number"
                          step="100"
                          min="0"
                          value={manualIncentive}
                          onChange={(e) =>
                            setManualIncentive(
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="w-full rounded-xl border border-amber-200 bg-white px-2 py-2 text-xs font-bold text-amber-800 focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <button
                          type="submit"
                          className="w-full py-2 px-3 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-xs font-extrabold transition-colors cursor-pointer"
                        >
                          + เพิ่มสรุปสัปดาห์
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-slate-200/80 text-slate-600">
                      <span>
                        ตำแหน่งที่ใช้คำนวณ:{' '}
                        <strong className="text-red-900">{resolvedManualRole}</strong> ·
                        ฐานเงินเดือนคำนวณได้:{' '}
                        <strong className="text-slate-900 tabular-nums">
                          {previewBase.toLocaleString('th-TH')} ฿
                        </strong>{' '}
                        · Incentive:{' '}
                        <strong className="text-amber-700 tabular-nums">
                          {Number(manualIncentive || 0).toLocaleString('th-TH')} ฿
                        </strong>
                      </span>
                      <span>
                        รวมรับสุทธิ:{' '}
                        <strong className="text-emerald-700 tabular-nums">
                          {previewNet.toLocaleString('th-TH')} ฿
                        </strong>
                      </span>
                    </div>
                  </form>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 px-2">รอบสัปดาห์ (อา. - ส.)</th>
                          <th className="py-2.5 px-2">ชื่อพนักงาน</th>
                          <th className="py-2.5 px-2 text-right">ชม.รวมทั้งสัปดาห์</th>
                          <th className="py-2.5 px-2 text-right">ฐานเงินเดือนรวม</th>
                          <th className="py-2.5 px-2 text-right">Incentive</th>
                          <th className="py-2.5 px-2 text-right">รวมรับสุทธิ</th>
                          <th className="py-2.5 px-2 text-center">สถานะยืนยัน</th>
                          <th className="py-2.5 px-2 text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredSalaryRecords.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              className="py-8 text-center text-slate-400"
                            >
                              ยังไม่มีรายการสรุปเงินเดือนประจำสัปดาห์ในรอบที่เลือก (กดปุ่ม &quot;คำนวณเงิน (รอบ อา. - ส.)&quot; เพื่อสร้างรายการ)
                            </td>
                          </tr>
                        ) : (
                          filteredSalaryRecords.map((rec) => {
                            const baseSal =
                              rec.baseSalary !== undefined
                                ? Number(rec.baseSalary)
                                : Number(rec.amount || 0);
                            const inc = Number(rec.incentive || 0);
                            const net = baseSal + inc;
                            const displayEmpName = normalizeStaffDisplayName(
                              rec.employeeName
                            );
                            const sent = isRecordSentToSummary(rec);
                            const recRange = parseDateRangeFromLabel(
                              rec.date,
                              startDate,
                              endDate
                            );
                            const recWorkSummary = getWorkSummaryForRecord(rec);
                            const roleEntries = recWorkSummary
                              ? Object.entries(recWorkSummary.hoursByRole).sort(
                                  (a, b) => b[1] - a[1]
                                )
                              : [];
                            return (
                              <tr
                                key={rec.id}
                                className={`hover:bg-slate-50 ${
                                  sent ? 'bg-emerald-50/25' : ''
                                }`}
                              >
                                <td className="py-2.5 px-2 text-slate-600 font-semibold whitespace-nowrap">
                                  {rec.date || ''}
                                </td>
                                <td className="py-2.5 px-2">
                                  <div className="font-extrabold text-slate-900">
                                    {displayEmpName}
                                  </div>
                                  <div className="text-[11px] text-stone-500 mt-0.5">
                                    {roleEntries.length > 0 ? (
                                      <span>
                                        งานที่ทำ:{' '}
                                        {roleEntries
                                          .map(
                                            ([rName, rHrs]) =>
                                              `${rName} (${rHrs.toFixed(2)} ชม.)`
                                          )
                                          .join(' · ')}
                                      </span>
                                    ) : rec.role ? (
                                      <span>งานที่บันทึก: {rec.role}</span>
                                    ) : null}
                                  </div>
                                </td>
                                <td className="py-2.5 px-2 text-right">
                                  <div className="inline-flex flex-col items-end">
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={Number(rec.hours ?? 0)}
                                      onChange={(e) =>
                                        onUpdateSalaryRecordHours(
                                          rec.id,
                                          Number(e.target.value)
                                        )
                                      }
                                      className="w-20 text-right rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-800"
                                    />
                                    <span className="text-[10px] text-slate-400 mt-0.5">
                                      ({formatHoursDuration(Number(rec.hours ?? 0))})
                                    </span>
                                  </div>
                                </td>
                                <td className="py-2.5 px-2 text-right">
                                  {isFullAdmin ? (
                                    <input
                                      type="number"
                                      step="100"
                                      min="0"
                                      value={baseSal}
                                      onChange={(e) =>
                                        onUpdateSalaryRecordBaseSalary(
                                          rec.id,
                                          Number(e.target.value)
                                        )
                                      }
                                      title="Admin แก้ไขยอดฐานเงินเดือนได้"
                                      className="w-24 text-right rounded-lg border border-indigo-200 bg-indigo-50/40 px-2 py-1 text-xs font-extrabold text-indigo-900"
                                    />
                                  ) : (
                                    <span className="font-bold text-slate-800">
                                      {baseSal.toLocaleString('th-TH')} ฿
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-2 text-right">
                                  <input
                                    type="number"
                                    step="100"
                                    min="0"
                                    value={inc}
                                    onChange={(e) =>
                                      onUpdateSalaryRecordIncentive(
                                        rec.id,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-20 text-right rounded-lg border border-amber-200 bg-amber-50/40 px-2 py-1 text-xs font-bold text-amber-800"
                                  />
                                </td>
                                <td className="py-2.5 px-2 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                                  {net.toLocaleString('th-TH')} ฿
                                </td>
                                <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                  {sent ? (
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">
                                      {rec.isPaid
                                        ? '✓ ส่งสรุป & จ่ายแล้ว'
                                        : '✓ ส่งไปหน้าสรุปแล้ว'}
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[10px]">
                                      รอยืนยันส่งสรุป
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-2 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDetailTarget({
                                          employeeName: displayEmpName,
                                          startKey: recRange.startKey,
                                          endKey: recRange.endKey,
                                          weekLabel: rec.date,
                                          salaryRecordId: rec.id,
                                        })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-800 font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                      title="ดูรายละเอียดงานและชั่วโมงที่ทำในสัปดาห์นี้"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>ดูรายละเอียด</span>
                                    </button>
                                    {!sent && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onConfirmSendSalaryToSummary([rec.id])
                                        }
                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                        title="ยืนยันส่งไปหน้าสรุปเงินเดือน"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>ยืนยันส่งสรุป</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => onDeleteSalaryRecord(rec.id)}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                      title="ลบรายการ"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                      {filteredSalaryRecords.length > 0 && (
                        <tfoot>
                          <tr className="border-t-2 border-amber-300 bg-amber-50/80 text-xs font-extrabold text-red-950">
                            <td colSpan={2} className="py-3 px-2">
                              รวมยอดเงินทั้งหมด ({filteredSalaryRecords.length} รายการ)
                            </td>
                            <td className="py-3 px-2 text-right tabular-nums">
                              {totalFilteredHours.toFixed(2)} ชม.
                            </td>
                            <td className="py-3 px-2 text-right tabular-nums text-indigo-900">
                              {totalFilteredBase.toLocaleString('th-TH')} ฿
                            </td>
                            <td className="py-3 px-2 text-right tabular-nums text-amber-800">
                              {totalFilteredIncentive.toLocaleString('th-TH')} ฿
                            </td>
                            <td className="py-3 px-2 text-right tabular-nums text-emerald-700 text-sm">
                              {totalFilteredPayrollSum.toLocaleString('th-TH')} ฿
                            </td>
                            <td colSpan={2} className="py-3 px-2 text-right text-[11px] text-stone-500 font-bold">
                              รวมฐาน + Incentive
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 3: การทำงาน (Admin Only) ==================== */}
            {activeTab === 'attendance' && isFullAdmin && (
              <div className="space-y-6">
                {renderFilterBar(false)}

                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-base text-red-950">
                          การทำงาน — บันทึกการลงเวลาทำงานพนักงาน (ดูได้เฉพาะ Admin)
                        </h3>
                        <p className="text-xs text-stone-500">
                          แสดง {filteredShiftRows.length} รอบการทำงาน · กดเข้างานจะลงเวลาเข้า, กดออกงานจะลงเวลาออก และหากปิดเว็บไซต์จะถือว่าออกงานอัตโนมัติ
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onClearAttendanceLogs}
                      className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
                    >
                      ล้างประวัติลงเวลา
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-amber-200 text-xs font-bold uppercase text-red-900/60">
                          <th className="py-2.5 px-3">วันที่</th>
                          <th className="py-2.5 px-3">ชื่อพนักงาน</th>
                          <th className="py-2.5 px-3">เวลาเข้า</th>
                          <th className="py-2.5 px-3">เวลาออก</th>
                          <th className="py-2.5 px-3">สถานะ</th>
                          <th className="py-2.5 px-3">ตำแหน่ง</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-100 text-xs">
                        {filteredShiftRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="py-8 text-center text-stone-400"
                            >
                              ไม่มีประวัติการลงเวลาทำงานในช่วงที่เลือก
                            </td>
                          </tr>
                        ) : (
                          filteredShiftRows.map((row) => {
                            const isAdminRole =
                              String(row.role || '').toLowerCase() === 'admin';
                            const statusClass =
                              row.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.status === 'auto_closed'
                                  ? 'bg-amber-100 text-amber-900'
                                  : row.status === 'switched'
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : 'bg-rose-50 text-rose-700';

                            return (
                              <tr key={row.sessionId} className="hover:bg-amber-50/40">
                                <td className="py-2.5 px-3 text-stone-600 font-semibold whitespace-nowrap">
                                  {row.dateDisplay}
                                </td>
                                <td className="py-2.5 px-3 font-extrabold text-red-950">
                                  {row.employeeName}
                                </td>
                                <td className="py-2.5 px-3 font-bold text-emerald-700 whitespace-nowrap">
                                  {row.clockInTime}
                                </td>
                                <td className="py-2.5 px-3 font-bold text-stone-700 whitespace-nowrap">
                                  {row.clockOutTime}
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span
                                    className={`px-2.5 py-1 rounded-full font-extrabold text-[11px] ${statusClass}`}
                                  >
                                    {row.statusLabel}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span
                                    className={`px-2.5 py-1 rounded-lg font-extrabold ${
                                      isAdminRole
                                        ? 'bg-amber-100 text-amber-900'
                                        : 'bg-stone-100 text-stone-800'
                                    }`}
                                  >
                                    {row.role}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 4: LS stock ==================== */}
            {activeTab === 'ls_stock' && (
              <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center">
                      <Wrench className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-extrabold text-red-950">
                        จำนวนคงเหลือ Stock อู่ LS Customs
                      </h3>
                      <p className="text-xs text-stone-500">
                        เช็คยอดคงเหลืออะไหล่ สามารถกด +, -, แก้ไขตัวเลขโดยตรง หรือซิงค์ยอดซื้อเข้าคลังได้
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onSyncAllLsPurchased}
                    className="px-4 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>ซิงค์ยอดซื้อ Stock LS เข้าคงเหลือ</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {LS_CUSTOMS_CATALOG.map((item) => {
                    const bal = Number(lsInventoryBalances[item.id] || 0);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-amber-200/80 bg-white"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-lg shrink-0">{item.icon}</span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-red-950 truncate">
                              {item.name}
                            </p>
                            <p className="text-[10px] text-stone-400">
                              {item.category}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onStepLsInventory(item.id, -1)}
                            className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 font-extrabold text-xs cursor-pointer"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min="0"
                            value={bal}
                            onChange={(e) =>
                              onSetLsInventory(item.id, Number(e.target.value))
                            }
                            className="w-12 text-center rounded-lg border border-amber-200 py-1 text-xs font-extrabold text-red-900"
                          />
                          <button
                            type="button"
                            onClick={() => onStepLsInventory(item.id, 1)}
                            className="w-7 h-7 rounded-lg bg-red-800 hover:bg-red-900 text-amber-200 font-extrabold text-xs cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================== TAB 5: เงื่อนไขจ่ายเงิน (Admin Only) ==================== */}
            {activeTab === 'role_rules' && isFullAdmin && (
              <div className="space-y-6">
                <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-6 shadow-xs space-y-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-amber-200/70 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
                        <SlidersHorizontal className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-lg font-extrabold text-red-950">
                          กำหนดเงื่อนไขการจ่ายเงินตามตำแหน่งงาน (ขั้นต่ำ / สูงสุด & ค่าเฉลี่ย)
                        </h3>
                        <p className="text-xs text-stone-500">
                          กำหนดรูปแบบการคำนวณ ยอดจ่ายขั้นต่ำ ยอดจ่ายสูงสุด และชั่วโมงขั้นต่ำของแต่ละตำแหน่ง ระบบจะคิดค่าเฉลี่ยให้อัตโนมัติเมื่อกดคำนวณตามเงื่อนไข
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftRules(
                            mergeRolePaymentRules(roles, getDefaultRolePaymentRules())
                          );
                          setRulesDirty(true);
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>รีเซ็ตค่าเริ่มต้น</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSavingRules}
                        onClick={() => void handleSaveRulesClick(false)}
                        className="px-4 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-amber-100 border border-amber-400/50 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>{isSavingRules ? 'กำลังบันทึก...' : 'บันทึกเงื่อนไข'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSavingRules || isCalculatingPayroll}
                        onClick={() => void handleSaveRulesClick(true)}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-red-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Calculator className="w-4 h-4" />
                        <span>บันทึก & คำนวณตามเงื่อนไขทันที</span>
                      </button>
                    </div>
                  </div>

                  {rulesDirty && (
                    <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        มีการแก้ไขเงื่อนไขที่ยังไม่ได้บันทึก กด &quot;บันทึกเงื่อนไข&quot; เพื่อใช้งานจริง
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftRules(mergedRoleRules);
                          setRulesDirty(false);
                        }}
                        className="underline text-red-800 cursor-pointer"
                      >
                        ยกเลิกการแก้ไข
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    {draftRules.map((rule) => {
                      const midAvg = getRuleMidpointAverage(rule);
                      const hourlyAvg = getRuleHourlyAverage(rule);
                      const sampleHours = [2, 4, 8, 12];

                      return (
                        <div
                          key={rule.roleName}
                          className={`rounded-2xl border p-5 space-y-4 transition-colors ${
                            rule.enabled
                              ? 'bg-white border-amber-200'
                              : 'bg-stone-50/70 border-stone-200 opacity-85'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-amber-100">
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-base font-extrabold text-red-950">
                                  {rule.roleName}
                                </h4>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                                    rule.enabled
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-stone-200 text-stone-600'
                                  }`}
                                >
                                  {rule.enabled ? 'เปิดคำนวณ' : 'ไม่คำนวณเงินเดือน'}
                                </span>
                              </div>
                              <p className="text-[11px] text-stone-500 mt-0.5 tabular-nums">
                                ค่าเฉลี่ยช่วง (ขั้นต่ำ+สูงสุด)÷2:{' '}
                                <strong className="text-emerald-700">
                                  {midAvg.toLocaleString('th-TH')} ฿
                                </strong>{' '}
                                · เฉลี่ย/ชม.:{' '}
                                <strong className="text-indigo-800">
                                  {hourlyAvg.toLocaleString('th-TH')} ฿/ชม.
                                </strong>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateDraftRule(rule.roleName, {
                                  enabled: !rule.enabled,
                                })
                              }
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer ${
                                rule.enabled
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-100'
                              }`}
                            >
                              {rule.enabled ? '✓ เปิดใช้งานอยู่' : 'ปิดใช้งาน (กดเพื่อเปิด)'}
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                รูปแบบการคำนวณเงินเดือน
                              </label>
                              <select
                                value={rule.calcMode}
                                disabled={!rule.enabled}
                                onChange={(e) =>
                                  handleUpdateDraftRule(rule.roleName, {
                                    calcMode: e.target.value as RolePaymentCalcMode,
                                  })
                                }
                                className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-xs font-bold text-red-950 focus:outline-none focus:border-red-800 disabled:opacity-60"
                              >
                                <option value="proportional_cap">
                                  ตามสัดส่วนชั่วโมง (ชั่วโมง ÷ ชม.ฐาน × ฐานเงินเดือน คุมเพดานขั้นต่ำ/สูงสุด)
                                </option>
                                <option value="hourly">
                                  รายชั่วโมง (ชั่วโมง × บาท/ชม. คุมเพดานขั้นต่ำ/สูงสุด)
                                </option>
                                <option value="min_max_avg">
                                  จ่ายตามค่าเฉลี่ยช่วง ((ขั้นต่ำ + สูงสุด) ÷ 2)
                                </option>
                              </select>
                            </div>

                            {rule.calcMode === 'proportional_cap' && (
                              <>
                                <div>
                                  <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                    ฐานเงินเดือน (฿)
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    step="1000"
                                    disabled={!rule.enabled}
                                    value={rule.baseSalary}
                                    onChange={(e) =>
                                      handleUpdateDraftRule(rule.roleName, {
                                        baseSalary: Math.max(
                                          0,
                                          Number(e.target.value) || 0
                                        ),
                                      })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-900 tabular-nums disabled:opacity-60"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                    ชั่วโมงฐาน (ชม. ต่อ 1 ฐาน)
                                  </label>
                                  <input
                                    type="number"
                                    min="0.5"
                                    step="0.5"
                                    disabled={!rule.enabled}
                                    value={rule.requiredHours}
                                    onChange={(e) =>
                                      handleUpdateDraftRule(rule.roleName, {
                                        requiredHours: Math.max(
                                          0.5,
                                          Number(e.target.value) || 0.5
                                        ),
                                      })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-900 tabular-nums disabled:opacity-60"
                                  />
                                </div>
                              </>
                            )}

                            {rule.calcMode === 'hourly' && (
                              <div className="sm:col-span-2">
                                <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                  อัตราจ่ายรายชั่วโมง (฿ / ชม.)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="100"
                                  disabled={!rule.enabled}
                                  value={rule.hourlyRate}
                                  onChange={(e) =>
                                    handleUpdateDraftRule(rule.roleName, {
                                      hourlyRate: Math.max(
                                        0,
                                        Number(e.target.value) || 0
                                      ),
                                    })
                                  }
                                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-900 tabular-nums disabled:opacity-60"
                                />
                              </div>
                            )}

                            {rule.calcMode === 'min_max_avg' && (
                              <div className="sm:col-span-2 px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200 text-[11px] text-emerald-900 font-semibold">
                                เมื่อถึงชั่วโมงขั้นต่ำ ระบบจะจ่ายตามค่าเฉลี่ยของช่วง{' '}
                                <strong className="tabular-nums">
                                  ({rule.minSalary.toLocaleString('th-TH')} +{' '}
                                  {rule.maxSalary.toLocaleString('th-TH')}) ÷ 2 ={' '}
                                  {midAvg.toLocaleString('th-TH')} ฿
                                </strong>
                              </div>
                            )}

                            <div>
                              <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                ยอดจ่ายขั้นต่ำ (฿)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="1000"
                                disabled={!rule.enabled}
                                value={rule.minSalary}
                                onChange={(e) =>
                                  handleUpdateDraftRule(rule.roleName, {
                                    minSalary: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-900 tabular-nums disabled:opacity-60"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                ยอดจ่ายสูงสุด (฿, 0 = ไม่จำกัด)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="1000"
                                disabled={!rule.enabled}
                                value={rule.maxSalary}
                                onChange={(e) =>
                                  handleUpdateDraftRule(rule.roleName, {
                                    maxSalary: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-900 tabular-nums disabled:opacity-60"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                ชั่วโมงขั้นต่ำต่อสัปดาห์ (ชม.)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                disabled={!rule.enabled}
                                value={rule.minHours}
                                onChange={(e) =>
                                  handleUpdateDraftRule(rule.roleName, {
                                    minHours: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-900 tabular-nums disabled:opacity-60"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-stone-600 mb-1">
                                หากทำงานไม่ถึงชั่วโมงขั้นต่ำ
                              </label>
                              <select
                                value={rule.belowMinMode}
                                disabled={!rule.enabled}
                                onChange={(e) =>
                                  handleUpdateDraftRule(rule.roleName, {
                                    belowMinMode: e.target.value as 'zero' | 'prorate',
                                  })
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-bold text-slate-900 disabled:opacity-60"
                              >
                                <option value="prorate">
                                  คิดตามสัดส่วนชั่วโมงจริง (ไม่ล็อกขั้นต่ำ)
                                </option>
                                <option value="zero">ไม่ผ่านเกณฑ์ขั้นต่ำ (จ่าย 0 ฿)</option>
                              </select>
                            </div>
                          </div>

                          {/* Sample hours payout preview */}
                          <div className="pt-3 border-t border-amber-100 space-y-1.5">
                            <p className="text-[11px] font-bold text-stone-500">
                              ตัวอย่างยอดคำนวณตามเงื่อนไขนี้:
                            </p>
                            <div className="grid grid-cols-4 gap-2">
                              {sampleHours.map((h) => {
                                const simPay = calculateWeeklyBaseSalary(
                                  rule.roleName,
                                  h,
                                  [rule]
                                );
                                return (
                                  <div
                                    key={h}
                                    className="px-2.5 py-1.5 rounded-xl bg-amber-50/60 border border-amber-200/70 text-center tabular-nums"
                                  >
                                    <span className="block text-[10px] font-bold text-stone-500">
                                      {h} ชม.
                                    </span>
                                    <span className="text-xs font-extrabold text-red-950">
                                      {simPay.toLocaleString('th-TH')} ฿
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 6: สะสมตำลึงทอง (Supreme Admin Only Config) ==================== */}
            {activeTab === 'gold_taels' && isFullAdmin && (
              <GoldTaelsTabContent
                isSupremeAdmin={isFullAdmin}
                goldTaelConfig={goldTaelConfig}
                goldTaelRedemptions={goldTaelRedemptions}
                goldTaelQuestClaims={goldTaelQuestClaims}
                goldTaelQuestSubmissions={goldTaelQuestSubmissions}
                goldTaelResetLogs={goldTaelResetLogs}
                members={members}
                shopOrders={shopOrders}
                onSaveGoldTaelConfig={onSaveGoldTaelConfig}
                onConfirmMonthlyGoldTaelReset={onConfirmMonthlyGoldTaelReset}
                onRedeemGoldTaelReward={onRedeemGoldTaelReward}
                onDeleteGoldTaelRedemption={onDeleteGoldTaelRedemption}
                onReviewGoldTaelQuestSubmission={onReviewGoldTaelQuestSubmission}
                onDeleteGoldTaelQuestSubmission={onDeleteGoldTaelQuestSubmission}
              />
            )}

            {/* ==================== TAB 7: ยอดสะสมลูกค้า (Member POS Accumulation) ==================== */}
            {activeTab === 'customer_accumulation' && isFullAdmin && (
              <CustomerAccumulationTabContent
                isFullAdmin={isFullAdmin}
                members={members}
                shopOrders={shopOrders}
                goldTaelConfig={goldTaelConfig}
                goldTaelRedemptions={goldTaelRedemptions}
                goldTaelQuestClaims={goldTaelQuestClaims}
                onDeleteCustomerAccumulationRange={onDeleteCustomerAccumulationRange}
              />
            )}

            {/* ==================== TAB 8: ลูกค้าแลกของรางวัล (Redemption History & Delivery Status) ==================== */}
            {activeTab === 'reward_redemptions' && isFullAdmin && (
              <CustomerRedemptionsTabContent
                isFullAdmin={isFullAdmin}
                goldTaelRedemptions={goldTaelRedemptions}
                goldTaelQuestClaims={goldTaelQuestClaims}
                goldTaelQuestSubmissions={goldTaelQuestSubmissions}
                goldTaelConfig={goldTaelConfig}
                members={members}
                focusSubmissionsNonce={questSubmissionsFocusNonce}
                onToggleRedemptionFulfilled={onToggleRedemptionFulfilled}
                onDeleteGoldTaelRedemption={onDeleteGoldTaelRedemption}
                onToggleQuestClaimFulfilled={onToggleQuestClaimFulfilled}
                onDeleteGoldTaelQuestClaim={onDeleteGoldTaelQuestClaim}
                onReviewGoldTaelQuestSubmission={onReviewGoldTaelQuestSubmission}
                onDeleteGoldTaelQuestSubmission={onDeleteGoldTaelQuestSubmission}
              />
            )}
          </div>
        </div>
      </div>

      {/* Employee Hourly & Job Breakdown Detail Modal */}
      {detailTarget && detailEmployeeSummary && (() => {
        const roleBreakdownEntries = Object.entries(
          detailEmployeeSummary.hoursByRole
        ).sort((a, b) => b[1] - a[1]);
        const recBase = detailSalaryRecord
          ? detailSalaryRecord.baseSalary !== undefined
            ? Number(detailSalaryRecord.baseSalary)
            : Number(detailSalaryRecord.amount || 0)
          : detailEmployeeSummary.estimatedBaseSalary;
        const recIncentive = detailSalaryRecord
          ? Number(detailSalaryRecord.incentive || 0)
          : 0;
        const recNet = recBase + recIncentive;
        const displayHours = detailSalaryRecord
          ? Number(detailSalaryRecord.hours ?? detailEmployeeSummary.totalHours)
          : detailEmployeeSummary.totalHours;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="bg-[#fffdf8] w-full max-w-3xl rounded-3xl border-2 border-amber-500/50 p-6 shadow-2xl space-y-5 my-auto max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-amber-200/80 pb-3 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-red-950">
                      รายละเอียดการทำงาน & เงินเดือน —{' '}
                      {detailEmployeeSummary.employeeName}
                    </h3>
                    <p className="text-xs text-stone-500">
                      {detailTarget.weekLabel
                        ? `รอบสัปดาห์: ${detailTarget.weekLabel} · `
                        : ''}
                      ลงเวลา {detailEmployeeSummary.sessionCount} รอบ ·{' '}
                      {displayHours.toFixed(2)} ชม. (
                      {formatHoursDuration(displayHours)}) · ยอดสุทธิ{' '}
                      {recNet.toLocaleString('th-TH')} ฿
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailTarget(null)}
                  className="p-2 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto space-y-5 pr-1">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200">
                    <p className="text-[11px] font-bold text-stone-500">
                      ชั่วโมงทำงานรวม
                    </p>
                    <p className="text-lg sm:text-xl font-extrabold text-red-950 mt-0.5 tabular-nums">
                      {displayHours.toFixed(2)} ชม.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200">
                    <p className="text-[11px] font-bold text-stone-500">
                      จำนวนกะที่ลงเวลา
                    </p>
                    <p className="text-lg sm:text-xl font-extrabold text-red-800 mt-0.5 tabular-nums">
                      {detailEmployeeSummary.sessionCount} รอบ
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-200">
                    <p className="text-[11px] font-bold text-indigo-700">
                      ฐานเงินเดือน + Inc.
                    </p>
                    <p className="text-lg sm:text-xl font-extrabold text-indigo-900 mt-0.5 tabular-nums">
                      {recBase.toLocaleString('th-TH')}
                      {recIncentive > 0
                        ? ` + ${recIncentive.toLocaleString('th-TH')}`
                        : ''}{' '}
                      ฿
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <p className="text-[11px] font-bold text-emerald-700">
                      ยอดรับสุทธิ
                    </p>
                    <p className="text-lg sm:text-xl font-extrabold text-emerald-700 mt-0.5 tabular-nums">
                      {recNet.toLocaleString('th-TH')} ฿
                    </p>
                  </div>
                </div>

                {/* Role / Job Breakdown Section ("ทำงานอะไรบ้าง") */}
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-red-900/70">
                    สรุปงาน / ตำแหน่งที่ทำ (ทำงานอะไรบ้าง)
                  </h4>
                  {roleBreakdownEntries.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-600">
                      {detailSalaryRecord?.role
                        ? `ตำแหน่ง / งานที่บันทึกไว้ในบิลเงินเดือน: ${detailSalaryRecord.role} (ยังไม่มีประวัติกดเข้า-ออกงานในรอบวันที่นี้)`
                        : 'ยังไม่มีประวัติการลงเวลาเข้า-ออกงานแยกตามตำแหน่งในช่วงเวลานี้'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {roleBreakdownEntries.map(([roleName, roleHours]) => {
                        const roleShiftCount =
                          detailEmployeeSummary.sessions.filter(
                            (s) => s.role === roleName
                          ).length;
                        const roleBasePay = calculateWeeklyBaseSalary(
                          roleName,
                          roleHours,
                          mergedRoleRules
                        );
                        return (
                          <div
                            key={roleName}
                            className="p-3.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-sm font-extrabold text-red-950">
                                {roleName}
                              </p>
                              <p className="text-[11px] text-stone-500 mt-0.5">
                                {roleShiftCount} รอบ · {roleHours.toFixed(2)} ชม. (
                                {formatHoursDuration(roleHours)})
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-extrabold text-emerald-700 tabular-nums">
                                {roleBasePay.toLocaleString('th-TH')} ฿
                              </p>
                              <p className="text-[10px] text-stone-400">
                                ค่าแรงตามตำแหน่ง
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-red-900/60">
                    รายละเอียดกะการทำงาน (เข้างาน - ออกงาน)
                  </h4>
                  <div className="overflow-x-auto border border-amber-200 rounded-2xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-amber-50/70 border-b border-amber-200 text-red-900/70 font-bold">
                          <th className="py-2.5 px-3">เวลาเข้างาน</th>
                          <th className="py-2.5 px-3">เวลาออกงาน</th>
                          <th className="py-2.5 px-3">ตำแหน่ง / งานที่ทำ</th>
                          <th className="py-2.5 px-3 text-right">ชั่วโมง</th>
                          <th className="py-2.5 px-3 text-right">คำนวณได้</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-100">
                        {detailEmployeeSummary.sessions.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="py-6 text-center text-stone-400"
                            >
                              ยังไม่มีรอบเข้างานในช่วงวันที่เลือก
                            </td>
                          </tr>
                        ) : (
                          detailEmployeeSummary.sessions.map((s) => (
                            <tr key={s.sessionId} className="hover:bg-amber-50/40">
                              <td className="py-2.5 px-3 text-stone-700 whitespace-nowrap">
                                {s.startDisplay}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {s.isActive ? (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[11px]">
                                    {s.endDisplay}
                                  </span>
                                ) : (
                                  <span className="text-stone-600">
                                    {s.endDisplay}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-bold text-red-950">
                                {s.role}
                              </td>
                              <td className="py-2.5 px-3 text-right font-extrabold text-red-950 tabular-nums">
                                {s.hours.toFixed(2)} ชม.
                              </td>
                              <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700 tabular-nums">
                                {s.estimatedBaseSalary.toLocaleString('th-TH')} ฿
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-amber-200/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const empName = detailEmployeeSummary.employeeName;
                    const calcStart = detailTarget.startKey || startDate;
                    const calcEnd = detailTarget.endKey || endDate;
                    setDetailTarget(null);
                    void handleRunCalculateNow(calcStart, calcEnd, empName);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    คำนวณเงินเดือนให้ {detailEmployeeSummary.employeeName} (รอบ อา. -
                    ส.)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTarget(null)}
                  className="px-4 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 text-xs font-bold cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
};
