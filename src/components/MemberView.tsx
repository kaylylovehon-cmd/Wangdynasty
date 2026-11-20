import React, { useState } from 'react';
import { Crown, Search, Trash2 } from 'lucide-react';
import {
  MEMBER_TIERS,
  formatThaiDateShort,
  getMemberDaysRemaining,
} from '../data/catalogs';
import type { Member, MemberStatusFilter } from '../types';

interface MemberViewProps {
  members: Member[];
  statusFilter: MemberStatusFilter;
  onSetStatusFilter: (status: MemberStatusFilter) => void;
  onRegisterMember: (name: string, phone: string, useWangpass: boolean) => void;
  onRenewMember: (memberId: number) => void;
  onUpgradeWangpass: (memberId: number) => void;
  onDeleteMember: (memberId: number) => void;
}

export const MemberView: React.FC<MemberViewProps> = ({
  members,
  statusFilter,
  onSetStatusFilter,
  onRegisterMember,
  onRenewMember,
  onUpgradeWangpass,
  onDeleteMember,
}) => {
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [useWangpass, setUseWangpass] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [sortMode, setSortMode] = useState('expiring_soon');

  const allMembers = members || [];
  const activeCount = allMembers.filter(
    (m) => getMemberDaysRemaining(m.expiresAt) >= 0
  ).length;
  const expiredCount = allMembers.length - activeCount;

  const filtered = allMembers
    .filter((m) => {
      const daysLeft = getMemberDaysRemaining(m.expiresAt);
      if (statusFilter === 'active' && daysLeft < 0) return false;
      if (statusFilter === 'expired' && daysLeft >= 0) return false;
      if (tierFilter !== 'all' && m.tier !== tierFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match =
          String(m.name || '').toLowerCase().includes(q) ||
          String(m.phone || '').toLowerCase().includes(q) ||
          String(m.code || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortMode === 'name_asc') {
        return String(a.name || '').localeCompare(String(b.name || ''));
      }
      const diffA = new Date(a.expiresAt).getTime();
      const diffB = new Date(b.expiresAt).getTime();
      return sortMode === 'expiring_late' ? diffB - diffA : diffA - diffB;
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onRegisterMember(newName.trim(), newPhone.trim(), useWangpass);
    setNewName('');
    setNewPhone('');
    setUseWangpass(false);
  };

  return (
    <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-[#fffdf8]/95 rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-red-950 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center">
                  <Crown className="w-5 h-5" />
                </span>
                <span>ระบบสมาชิก Member & Wangpass</span>
              </h1>
              <p className="text-xs text-stone-600 mt-1">
                VVIP (10%) → ต่ออายุ 1 เดือนขึ้น SILVER (15%) → GOLD (20%) → RED (25%) → BLACK (30%) หรือใช้ Wangpass ข้ามไป BLACK ทันที
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-amber-200/70 items-end"
          >
            <div className="sm:col-span-4">
              <label className="block text-xs font-bold text-red-950 mb-1">
                ชื่อลูกค้าสมาชิก *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="กรอกชื่อลูกค้า..."
                className="w-full rounded-xl border border-amber-300/80 bg-white px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-red-800"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-red-950 mb-1">
                เบอร์โทร / เลขบัตร (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="เช่น (741) 331-4871"
                className="w-full rounded-xl border border-amber-300/80 bg-white px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-red-800"
              />
            </div>

            <div className="sm:col-span-3 flex items-center h-[42px] px-3 rounded-xl bg-amber-50 border border-amber-300">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={useWangpass}
                  onChange={(e) => setUseWangpass(e.target.checked)}
                  className="w-4 h-4 accent-red-800 rounded"
                />
                <span className="text-xs font-extrabold text-amber-900">
                  ใช้สิทธิ์ Wangpass (ข้ามไป BLACK 30%)
                </span>
              </label>
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/50 text-sm font-extrabold cursor-pointer"
              >
                + สมัครสมาชิก
              </button>
            </div>
          </form>
        </div>

        <div className="rounded-3xl bg-[#240707] text-amber-50 p-6 shadow-lg border border-amber-500/45 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-amber-300">
                รายชื่อสมาชิกในระบบ
              </h2>
              <p className="text-xs text-amber-200/75 mt-0.5">
                พบ {filtered.length} จากทั้งหมด {allMembers.length} ท่าน (ใช้งานได้ {activeCount} · หมดอายุ {expiredCount})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-amber-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อ, เบอร์โทร, รหัสสมาชิก..."
                  className="bg-[#380b0b] border border-amber-500/40 rounded-xl pl-9 pr-3.5 py-2 text-xs text-amber-100 placeholder:text-amber-200/50 focus:outline-none focus:border-amber-400 w-56"
                />
              </div>

              <div className="flex items-center bg-[#380b0b] p-1 rounded-xl border border-amber-500/35 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => onSetStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    statusFilter === 'all'
                      ? 'bg-amber-500 text-red-950'
                      : 'text-amber-100/80 hover:text-amber-200'
                  }`}
                >
                  ทั้งหมด ({allMembers.length})
                </button>
                <button
                  type="button"
                  onClick={() => onSetStatusFilter('active')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    statusFilter === 'active'
                      ? 'bg-amber-500 text-red-950'
                      : 'text-amber-100/80 hover:text-amber-200'
                  }`}
                >
                  ใช้งานได้ ({activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => onSetStatusFilter('expired')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    statusFilter === 'expired'
                      ? 'bg-amber-500 text-red-950'
                      : 'text-amber-100/80 hover:text-amber-200'
                  }`}
                >
                  หมดอายุ ({expiredCount})
                </button>
              </div>

              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="bg-[#380b0b] border border-amber-500/40 rounded-xl px-3 py-2 text-xs font-bold text-amber-100 focus:outline-none cursor-pointer"
              >
                <option value="all">ระดับบัตร: ทั้งหมด</option>
                <option value="VVIP">VVIP MEMBER (10%)</option>
                <option value="SILVER">SILVER MEMBER (15%)</option>
                <option value="GOLD">GOLD MEMBER (20%)</option>
                <option value="RED">RED MEMBER (25%)</option>
                <option value="BLACK">BLACK MEMBER (30%)</option>
              </select>

              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value)}
                className="bg-[#380b0b] border border-amber-500/40 rounded-xl px-3 py-2 text-xs font-bold text-amber-100 focus:outline-none cursor-pointer"
              >
                <option value="expiring_soon">เรียง: หมดอายุก่อน</option>
                <option value="expiring_late">เรียง: หมดอายุช้าสุด</option>
                <option value="name_asc">เรียง: ชื่อ A-Z / ก-ฮ</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {filtered.length === 0 ? (
              <div className="col-span-full py-12 text-center text-sm text-purple-200/60 border border-dashed border-purple-800/50 rounded-2xl">
                ยังไม่มีรายชื่อสมาชิกที่ตรงกับเงื่อนไข — สมัครสมาชิกใหม่ได้ที่ฟอร์มด้านบน
              </div>
            ) : (
              filtered.map((m) => {
                const tierObj =
                  MEMBER_TIERS.find((t) => t.id === m.tier) || MEMBER_TIERS[0];
                const daysLeft = getMemberDaysRemaining(m.expiresAt);
                const isExpired = daysLeft < 0;
                const isExpiringSoon = daysLeft >= 0 && daysLeft <= 7;

                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 shadow-sm ${tierObj.cardDarkBg}`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-11 h-11 rounded-full border font-extrabold text-base flex items-center justify-center shrink-0 ${tierObj.avatarDarkBg}`}
                      >
                        {(m.name || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4
                            className={`px-2.5 py-0.5 rounded-lg font-extrabold text-sm truncate max-w-full ${tierObj.nameBg}`}
                          >
                            {m.name}
                          </h4>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${tierObj.badgeBg}`}
                          >
                            {tierObj.id} {tierObj.discount}%
                          </span>
                        </div>
                        <div className={`text-[11px] ${tierObj.subTextDark}`}>
                          {m.phone || '—'}{' '}
                          <span className="px-1.5 py-0.5 rounded bg-black/40 text-white/90 ml-1">
                            {m.code}
                          </span>
                        </div>
                        <div>
                          {isExpired ? (
                            <div className="inline-block px-3 py-1 rounded-full bg-rose-200 text-rose-950 text-[11px] font-extrabold">
                              หมดอายุแล้ว {Math.abs(daysLeft)} วัน · หมดเมื่อ{' '}
                              {formatThaiDateShort(m.expiresAt)}
                            </div>
                          ) : isExpiringSoon ? (
                            <div className="inline-block px-3 py-1 rounded-full bg-amber-300 text-amber-950 text-[11px] font-extrabold">
                              ⚠️ ใกล้หมดอายุ {daysLeft} วัน · หมดเมื่อ{' '}
                              {formatThaiDateShort(m.expiresAt)}
                            </div>
                          ) : (
                            <div className="inline-block px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/30 text-[11px] font-bold">
                              เหลืออีก {daysLeft} วัน · หมดเมื่อ{' '}
                              {formatThaiDateShort(m.expiresAt)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onRenewMember(m.id)}
                        className="flex-1 py-2 px-3 rounded-xl bg-red-800 hover:bg-red-700 text-amber-100 border border-amber-400/40 text-xs font-extrabold cursor-pointer"
                      >
                        ✓ ต่ออายุ 1 เดือน
                      </button>
                      {m.tier !== 'BLACK' && (
                        <button
                          type="button"
                          onClick={() => onUpgradeWangpass(m.id)}
                          className="py-2 px-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-xs font-extrabold cursor-pointer"
                          title="ใช้ Wangpass ข้ามไป BLACK 30%"
                        >
                          Wangpass
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteMember(m.id)}
                        className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-purple-200/60 hover:text-rose-300 cursor-pointer"
                        title="ลบสมาชิก"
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
    </section>
  );
};
