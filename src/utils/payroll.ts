import {
  calculateWeeklyBaseSalary,
  getRuleMidpointAverage,
  resolveRolePaymentRule,
} from '../data/catalogs';
import type {
  AttendanceLog,
  PayrollCalculationSummary,
  RoleCalculationAverageRow,
  RolePaymentRule,
  SalaryRecord,
  StaffUser,
} from '../types';

export interface AttendanceWorkSession {
  sessionId: string;
  employeeName: string;
  role: string;
  dateKey: string;
  startIso: string;
  endIso: string | null;
  startDisplay: string;
  endDisplay: string;
  endAction?: string;
  hours: number;
  isActive: boolean;
  estimatedBaseSalary: number;
}

export interface AttendanceShiftRow {
  sessionId: string;
  dateKey: string;
  dateDisplay: string;
  employeeName: string;
  clockInTime: string;
  clockOutTime: string;
  status: 'active' | 'clocked_out' | 'auto_closed' | 'switched';
  statusLabel: string;
  role: string;
  hours: number;
  sortMs: number;
}

export interface EmployeeWorkSummary {
  employeeName: string;
  primaryRole: string;
  totalHours: number;
  hoursByRole: Record<string, number>;
  sessionCount: number;
  activeNow: boolean;
  estimatedBaseSalary: number;
  sessions: AttendanceWorkSession[];
  rawLogs: AttendanceLog[];
}

export interface SunSatWeekBounds {
  weekKey: string;
  startKey: string;
  endKey: string;
  thaiRangeLabel: string;
}

export function normalizeStaffDisplayName(name: string | undefined): string {
  const trimmed = String(name || '').trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === 'kenzo wamg') return 'Kenzo Wang';
  if (trimmed.toLowerCase() === 'meannarin wang') return 'Meanarin Wang';
  return trimmed;
}

export function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatThaiDateFromDateKey(dateKey: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return dateKey;
  const yearBe = Number(m[1]) + 543;
  return `${m[3]}/${m[2]}/${yearBe}`;
}

export function formatTimeFromIso(isoStr: string | null | undefined): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function parseFlexibleDateStr(dateStr?: string): string | null {
  if (!dateStr) return null;
  const s = dateStr.trim();
  if (!s) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (slashMatch) {
    const day = slashMatch[1].padStart(2, '0');
    const month = slashMatch[2].padStart(2, '0');
    let year = Number(slashMatch[3]);
    if (year >= 2400) year -= 543;
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return toLocalDateStr(parsed);
  }
  return null;
}

