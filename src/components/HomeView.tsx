import React from 'react';
import {
  BarChart3,
  Building2,
  Crown,
  LogIn,
  Package,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  Target,
} from 'lucide-react';
import type { AppViewName } from '../types';

interface HomeViewProps {
  currentUser: { name: string } | null;
  activeRole: string;
  isFullAdmin: boolean;
  canAccessPnL: boolean;
  canAccessQuest: boolean;
  onOpenLogin: () => void;
  onOpenQuickRoleSwitch: () => void;
  onLogout: () => void;
  onNavigate: (view: AppViewName) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  currentUser,
  activeRole,
  isFullAdmin,
  canAccessPnL,
  canAccessQuest,
  onOpenLogin,
  onOpenQuickRoleSwitch,
  onLogout,
  onNavigate,
}) => {
  const isLoggedIn = Boolean(currentUser?.name);

  const cards = [
    {
      view: 'shop' as AppViewName,
      title: 'ระบบหน้าร้าน POS',
      desc: 'รับออเดอร์ลูกค้า คิดส่วนลด Member และจัดการคิวครัว',
      Icon: ShoppingBag,
      badge: 'POS & ครัว',
      accent: 'bg-red-50 text-red-800 border-red-200',
      iconBg: 'bg-red-800 text-amber-300 border border-amber-400/40',
      visible: true,
    },
    {
      view: 'quest' as AppViewName,
      title: 'ระบบ Quest ร้านค้า',
      desc: 'เปิด-ปิดเควส กำหนดเป้าหมายยอดขาย POS และดูแถบความคืบหน้า',
      Icon: Target,
      badge: 'Quest',
      accent: 'bg-amber-50 text-red-900 border-amber-300',
      iconBg: 'bg-[#2c0909] text-amber-300 border border-amber-500/40',
      visible: canAccessQuest,
    },
    {
      view: 'stock' as AppViewName,
      title: 'ระบบจัดซื้อวัตถุดิบ Stock',
      desc: 'เบิกซื้อวัตถุดิบ อะไหล่ LS และ AI สแกนบิลซื้อของ',
      Icon: Package,
      badge: 'Stock',
      accent: 'bg-amber-50 text-amber-900 border-amber-300',
      iconBg: 'bg-amber-500 text-red-950',
      visible: true,
    },
    {
      view: 'member' as AppViewName,
      title: 'ระบบสมาชิก Member',
      desc: 'สมัครสมาชิก ต่ออายุอัปเกรดเทีย และเช็คสิทธิ์ Wangpass',
      Icon: Crown,
      badge: 'Member',
      accent: 'bg-amber-100/80 text-red-900 border-amber-300',
      iconBg: 'bg-[#2c0909] text-amber-300 border border-amber-500/40',
      visible: true,
    },
    {
      view: 'wangdynasty' as AppViewName,
      title: 'ระบบจัดการ Wangdynasty',
      desc: 'คำนวณเงินเดือนรายสัปดาห์ สรุปจ่ายเงิน และเช็คสต็อก LS',
      Icon: Building2,
      badge: 'Admin',
      accent: 'bg-red-100 text-red-900 border-red-300',
      iconBg: 'bg-red-900 text-amber-200',
      visible: isFullAdmin,
    },
    {
      view: 'pnl' as AppViewName,
      title: 'งบกำไรขาดทุน (P&L)',
      desc: 'สรุปรายได้ POS เทียบต้นทุน Stock แยกรายร้านและช่วงวัน',
      Icon: BarChart3,
      badge: 'การเงิน',
      accent: 'bg-amber-50 text-amber-900 border-amber-300',
      iconBg: 'bg-amber-600 text-white',
      visible: canAccessPnL,
    },
    {
      view: 'admin' as AppViewName,
      title: 'พนักงาน',
      desc: 'จัดการรายชื่อพนักงาน ตำแหน่งงาน รหัสผ่าน และสิทธิ์งบการเงิน',
      Icon: ShieldCheck,
      badge: 'พนักงาน',
      accent: 'bg-rose-50 text-red-800 border-red-200',
      iconBg: 'bg-red-700 text-amber-100',
      visible: isFullAdmin,
    },
  ].filter((c) => c.visible);

  if (!isLoggedIn) {
    return (
      <section className="w-full min-h-[calc(100vh-4.5rem)] px-4 sm:px-6 lg:px-8 py-10 flex items-center justify-center">
        <div className="w-full max-w-lg mx-auto flex flex-col items-center text-center space-y-6">
          <img
            src="https://i.postimg.cc/MZhryJfC/image.png"
            alt="Wangdynasty Dragon Logo"
            className="w-60 h-60 sm:w-72 sm:h-72 md:w-80 md:h-80 object-contain mx-auto drop-shadow-[0_16px_42px_rgba(245,158,11,0.45)]"
          />
          <h1 className="text-3xl sm:text-5xl font-extrabold text-amber-300 tracking-widest uppercase drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)]">
            Wangdynasty
          </h1>
          <div className="w-full max-w-sm pt-2 space-y-3">
            <button
              type="button"
              onClick={onOpenLogin}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-900 via-red-800 to-red-900 hover:from-red-800 hover:to-red-700 text-amber-100 font-extrabold text-base flex items-center justify-center gap-2.5 shadow-xl border-2 border-amber-400/60 cursor-pointer"
            >
              <LogIn className="w-5 h-5 text-amber-300" />
              <span>ลงชื่อเข้าสู่ระบบ / เข้าทำงาน</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('member_portal')}
              className="w-full py-3.5 rounded-2xl bg-[#240707]/95 hover:bg-[#380b0b] text-amber-300 font-extrabold text-base flex items-center justify-center gap-2.5 shadow-lg border-2 border-amber-400/75 cursor-pointer"
            >
              <Crown className="w-5 h-5 text-amber-300" />
              <span>Member</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full px-4 sm:px-6 lg:px-8 py-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col items-center justify-center text-center pt-1 pb-2">
          <img
            src="https://i.postimg.cc/MZhryJfC/image.png"
            alt="Wangdynasty Dragon Logo"
            className="w-40 h-40 sm:w-48 sm:h-48 md:w-52 md:h-52 object-contain mx-auto drop-shadow-[0_14px_34px_rgba(245,158,11,0.42)]"
          />
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-amber-300 tracking-widest uppercase drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]">
            Wangdynasty
          </h1>
        </div>

        <div className="bg-[#240707]/95 backdrop-blur-md rounded-3xl border border-amber-500/45 p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-amber-50">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-800 to-red-950 border border-amber-400/60 text-amber-300 font-extrabold text-2xl flex items-center justify-center shrink-0">
              {(currentUser?.name || 'W').charAt(0).toUpperCase()}
            </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-amber-100">
                    {currentUser?.name}
                  </h2>
                  <span className="px-3 py-1 rounded-full bg-amber-500 text-red-950 text-xs font-extrabold">
                    {activeRole || 'ไม่ได้ระบุตำแหน่ง'}
                  </span>
                </div>
                <p className="text-xs text-amber-200/75 mt-1">
                  ออนไลน์อยู่ในระบบเรียบร้อยแล้ว เลือกเมนูด้านล่างเพื่อเริ่มทำงาน
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('member_portal')}
                className="px-4 py-2.5 rounded-xl bg-[#380b0b] hover:bg-[#4d1111] text-amber-300 border border-amber-400/50 text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                <span>Member</span>
              </button>
              <button
                type="button"
                onClick={onOpenQuickRoleSwitch}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <Repeat className="w-4 h-4" />
                <span>สลับงาน</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="px-4 py-2.5 rounded-xl bg-red-800/80 hover:bg-red-700 text-amber-100 border border-amber-400/35 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                ลงชื่อออกงาน
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {cards.map((c) => (
              <button
                key={c.view}
                type="button"
                onClick={() => onNavigate(c.view)}
                className="text-left bg-[#fffdf8]/95 backdrop-blur-md hover:border-amber-500 hover:shadow-lg rounded-3xl border border-amber-300/70 p-6 shadow-xs transition-all flex flex-col justify-between gap-4 group cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`w-12 h-12 rounded-2xl ${c.iconBg} flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform`}
                  >
                    <c.Icon className="w-6 h-6" />
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full border text-xs font-extrabold ${c.accent}`}
                  >
                    {c.badge}
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-red-950 group-hover:text-red-800">
                    {c.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                    {c.desc}
                  </p>
                </div>
              </button>
            ))}
        </div>
      </div>
    </section>
  );
};
