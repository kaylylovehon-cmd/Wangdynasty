import React, { useState } from 'react';
import { Briefcase, Trash2, Users } from 'lucide-react';
import type { StaffUser } from '../types';

interface AdminViewProps {
  roles: string[];
  users: StaffUser[];
  onAddRole: (roleName: string) => void;
  onDeleteRole: (roleName: string) => void;
  onAddUser: (name: string, role: string) => void;
  onUpdateUserRole: (userId: string | number, role: string) => void;
  onDeleteUser: (userId: string | number) => void;
}

const PROTECTED_ROLES = ['บอดี้การ์ด', 'ร้านอาหาร', 'อู่ LS', 'นักร้อง', 'Admin'];

export const AdminView: React.FC<AdminViewProps> = ({
  roles,
  users,
  onAddRole,
  onDeleteRole,
  onAddUser,
  onUpdateUserRole,
  onDeleteUser,
}) => {
  const [roleInput, setRoleInput] = useState('');
  const [userNameInput, setUserNameInput] = useState('');
  const [userRoleSelect, setUserRoleSelect] = useState('บอดี้การ์ด');

  const allRoles = Array.from(new Set([...PROTECTED_ROLES, ...(roles || [])]));
  const sortedUsers = [...(users || [])].sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''), 'en', {
      sensitivity: 'base',
    })
  );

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
    onAddUser(val, userRoleSelect || 'ร้านอาหาร');
    setUserNameInput('');
  };

  return (
    <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-[#240707]/95 backdrop-blur-md rounded-3xl border border-amber-500/45 p-5 shadow-md text-amber-50">
          <h1 className="text-2xl font-extrabold tracking-tight text-amber-300">
            ระบบผู้ดูแล (Admin)
          </h1>
          <p className="text-sm text-amber-100/75 mt-0.5">
            จัดการตำแหน่งงานและรายชื่อพนักงานในระบบ
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#fffdf8]/95 rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-red-800 text-amber-300 border border-amber-400/40 flex items-center justify-center">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-red-950">ตำแหน่งงานพนักงาน</h3>
                <p className="text-xs text-stone-500">
                  เพิ่มหรือลบตำแหน่งงาน (เฉพาะ Admin เข้าดู Wangdynasty และงบกำไรขาดทุนได้)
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

            <div className="space-y-2 max-h-96 overflow-y-auto pt-1">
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
                          ? 'เข้าดูได้ทุกเมนู'
                          : 'เข้าดูได้ยกเว้น Wangdynasty & งบกำไรขาดทุน'}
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

          <div className="bg-[#fffdf8]/95 rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-red-950 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-red-950">รายชื่อพนักงาน & ตำแหน่ง</h3>
                <p className="text-xs text-stone-500">
                  เพิ่มรายชื่อพนักงานพร้อมกำหนดตำแหน่งงาน
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAddUserSubmit}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input
                type="text"
                required
                value={userNameInput}
                onChange={(e) => setUserNameInput(e.target.value)}
                placeholder="ชื่อพนักงาน..."
                className="sm:col-span-5 rounded-xl border border-amber-300/80 bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-red-800"
              />
              <select
                value={userRoleSelect}
                onChange={(e) => setUserRoleSelect(e.target.value)}
                className="sm:col-span-5 rounded-xl border border-amber-300/80 px-3 py-2 text-sm bg-white focus:outline-none focus:border-red-800"
              >
                {allRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/40 text-sm font-extrabold cursor-pointer"
              >
                เพิ่ม
              </button>
            </form>

            <div className="space-y-2 max-h-96 overflow-y-auto pt-1">
              {sortedUsers.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-400 border border-dashed border-amber-200 rounded-2xl">
                  ยังไม่มีรายชื่อพนักงาน — กรอกชื่อและเลือกตำแหน่งด้านบนเพื่อเพิ่ม
                </div>
              ) : (
                sortedUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-amber-200/80 bg-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-red-800 text-amber-300 border border-amber-400/40 text-xs font-extrabold flex items-center justify-center shrink-0">
                        {(u.name || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-red-950 truncate">
                          {u.name}
                        </p>
                        {u.accessLabel && (
                          <p className="text-[10px] font-bold text-amber-700 truncate">
                            🔒 {u.accessLabel} (PIN: {u.pin || '2323'})
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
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
                        onClick={() => onDeleteUser(u.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="ลบรายชื่อ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
