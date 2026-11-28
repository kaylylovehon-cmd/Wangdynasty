import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BellRing,
  Camera,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Eye,
  EyeOff,
  Gift,
  History,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  MEMBER_TIERS,
  formatThaiDateShort,
  getMemberDaysRemaining,
  isSafeHttpUrl,
  isValidFourDigitPin,
  sanitizeGoldTaelConfig,
  sanitizePosterUrls,
} from '../data/catalogs';
import type {
  GoldTaelConfig,
  GoldTaelQuestClaim,
  GoldTaelQuestItem,
  GoldTaelQuestSubmission,
  GoldTaelRedemption,
  GoldTaelRewardItem,
  Member,
  ShopOrder,
} from '../types';
import {
  buildMemberPosAccumulations,
  compressImageFileToDataUrl,
  evaluateMemberQuestProgress,
  getCountdownToMidnightText,
  sanitizeDailySpendLimitBaht,
} from '../utils/goldTaels';
import { toLocalDateStr } from '../utils/payroll';

interface MemberPortalViewProps {
  members: Member[];
  shopOrders: ShopOrder[];
  goldTaelConfig: GoldTaelConfig;
  goldTaelRedemptions: GoldTaelRedemption[];
  goldTaelQuestClaims: GoldTaelQuestClaim[];
  goldTaelQuestSubmissions?: GoldTaelQuestSubmission[];
  loggedInMemberId: number | null;
  onLoginMember: (memberId: number) => void;
  onLogoutMember: () => void;
  onBackHome: () => void;
  onSetupMemberPin: (memberId: number, pin: string) => Promise<boolean>;
  onRequestPinReset: (member: Member, note?: string) => Promise<boolean>;
  onMemberRedeemReward: (payload: {
    member: Member;
    reward: GoldTaelRewardItem;
    note?: string;
  }) => Promise<boolean>;
  onMemberSubmitQuestProof?: (payload: {
    member: Member;
    quest: GoldTaelQuestItem;
    photoDataUrl: string;
    note?: string;
  }) => Promise<boolean>;
  onMemberClaimQuest: (payload: {
    member: Member;
    quest: GoldTaelQuestItem;
    note?: string;
  }) => Promise<boolean>;
}

const GoldIngotSvg: React.FC<{ className?: string }> = ({
  className = 'w-7 h-5',
}) => (
  <svg
    viewBox="0 0 48 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="syceeBodyGrad" x1="4" y1="6" x2="44" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="45%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
      <linearGradient id="syceeTopGrad" x1="12" y1="3" x2="36" y2="18" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="55%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    <path
      d="M4 11C6 10.5 11 11.5 15 13H33C37 11.5 42 10.5 44 11C43 20 37 26.5 24 27C11 26.5 5 20 4 11Z"
      fill="url(#syceeBodyGrad)"
      stroke="#92400E"
      strokeWidth="1.5"
    />
    <ellipse
      cx="24"
      cy="10"
      rx="10"
      ry="5.5"
      fill="url(#syceeTopGrad)"
      stroke="#B45309"
      strokeWidth="1.3"
    />
    <ellipse cx="24" cy="9.2" rx="5.5" ry="2.6" fill="#FEF9C3" opacity="0.85" />
  </svg>
);

const RewardThumb: React.FC<{
  imageUrl?: string;
  name: string;
  sizeClass?: string;
}> = ({ imageUrl, name, sizeClass = 'w-14 h-14' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  const validImg = Boolean(imageUrl && isSafeHttpUrl(imageUrl) && !imgError);

  return (
    <div
      className={`${sizeClass} rounded-xl border border-amber-200 bg-amber-50/80 overflow-hidden flex items-center justify-center shrink-0`}
    >
      {validImg ? (
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Gift className="w-6 h-6 text-amber-600/80" />
      )}
    </div>
  );
};

const PosterPreviewCard: React.FC<{
  url: string;
  index: number;
  onOpenLightbox: (url: string) => void;
}> = ({ url, index, onOpenLightbox }) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [url]);

  if (hasError) {
    return (
      <div className="rounded-2xl border border-amber-300/60 bg-[#240707] p-6 flex flex-col items-center justify-center text-center min-h-[200px] gap-2">
        <ImageIcon className="w-8 h-8 text-amber-400/70" />
        <p className="text-xs font-extrabold text-amber-200">
          ไม่สามารถแสดงรูป Poster #{index + 1} ได้
        </p>
        <p className="text-[11px] text-amber-200/60 break-all max-w-xs">{url}</p>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onOpenLightbox(url)}
      className="group relative w-full overflow-hidden rounded-2xl border border-amber-300/80 bg-[#180404] shadow-md hover:border-amber-400 transition-all cursor-pointer text-left"
    >
      <img
        src={url}
        alt={`Wangdynasty Member Poster ${index + 1}`}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="w-full h-auto max-h-[420px] object-cover group-hover:scale-[1.01] transition-transform duration-300"
      />
      <div className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-[#240707]/85 border border-amber-400/50 text-[11px] font-bold text-amber-200">
        คลิกเพื่อดูภาพเต็ม
      </div>
    </button>
  );
};

