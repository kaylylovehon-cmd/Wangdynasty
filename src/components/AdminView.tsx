import React, { useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Check,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  STOCK_STORES,
  formatAllowedStoresLabel,
  normalizeAllowedStores,
} from '../data/catalogs';
import type { StaffUser } from '../types';

export interface StaffAccessPayload {
  role: string;
  pin: string;
  accessType: '' | 'full_admin' | 'pnl_store';
  allowedStore: string;
  allowedStores: string[];
  accessLabel: string;
}

type FinanceAccessMode = 'none' | 'pnl_store' | 'full_admin';

interface AdminViewProps {
  roles: string[];
  users: StaffUser[];
  onAddRole: (roleName: string) => void;
  onDeleteRole: (roleName: string) => void;
  onAddUser: (name: string, payload: StaffAccessPayload) => void;
  onUpdateUserRole: (userId: string | number, role: string) => void;
  onUpdateUserSettings: (
    userId: string | number,
    payload: StaffAccessPayload
  ) => void;
  onDeleteUser: (userId: string | number) => void;
}

const PROTECTED_ROLES = ['บอดี้การ์ด', 'ร้านอาหาร', 'อู่ LS', 'นักร้อง', 'Admin'];

function buildStaffAccessPayload(
  mode: FinanceAccessMode,
  selectedStores: string[]
): Omit<StaffAccessPayload, 'role' | 'pin'> {
  if (mode === 'full_admin') {
    return {
      accessType: 'full_admin',
      allowedStore: '',
      allowedStores: [],
      accessLabel: 'เทียบเท่าแอดมิน (ทุกระบบ)',
    };
  }
  if (mode === 'pnl_store') {
    const cleanStores = normalizeAllowedStores(selectedStores);
    if (cleanStores.length > 0) {
      return {
        accessType: 'pnl_store',
        allowedStore: cleanStores[0],
        allowedStores: cleanStores,
        accessLabel: formatAllowedStoresLabel(cleanStores),
      };
    }
  }
  return {
    accessType: '',
    allowedStore: '',
    allowedStores: [],
    accessLabel: '',
  };
}

function resolveUserFinanceMode(u: StaffUser): {
  mode: FinanceAccessMode;
  stores: string[];
} {
  if (u.accessType === 'full_admin') {
    return { mode: 'full_admin', stores: [] };
  }
  const stores = normalizeAllowedStores(u.allowedStores, u.allowedStore);
  if (u.accessType === 'pnl_store' && stores.length > 0) {
    return { mode: 'pnl_store', stores };
  }
  if (u.role === 'Admin') {
    return { mode: 'full_admin', stores: [] };
  }
  return { mode: 'none', stores: [] };
}