export function getSunSatWeekBounds(dateInput?: Date | string): SunSatWeekBounds {
  let baseDate: Date;
  if (dateInput instanceof Date) {
    baseDate = new Date(
      dateInput.getFullYear(),
      dateInput.getMonth(),
      dateInput.getDate()
    );
  } else if (typeof dateInput === 'string' && dateInput.trim()) {
    const key = parseFlexibleDateStr(dateInput);
    if (key) {
      const [y, m, d] = key.split('-').map(Number);
      baseDate = new Date(y, m - 1, d);
    } else {
      const now = new Date();
      baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
  } else {
    const now = new Date();
    baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  const dayOfWeek = baseDate.getDay(); // 0 = Sunday, 6 = Saturday
  const sunday = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() - dayOfWeek
  );
  const saturday = new Date(
    sunday.getFullYear(),
    sunday.getMonth(),
    sunday.getDate() + 6
  );

  const startKey = toLocalDateStr(sunday);
  const endKey = toLocalDateStr(saturday);
  return {
    weekKey: `${startKey}__${endKey}`,
    startKey,
    endKey,
    thaiRangeLabel: `${formatThaiDateFromDateKey(startKey)} - ${formatThaiDateFromDateKey(endKey)}`,
  };
}

export function getPreviousSunSatWeekBounds(now: Date = new Date()): SunSatWeekBounds {
  const thisWeek = getSunSatWeekBounds(now);
  const [y, m, d] = thisWeek.startKey.split('-').map(Number);
  const prevSun = new Date(y, m - 1, d - 7);
  return getSunSatWeekBounds(prevSun);
}

export function isIsoOrDateInRange(
  dateStr: string | undefined,
  startDate: string,
  endDate: string
): boolean {
  if (!startDate && !endDate) return true;
  const normalized = parseFlexibleDateStr(dateStr);
  if (!normalized) return true;
  if (startDate && normalized < startDate) return false;
  if (endDate && normalized > endDate) return false;
  return true;
}

export function doesDateOrWeekOverlapRange(
  dateStr: string | undefined,
  startDate: string,
  endDate: string
): boolean {
  if (!startDate && !endDate) return true;
  const raw = String(dateStr || '').trim();
  if (!raw) return true;
  if (raw.includes(' - ')) {
    const parts = raw.split(' - ');
    const wStart = parseFlexibleDateStr(parts[0]);
    const wEnd = parseFlexibleDateStr(parts[1]);
    if (wStart && wEnd) {
      if (endDate && wStart > endDate) return false;
      if (startDate && wEnd < startDate) return false;
      return true;
    }
  }
  return isIsoOrDateInRange(raw, startDate, endDate);
}

export function parseDateRangeFromLabel(
  dateLabel: string | undefined,
  fallbackStart: string = '',
  fallbackEnd: string = ''
): { startKey: string; endKey: string } {
  const raw = String(dateLabel || '').trim();
  if (raw.includes(' - ')) {
    const parts = raw.split(' - ');
    const wStart = parseFlexibleDateStr(parts[0]);
    const wEnd = parseFlexibleDateStr(parts[1]);
    if (wStart && wEnd) {
      return { startKey: wStart, endKey: wEnd };
    }
  }
  const single = parseFlexibleDateStr(raw);
  if (single) {
    const wb = getSunSatWeekBounds(single);
    return { startKey: wb.startKey, endKey: wb.endKey };
  }
  return { startKey: fallbackStart, endKey: fallbackEnd };
}

export function isJobPayrollRole(
  role: string,
  rolePaymentRules?: RolePaymentRule[]
): boolean {
  const r = String(role || '').trim();
  if (!r) return false;
  if (rolePaymentRules && rolePaymentRules.length > 0) {
    const matched = resolveRolePaymentRule(r, rolePaymentRules);
    return Boolean(matched && matched.enabled);
  }
  return r === 'บอดี้การ์ด' || r === 'ร้านอาหาร' || r === 'นักร้อง' || r === 'อู่ LS';
}

export function formatHoursDuration(hours: number): string {
  const totalMins = Math.round(Math.max(0, hours) * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m} นาที`;
  if (m === 0) return `${h} ชม.`;
  return `${h} ชม. ${m} นาที`;
}

export function buildAttendanceWorkSummaries(
  attendanceLogs: AttendanceLog[],
  users: StaffUser[],
  startDate: string,
  endDate: string,
  nowMs: number = Date.now(),
  rolePaymentRules?: RolePaymentRule[]
): EmployeeWorkSummary[] {
  const chronologicalLogs = [...(attendanceLogs || [])].sort((a, b) => {
    const ta = new Date(a.isoTime || 0).getTime();
    const tb = new Date(b.isoTime || 0).getTime();
    if (ta !== tb) return ta - tb;
    return Number(a.id) - Number(b.id);
  });

  const rawLogsByUser = new Map<string, AttendanceLog[]>();
  const sessionsByUser = new Map<string, AttendanceWorkSession[]>();
  const displayNameByKey = new Map<string, string>();
  const primaryRoleByKey = new Map<string, string>();

  (users || []).forEach((u) => {
    const cleanName = normalizeStaffDisplayName(u.name);
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    displayNameByKey.set(key, cleanName);
    primaryRoleByKey.set(key, u.role || 'ร้านอาหาร');
  });

  const openShiftByUser = new Map<string, AttendanceLog>();

  const pushSegment = (
    userKey: string,
    displayName: string,
    role: string,
    startIso: string,
    startDisplay: string,
    endIso: string | null,
    endDisplay: string,
    durationMs: number,
    isActive: boolean,
    sessionId: string,
    endAction?: string
  ) => {
    const hours = Math.max(0, Math.round((durationMs / 3600000) * 100) / 100);
    const parsedStart = new Date(startIso);
    const dateKey = !Number.isNaN(parsedStart.getTime())
      ? toLocalDateStr(parsedStart)
      : toLocalDateStr(new Date(nowMs));

    const session: AttendanceWorkSession = {
      sessionId,
      employeeName: displayName,
      role,
      dateKey,
      startIso,
      endIso,
      startDisplay,
      endDisplay,
      endAction,
      hours,
      isActive,
      estimatedBaseSalary: isJobPayrollRole(role, rolePaymentRules)
        ? calculateWeeklyBaseSalary(role, hours, rolePaymentRules)
        : 0,
    };

    const list = sessionsByUser.get(userKey) || [];
    list.push(session);
    sessionsByUser.set(userKey, list);
  };

  chronologicalLogs.forEach((log) => {
    const cleanName = normalizeStaffDisplayName(log.userName);
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    if (!displayNameByKey.has(key)) {
      displayNameByKey.set(key, cleanName);
    }

    const logList = rawLogsByUser.get(key) || [];
    logList.push({ ...log, userName: cleanName });
    rawLogsByUser.set(key, logList);

    const action = String(log.action || 'ลงชื่อเข้างาน').trim();
    const role = String(log.role || primaryRoleByKey.get(key) || 'ร้านอาหาร').trim();
    const openStart = openShiftByUser.get(key);
    const tCur = new Date(log.isoTime || 0).getTime();

    if (action === 'ออกงาน' || action.startsWith('ออกงาน')) {
      if (openStart) {
        const tStart = new Date(openStart.isoTime || 0).getTime();
        const duration =
          !Number.isNaN(tStart) && !Number.isNaN(tCur) ? Math.max(0, tCur - tStart) : 0;
        pushSegment(
          key,
          cleanName,
          openStart.role || role,
          openStart.isoTime,
          openStart.timestamp,
          log.isoTime,
          log.timestamp,
          duration,
          false,
          `sess_${openStart.id}_${log.id}`,
          action
        );
        openShiftByUser.delete(key);
      }
    } else if (action === 'สลับตำแหน่งงาน') {
      if (openStart) {
        const tStart = new Date(openStart.isoTime || 0).getTime();
        const duration =
          !Number.isNaN(tStart) && !Number.isNaN(tCur) ? Math.max(0, tCur - tStart) : 0;
        pushSegment(
          key,
          cleanName,
          openStart.role || role,
          openStart.isoTime,
          openStart.timestamp,
          log.isoTime,
          log.timestamp,
          duration,
          false,
          `sess_${openStart.id}_${log.id}`,
          'สลับตำแหน่งงาน'
        );
      }
      openShiftByUser.set(key, { ...log, userName: cleanName, role });
      primaryRoleByKey.set(key, role);
    } else {
      if (openStart) {
        const tStart = new Date(openStart.isoTime || 0).getTime();
        const gapMs =
          !Number.isNaN(tStart) && !Number.isNaN(tCur) ? Math.max(0, tCur - tStart) : 0;
        const maxGap = 12 * 3600000;
        pushSegment(
          key,
          cleanName,
          openStart.role || role,
          openStart.isoTime,
          openStart.timestamp,
          log.isoTime,
          `${log.timestamp} (ปิดรอบอัตโนมัติ)`,
          gapMs <= maxGap ? gapMs : 0,
          false,
          `sess_${openStart.id}_auto_${log.id}`,
          'ออกงานอัตโนมัติ (เข้างานใหม่)'
        );
      }
      openShiftByUser.set(key, { ...log, userName: cleanName, role });
      if (!primaryRoleByKey.has(key) || primaryRoleByKey.get(key) === 'Admin') {
        primaryRoleByKey.set(key, role);
      }
    }
  });

  openShiftByUser.forEach((openStart, key) => {
    const cleanName = displayNameByKey.get(key) || normalizeStaffDisplayName(openStart.userName);
    const tStart = new Date(openStart.isoTime || 0).getTime();
    const rawElapsed = !Number.isNaN(tStart) ? Math.max(0, nowMs - tStart) : 0;
    const cappedElapsed = Math.min(rawElapsed, 16 * 3600000);
    pushSegment(
      key,
      cleanName,
      openStart.role || primaryRoleByKey.get(key) || 'ร้านอาหาร',
      openStart.isoTime,
      openStart.timestamp,
      null,
      'กำลังทำงานอยู่',
      cappedElapsed,
      true,
      `sess_active_${openStart.id}`,
      'กำลังทำงาน'
    );
  });

  const allKeys = new Set<string>([
    ...displayNameByKey.keys(),
    ...sessionsByUser.keys(),
    ...rawLogsByUser.keys(),
  ]);

  const summaries: EmployeeWorkSummary[] = [];

  allKeys.forEach((key) => {
    const name = displayNameByKey.get(key) || key;
    const allSessions = sessionsByUser.get(key) || [];
    const filteredSessions = allSessions.filter((s) => {
      if (startDate && s.dateKey < startDate) return false;
      if (endDate && s.dateKey > endDate) return false;
      return true;
    });

    const allRawLogs = (rawLogsByUser.get(key) || []).filter((l) =>
      isIsoOrDateInRange(l.isoTime, startDate, endDate)
    );

    const hoursByRole: Record<string, number> = {};
    let totalHours = 0;
    let activeNow = false;

    filteredSessions.forEach((s) => {
      totalHours += s.hours;
      hoursByRole[s.role] = Math.round(((hoursByRole[s.role] || 0) + s.hours) * 100) / 100;
      if (s.isActive) activeNow = true;
    });
    totalHours = Math.round(totalHours * 100) / 100;

    let estimatedBaseSalary = 0;
    Object.entries(hoursByRole).forEach(([role, hrs]) => {
      if (isJobPayrollRole(role, rolePaymentRules) && hrs > 0) {
        estimatedBaseSalary += calculateWeeklyBaseSalary(
          role,
          hrs,
          rolePaymentRules
        );
      }
    });

    const primaryRole =
      Object.keys(hoursByRole)[0] || primaryRoleByKey.get(key) || 'ร้านอาหาร';

    summaries.push({
      employeeName: name,
      primaryRole,
      totalHours,
      hoursByRole,
      sessionCount: filteredSessions.length,
      activeNow,
      estimatedBaseSalary,
      sessions: [...filteredSessions].sort(
        (a, b) => new Date(b.startIso).getTime() - new Date(a.startIso).getTime()
      ),
      rawLogs: [...allRawLogs].sort((a, b) => Number(b.id) - Number(a.id)),
    });
  });

  return summaries.sort((a, b) => {
    if (a.activeNow !== b.activeNow) return a.activeNow ? -1 : 1;
    if (b.totalHours !== a.totalHours) return b.totalHours - a.totalHours;
    return a.employeeName.localeCompare(b.employeeName, 'en', { sensitivity: 'base' });
  });
}

export function buildAttendanceShiftRows(
  attendanceLogs: AttendanceLog[],
  startDate: string,
  endDate: string,
  nowMs: number = Date.now()
): AttendanceShiftRow[] {
  const summaries = buildAttendanceWorkSummaries(
    attendanceLogs,
    [],
    startDate,
    endDate,
    nowMs
  );

  const rows: AttendanceShiftRow[] = [];
  summaries.forEach((emp) => {
    emp.sessions.forEach((sess) => {
      const endAct = String(sess.endAction || '');
      let status: AttendanceShiftRow['status'] = 'clocked_out';
      let statusLabel = 'ออกงานแล้ว';

      if (sess.isActive) {
        status = 'active';
        statusLabel = 'กำลังทำงาน';
      } else if (endAct.includes('ปิดเว็บ') || endAct.includes('อัตโนมัติ')) {
        status = 'auto_closed';
        statusLabel = endAct || 'ออกงานอัตโนมัติ (ปิดเว็บ)';
      } else if (endAct === 'สลับตำแหน่งงาน') {
        status = 'switched';
        statusLabel = 'สลับตำแหน่งงาน';
      }

      const sortMs = new Date(sess.startIso || 0).getTime() || 0;
      rows.push({
        sessionId: sess.sessionId,
        dateKey: sess.dateKey,
        dateDisplay: formatThaiDateFromDateKey(sess.dateKey),
        employeeName: emp.employeeName,
        clockInTime: formatTimeFromIso(sess.startIso),
        clockOutTime: sess.endIso ? formatTimeFromIso(sess.endIso) : '—',
        status,
        statusLabel,
        role: sess.role || 'พนักงาน',
        hours: sess.hours,
        sortMs,
      });
    });
  });

  return rows.sort((a, b) => {
    if (a.status === 'active' && b.status !== 'active') return -1;
    if (b.status === 'active' && a.status !== 'active') return 1;
    return b.sortMs - a.sortMs;
  });
}

export interface WeeklySalaryCalcBucket {
  bucketKey: string;
  weekKey: string;
  startKey: string;
  endKey: string;
  thaiDateRange: string;
  employeeName: string;
  primaryRole: string;
  hours: number;
  baseSalary: number;
  roleBreakdown: { role: string; hours: number; pay: number }[];
}

export function buildWeeklySalaryBuckets(
  attendanceLogs: AttendanceLog[],
  users: StaffUser[],
  startDate: string,
  endDate: string,
  nowMs: number = Date.now(),
  rolePaymentRules?: RolePaymentRule[]
): WeeklySalaryCalcBucket[] {
  const summaries = buildAttendanceWorkSummaries(
    attendanceLogs,
    users,
    startDate,
    endDate,
    nowMs,
    rolePaymentRules
  );

  interface Accumulator {
    week: SunSatWeekBounds;
    employeeName: string;
    primaryRole: string;
    totalHours: number;
    hoursByRole: Record<string, number>;
  }

  const buckets = new Map<string, Accumulator>();

  summaries.forEach((emp) => {
    emp.sessions.forEach((sess) => {
      if (!isJobPayrollRole(sess.role, rolePaymentRules) || sess.hours <= 0) return;
      const week = getSunSatWeekBounds(sess.dateKey);
      const empKey = emp.employeeName.trim().toLowerCase();
      const bucketKey = `${week.weekKey}__${empKey}`;

      const existing = buckets.get(bucketKey);
      if (!existing) {
        buckets.set(bucketKey, {
          week,
          employeeName: emp.employeeName,
          primaryRole: sess.role,
          totalHours: sess.hours,
          hoursByRole: { [sess.role]: sess.hours },
        });
      } else {
        existing.totalHours = Math.round((existing.totalHours + sess.hours) * 100) / 100;
        existing.hoursByRole[sess.role] =
          Math.round(((existing.hoursByRole[sess.role] || 0) + sess.hours) * 100) / 100;
      }
    });
  });

  const results: WeeklySalaryCalcBucket[] = [];
  buckets.forEach((acc, bucketKey) => {
    let totalBase = 0;
    const roleBreakdown: { role: string; hours: number; pay: number }[] = [];
    Object.entries(acc.hoursByRole).forEach(([role, hrs]) => {
      if (isJobPayrollRole(role, rolePaymentRules) && hrs > 0) {
        const pay = calculateWeeklyBaseSalary(role, hrs, rolePaymentRules);
        totalBase += pay;
        roleBreakdown.push({ role, hours: hrs, pay });
      }
    });
    const sortedBreakdown = [...roleBreakdown].sort((a, b) => b.pay - a.pay || b.hours - a.hours);

    results.push({
      bucketKey,
      weekKey: acc.week.weekKey,
      startKey: acc.week.startKey,
      endKey: acc.week.endKey,
      thaiDateRange: acc.week.thaiRangeLabel,
      employeeName: acc.employeeName,
      primaryRole: sortedBreakdown[0]?.role || acc.primaryRole,
      hours: acc.totalHours,
      baseSalary: totalBase,
      roleBreakdown: sortedBreakdown,
    });
  });

  return results.sort((a, b) => b.startKey.localeCompare(a.startKey));
}

export function matchSalaryRecordToWeeklyBucket(
  rec: SalaryRecord,
  bucket: WeeklySalaryCalcBucket
): boolean {
  const recName = normalizeStaffDisplayName(rec.employeeName).toLowerCase();
  const bName = normalizeStaffDisplayName(bucket.employeeName).toLowerCase();
  if (recName !== bName) return false;
  return String(rec.date || '').trim() === bucket.thaiDateRange;
}

interface RoleStatAccumulator {
  roleName: string;
  employeeKeys: Set<string>;
  totalHours: number;
  totalPay: number;
  pays: number[];
}

function finalizeRoleAverageRows(
  roleStats: Map<string, RoleStatAccumulator>,
  rolePaymentRules?: RolePaymentRule[]
): RoleCalculationAverageRow[] {
  const rows: RoleCalculationAverageRow[] = [];
  roleStats.forEach((stat) => {
    const count = Math.max(1, stat.employeeKeys.size);
    const totalHours = Math.round(stat.totalHours * 100) / 100;
    const totalPay = Math.round(stat.totalPay);
    const rule = resolveRolePaymentRule(stat.roleName, rolePaymentRules);
    const configuredMin = rule ? Number(rule.minSalary || 0) : 0;
    const configuredMax = rule ? Number(rule.maxSalary || 0) : 0;
    const configuredMidpointAvg = rule ? getRuleMidpointAverage(rule) : 0;
    const actualMinPay = stat.pays.length > 0 ? Math.min(...stat.pays) : 0;
    const actualMaxPay = stat.pays.length > 0 ? Math.max(...stat.pays) : 0;
    rows.push({
      roleName: stat.roleName,
      employeeCount: stat.employeeKeys.size,
      totalHours,
      avgHoursPerPerson: Math.round((totalHours / count) * 100) / 100,
      totalPay,
      avgPayPerPerson: Math.round(totalPay / count),
      avgPayPerHour: totalHours > 0 ? Math.round(totalPay / totalHours) : 0,
      actualMinPay,
      actualMaxPay,
      configuredMin,
      configuredMax,
      configuredMidpointAvg,
    });
  });
  return rows.sort((a, b) => b.totalPay - a.totalPay);
}

export function buildPayrollCalculationSummaryFromBuckets(
  buckets: WeeklySalaryCalcBucket[],
  rangeLabel: string,
  rolePaymentRules?: RolePaymentRule[],
  createdCount = 0,
  updatedCount = 0
): PayrollCalculationSummary {
  const distinctEmpKeys = new Set<string>();
  let totalHours = 0;
  let totalBaseSalary = 0;
  const roleStats = new Map<string, RoleStatAccumulator>();

  buckets.forEach((b) => {
    const empKey = normalizeStaffDisplayName(b.employeeName).toLowerCase();
    if (empKey) distinctEmpKeys.add(empKey);
    totalHours += Number(b.hours || 0);
    totalBaseSalary += Number(b.baseSalary || 0);

    (b.roleBreakdown || []).forEach((rb) => {
      const existing = roleStats.get(rb.role) || {
        roleName: rb.role,
        employeeKeys: new Set<string>(),
        totalHours: 0,
        totalPay: 0,
        pays: [],
      };
      if (empKey) existing.employeeKeys.add(empKey);
      existing.totalHours += rb.hours;
      existing.totalPay += rb.pay;
      existing.pays.push(rb.pay);
      roleStats.set(rb.role, existing);
    });
  });

  const empCount = distinctEmpKeys.size;
  const roundedHours = Math.round(totalHours * 100) / 100;
  const roundedBase = Math.round(totalBaseSalary);

  return {
    calculatedAt: new Date().toLocaleString('th-TH', {
      dateStyle: 'short',
      timeStyle: 'short',
    }),
    rangeLabel,
    employeeCount: empCount,
    totalHours: roundedHours,
    avgHoursPerPerson: empCount > 0 ? Math.round((roundedHours / empCount) * 100) / 100 : 0,
    totalBaseSalary: roundedBase,
    avgBaseSalaryPerPerson: empCount > 0 ? Math.round(roundedBase / empCount) : 0,
    avgHourlyRate: roundedHours > 0 ? Math.round(roundedBase / roundedHours) : 0,
    createdCount,
    updatedCount,
    roleAverages: finalizeRoleAverageRows(roleStats, rolePaymentRules),
  };
}

export function buildPayrollCalculationSummaryFromRecords(
  records: SalaryRecord[],
  summariesByRange: Map<string, EmployeeWorkSummary[]>,
  fallbackStart: string,
  fallbackEnd: string,
  rangeLabel: string,
  rolePaymentRules?: RolePaymentRule[]
): PayrollCalculationSummary {
  const distinctEmpKeys = new Set<string>();
  let totalHours = 0;
  let totalBaseSalary = 0;
  const roleStats = new Map<string, RoleStatAccumulator>();

  (records || []).forEach((rec) => {
    const cleanName = normalizeStaffDisplayName(rec.employeeName);
    const empKey = cleanName.toLowerCase();
    if (empKey) distinctEmpKeys.add(empKey);

    const rHours = Number(rec.hours || 0);
    const rBase =
      rec.baseSalary !== undefined ? Number(rec.baseSalary) : Number(rec.amount || 0);
    totalHours += rHours;
    totalBaseSalary += rBase;

    const range = parseDateRangeFromLabel(rec.date, fallbackStart, fallbackEnd);
    const summaryList =
      summariesByRange.get(`${range.startKey}__${range.endKey}`) || [];
    const empSum = summaryList.find(
      (item) => item.employeeName.toLowerCase() === empKey
    );

    const roleEntries = empSum
      ? Object.entries(empSum.hoursByRole).filter(([, h]) => h > 0)
      : [];

    if (roleEntries.length > 0) {
      let computedRolePaySum = 0;
      const rolePayList = roleEntries.map(([roleName, roleHrs]) => {
        const pay = calculateWeeklyBaseSalary(roleName, roleHrs, rolePaymentRules);
        computedRolePaySum += pay;
        return { roleName, roleHrs, pay };
      });
      const scale =
        computedRolePaySum > 0 && computedRolePaySum !== rBase
          ? rBase / computedRolePaySum
          : 1;

      rolePayList.forEach(({ roleName, roleHrs, pay }) => {
        const allocatedPay =
          computedRolePaySum > 0
            ? Math.round(pay * scale)
            : rolePayList.length === 1
              ? rBase
              : Math.round(rBase / rolePayList.length);
        const existing = roleStats.get(roleName) || {
          roleName,
          employeeKeys: new Set<string>(),
          totalHours: 0,
          totalPay: 0,
          pays: [],
        };
        if (empKey) existing.employeeKeys.add(empKey);
        existing.totalHours += roleHrs;
        existing.totalPay += allocatedPay;
        existing.pays.push(allocatedPay);
        roleStats.set(roleName, existing);
      });
    } else if (rec.role) {
      const roleName = rec.role;
      const existing = roleStats.get(roleName) || {
        roleName,
        employeeKeys: new Set<string>(),
        totalHours: 0,
        totalPay: 0,
        pays: [],
      };
      if (empKey) existing.employeeKeys.add(empKey);
      existing.totalHours += rHours;
      existing.totalPay += rBase;
      existing.pays.push(rBase);
      roleStats.set(roleName, existing);
    }
  });

  const empCount = distinctEmpKeys.size;
  const roundedHours = Math.round(totalHours * 100) / 100;
  const roundedBase = Math.round(totalBaseSalary);

  return {
    calculatedAt: '',
    rangeLabel,
    employeeCount: empCount,
    totalHours: roundedHours,
    avgHoursPerPerson: empCount > 0 ? Math.round((roundedHours / empCount) * 100) / 100 : 0,
    totalBaseSalary: roundedBase,
    avgBaseSalaryPerPerson: empCount > 0 ? Math.round(roundedBase / empCount) : 0,
    avgHourlyRate: roundedHours > 0 ? Math.round(roundedBase / roundedHours) : 0,
    createdCount: 0,
    updatedCount: 0,
    roleAverages: finalizeRoleAverageRows(roleStats, rolePaymentRules),
  };
}