export const MemberPortalView: React.FC<MemberPortalViewProps> = ({
  members,
  shopOrders,
  goldTaelConfig,
  goldTaelRedemptions,
  goldTaelQuestClaims,
  goldTaelQuestSubmissions = [],
  loggedInMemberId,
  onLoginMember,
  onLogoutMember,
  onBackHome,
  onSetupMemberPin,
  onRequestPinReset,
  onMemberRedeemReward,
  onMemberSubmitQuestProof,
  onMemberClaimQuest,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);

  // Live date key & countdown to 00:00 reset
  const [nowDateKey, setNowDateKey] = useState(() => toLocalDateStr(new Date()));
  const [midnightCountdown, setMidnightCountdown] = useState(() =>
    getCountdownToMidnightText(new Date())
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setNowDateKey(toLocalDateStr(now));
      setMidnightCountdown(getCountdownToMidnightText(now));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // PIN modal states
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [showPinText, setShowPinText] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isSubmittingPin, setIsSubmittingPin] = useState(false);
  const pinInputRef = useRef<HTMLInputElement>(null);

  // Forgot PIN alert states
  const [showForgotBox, setShowForgotBox] = useState(false);
  const [forgotNote, setForgotNote] = useState('');
  const [isSendingForgot, setIsSendingForgot] = useState(false);
  const [forgotSuccessName, setForgotSuccessName] = useState('');

  // Poster Zoom Lightbox
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Member Self-Redemption Confirmation Modal
  const [confirmRedeemReward, setConfirmRedeemReward] =
    useState<GoldTaelRewardItem | null>(null);
  const [redeemNote, setRedeemNote] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);

  // Member Quest Claim Confirmation Modal
  const [confirmClaimQuest, setConfirmClaimQuest] =
    useState<GoldTaelQuestItem | null>(null);
  const [questClaimNote, setQuestClaimNote] = useState('');
  const [isClaimingQuest, setIsClaimingQuest] = useState(false);

  // Member Quest Photo Upload / Admin Approval Proof Drafts
  const [questPhotoDrafts, setQuestPhotoDrafts] = useState<Record<string, string>>({});
  const [questProofNotes, setQuestProofNotes] = useState<Record<string, string>>({});
  const [questProofErrors, setQuestProofErrors] = useState<Record<string, string>>({});
  const [processingPhotoQuestId, setProcessingPhotoQuestId] = useState<string | null>(null);
  const [submittingProofQuestId, setSubmittingProofQuestId] = useState<string | null>(null);

  // History Panel Tab
  const [historyTab, setHistoryTab] = useState<'redemptions' | 'quests'>('redemptions');

  // Smooth count-up state for remaining gold taels
  const [displayedTaels, setDisplayedTaels] = useState(0);
  const displayedTaelsRef = useRef(0);

  const sanitizedConfig = useMemo(
    () => sanitizeGoldTaelConfig(goldTaelConfig),
    [goldTaelConfig]
  );
  const posterUrls = useMemo(
    () => sanitizePosterUrls(sanitizedConfig.posterUrls),
    [sanitizedConfig.posterUrls]
  );

  const loggedInMember = useMemo(() => {
    if (!loggedInMemberId) return null;
    return members.find((m) => Number(m.id) === Number(loggedInMemberId)) || null;
  }, [members, loggedInMemberId]);

  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    return members.find((m) => Number(m.id) === Number(selectedMemberId)) || null;
  }, [members, selectedMemberId]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...(members || [])].sort((a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''), 'th', {
        sensitivity: 'base',
      })
    );
    if (!q) return sorted;
    return sorted.filter(
      (m) =>
        String(m.name || '').toLowerCase().includes(q) ||
        String(m.code || '').toLowerCase().includes(q) ||
        String(m.phone || '').toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  // Reset form errors & auto-focus PIN input when modal opens for a member
  useEffect(() => {
    setPinInput('');
    setConfirmPinInput('');
    setAuthError('');
    setShowForgotBox(false);
    setForgotNote('');
    setShowPinText(false);
    if (selectedMemberId !== null) {
      const timer = setTimeout(() => pinInputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [selectedMemberId]);

  // Live Member Gold Tael Summary + Redemptions + Quests (POS purchase history intentionally excluded for Member view)
  const memberAccumulation = useMemo(() => {
    if (!loggedInMember) return null;
    const rows = buildMemberPosAccumulations({
      members: [loggedInMember],
      shopOrders,
      redemptions: goldTaelRedemptions,
      questClaims: goldTaelQuestClaims,
      goldTaelConfig: sanitizedConfig,
      startDate: '',
      endDate: '',
      storeId: 'all',
      nowDateKey,
    });
    return rows[0] || null;
  }, [
    loggedInMember,
    shopOrders,
    goldTaelRedemptions,
    goldTaelQuestClaims,
    sanitizedConfig,
    nowDateKey,
  ]);

  const targetRemainingTaels = memberAccumulation?.remainingTaels || 0;

  // Smooth count-up animation for remaining gold taels
  useEffect(() => {
    const startVal = displayedTaelsRef.current;
    const endVal = targetRemainingTaels;
    if (startVal === endVal) return;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      displayedTaelsRef.current = endVal;
      setDisplayedTaels(endVal);
      return;
    }

    const duration = 650;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(startVal + (endVal - startVal) * eased);
      displayedTaelsRef.current = nextVal;
      setDisplayedTaels(nextVal);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        displayedTaelsRef.current = endVal;
        setDisplayedTaels(endVal);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetRemainingTaels]);

  // Dynamic falling gold tael particles ("ยิ่งมีเยอะ ยิ่งตกมาเยอะ")
  const fallingDrops = useMemo(() => {
    const count =
      targetRemainingTaels <= 0
        ? 0
        : Math.min(54, Math.max(3, Math.round(targetRemainingTaels * 1.5 + 2)));
    return Array.from({ length: count }, (_, idx) => {
      const leftPct = ((idx * 37 + 11) % 94) + 2;
      const delaySec = ((idx * 0.41) % 4.2).toFixed(2);
      const durationSec = (3.0 + ((idx * 17) % 24) / 10).toFixed(2);
      const scale = (0.62 + ((idx * 13) % 7) * 0.08).toFixed(2);
      const driftPx = ((idx % 2 === 0 ? 1 : -1) * (10 + ((idx * 7) % 24))).toFixed(0);
      const rotDeg = ((idx % 2 === 0 ? 1 : -1) * (80 + ((idx * 29) % 160))).toFixed(0);
      const opacity = (0.35 + ((idx * 11) % 5) * 0.1).toFixed(2);
      return {
        id: idx,
        leftPct,
        delaySec,
        durationSec,
        scale,
        driftPx,
        rotDeg,
        opacity,
      };
    });
  }, [targetRemainingTaels]);

  const memberRedemptions = useMemo(() => {
    if (!loggedInMember) return [];
    return (goldTaelRedemptions || [])
      .filter((r) => Number(r.memberId) === Number(loggedInMember.id))
      .sort((a, b) => Number(b.id) - Number(a.id));
  }, [loggedInMember, goldTaelRedemptions]);

  const memberQuestClaims = useMemo(() => {
    if (!loggedInMember) return [];
    return (goldTaelQuestClaims || [])
      .filter((c) => Number(c.memberId) === Number(loggedInMember.id))
      .sort((a, b) => Number(b.id) - Number(a.id));
  }, [loggedInMember, goldTaelQuestClaims]);

  const handleFirstTimePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || isSubmittingPin) return;
    const cleanPin = pinInput.trim();
    const cleanConfirm = confirmPinInput.trim();
    if (!isValidFourDigitPin(cleanPin)) {
      setAuthError('กรุณากำหนดรหัส PIN เป็นตัวเลข 4 หลักเท่านั้น (เช่น 1234)');
      return;
    }
    if (cleanPin !== cleanConfirm) {
      setAuthError('รหัส PIN ทั้งสองช่องไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    setAuthError('');
    setIsSubmittingPin(true);
    try {
      const ok = await onSetupMemberPin(selectedMember.id, cleanPin);
      if (ok) {
        const targetId = selectedMember.id;
        setSelectedMemberId(null);
        onLoginMember(targetId);
      }
    } finally {
      setIsSubmittingPin(false);
    }
  };

  const handleReturningPinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;
    const cleanPin = pinInput.trim();
    if (!isValidFourDigitPin(cleanPin)) {
      setAuthError('กรุณากรอกรหัส PIN ตัวเลข 4 หลัก');
      return;
    }
    if (cleanPin !== String(selectedMember.pin || '').trim()) {
      setAuthError('รหัส PIN ไม่ถูกต้อง กรุณาลองใหม่ หรือกดปุ่ม "ลืมรหัส" เพื่อแจ้ง Admin');
      return;
    }
    setAuthError('');
    const targetId = selectedMember.id;
    setSelectedMemberId(null);
    onLoginMember(targetId);
  };

  const handleConfirmForgotPin = async () => {
    if (!selectedMember || isSendingForgot) return;
    setIsSendingForgot(true);
    try {
      const ok = await onRequestPinReset(selectedMember, forgotNote.trim());
      if (ok) {
        setForgotSuccessName(selectedMember.name);
        setShowForgotBox(false);
        setForgotNote('');
        setAuthError('');
        setSelectedMemberId(null);
      }
    } finally {
      setIsSendingForgot(false);
    }
  };

  const handleConfirmMemberRedeem = async () => {
    if (!loggedInMember || !confirmRedeemReward || isRedeeming) return;
    setIsRedeeming(true);
    try {
      const ok = await onMemberRedeemReward({
        member: loggedInMember,
        reward: confirmRedeemReward,
        note: redeemNote.trim(),
      });
      if (ok) {
        setConfirmRedeemReward(null);
        setRedeemNote('');
      }
    } finally {
      setIsRedeeming(false);
    }
  };

  const handleConfirmMemberClaimQuest = async () => {
    if (!loggedInMember || !confirmClaimQuest || isClaimingQuest) return;
    setIsClaimingQuest(true);
    try {
      const ok = await onMemberClaimQuest({
        member: loggedInMember,
        quest: confirmClaimQuest,
        note: questClaimNote.trim(),
      });
      if (ok) {
        setConfirmClaimQuest(null);
        setQuestClaimNote('');
      }
    } finally {
      setIsClaimingQuest(false);
    }
  };

  const handleQuestPhotoSelect = async (questId: string, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setQuestProofErrors((prev) => ({
        ...prev,
        [questId]: 'กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WEBP)',
      }));
      return;
    }
    setQuestProofErrors((prev) => {
      const next = { ...prev };
      delete next[questId];
      return next;
    });
    setProcessingPhotoQuestId(questId);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setQuestPhotoDrafts((prev) => ({
        ...prev,
        [questId]: compressed,
      }));
    } catch (err) {
      setQuestProofErrors((prev) => ({
        ...prev,
        [questId]:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถประมวลผลรูปภาพได้ กรุณาลองรูปอื่น',
      }));
    } finally {
      setProcessingPhotoQuestId(null);
    }
  };

  const handleSubmitQuestProof = async (
    quest: GoldTaelQuestItem,
    requirePhoto: boolean
  ) => {
    if (!loggedInMember || !onMemberSubmitQuestProof || submittingProofQuestId) return;
    const draftPhoto = questPhotoDrafts[quest.id] || '';
    if (requirePhoto && !draftPhoto) {
      setQuestProofErrors((prev) => ({
        ...prev,
        [quest.id]: 'กรุณาเลือกรูปภาพหลักฐานก่อนกดส่ง',
      }));
      return;
    }
    setQuestProofErrors((prev) => {
      const next = { ...prev };
      delete next[quest.id];
      return next;
    });
    setSubmittingProofQuestId(quest.id);
    try {
      const ok = await onMemberSubmitQuestProof({
        member: loggedInMember,
        quest,
        photoDataUrl: draftPhoto,
        note: (questProofNotes[quest.id] || '').trim(),
      });
      if (ok) {
        setQuestPhotoDrafts((prev) => {
          const next = { ...prev };
          delete next[quest.id];
          return next;
        });
        setQuestProofNotes((prev) => {
          const next = { ...prev };
          delete next[quest.id];
          return next;
        });
      }
    } finally {
      setSubmittingProofQuestId(null);
    }
  };

  // ==================== AUTHENTICATED MEMBER DASHBOARD ====================
  if (loggedInMember && memberAccumulation) {
    const tierObj =
      MEMBER_TIERS.find((t) => t.id === loggedInMember.tier) || MEMBER_TIERS[0];
    const daysLeft = getMemberDaysRemaining(loggedInMember.expiresAt);
    const isExpired = daysLeft < 0;
    const isExpiringSoon = daysLeft >= 0 && daysLeft <= 7;
    const bahtPerTael = Math.max(1, Number(sanitizedConfig.bahtPerTael || 1000));
    const taelMultiplier = memberAccumulation.effectiveTaelMultiplier;
    const dailyLimitBaht = sanitizeDailySpendLimitBaht(
      sanitizedConfig.dailySpendLimitBaht
    );
    const dailyQuotaPct =
      dailyLimitBaht !== null
        ? Math.min(
            100,
            Math.round(
              (memberAccumulation.todayQualifyingPosSpend / dailyLimitBaht) * 100
            )
          )
        : null;
    const nextPct = Math.min(
      100,
      Math.round(
        (memberAccumulation.remainderBahtTowardNextTael / bahtPerTael) * 100
      )
    );
    const enabledRewards = sanitizedConfig.rewards.filter((r) => r.enabled);
    const enabledQuests = (sanitizedConfig.quests || []).filter((q) => q.enabled);
    const evaluatedQuests = enabledQuests.map((quest) =>
      evaluateMemberQuestProgress({
        quest,
        memberRow: memberAccumulation,
        goldTaelConfig: sanitizedConfig,
        questClaims: goldTaelQuestClaims,
        questSubmissions: goldTaelQuestSubmissions,
        nowDateKey,
      })
    );
    const dailyQuests = evaluatedQuests.filter((q) => q.quest.questType === 'daily');
    const cycleQuests = evaluatedQuests.filter((q) => q.quest.questType !== 'daily');

    return (
      <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Top Member Action Bar */}
          <div className="bg-[#240707]/95 backdrop-blur-md rounded-3xl border border-amber-500/45 p-4 sm:p-5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-50">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
                <Crown className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
                  Wangdynasty Member Portal · ซิงค์ข้อมูลสดจากหลังบ้าน
                </p>
                <h1 className="text-lg sm:text-xl font-extrabold text-amber-100">
                  ยินดีต้อนรับคุณ {loggedInMember.name}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onLogoutMember}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ออกจากระบบ Member</span>
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="px-3.5 py-2 rounded-xl bg-red-800/85 hover:bg-red-700 text-amber-100 border border-amber-400/40 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>กลับหน้าแรก</span>
              </button>
            </div>
          </div>

          {/* Row 1: Member Card Status + Animated Gold Taels Hero Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Digital Member Card Status */}
            <div
              className={`lg:col-span-5 rounded-3xl border p-6 shadow-lg flex flex-col justify-between gap-5 ${tierObj.cardDarkBg}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-14 h-14 rounded-2xl border-2 font-extrabold text-2xl flex items-center justify-center shrink-0 ${tierObj.avatarDarkBg}`}
                  >
                    {(loggedInMember.name || '?').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md border text-[10px] font-extrabold mb-1.5 ${tierObj.badgeBg}`}
                    >
                      {tierObj.label} (ส่วนลด {tierObj.discount}%)
                    </span>
                    <h2
                      className={`px-2.5 py-1 rounded-xl font-extrabold text-base sm:text-lg truncate ${tierObj.nameBg}`}
                    >
                      {loggedInMember.name}
                    </h2>
                  </div>
                </div>
                <Crown className="w-7 h-7 text-amber-300/80 shrink-0" />
              </div>

              <div className="rounded-2xl bg-black/30 border border-white/15 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className={tierObj.subTextDark}>รหัสสมาชิก</span>
                  <span className="font-extrabold text-white tabular-nums">
                    {loggedInMember.code}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={tierObj.subTextDark}>เบอร์ติดต่อ / เลขบัตร</span>
                  <span className="font-bold text-white/90 tabular-nums">
                    {loggedInMember.phone || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={tierObj.subTextDark}>วันหมดอายุบัตร</span>
                  <span className="font-extrabold text-amber-200">
                    {formatThaiDateShort(loggedInMember.expiresAt)}
                  </span>
                </div>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                  <span className={tierObj.subTextDark}>สถานะบัตรปัจจุบัน</span>
                  {isExpired ? (
                    <span className="px-3 py-1 rounded-full bg-rose-200 text-rose-950 font-extrabold text-[11px]">
                      หมดอายุแล้ว {Math.abs(daysLeft)} วัน
                    </span>
                  ) : isExpiringSoon ? (
                    <span className="px-3 py-1 rounded-full bg-amber-300 text-amber-950 font-extrabold text-[11px]">
                      ใกล้หมดอายุ (เหลือ {daysLeft} วัน)
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-emerald-400/25 text-emerald-200 border border-emerald-400/40 font-extrabold text-[11px]">
                      ใช้งานได้ · เหลืออีก {daysLeft} วัน
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Gold Taels Balance & Falling Gold Tael Animation ("ยิ่งมีเยอะ ยิ่งตกมาเยอะ") */}
            <div className="lg:col-span-7 relative overflow-hidden bg-[#fffdf8] rounded-3xl border border-amber-300/85 p-6 shadow-xs flex flex-col justify-between gap-5">
              {/* Falling Gold Sycee Tael Rain Layer */}
              {fallingDrops.length > 0 && (
                <div
                  className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0"
                  aria-hidden="true"
                >
                  {fallingDrops.map((drop) => (
                    <div
                      key={drop.id}
                      className="gold-tael-drop"
                      style={
                        {
                          left: `${drop.leftPct}%`,
                          animationDelay: `-${drop.delaySec}s`,
                          animationDuration: `${drop.durationSec}s`,
                          '--tael-scale': drop.scale,
                          '--tael-drift': `${drop.driftPx}px`,
                          '--tael-rot': `${drop.rotDeg}deg`,
                          '--tael-opacity': drop.opacity,
                        } as React.CSSProperties
                      }
                    >
                      <GoldIngotSvg className="w-8 h-5 drop-shadow-[0_2px_4px_rgba(180,83,9,0.35)]" />
                    </div>
                  ))}
                </div>
              )}

              <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-10 h-10 rounded-xl bg-[#240707] text-amber-300 border border-amber-400/60 flex items-center justify-center shadow-xs">
                      <Coins className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-extrabold text-red-950">
                          ตำลึงทองสะสมของคุณ
                        </h2>
                        {taelMultiplier !== 1 && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-400/70 text-[11px] font-extrabold text-amber-800 tabular-nums">
                            โบนัสตัวคูณบัตร {tierObj.id} ×{taelMultiplier}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-500">
                        {sanitizedConfig.lastResetMonthKey
                          ? `รอบสะสมประจำเดือนปัจจุบัน (${sanitizedConfig.lastResetMonthKey})`
                          : 'สะสมตำลึงทองจากทุกการใช้จ่ายของ Member'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="text-right bg-amber-50/90 backdrop-blur-[2px] border border-amber-300/80 rounded-2xl px-4 py-2.5 shadow-xs">
                  <p className="text-[11px] font-bold text-stone-500">
                    ตำลึงทองคงเหลือพร้อมใช้แลก
                  </p>
                  <p className="text-3xl sm:text-4xl font-extrabold text-amber-600 tabular-nums leading-tight flex items-center justify-end gap-2">
                    <GoldIngotSvg className="w-8 h-6 shrink-0" />
                    <span>{displayedTaels.toLocaleString('th-TH')}</span>
                    <span className="text-base text-red-950">ตำลึง</span>
                  </p>
                </div>
              </div>

              <div className="relative z-10 grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-amber-50/90 backdrop-blur-[2px] border border-amber-200 p-3.5">
                  <p className="text-[11px] font-bold text-stone-500">
                    ตำลึงคงเหลือพร้อมใช้
                  </p>
                  <p className="text-lg font-extrabold text-emerald-700 mt-0.5 tabular-nums">
                    {displayedTaels.toLocaleString('th-TH')}
                  </p>
                </div>
                <div className="rounded-2xl bg-amber-50/75 backdrop-blur-[2px] border border-amber-200 p-3.5">
                  <p className="text-[11px] font-bold text-stone-500">
                    ตำลึงที่ได้สะสม (รอบนี้)
                  </p>
                  <p className="text-lg font-extrabold text-amber-700 mt-0.5 tabular-nums">
                    {memberAccumulation.lifetimeEarnedTaels.toLocaleString('th-TH')}
                  </p>
                </div>
                <div className="rounded-2xl bg-stone-50/90 backdrop-blur-[2px] border border-stone-200 p-3.5">
                  <p className="text-[11px] font-bold text-stone-500">
                    ใช้แลกรางวัลแล้ว
                  </p>
                  <p className="text-lg font-extrabold text-stone-700 mt-0.5 tabular-nums">
                    {memberAccumulation.redeemedTaels.toLocaleString('th-TH')}
                  </p>
                </div>
              </div>

              {/* Next Gold Tael Progress Bar (% only, no baht spend amounts) */}
              <div className="relative z-10 rounded-2xl bg-[#240707]/95 text-amber-50 p-4 border border-amber-500/40 space-y-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-amber-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>หลอดความคืบหน้าสู่ 1 ตำลึงทองถัดไป</span>
                    </span>
                    <span className="font-extrabold text-amber-300 tabular-nums">
                      {nextPct}%
                    </span>
                  </div>
                  <div className="h-4 rounded-full bg-black/50 border border-amber-500/35 overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-500"
                      style={{ width: `${Math.max(nextPct > 0 ? 4 : 0, nextPct)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-amber-100/80 tabular-nums">
                    {nextPct > 0
                      ? `สะสมเพิ่มอีก ${100 - nextPct}% จะได้รับเพิ่มอีก 1 ตำลึงทอง (ตำลึงทองจะรีเซ็ทรอบใหม่เมื่อ Admin ยืนยันประจำเดือน)`
                      : 'ใช้บริการกับ Wangdynasty เพื่อเติมหลอดความคืบหน้ารับตำลึงทองเพิ่ม'}
                  </p>
                </div>

                {/* Daily Purchase Limit Quota (% only — never display Baht amounts to Members) */}
                {dailyQuotaPct !== null && (
                  <div className="pt-2.5 border-t border-amber-500/25 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-extrabold text-amber-200/90 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-300" />
                        <span>โควต้าสะสมตำลึงประจำวัน (รีเซ็ต 00:00 น. · อีก {midnightCountdown})</span>
                      </span>
                      <span
                        className={`font-extrabold tabular-nums ${
                          memberAccumulation.isDailyLimitReached
                            ? 'text-rose-300'
                            : 'text-emerald-300'
                        }`}
                      >
                        {dailyQuotaPct}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-black/50 border border-amber-500/30 overflow-hidden p-0.5">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          memberAccumulation.isDailyLimitReached
                            ? 'bg-rose-400'
                            : 'bg-emerald-400'
                        }`}
                        style={{
                          width: `${Math.max(dailyQuotaPct > 0 ? 3 : 0, dailyQuotaPct)}%`,
                        }}
                      />
                    </div>
                    <p className="text-[10px] text-amber-100/75">
                      {memberAccumulation.isDailyLimitReached
                        ? 'สะสมครบโควต้าลิมิตของวันนี้แล้ว · จะเปิดรับยอดสะสมใหม่อีกครั้งเวลา 00:00 น.'
                        : `ใช้โควต้าสะสมวันนี้ไปแล้ว ${dailyQuotaPct}% (เหลืออีก ${100 - dailyQuotaPct}% ก่อนรีเซ็ตเวลา 00:00 น.)`}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Row 2: Admin Poster Showcase */}
          <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/85 p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-red-950">
                    Poster โปรโมชั่น &amp; สิทธิพิเศษ Member
                  </h3>
                  <p className="text-xs text-stone-500">
                    อัปเดตข่าวสารและกิจกรรมสะสมตำลึงทองจากระบบหลังบ้าน
                  </p>
                </div>
              </div>
            </div>

            {posterUrls.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/40 py-8 px-4 text-center text-xs text-stone-500">
                ยังไม่มีรูป Poster ประชาสัมพันธ์ในขณะนี้
              </div>
            ) : (
              <div
                className={`grid gap-4 ${
                  posterUrls.length === 1
                    ? 'grid-cols-1 max-w-3xl mx-auto'
                    : 'grid-cols-1 md:grid-cols-2'
                }`}
              >
                {posterUrls.map((url, idx) => (
                  <PosterPreviewCard
                    key={`${url}_${idx}`}
                    url={url}
                    index={idx}
                    onOpenLightbox={(u) => setLightboxUrl(u)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Row 2.5: Gold Tael Quests (Daily 00:00 Reset & Cycle Quests — Progress % only, no Baht amounts) */}
          {evaluatedQuests.length > 0 && (
            <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/85 p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/70 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-red-950">
                      ภารกิจ &amp; เควสสะสมตำลึงทอง ({evaluatedQuests.length})
                    </h3>
                    <p className="text-xs text-stone-500">
                      ทำภารกิจให้ครบ 100% เพื่อกดรับของรางวัลพิเศษจาก Wangdynasty
                    </p>
                  </div>
                </div>
                {dailyQuests.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#240707] text-amber-200 border border-amber-500/40 text-xs font-extrabold tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-amber-300" />
                    <span>เควสรายวันรีเซ็ต 00:00 น. · อีก {midnightCountdown}</span>
                  </span>
                )}
              </div>

              {[
                {
                  key: 'daily',
                  heading: `เควสรายวัน (รีเซ็ตทุกวัน 00:00 น.)`,
                  list: dailyQuests,
                },
                {
                  key: 'cycle',
                  heading: `เควสสะสมประจำรอบ`,
                  list: cycleQuests,
                },
              ]
                .filter((group) => group.list.length > 0)
                .map((group) => (
                  <div key={group.key} className="space-y-3">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-red-900/80 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>
                        {group.heading} ({group.list.length})
                      </span>
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {group.list.map((qInfo) => {
                        const q = qInfo.quest;
                        const bonusTaels = Math.max(0, Number(q.rewardTaels || 0));
                        const isFulfilled = Boolean(qInfo.existingClaim?.isFulfilled);
                        const draftPhoto = questPhotoDrafts[q.id] || '';
                        const proofNote = questProofNotes[q.id] || '';
                        const proofError = questProofErrors[q.id] || '';
                        const isProcessingPhoto = processingPhotoQuestId === q.id;
                        const isSubmittingProof = submittingProofQuestId === q.id;

                        const progressText = qInfo.isClaimed
                          ? '✓ รับของรางวัลเควสนี้แล้ว'
                          : qInfo.isCompleted
                            ? '✓ ผ่านครบทุกเงื่อนไข พร้อมกดรับของรางวัล!'
                            : qInfo.targetSpendBaht === 0
                              ? qInfo.isSubmissionRejected
                                ? '❌ หลักฐานไม่ผ่าน กรุณาอัปโหลดรูปส่งตรวจใหม่'
                                : qInfo.isSubmissionPending && qInfo.requireAdminApproval
                                  ? '⏳ ส่งรูปหลักฐานแล้ว รอแอดมินตรวจสอบและยืนยัน'
                                  : '📸 อัปโหลดรูปหลักฐานเพื่อทำเควสนี้ให้สำเร็จ'
                              : qInfo.isSpendMet
                                ? qInfo.isSubmissionRejected
                                  ? 'ยอดสะสมครบ 100% แล้ว · กรุณาส่งรูปหลักฐานใหม่'
                                  : qInfo.isSubmissionPending && qInfo.requireAdminApproval
                                    ? 'ยอดสะสมครบ 100% แล้ว · รอแอดมินตรวจสอบและยืนยัน'
                                    : qInfo.allowPhotoUpload && !qInfo.hasValidPhoto
                                      ? 'ยอดสะสมครบ 100% แล้ว · เหลืออัปโหลดรูปหลักฐาน'
                                      : 'ยอดสะสมครบ 100% แล้ว · รอแอดมินยืนยัน'
                                : `กำลังสะสมความคืบหน้า (เหลืออีก ${100 - qInfo.progressPct}%)`;

                        const claimBtnText = qInfo.canClaim
                          ? 'รับของรางวัลเควส'
                          : qInfo.isSubmissionPending && qInfo.requireAdminApproval
                            ? 'รอแอดมินยืนยัน'
                            : qInfo.allowPhotoUpload && !qInfo.hasValidPhoto
                              ? 'รออัปโหลดรูปหลักฐาน'
                              : qInfo.requireAdminApproval &&
                                  !qInfo.isSubmissionApproved &&
                                  qInfo.isSpendMet
                                ? 'รอส่งคำขอให้แอดมินยืนยัน'
                                : `ความคืบหน้า ${qInfo.progressPct}%`;

                        return (
                          <div
                            key={q.id}
                            className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                              qInfo.isClaimed
                                ? 'bg-emerald-50/60 border-emerald-300'
                                : qInfo.canClaim
                                  ? 'bg-amber-50/80 border-amber-400 shadow-xs'
                                  : 'bg-white border-amber-200'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <RewardThumb
                                imageUrl={q.rewardImageUrl}
                                name={q.rewardName}
                                sizeClass="w-14 h-14"
                              />
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <p className="text-sm font-extrabold text-red-950 truncate">
                                    {q.title}
                                  </p>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold whitespace-nowrap border ${
                                      q.questType === 'daily'
                                        ? 'bg-red-800 text-amber-200 border-amber-400/50'
                                        : 'bg-amber-100 text-amber-900 border-amber-300'
                                    }`}
                                  >
                                    {q.questType === 'daily' ? 'รายวัน 00:00' : 'ประจำรอบ'}
                                  </span>
                                </div>
                                {q.description && (
                                  <p className="text-[11px] text-stone-500">
                                    {q.description}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-extrabold">
                                    <Gift className="w-3 h-3 text-red-700" />
                                    <span>รางวัล: {q.rewardName}</span>
                                  </span>
                                  {bonusTaels > 0 && (
                                    <span className="px-2 py-0.5 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-extrabold tabular-nums">
                                      +{bonusTaels.toLocaleString('th-TH')} ตำลึง
                                    </span>
                                  )}
                                  {qInfo.allowPhotoUpload && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-100 border border-sky-300 text-sky-900 text-[10px] font-extrabold">
                                      <Camera className="w-3 h-3" />
                                      <span>อัปโหลดรูป</span>
                                    </span>
                                  )}
                                  {qInfo.requireAdminApproval && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-100 border border-purple-300 text-purple-900 text-[10px] font-extrabold">
                                      <ShieldCheck className="w-3 h-3" />
                                      <span>ต้องแอดมินยืนยัน</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Quest % Progress Bar (NO Baht spend amounts shown) */}
                            <div className="space-y-1">
                              <div className="h-2.5 rounded-full bg-amber-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    qInfo.isCompleted ? 'bg-emerald-600' : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${qInfo.progressPct}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                                <span
                                  className={
                                    qInfo.isCompleted
                                      ? 'text-emerald-700'
                                      : qInfo.isSubmissionRejected
                                        ? 'text-rose-700'
                                        : 'text-stone-600'
                                  }
                                >
                                  {progressText}
                                </span>
                                <span className="text-red-950 font-extrabold tabular-nums shrink-0">
                                  {qInfo.progressPct}%
                                </span>
                              </div>
                            </div>

                            {/* Photo Upload & Admin Approval Proof Section */}
                            {!qInfo.isClaimed &&
                              (qInfo.allowPhotoUpload || qInfo.requireAdminApproval) && (
                                <div className="rounded-xl bg-amber-50/70 border border-amber-200/90 p-3 space-y-2.5">
                                  {qInfo.submission && (
                                    <div className="flex items-start gap-2.5">
                                      {qInfo.submission.photoDataUrl && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setLightboxUrl(
                                              qInfo.submission?.photoDataUrl || null
                                            )
                                          }
                                          className="w-16 h-16 rounded-xl border border-amber-300 overflow-hidden bg-white shrink-0 relative group cursor-pointer"
                                          title="คลิกดูรูปขนาดเต็ม"
                                        >
                                          <img
                                            src={qInfo.submission.photoDataUrl}
                                            alt={q.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                          />
                                        </button>
                                      )}
                                      <div className="flex-1 min-w-0 space-y-1 text-[11px]">
                                        {qInfo.isSubmissionApproved ? (
                                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-900 font-extrabold">
                                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                            <span>แอดมินยืนยันหลักฐานผ่านแล้ว</span>
                                          </div>
                                        ) : qInfo.isSubmissionRejected ? (
                                          <div className="inline-flex items-start gap-1 px-2 py-1 rounded-md bg-rose-100 border border-rose-300 text-rose-900 font-extrabold">
                                            <XCircle className="w-3.5 h-3.5 text-rose-700 shrink-0 mt-0.5" />
                                            <span>
                                              หลักฐานไม่ผ่าน:{' '}
                                              {qInfo.submission.reviewNote ||
                                                'กรุณาอัปโหลดรูปใหม่'}
                                            </span>
                                          </div>
                                        ) : qInfo.isSubmissionPending &&
                                          qInfo.requireAdminApproval ? (
                                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 font-extrabold">
                                            <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                            <span>รอแอดมินตรวจสอบและยืนยัน</span>
                                          </div>
                                        ) : (
                                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-900 font-extrabold">
                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                            <span>อัปโหลดรูปหลักฐานเรียบร้อยแล้ว</span>
                                          </div>
                                        )}
                                        <p className="text-[10px] text-stone-500">
                                          ส่งล่าสุด: {qInfo.submission.submittedAt}
                                          {qInfo.submission.note
                                            ? ` · "${qInfo.submission.note}"`
                                            : ''}
                                        </p>
                                      </div>
                                    </div>
                                  )}

                                  {qInfo.allowPhotoUpload &&
                                    !qInfo.isSubmissionApproved && (
                                      <div className="space-y-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-red-950 text-[11px] font-extrabold cursor-pointer shadow-2xs">
                                            <Camera className="w-3.5 h-3.5 text-red-700" />
                                            <span>
                                              {isProcessingPhoto
                                                ? 'กำลังย่อรูป...'
                                                : draftPhoto
                                                  ? 'เปลี่ยนรูปหลักฐาน'
                                                  : qInfo.submission
                                                    ? 'เลือกรูปส่งใหม่'
                                                    : 'เลือกรูปหลักฐาน'}
                                            </span>
                                            <input
                                              type="file"
                                              accept="image/*"
                                              disabled={
                                                isProcessingPhoto || isSubmittingProof
                                              }
                                              onChange={(e) => {
                                                const picked =
                                                  e.target.files?.[0] || null;
                                                void handleQuestPhotoSelect(
                                                  q.id,
                                                  picked
                                                );
                                                e.currentTarget.value = '';
                                              }}
                                              className="hidden"
                                            />
                                          </label>
                                          {draftPhoto && (
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() => setLightboxUrl(draftPhoto)}
                                                className="w-10 h-10 rounded-lg border border-amber-400 overflow-hidden bg-white cursor-pointer"
                                                title="ดูตัวอย่างรูปที่เลือก"
                                              >
                                                <img
                                                  src={draftPhoto}
                                                  alt="ตัวอย่างรูปหลักฐาน"
                                                  className="w-full h-full object-cover"
                                                />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setQuestPhotoDrafts((prev) => {
                                                    const next = { ...prev };
                                                    delete next[q.id];
                                                    return next;
                                                  })
                                                }
                                                className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                                              >
                                                ลบรูป
                                              </button>
                                            </div>
                                          )}
                                        </div>

                                        {draftPhoto && (
                                          <div className="space-y-1.5">
                                            <input
                                              type="text"
                                              maxLength={180}
                                              value={proofNote}
                                              onChange={(e) =>
                                                setQuestProofNotes((prev) => ({
                                                  ...prev,
                                                  [q.id]: e.target.value,
                                                }))
                                              }
                                              placeholder="หมายเหตุถึงแอดมิน (ถ้ามี) เช่น ถ่ายรูปโปรโมทร้านหน้า IG..."
                                              className="w-full rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-red-950 focus:outline-none focus:border-red-800"
                                            />
                                            <button
                                              type="button"
                                              disabled={
                                                isProcessingPhoto || isSubmittingProof
                                              }
                                              onClick={() =>
                                                void handleSubmitQuestProof(q, true)
                                              }
                                              className="w-full py-2 rounded-xl bg-[#240707] hover:bg-red-900 disabled:opacity-60 text-amber-200 border border-amber-400/50 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                            >
                                              <Upload className="w-3.5 h-3.5" />
                                              <span>
                                                {isSubmittingProof
                                                  ? 'กำลังส่งรูปหลักฐาน...'
                                                  : qInfo.submission
                                                    ? 'อัปโหลดรูปส่งตรวจใหม่'
                                                    : 'ส่งรูปหลักฐานเควส'}
                                              </span>
                                            </button>
                                          </div>
                                        )}

                                        {proofError && (
                                          <p className="text-[11px] font-bold text-rose-700">
                                            ⚠️ {proofError}
                                          </p>
                                        )}
                                      </div>
                                    )}

                                  {!qInfo.allowPhotoUpload &&
                                    qInfo.requireAdminApproval &&
                                    qInfo.isSpendMet &&
                                    !qInfo.isSubmissionApproved &&
                                    !qInfo.isSubmissionPending && (
                                      <div className="space-y-1.5">
                                        <input
                                          type="text"
                                          maxLength={180}
                                          value={proofNote}
                                          onChange={(e) =>
                                            setQuestProofNotes((prev) => ({
                                              ...prev,
                                              [q.id]: e.target.value,
                                            }))
                                          }
                                          placeholder="หมายเหตุถึงแอดมิน (ถ้ามี)..."
                                          className="w-full rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-red-950 focus:outline-none focus:border-red-800"
                                        />
                                        <button
                                          type="button"
                                          disabled={isSubmittingProof}
                                          onClick={() =>
                                            void handleSubmitQuestProof(q, false)
                                          }
                                          className="w-full py-2 rounded-xl bg-[#240707] hover:bg-red-900 disabled:opacity-60 text-amber-200 border border-amber-400/50 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                          <ShieldCheck className="w-3.5 h-3.5" />
                                          <span>
                                            {isSubmittingProof
                                              ? 'กำลังส่งคำขอ...'
                                              : 'ส่งคำขอให้แอดมินยืนยันเควส'}
                                          </span>
                                        </button>
                                      </div>
                                    )}
                                </div>
                              )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              {qInfo.isClaimed ? (
                                <div className="flex flex-wrap items-center gap-2 w-full justify-between">
                                  {isFulfilled ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-extrabold">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                      <span>ได้รับของรางวัลแล้ว</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold">
                                      <Clock className="w-3.5 h-3.5 text-amber-700" />
                                      <span>ยังไม่ได้รับของรางวัล (รอส่งมอบ)</span>
                                    </span>
                                  )}
                                  <span className="text-[10px] text-stone-500 font-semibold">
                                    กดรับเมื่อ {qInfo.existingClaim?.claimedAt || ''}
                                  </span>
                                </div>
                              ) : (
                                <div className="w-full flex justify-end">
                                  <button
                                    type="button"
                                    disabled={!qInfo.canClaim}
                                    onClick={() => {
                                      setConfirmClaimQuest(q);
                                      setQuestClaimNote('');
                                    }}
                                    className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                                      qInfo.canClaim
                                        ? 'bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/60 cursor-pointer shadow-xs'
                                        : 'bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed'
                                    }`}
                                  >
                                    <Target className="w-3.5 h-3.5" />
                                    <span>{claimBtnText}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* Row 3: Rewards Catalog (with Stock, Image, & Self-Redeem) + Redemption History */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Rewards Catalog & Progress */}
            <div className="lg:col-span-7 bg-[#fffdf8] rounded-3xl border border-amber-300/85 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-red-950 flex items-center gap-2">
                  <Gift className="w-5 h-5 text-red-700" />
                  <span>ของรางวัลที่ใช้ตำลึงทองแลกได้ ({enabledRewards.length})</span>
                </h3>
              </div>

              {enabledRewards.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-400 border border-dashed border-amber-200 rounded-2xl">
                  ยังไม่มีรายการของรางวัลที่เปิดแลกในขณะนี้
                </div>
              ) : (
                <div className="space-y-3">
                  {enabledRewards.map((reward) => {
                    const req = Math.max(1, Number(reward.taelsRequired || 1));
                    const hasFiniteStock =
                      typeof reward.stockQty === 'number' &&
                      Number.isFinite(reward.stockQty);
                    const stockLeft = hasFiniteStock ? Number(reward.stockQty) : null;
                    const isOutOfStock = stockLeft !== null && stockLeft <= 0;
                    const pct = Math.min(
                      100,
                      Math.round((memberAccumulation.remainingTaels / req) * 100)
                    );
                    const eligible =
                      !isOutOfStock && memberAccumulation.remainingTaels >= req;
                    const missing = Math.max(0, req - memberAccumulation.remainingTaels);

                    return (
                      <div
                        key={reward.id}
                        className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                          isOutOfStock
                            ? 'bg-stone-100/80 border-stone-300 opacity-85'
                            : eligible
                              ? 'bg-emerald-50/70 border-emerald-300'
                              : 'bg-white border-amber-200'
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <RewardThumb
                            imageUrl={reward.imageUrl}
                            name={reward.name}
                            sizeClass="w-16 h-16"
                          />
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-extrabold text-red-950">
                                  {reward.name}
                                </p>
                                {reward.description && (
                                  <p className="text-[11px] text-stone-500 mt-0.5">
                                    {reward.description}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {isOutOfStock ? (
                                  <span className="px-2.5 py-1 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-[11px] font-extrabold whitespace-nowrap">
                                    หมดแล้ว
                                  </span>
                                ) : stockLeft !== null ? (
                                  <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-stone-700 text-[11px] font-bold whitespace-nowrap tabular-nums">
                                    เหลือ {stockLeft.toLocaleString('th-TH')} ชิ้น
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-xl bg-stone-50 border border-stone-200 text-stone-500 text-[11px] font-bold whitespace-nowrap">
                                    ไม่จำกัดจำนวน
                                  </span>
                                )}
                                <span className="px-2.5 py-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-xs font-extrabold whitespace-nowrap tabular-nums">
                                  {req.toLocaleString('th-TH')} ตำลึง
                                </span>
                              </div>
                            </div>

                            <div className="space-y-1 pt-1">
                              <div className="h-2.5 rounded-full bg-amber-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    isOutOfStock
                                      ? 'bg-stone-400'
                                      : eligible
                                        ? 'bg-emerald-600'
                                        : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-bold">
                                <span
                                  className={
                                    isOutOfStock
                                      ? 'text-rose-700'
                                      : eligible
                                        ? 'text-emerald-700'
                                        : 'text-stone-500'
                                  }
                                >
                                  {isOutOfStock
                                    ? 'ของรางวัลนี้ถูกแลกหมดแล้ว'
                                    : eligible
                                      ? '✓ ตำลึงของคุณพร้อมแลกของรางวัลนี้แล้ว'
                                      : `ขาดอีก ${missing.toLocaleString('th-TH')} ตำลึง`}
                                </span>
                                <span className="text-stone-600 tabular-nums">{pct}%</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          {isOutOfStock ? (
                            <button
                              type="button"
                              disabled
                              className="px-4 py-2 rounded-xl bg-stone-200 text-stone-500 border border-stone-300 text-xs font-extrabold cursor-not-allowed"
                            >
                              หมดแล้ว (ไม่สามารถแลกได้)
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!eligible}
                              onClick={() => {
                                setConfirmRedeemReward(reward);
                                setRedeemNote('');
                              }}
                              className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                                eligible
                                  ? 'bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/60 cursor-pointer shadow-xs'
                                  : 'bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed'
                              }`}
                            >
                              <Gift className="w-3.5 h-3.5" />
                              <span>
                                {eligible
                                  ? `แลกเปลี่ยนของรางวัล (-${req.toLocaleString('th-TH')} ตำลึง)`
                                  : `ตำลึงยังไม่พอ (ขาดอีก ${missing.toLocaleString('th-TH')})`}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Redemption & Quest Claim History (POS Purchase History intentionally hidden from Member View) */}
            <div className="lg:col-span-5 bg-[#fffdf8] rounded-3xl border border-amber-300/85 p-6 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-red-950 flex items-center gap-2">
                  <History className="w-5 h-5 text-red-700" />
                  <span>ประวัติรับของรางวัล</span>
                </h3>
                <div className="inline-flex rounded-xl border border-amber-200 bg-white p-0.5 text-[11px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => setHistoryTab('redemptions')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors tabular-nums ${
                      historyTab === 'redemptions'
                        ? 'bg-red-800 text-amber-200'
                        : 'text-stone-600 hover:bg-amber-50'
                    }`}
                  >
                    แลกตำลึง ({memberRedemptions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryTab('quests')}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors tabular-nums ${
                      historyTab === 'quests'
                        ? 'bg-red-800 text-amber-200'
                        : 'text-stone-600 hover:bg-amber-50'
                    }`}
                  >
                    เควส ({memberQuestClaims.length})
                  </button>
                </div>
              </div>

              {historyTab === 'redemptions' ? (
                memberRedemptions.length === 0 ? (
                  <p className="py-10 text-center text-xs text-stone-400 border border-dashed border-amber-200 rounded-2xl">
                    ยังไม่มีประวัติการแลกของรางวัลด้วยตำลึงทอง
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                    {memberRedemptions.map((rec) => {
                      const matchedReward = sanitizedConfig.rewards.find(
                        (rw) => rw.id === rec.rewardId
                      );
                      const isFulfilled = Boolean(rec.isFulfilled);

                      return (
                        <div
                          key={rec.id}
                          className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 text-xs ${
                            isFulfilled
                              ? 'bg-emerald-50/75 border-emerald-200'
                              : 'bg-amber-50/70 border-amber-200'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <RewardThumb
                              imageUrl={matchedReward?.imageUrl}
                              name={rec.rewardName}
                              sizeClass="w-11 h-11"
                            />
                            <div className="min-w-0 space-y-1">
                              <p className="font-extrabold text-red-950 truncate">
                                {rec.rewardName}
                              </p>
                              <p className="text-[11px] text-stone-500">
                                แลกเมื่อ {rec.redeemedAt} {rec.note ? `· ${rec.note}` : ''}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                {isFulfilled ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10px] font-extrabold">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                                    <span>ได้รับของรางวัลแล้ว</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-extrabold">
                                    <Clock className="w-3 h-3 text-amber-700" />
                                    <span>ยังไม่ได้รับของรางวัล (รอส่งมอบ)</span>
                                  </span>
                                )}
                                {isFulfilled && rec.fulfilledAt && (
                                  <span className="text-[10px] text-emerald-800/80 font-semibold">
                                    {rec.fulfilledAt}
                                    {rec.fulfilledBy ? ` · โดย ${rec.fulfilledBy}` : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <span className="font-extrabold text-amber-800 whitespace-nowrap tabular-nums shrink-0">
                            -{rec.taelsSpent.toLocaleString('th-TH')} ตำลึง
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : memberQuestClaims.length === 0 ? (
                <p className="py-10 text-center text-xs text-stone-400 border border-dashed border-amber-200 rounded-2xl">
                  ยังไม่มีประวัติการรับของรางวัลจากเควส
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {memberQuestClaims.map((cl) => {
                    const isFulfilled = Boolean(cl.isFulfilled);
                    const bonusTaels = Math.max(0, Number(cl.rewardTaels || 0));

                    return (
                      <div
                        key={cl.id}
                        className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 text-xs ${
                          isFulfilled
                            ? 'bg-emerald-50/75 border-emerald-200'
                            : 'bg-amber-50/70 border-amber-200'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <RewardThumb
                            imageUrl={cl.rewardImageUrl}
                            name={cl.rewardName}
                            sizeClass="w-11 h-11"
                          />
                          <div className="min-w-0 space-y-1">
                            <p className="font-extrabold text-red-950 truncate">
                              {cl.rewardName}
                            </p>
                            <p className="text-[11px] text-stone-500">
                              {cl.questTitle} ({cl.questType === 'daily' ? 'รายวัน' : 'ประจำรอบ'}) · รับเมื่อ {cl.claimedAt}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {isFulfilled ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10px] font-extrabold">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                                  <span>ได้รับของรางวัลแล้ว</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-extrabold">
                                  <Clock className="w-3 h-3 text-amber-700" />
                                  <span>ยังไม่ได้รับของรางวัล (รอส่งมอบ)</span>
                                </span>
                              )}
                              {isFulfilled && cl.fulfilledAt && (
                                <span className="text-[10px] text-emerald-800/80 font-semibold">
                                  {cl.fulfilledAt}
                                  {cl.fulfilledBy ? ` · โดย ${cl.fulfilledBy}` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        {bonusTaels > 0 && (
                          <span className="font-extrabold text-emerald-700 whitespace-nowrap tabular-nums shrink-0">
                            +{bonusTaels.toLocaleString('th-TH')} ตำลึง
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Member Self-Redemption Confirmation Modal */}
        {confirmRedeemReward && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4"
            onClick={() => !isRedeeming && setConfirmRedeemReward(null)}
          >
            <div
              className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-amber-500/70 p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-amber-200 pb-3">
                <h4 className="text-base font-extrabold text-red-950 flex items-center gap-2">
                  <Gift className="w-5 h-5 text-red-700" />
                  <span>ยืนยันการแลกเปลี่ยนของรางวัล</span>
                </h4>
                <button
                  type="button"
                  disabled={isRedeeming}
                  onClick={() => setConfirmRedeemReward(null)}
                  className="p-1.5 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#240707] text-amber-50 border border-amber-500/45 flex items-center gap-3.5">
                <RewardThumb
                  imageUrl={confirmRedeemReward.imageUrl}
                  name={confirmRedeemReward.name}
                  sizeClass="w-16 h-16"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-amber-300/80 font-bold">
                    ของรางวัลที่เลือกแลก
                  </p>
                  <p className="text-base font-extrabold text-amber-100 truncate">
                    {confirmRedeemReward.name}
                  </p>
                  <p className="text-xs font-extrabold text-amber-300 tabular-nums mt-0.5">
                    ใช้ตำลึงทอง {confirmRedeemReward.taelsRequired.toLocaleString('th-TH')} ตำลึง
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs space-y-1.5 tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-stone-600 font-bold">ตำลึงคงเหลือปัจจุบัน</span>
                  <span className="font-extrabold text-red-950">
                    {memberAccumulation.remainingTaels.toLocaleString('th-TH')} ตำลึง
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-600 font-bold">หักตำลึงครั้งนี้</span>
                  <span className="font-extrabold text-rose-700">
                    -{confirmRedeemReward.taelsRequired.toLocaleString('th-TH')} ตำลึง
                  </span>
                </div>
                <div className="pt-1.5 border-t border-amber-200 flex items-center justify-between">
                  <span className="text-red-950 font-extrabold">ตำลึงคงเหลือหลังแลก</span>
                  <span className="text-sm font-extrabold text-emerald-700">
                    {Math.max(
                      0,
                      memberAccumulation.remainingTaels -
                        Number(confirmRedeemReward.taelsRequired || 0)
                    ).toLocaleString('th-TH')}{' '}
                    ตำลึง
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-red-950 mb-1">
                  หมายเหตุถึง Admin / ร้านค้า (ถ้ามี)
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={redeemNote}
                  onChange={(e) => setRedeemNote(e.target.value)}
                  placeholder="เช่น ขอรับที่สาขา / หมายเหตุเพิ่มเติม..."
                  className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800"
                />
              </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isRedeeming}
                    onClick={() => setConfirmRedeemReward(null)}
                    className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={isRedeeming}
                    onClick={() => void handleConfirmMemberRedeem()}
                    className="flex-1 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-amber-100 border border-amber-400/50 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isRedeeming
                        ? 'กำลังดำเนินการ...'
                        : `ยืนยันแลกเปลี่ยน & หัก ${confirmRedeemReward.taelsRequired} ตำลึง`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

        {/* Member Quest Claim Confirmation Modal */}
        {confirmClaimQuest && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4"
            onClick={() => !isClaimingQuest && setConfirmClaimQuest(null)}
          >
            <div
              className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-amber-500/70 p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-amber-200 pb-3">
                <h4 className="text-base font-extrabold text-red-950 flex items-center gap-2">
                  <Target className="w-5 h-5 text-red-700" />
                  <span>ยืนยันรับของรางวัลจากเควส</span>
                </h4>
                <button
                  type="button"
                  disabled={isClaimingQuest}
                  onClick={() => setConfirmClaimQuest(null)}
                  className="p-1.5 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#240707] text-amber-50 border border-amber-500/45 flex items-center gap-3.5">
                <RewardThumb
                  imageUrl={confirmClaimQuest.rewardImageUrl}
                  name={confirmClaimQuest.rewardName}
                  sizeClass="w-16 h-16"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-amber-300/80 font-bold">
                    {confirmClaimQuest.title} (
                    {confirmClaimQuest.questType === 'daily' ? 'เควสรายวัน' : 'เควสประจำรอบ'})
                  </p>
                  <p className="text-base font-extrabold text-amber-100 truncate">
                    {confirmClaimQuest.rewardName}
                  </p>
                  {Number(confirmClaimQuest.rewardTaels || 0) > 0 && (
                    <p className="text-xs font-extrabold text-emerald-300 tabular-nums mt-0.5">
                      โบนัสพิเศษ +{Number(confirmClaimQuest.rewardTaels).toLocaleString('th-TH')} ตำลึงทอง
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-red-950 mb-1">
                  หมายเหตุถึง Admin / ร้านค้า (ถ้ามี)
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={questClaimNote}
                  onChange={(e) => setQuestClaimNote(e.target.value)}
                  placeholder="เช่น ขอรับที่สาขา / หมายเหตุเพิ่มเติม..."
                  className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={isClaimingQuest}
                  onClick={() => setConfirmClaimQuest(null)}
                  className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isClaimingQuest}
                  onClick={() => void handleConfirmMemberClaimQuest()}
                  className="flex-1 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-amber-100 border border-amber-400/50 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isClaimingQuest ? 'กำลังบันทึก...' : 'ยืนยันรับของรางวัลเควส'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Lightbox Modal */}
        {lightboxUrl && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4"
            onClick={() => setLightboxUrl(null)}
          >
            <div
              className="relative max-w-4xl w-full flex flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                className="self-end p-2 rounded-xl bg-red-800 hover:bg-red-700 text-amber-200 border border-amber-400/50 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={lightboxUrl}
                alt="Poster Full Preview"
                referrerPolicy="no-referrer"
                className="max-h-[82vh] w-auto rounded-2xl border-2 border-amber-400/60 shadow-2xl object-contain"
              />
            </div>
          </div>
        )}
      </section>
    );
  }

  // ==================== CUSTOMER MEMBER LOGIN (SEARCH LIST + CENTERED PIN POPUP MODAL) ====================
  const selectedHasPin = Boolean(
    selectedMember && isValidFourDigitPin(selectedMember.pin)
  );

  return (
    <section className="w-full min-h-[calc(100vh-4.5rem)] px-4 sm:px-6 lg:px-8 py-8 flex items-center justify-center">
      <div className="w-full max-w-3xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#240707]/95 backdrop-blur-md rounded-3xl border border-amber-500/45 p-5 shadow-lg text-amber-50">
          <div className="flex items-center gap-3.5">
            <img
              src="https://i.postimg.cc/MZhryJfC/image.png"
              alt="Wangdynasty Logo"
              className="w-12 h-12 object-contain drop-shadow-[0_4px_12px_rgba(245,158,11,0.4)] shrink-0"
            />
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-amber-300 tracking-wide">
                ระบบสมาชิก Member Portal
              </h1>
              <p className="text-xs text-amber-100/75 mt-0.5">
                เลือกหรือค้นหาชื่อสมาชิกของคุณ แล้วกรอกหรือตั้งรหัส PIN 4 หลักในป๊อบอัพเพื่อเข้าใช้งาน
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="px-4 py-2.5 rounded-xl bg-red-800 hover:bg-red-700 text-amber-100 border border-amber-400/45 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>กลับหน้าแรก</span>
          </button>
        </div>

        {forgotSuccessName && (
          <div className="rounded-2xl bg-emerald-950/90 border border-emerald-400/60 p-4 text-emerald-100 flex items-center gap-3 shadow-md">
            <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
            <div className="text-xs sm:text-sm">
              <p className="font-extrabold">
                ส่งแจ้งเตือนลืมรหัส PIN ของคุณ {forgotSuccessName} ไปยัง Admin เรียบร้อยแล้ว!
              </p>
              <p className="text-emerald-200/80 text-xs mt-0.5">
                กรุณารอ Admin ตรวจสอบหรือรีเซ็ตรหัส PIN จากกระดิ่งแจ้งเตือนหลังบ้านสักครู่
              </p>
            </div>
          </div>
        )}

        {/* Search & Pick Member Name Card */}
        <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/85 p-5 sm:p-6 shadow-md space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-red-950 flex items-center gap-2">
              <Search className="w-4 h-4 text-red-700" />
              <span>ค้นหาและเลือกรายชื่อ Member เพื่อเข้าสู่ระบบ</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              คลิกเลือกรายชื่อของคุณ ระบบจะเปิดป๊อบอัพให้กรอกรหัส PIN 4 หลัก (หรือกำหนด PIN ครั้งแรก)
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อลูกค้า / รหัสสมาชิก (#MEM-...) / เบอร์โทร..."
              className="w-full pl-10 pr-4 py-3 rounded-2xl border border-amber-300 bg-white text-sm font-bold text-red-950 focus:outline-none focus:border-red-800"
            />
          </div>

          <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
            {filteredMembers.length === 0 ? (
              <div className="py-12 text-center text-xs text-stone-400 border border-dashed border-amber-200 rounded-2xl">
                ไม่พบรายชื่อสมาชิกที่ค้นหา
              </div>
            ) : (
              filteredMembers.map((m) => {
                const tierObj =
                  MEMBER_TIERS.find((t) => t.id === m.tier) || MEMBER_TIERS[0];
                const hasPin = isValidFourDigitPin(m.pin);

                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMemberId(m.id)}
                    className="w-full text-left p-3.5 rounded-2xl border border-amber-200 bg-white hover:bg-red-800 hover:text-amber-50 hover:border-amber-400 text-red-950 transition-all flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full border border-red-200 bg-red-100 text-red-900 group-hover:bg-amber-500 group-hover:text-red-950 group-hover:border-amber-300 font-extrabold text-sm flex items-center justify-center shrink-0 transition-colors">
                        {(m.name || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-extrabold text-sm truncate">
                            {m.name}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${tierObj.badgeBg}`}
                          >
                            {m.tier}
                          </span>
                        </div>
                        <p className="text-[11px] tabular-nums mt-0.5 text-stone-400 group-hover:text-amber-200/80">
                          {m.code} {m.phone ? `· ${m.phone}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold whitespace-nowrap border ${
                          hasPin
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 group-hover:bg-emerald-500/20 group-hover:text-emerald-200 group-hover:border-emerald-400/40'
                            : 'bg-amber-50 text-amber-800 border-amber-200 group-hover:bg-amber-400/25 group-hover:text-amber-200 group-hover:border-amber-400/50'
                        }`}
                      >
                        {hasPin ? 'มี PIN แล้ว' : 'ตั้ง PIN ครั้งแรก'}
                      </span>
                      <span className="text-xs font-extrabold text-red-800/75 group-hover:text-amber-200 hidden sm:inline">
                        เข้าสู่ระบบ →
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Member PIN Verification / First-Time Setup Popup Modal (matches Staff Login PinVerifyModal) */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4"
          onClick={() => setSelectedMemberId(null)}
        >
          <div
            className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-amber-500/60 p-6 sm:p-7 shadow-2xl space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedMemberId(null)}
              className="absolute right-4 top-4 p-2 rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-800 cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-red-800 border border-amber-300 flex items-center justify-center mx-auto">
                {selectedHasPin ? (
                  <Lock className="w-6 h-6" />
                ) : (
                  <KeyRound className="w-6 h-6" />
                )}
              </div>
              <h3 className="text-lg font-extrabold text-red-950">
                {selectedHasPin
                  ? 'ยืนยันรหัส PIN เข้าสู่ระบบ Member'
                  : 'ตั้งรหัส PIN 4 หลัก (เข้าใช้งานครั้งแรก)'}
              </h3>
              <p className="text-xs text-stone-500">
                บัญชี: <strong className="text-red-900">{selectedMember.name}</strong> ({selectedMember.code})
              </p>
            </div>

            {/* Selected Member Summary Banner */}
            <div className="p-3.5 rounded-2xl bg-[#240707] text-amber-50 border border-amber-500/40 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-amber-300/80 font-bold">
                  สถานะบัตรสมาชิก
                </p>
                <p className="text-sm font-extrabold text-amber-100 truncate">
                  {selectedMember.name} · {selectedMember.tier}
                </p>
              </div>
              <Award className="w-6 h-6 text-amber-300 shrink-0" />
            </div>

            {!selectedHasPin ? (
              <form onSubmit={handleFirstTimePinSubmit} className="space-y-4">
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-semibold text-center">
                  เข้าสู่ระบบครั้งแรก! กรุณากำหนดรหัส PIN ตัวเลข 4 หลักสำหรับใช้งานส่วนตัว
                </div>

                <div>
                  <label className="block text-xs font-bold text-red-950 mb-1">
                    กำหนดรหัส PIN 4 หลัก *
                  </label>
                  <div className="relative">
                    <input
                      ref={pinInputRef}
                      type={showPinText ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={4}
                      value={pinInput}
                      onChange={(e) =>
                        setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder="กรอกตัวเลข 4 หลัก"
                      className="w-full rounded-2xl border border-amber-300 bg-white px-4 py-3 text-center text-xl font-extrabold tracking-[0.45em] text-red-950 focus:outline-none focus:border-red-800"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPinText((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-red-800 cursor-pointer"
                      title={showPinText ? 'ซ่อนรหัส' : 'แสดงรหัส'}
                    >
                      {showPinText ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-red-950 mb-1">
                    ยืนยันรหัส PIN 4 หลักอีกครั้ง *
                  </label>
                  <input
                    type={showPinText ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={4}
                    value={confirmPinInput}
                    onChange={(e) =>
                      setConfirmPinInput(
                        e.target.value.replace(/\D/g, '').slice(0, 4)
                      )
                    }
                    placeholder="ยืนยันตัวเลข 4 หลัก"
                    className="w-full rounded-2xl border border-amber-300 bg-white px-4 py-3 text-center text-xl font-extrabold tracking-[0.45em] text-red-950 focus:outline-none focus:border-red-800"
                  />
                </div>

                {authError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedMemberId(null)}
                    className="px-4 py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingPin}
                    className="flex-1 py-3 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-amber-100 border border-amber-400/50 text-xs sm:text-sm font-extrabold cursor-pointer shadow-xs"
                  >
                    {isSubmittingPin
                      ? 'กำลังบันทึก...'
                      : 'บันทึกรหัส PIN & เข้าสู่ระบบ'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <form onSubmit={handleReturningPinSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-red-950 mb-1">
                      กรอกรหัส PIN 4 หลักของคุณ *
                    </label>
                    <div className="relative">
                      <input
                        ref={pinInputRef}
                        type={showPinText ? 'text' : 'password'}
                        inputMode="numeric"
                        maxLength={4}
                        value={pinInput}
                        onChange={(e) =>
                          setPinInput(
                            e.target.value.replace(/\D/g, '').slice(0, 4)
                          )
                        }
                        placeholder="••••"
                        className="w-full rounded-2xl border border-amber-300 bg-white px-4 py-3 text-center text-2xl font-extrabold tracking-[0.5em] text-red-950 focus:outline-none focus:border-red-800"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPinText((p) => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-red-800 cursor-pointer"
                        title={showPinText ? 'ซ่อนรหัส' : 'แสดงรหัส'}
                      >
                        {showPinText ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {authError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedMemberId(null)}
                      className="px-4 py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-3 rounded-xl bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/50 text-xs sm:text-sm font-extrabold cursor-pointer shadow-xs"
                    >
                      ยืนยันรหัสผ่านเข้าสู่ระบบ
                    </button>
                  </div>
                </form>

                {/* Forgot PIN Button -> Notify Admin */}
                <div className="pt-3 border-t border-amber-200/80 space-y-2.5">
                  {!showForgotBox ? (
                    <button
                      type="button"
                      onClick={() => setShowForgotBox(true)}
                      className="w-full py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <BellRing className="w-4 h-4 text-red-700" />
                      <span>ลืมรหัส PIN / แจ้ง Admin เปลี่ยนรหัส</span>
                    </button>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5">
                      <p className="text-xs font-extrabold text-red-950 flex items-center gap-1.5">
                        <BellRing className="w-4 h-4 text-red-700" />
                        <span>ส่งแจ้งเตือนขอรีเซ็ตรหัส PIN ถึง Admin</span>
                      </p>
                      <input
                        type="text"
                        maxLength={180}
                        value={forgotNote}
                        onChange={(e) => setForgotNote(e.target.value)}
                        placeholder="หมายเหตุเพิ่มเติมถึง Admin (ถ้ามี)..."
                        className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowForgotBox(false)}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 text-xs font-bold cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="button"
                          disabled={isSendingForgot}
                          onClick={() => void handleConfirmForgotPin()}
                          className="px-3.5 py-1.5 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-amber-100 border border-amber-400/50 text-xs font-extrabold cursor-pointer"
                        >
                          {isSendingForgot
                            ? 'กำลังส่งแจ้งเตือน...'
                            : 'ยืนยันส่งแจ้งเตือน Admin'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