export const AdminView: React.FC<AdminViewProps> = ({
  roles,
  users,
  onAddRole,
  onDeleteRole,
  onAddUser,
  onUpdateUserRole,
  onUpdateUserSettings,
  onDeleteUser,
}) => {
  const [roleInput, setRoleInput] = useState('');
  const [userNameInput, setUserNameInput] = useState('');
  const [userRoleSelect, setUserRoleSelect] = useState('ร้านอาหาร');
  const [userFinanceMode, setUserFinanceMode] =
    useState<FinanceAccessMode>('none');
  const [userSelectedStores, setUserSelectedStores] = useState<string[]>([]);
  const [addFormError, setAddFormError] = useState('');
  const [userPinInput, setUserPinInput] = useState('');
  const [showAddPin, setShowAddPin] = useState(false);
  const [userSearch, setUserSearch] = useState('');

  // Edit staff settings modal state
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);
  const [editRole, setEditRole] = useState('ร้านอาหาร');
  const [editFinanceMode, setEditFinanceMode] =
    useState<FinanceAccessMode>('none');
  const [editSelectedStores, setEditSelectedStores] = useState<string[]>([]);
  const [editFormError, setEditFormError] = useState('');
  const [editPin, setEditPin] = useState('');
  const [showEditPin, setShowEditPin] = useState(false);

  const allRoles = Array.from(new Set([...PROTECTED_ROLES, ...(roles || [])]));
  const q = userSearch.trim().toLowerCase();
  const sortedUsers = [...(users || [])]
    .filter((u) => !q || String(u.name || '').toLowerCase().includes(q))
    .sort((a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''), 'en', {
        sensitivity: 'base',
      })
    );

  const toggleStoreSelection = (
    current: string[],
    storeId: string
  ): string[] => {
    if (current.includes(storeId)) {
      return current.filter((id) => id !== storeId);
    }
    return [...current, storeId];
  };

  const handleAddRoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = roleInput.trim();
    if (!val) return;
    onAddRole(val);
    setRoleInput('');
  };

  const handleAddUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = userNameInput.trim();
    if (!val) return;
    const roleVal = userRoleSelect || 'ร้านอาหาร';
    const effectiveMode: FinanceAccessMode =
      roleVal === 'Admin' && userFinanceMode === 'none'
        ? 'full_admin'
        : userFinanceMode;

    if (effectiveMode === 'pnl_store' && userSelectedStores.length === 0) {
      setAddFormError('กรุณาเลือกร้านค้าที่ต้องการให้ดูงบการเงินอย่างน้อย 1 ร้าน');
      return;
    }

    setAddFormError('');
    const fin = buildStaffAccessPayload(effectiveMode, userSelectedStores);
    onAddUser(val, {
      role: roleVal,
      pin: userPinInput.trim().slice(0, 20),
      ...fin,
    });
    setUserNameInput('');
    setUserPinInput('');
    setUserFinanceMode('none');
    setUserSelectedStores([]);
  };

  const openEditModal = (u: StaffUser) => {
    const resolved = resolveUserFinanceMode(u);
    setEditingUser(u);
    setEditRole(u.role || 'ร้านอาหาร');
    setEditFinanceMode(resolved.mode);
    setEditSelectedStores(resolved.stores);
    setEditFormError('');
    setEditPin(u.pin || '');
    setShowEditPin(false);
  };

  const handleSaveEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const roleVal = editRole || 'ร้านอาหาร';
    const effectiveMode: FinanceAccessMode =
      roleVal === 'Admin' && editFinanceMode === 'none'
        ? 'full_admin'
        : editFinanceMode;

    if (effectiveMode === 'pnl_store' && editSelectedStores.length === 0) {
      setEditFormError('กรุณาเลือกร้านค้าที่ต้องการให้ดูงบการเงินอย่างน้อย 1 ร้าน');
      return;
    }

    setEditFormError('');
    const fin = buildStaffAccessPayload(effectiveMode, editSelectedStores);
    onUpdateUserSettings(editingUser.id, {
      role: roleVal,
      pin: editPin.trim().slice(0, 20),
      ...fin,
    });
    setEditingUser(null);
  };

  return (
    <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-[#240707]/95 backdrop-blur-md rounded-3xl border border-amber-500/45 p-5 shadow-md text-amber-50">
          <h1 className="text-2xl font-extrabold tracking-tight text-amber-300">
            ระบบจัดการพนักงาน
          </h1>
          <p className="text-sm text-amber-100/75 mt-0.5">
            เพิ่มตำแหน่งงาน จัดการรายชื่อพนักงาน กำหนดสิทธิ์ดูงบการเงิน (P&amp;L) และ Quest ได้หลายร้าน และตั้งรหัสผ่านเข้าสู่ระบบ
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Job Roles */}
          <div className="lg:col-span-5 bg-[#fffdf8]/95 rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-red-800 text-amber-300 border border-amber-400/40 flex items-center justify-center">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-red-950">ตำแหน่งงานพนักงาน</h3>
                <p className="text-xs text-stone-500">
                  เพิ่มหรือลบตำแหน่งงาน (เฉพาะ Admin เข้าดู Wangdynasty และจัดการพนักงานได้)
                </p>
              </div>
            </div>

            <form onSubmit={handleAddRoleSubmit} className="flex gap-2">
              <input
                type="text"
                required
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                placeholder="ชื่อตำแหน่งใหม่..."
                className="flex-1 rounded-xl border border-amber-300/80 bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-red-800"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/40 text-sm font-extrabold cursor-pointer"
              >
                เพิ่ม
              </button>
            </form>

            <div className="space-y-2 max-h-[28rem] overflow-y-auto pt-1">
              {allRoles.map((r) => {
                const isProtected = PROTECTED_ROLES.includes(r);
                const isAdminRole = r === 'Admin';
                return (
                  <div
                    key={r}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900">{r}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isAdminRole
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200/70 text-slate-600'
                        }`}
                      >
                        {isAdminRole
                          ? 'เข้าดูได้ทุกระบบ'
                          : 'ตำแหน่งพนักงานทั่วไป'}
                      </span>
                    </div>
                    {!isProtected ? (
                      <button
                        type="button"
                        onClick={() => onDeleteRole(r)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="ลบตำแหน่ง"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-400">
                        ตำแหน่งหลัก
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Staff Roster, Multi-Store P&L Access & Password */}
          <div className="lg:col-span-7 bg-[#fffdf8]/95 rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-red-950 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-red-950">
                  รายชื่อพนักงาน · ตำแหน่ง · งบการเงิน · รหัสผ่าน
                </h3>
                <p className="text-xs text-stone-500">
                  เพิ่มพนักงานใหม่ กำหนดตำแหน่งงาน สิทธิ์ดูงบกำไรขาดทุน (เลือกได้มากกว่า 1 ร้าน) และรหัสผ่านเข้าสู่ระบบ
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAddUserSubmit}
              className="rounded-2xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  required
                  value={userNameInput}
                  onChange={(e) => setUserNameInput(e.target.value)}
                  placeholder="ชื่อพนักงาน..."
                  className="sm:col-span-6 rounded-xl border border-amber-300/80 bg-white px-3.5 py-2 text-sm font-semibold focus:outline-none focus:border-red-800"
                />
                <select
                  value={userRoleSelect}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    setUserRoleSelect(nextRole);
                    if (nextRole === 'Admin') {
                      setUserFinanceMode('full_admin');
                      setAddFormError('');
                    }
                  }}
                  className="sm:col-span-6 rounded-xl border border-amber-300/80 px-3 py-2 text-sm font-semibold bg-white focus:outline-none focus:border-red-800"
                >
                  {allRoles.map((r) => (
                    <option key={r} value={r}>
                      ตำแหน่ง: {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={userFinanceMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as FinanceAccessMode;
                    setUserFinanceMode(nextMode);
                    setAddFormError('');
                    if (nextMode === 'pnl_store' && userSelectedStores.length === 0) {
                      setUserSelectedStores([STOCK_STORES[0].id]);
                    }
                  }}
                  className="sm:col-span-6 rounded-xl border border-amber-300/80 px-3 py-2 text-sm font-semibold bg-white focus:outline-none focus:border-red-800"
                >
                  <option value="none">งบการเงิน: ไม่แสดงเมนูงบการเงิน</option>
                  <option value="pnl_store">
                    งบการเงิน: เลือกร้านที่ดูได้ (ได้มากกว่า 1 ร้าน)
                  </option>
                  <option value="full_admin">
                    งบการเงิน: ดูงบทุกร้าน (เทียบเท่า Admin)
                  </option>
                </select>

                <div className="sm:col-span-4 relative">
                  <input
                    type={showAddPin ? 'text' : 'password'}
                    maxLength={20}
                    value={userPinInput}
                    onChange={(e) => setUserPinInput(e.target.value)}
                    placeholder="รหัสผ่าน / PIN (ถ้ามี)"
                    className="w-full rounded-xl border border-amber-300/80 bg-white pl-3 pr-9 py-2 text-sm font-semibold focus:outline-none focus:border-red-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddPin((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    title={showAddPin ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  >
                    {showAddPin ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <button
                  type="submit"
                  className="sm:col-span-2 px-3 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/40 text-sm font-extrabold cursor-pointer"
                >
                  เพิ่ม
                </button>
              </div>

              {userFinanceMode === 'pnl_store' && (
                <div className="rounded-xl border border-amber-300/80 bg-white p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-red-950">
                      เลือกร้านค้าที่ดูงบการเงิน &amp; Quest ได้ (เลือกแล้ว{' '}
                      <span className="tabular-nums">{userSelectedStores.length}</span>{' '}
                      ร้าน):
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setUserSelectedStores(STOCK_STORES.map((s) => s.id));
                          setAddFormError('');
                        }}
                        className="px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 cursor-pointer"
                      >
                        เลือกทุกร้าน
                      </button>
                      <button
                        type="button"
                        onClick={() => setUserSelectedStores([])}
                        className="px-2 py-0.5 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-600 cursor-pointer"
                      >
                        ล้างที่เลือก
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {STOCK_STORES.map((st) => {
                      const checked = userSelectedStores.includes(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setUserSelectedStores((prev) =>
                              toggleStoreSelection(prev, st.id)
                            );
                            setAddFormError('');
                          }}
                          className={`px-2.5 py-2 rounded-lg border text-left text-xs font-bold flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-red-800 text-amber-100 border-amber-400'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-amber-50'
                          }`}
                        >
                          <span className="truncate">{st.name}</span>
                          {checked && (
                            <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {addFormError && (
                    <p className="text-xs font-bold text-rose-600">{addFormError}</p>
                  )}
                </div>
              )}
            </form>

            {/* Search staff */}
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={`ค้นหารายชื่อพนักงาน (${users.length} คน)...`}
                className="w-full rounded-xl border border-amber-200 bg-white pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-red-800"
              />
            </div>

            <div className="space-y-2 max-h-[26rem] overflow-y-auto pt-1">
              {sortedUsers.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-400 border border-dashed border-amber-200 rounded-2xl">
                  ไม่พบรายชื่อพนักงานที่ค้นหา
                </div>
              ) : (
                sortedUsers.map((u) => {
                  const userStoreIds = normalizeAllowedStores(
                    u.allowedStores,
                    u.allowedStore
                  );
                  const storeNames = userStoreIds.map(
                    (id) => STOCK_STORES.find((s) => s.id === id)?.name || id
                  );
                  const isAdminAccess =
                    u.accessType === 'full_admin' ||
                    (u.role === 'Admin' && u.accessType !== 'pnl_store');
                  const financeBadge = isAdminAccess
                    ? 'งบการเงิน: ทุกร้าน (Admin)'
                    : u.accessType === 'pnl_store' && storeNames.length > 0
                      ? `งบการเงิน (${storeNames.length} ร้าน): ${storeNames.join(', ')}`
                      : 'ไม่มีสิทธิ์งบการเงิน';

                  return (
                    <div
                      key={u.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border border-amber-200/80 bg-white"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-red-800 text-amber-300 border border-amber-400/40 text-xs font-extrabold flex items-center justify-center shrink-0">
                          {(u.name || '?').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-red-950 truncate">
                            {u.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                                isAdminAccess
                                  ? 'bg-amber-100 text-amber-900'
                                  : u.accessType === 'pnl_store' &&
                                      storeNames.length > 0
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'bg-stone-100 text-stone-500'
                              }`}
                            >
                              <BarChart3 className="w-2.5 h-2.5 shrink-0" />
                              <span>{financeBadge}</span>
                            </span>
                            {u.pin ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-red-50 text-red-800 border border-red-200">
                                <Lock className="w-2.5 h-2.5" />
                                รหัสผ่าน: {u.pin}
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-stone-400">
                                ไม่ตั้งรหัสผ่าน
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <select
                          value={u.role}
                          onChange={(e) => onUpdateUserRole(u.id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800 focus:outline-none focus:border-slate-900"
                        >
                          {allRoles.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold cursor-pointer"
                          title="แก้ไขงบการเงินและรหัสผ่าน"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>ตั้งค่า</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteUser(u.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="ลบรายชื่อ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Staff Permissions & Password Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#fffdf8] w-full max-w-lg rounded-3xl border-2 border-amber-500/50 p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-amber-200 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-red-950">
                  ตั้งค่าพนักงาน: {editingUser.name}
                </h3>
                <p className="text-xs text-stone-500">
                  กำหนดตำแหน่ง สิทธิ์ดูงบการเงิน (1 ร้านหรือหลายร้าน) และรหัสผ่านเข้าสู่ระบบ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-2 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-red-950 mb-1">
                  ตำแหน่งงาน
                </label>
                <select
                  value={editRole}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    setEditRole(nextRole);
                    if (nextRole === 'Admin') {
                      setEditFinanceMode('full_admin');
                      setEditFormError('');
                    }
                  }}
                  className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-sm font-bold text-stone-900 focus:outline-none focus:border-red-800"
                >
                  {allRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-red-950 mb-1">
                  สิทธิ์ดูงบการเงิน (งบกำไรขาดทุน &amp; Quest)
                </label>
                <select
                  value={editFinanceMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as FinanceAccessMode;
                    setEditFinanceMode(nextMode);
                    setEditFormError('');
                    if (nextMode === 'pnl_store' && editSelectedStores.length === 0) {
                      setEditSelectedStores([STOCK_STORES[0].id]);
                    }
                  }}
                  className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-sm font-bold text-stone-900 focus:outline-none focus:border-red-800"
                >
                  <option value="none">ไม่แสดงเมนูงบการเงิน</option>
                  <option value="pnl_store">
                    ดูงบกำไรขาดทุนเฉพาะร้านที่เลือก (เลือกได้มากกว่า 1 ร้าน)
                  </option>
                  <option value="full_admin">
                    ดูงบการเงินทุกร้าน + ทุกระบบ (เทียบเท่า Admin)
                  </option>
                </select>
              </div>

              {editFinanceMode === 'pnl_store' && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-red-950">
                      เลือกร้านค้าที่มีสิทธิ์ดูงบ (เลือกแล้ว{' '}
                      <span className="tabular-nums">{editSelectedStores.length}</span>{' '}
                      ร้าน)
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setEditSelectedStores(STOCK_STORES.map((s) => s.id));
                          setEditFormError('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 cursor-pointer"
                      >
                        เลือกทุกร้าน
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditSelectedStores([])}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 border border-stone-200 text-stone-600 cursor-pointer"
                      >
                        ล้างที่เลือก
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {STOCK_STORES.map((st) => {
                      const checked = editSelectedStores.includes(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setEditSelectedStores((prev) =>
                              toggleStoreSelection(prev, st.id)
                            );
                            setEditFormError('');
                          }}
                          className={`px-3 py-2 rounded-xl border text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-red-800 text-amber-100 border-amber-400 shadow-2xs'
                              : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-50'
                          }`}
                        >
                          <span className="truncate">{st.name}</span>
                          {checked && (
                            <Check className="w-4 h-4 text-amber-300 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {editFormError && (
                    <p className="text-xs font-bold text-rose-600">{editFormError}</p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-red-950 mb-1">
                  รหัสผ่านเข้าสู่ระบบ (เว้นว่างหากไม่ต้องการล็อกรหัสผ่าน)
                </label>
                <div className="relative">
                  <input
                    type={showEditPin ? 'text' : 'password'}
                    maxLength={20}
                    value={editPin}
                    onChange={(e) => setEditPin(e.target.value)}
                    placeholder="กรอกรหัสผ่าน / PIN..."
                    className="w-full rounded-xl border border-amber-300 bg-white pl-3.5 pr-10 py-2.5 text-sm font-bold text-stone-900 focus:outline-none focus:border-red-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPin((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showEditPin ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-sm font-extrabold cursor-pointer"
                >
                  บันทึกข้อมูล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
