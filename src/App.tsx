import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AdminView, type StaffAccessPayload } from './components/AdminView';
import { HomeView } from './components/HomeView';
import { MemberPortalView } from './components/MemberPortalView';
import { MemberView } from './components/MemberView';
import {
  AdminDeleteStockModal,
  LoginModal,
  PinVerifyModal,
  RolePickerModal,
  ShopMemberPickerModal,
  StockAiModal,
  StockReceiptModal,
  WelcomeSetModal,
} from './components/Modals';
import {
  KitchenDeleteOrderModal,
  KitchenEditOrderModal,
  type KitchenOrderEditPayload,
} from './components/KitchenOrderModals';
import {
  MenuAndRecipeModal,
  MenuPricingModal,
  SetMenuEditorModal,
  StockMaterialModal,
} from './components/MenuAndStockModals';
import { Navbar } from './components/Navbar';
import { PnLView } from './components/PnLView';
import { QuestView } from './components/QuestView';
import { ShopView } from './components/ShopView';
import { StockView } from './components/StockView';
import { WangdynastyView } from './components/WangdynastyView';
import {
  BAG_UNIT_PRICE,
  MEMBER_TIERS,
  POS_MEMBER_MENUS,
  PRESET_STAFF_DIRECTORY,
  buildStockReceiptCanvasDataUrl,
  buildWeeklyPosSaleReceiptCanvasDataUrl,
  calculateStockTaxSummary,
  calculateWeeklyBaseSalary,
  copyImageDataUrlToClipboard,
  getDefaultGoldTaelConfig,
  getDefaultQuestConfigs,
  getDefaultRolePaymentRules,
  getDefaultWeeklyShareRuleConfigs,
  getMemberDaysRemaining,
  getMergedStockCatalog,
  getMergedStoreMenus,
  getMergedStoreSetMenus,
  getStoreObj,
  isMemberPosCartItem,
  isSafeHttpUrl,
  isValidFourDigitPin,
  mergeQuestConfigs,
  mergeRolePaymentRules,
  normalizeAllowedStores,
  playKitchenOrderChime,
  playPosOrderSentChime,
  playSoftClickSound,
  sanitizeGoldTaelConfig,
  sanitizeRolePaymentRule,
  sanitizeStoreQuestConfig,
  splitShopOrderRevenue,
  unlockAudioContext,
} from './data/catalogs';
import firebaseConfig from '../firebase-applet-config.json';
import { PRESET_MEMBERS } from './data/presetMembers';
import {
  buildPayrollCalculationSummaryFromBuckets,
  buildWeeklySalaryBuckets,
  getSunSatWeekBounds,
  matchSalaryRecordToWeeklyBucket,
  normalizeStaffDisplayName,
  toLocalDateStr,
} from './utils/payroll';
import {
  buildMemberPosAccumulations,
  evaluateMemberQuestProgress,
  getOrderDateKeyAndMs,
  getQuestPeriodKey,
  isDateKeyInPeriod,
  matchOrderToMember,
} from './utils/goldTaels';
import { buildAggregatedChecklist } from './utils/kitchen';
import {
  OperationType,
  WORKSPACE_ID,
  createUniqueIntId,
  db,
  getStaffActorId,
  handleFirestoreError,
} from './firebase';
import type {
  AdminNotification,
  AppState,
  AppViewName,
  AttendanceLog,
  BagLog,
  GoldTaelConfig,
  GoldTaelQuestClaim,
  GoldTaelQuestItem,
  GoldTaelQuestSubmission,
  GoldTaelRedemption,
  GoldTaelResetLog,
  GoldTaelRewardItem,
  Member,
  MemberStatusFilter,
  MenuItem,
  OpenShopSession,
  PayoutCancelLog,
  PayoutStatusFilter,
  PayrollCalculationSummary,
  PnLDatePreset,
  RolePaymentRule,
  SalaryRecord,
  ShopCartItem,
  ShopDiscountState,
  ShopOrder,
  ShopSubTab,
  StaffUser,
  StockDeleteLog,
  StockHistoryFilter,
  StockItem,
  StockLog,
  StockLogItem,
  StoreQuestConfig,
  ToastItem,
  TropicalSetMenu,
  WangdynastyTab,
  WeeklyPosSaleStoreEntry,
  WeeklyPosSaleSubmission,
  WeeklyProfitShare,
} from './types';

const CLIENT_SESSION_KEY = 'wangdynasty_client_session_v1';
const TAB_SHIFT_KEY = 'wangdynasty_tab_shift_v1';
const PENDING_CLOSE_KEY = 'wangdynasty_pending_close_v1';
const CLOSE_BEACON_KEY = 'wangdynasty_last_close_beacon_v1';

type BatchOp = (batch: ReturnType<typeof writeBatch>) => void;

async function commitBatchOps(ops: BatchOp[]): Promise<void> {
  const CHUNK_SIZE = 450;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    chunk.forEach((fn) => fn(batch));
    await batch.commit();
  }
}

interface TabShiftSession {
  currentUser: { name: string } | null;
  activeRole: string;
}

interface PendingCloseBeacon {
  closeId: number;
  userName: string;
  role: string;
  timestamp: string;
  isoTime: string;
  actorUid: string;
  openStoreIds?: string[];
}

interface ClientLocalSession {
  activeShopStore: string;
  activeShopSubTab: ShopSubTab;
  shopCarts: Record<string, ShopCartItem[]>;
  shopDiscounts: Record<string, ShopDiscountState>;
  shopSelectedMemberByStore: Record<string, string | number>;
  activeStockStore: string;
  stockQuantities: Record<string, Record<string, number>>;
  stockMenuCounts: Record<string, Record<string, number>>;
  stockHistoryFilter: StockHistoryFilter;
  memberStatusFilter: MemberStatusFilter;
  pnlDatePreset: PnLDatePreset;
}

function loadClientSession(): Partial<ClientLocalSession> {
  try {
    const raw = localStorage.getItem(CLIENT_SESSION_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<ClientLocalSession>;
  } catch {
    return {};
  }
}

function loadTabShiftSession(): TabShiftSession {
  try {
    const raw = sessionStorage.getItem(TAB_SHIFT_KEY);
    if (!raw) return { currentUser: null, activeRole: '' };
    const parsed = JSON.parse(raw) as Partial<TabShiftSession>;
    const cleanName = parsed.currentUser?.name
      ? normalizeStaffDisplayName(parsed.currentUser.name)
      : '';
    return {
      currentUser: cleanName ? { name: cleanName } : null,
      activeRole: parsed.activeRole || '',
    };
  } catch {
    return { currentUser: null, activeRole: '' };
  }
}

function createDefaultState(): AppState {
  const local = loadClientSession();
  const tabShift = loadTabShiftSession();
  return {
    currentUser: tabShift.currentUser,
    activeRole: tabShift.activeRole,
    roles: ['บอดี้การ์ด', 'ร้านอาหาร', 'อู่ LS', 'นักร้อง', 'Admin'],
    users: PRESET_STAFF_DIRECTORY.map((u, idx) => ({ id: 1000 + idx, ...u })),
    attendanceLogs: [],
    activeWangdynastyTab: 'summary',
    payoutStatusFilter: 'all',
    payoutCancelLogs: [],
    salaryRecords: [],
    activeShopStore: local.activeShopStore || '',
    openShopSessions: {},
    shopSidebarOpen: false,
    activeShopSubTab: local.activeShopSubTab || 'order',
    shopCarts: local.shopCarts || {},
    shopDiscounts: local.shopDiscounts || {},
    shopSelectedMemberByStore: local.shopSelectedMemberByStore || {},
    editingShopOrderId: null,
    shopOrders: [],
    activeStockStore: local.activeStockStore || '',
    stockSidebarOpen: false,
    stockQuantities: local.stockQuantities || {},
    stockMenuCounts: local.stockMenuCounts || {},
    stockLogs: [],
    stockDeleteLogs: [],
    stockHistoryFilter: local.stockHistoryFilter || 'mine',
    lsInventoryBalances: {},
    customMenus: [],
    customSetMenus: [],
    customStockItems: [],
    menuPriceOverrides: {},
    members: [],
    memberStatusFilter: local.memberStatusFilter || 'all',
    adminNotifications: [],
    bagLogs: [],
    weeklyProfitShares: [],
    weeklyPosSaleSubmissions: [],
    weeklyShareRules: getDefaultWeeklyShareRuleConfigs(),
    rolePaymentRules: getDefaultRolePaymentRules(),
    questConfigs: getDefaultQuestConfigs(),
    goldTaelConfig: getDefaultGoldTaelConfig(),
    goldTaelRedemptions: [],
    goldTaelQuestClaims: [],
    goldTaelQuestSubmissions: [],
    goldTaelResetLogs: [],
    pnlDatePreset: local.pnlDatePreset || 'all',
  };
}

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => createDefaultState());
  const [currentView, setCurrentView] = useState<AppViewName>('home');
  const [memberPortalSessionId, setMemberPortalSessionId] = useState<number | null>(null);
  const [questSubmissionsFocusNonce, setQuestSubmissionsFocusNonce] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Auth modals state
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [pendingLoginAttempt, setPendingLoginAttempt] = useState<{
    userName: string;
    existingUser: StaffUser | null;
  } | null>(null);
  const [pendingRoleSelectionUser, setPendingRoleSelectionUser] = useState<{
    userName: string;
    existingUser: StaffUser | null;
  } | null>(null);

  // POS / Shop & Kitchen Modals state
  const [shopCustomerNames, setShopCustomerNames] = useState<
    Record<string, string>
  >({});
  const [shopBagCounts, setShopBagCounts] = useState<Record<string, number>>(
    {}
  );
  const [welcomeSetModalOpen, setWelcomeSetModalOpen] = useState(false);
  const [memberPickerOpen, setMemberPickerOpen] = useState(false);
  const [kitchenEditingOrder, setKitchenEditingOrder] = useState<ShopOrder | null>(
    null
  );
  const [kitchenDeletingOrder, setKitchenDeletingOrder] =
    useState<ShopOrder | null>(null);

  // Stock Receipt & AI Modal state
  const [stockEventPurchaseByStore, setStockEventPurchaseByStore] = useState<
    Record<string, boolean>
  >({});
  const [pendingStockDraft, setPendingStockDraft] = useState<StockLog | null>(null);
  const [receiptModalState, setReceiptModalState] = useState<{
    open: boolean;
    title: string;
    subtitle: string;
    imageUrl: string;
    isPreviewConfirm: boolean;
  }>({
    open: false,
    title: '',
    subtitle: '',
    imageUrl: '',
    isPreviewConfirm: false,
  });
  const [adminDeleteStockId, setAdminDeleteStockId] = useState<number | null>(null);
  const [stockAiModalOpen, setStockAiModalOpen] = useState(false);

  // Menu, Set Menu, Pricing & Stock Material Editor Modals
  const [menuModalState, setMenuModalState] = useState<{
    open: boolean;
    mode: 'shop' | 'stock';
    editingMenu: MenuItem | null;
  }>({ open: false, mode: 'shop', editingMenu: null });
  const [setMenuModalOpen, setSetMenuModalOpen] = useState(false);
  const [editingSetMenu, setEditingSetMenu] = useState<TropicalSetMenu | null>(null);
  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<StockItem | null>(null);

  // Refs for Firestore doc ID tracking & targeted kitchen audio alert
  const staffDocIdsRef = useRef<Map<string, string>>(new Map());
  const salaryDocIdsRef = useRef<Map<number, string>>(new Map());
  const orderDocIdsRef = useRef<Map<number, string>>(new Map());
  const stockDocIdsRef = useRef<Map<number, string>>(new Map());
  const memberDocIdsRef = useRef<Map<number, string>>(new Map());
  const attendanceDocIdsRef = useRef<Map<number, string>>(new Map());
  const customMenuDocIdsRef = useRef<Map<string, string>>(new Map());
  const customSetDocIdsRef = useRef<Map<string, string>>(new Map());
  const customStockDocIdsRef = useRef<Map<string, string>>(new Map());
  const bagLogDocIdsRef = useRef<Map<number, string>>(new Map());
  const weeklyShareDocIdsRef = useRef<Map<number, string>>(new Map());
  const weeklyPosSaleDocIdsRef = useRef<Map<number, string>>(new Map());
  const goldTaelRedemptionDocIdsRef = useRef<Map<number, string>>(new Map());
  const goldTaelQuestClaimDocIdsRef = useRef<Map<number, string>>(new Map());
  const goldTaelQuestSubmissionDocIdsRef = useRef<Map<number, string>>(new Map());
  const adminNotificationDocIdsRef = useRef<Map<number, string>>(new Map());

  const activeScreenRef = useRef<{
    currentView: AppViewName;
    activeShopStore: string;
    activeShopSubTab: ShopSubTab;
  }>({
    currentView,
    activeShopStore: appState.activeShopStore,
    activeShopSubTab: appState.activeShopSubTab,
  });

  activeScreenRef.current = {
    currentView,
    activeShopStore: appState.activeShopStore,
    activeShopSubTab: appState.activeShopSubTab,
  };

  const openShopSessionsRef = useRef<Record<string, OpenShopSession>>(
    appState.openShopSessions
  );
  openShopSessionsRef.current = appState.openShopSessions;

  const ordersHydratedRef = useRef(false);
  const calcRunningRef = useRef(false);
  const knownOrderDocIdsRef = useRef<Set<string>>(new Set());
  const recentlySubmittedOrderIdsRef = useRef<Set<string>>(new Set());
  const bootstrappedRef = useRef(false);
  const presetClareSyncedRef = useRef(false);
  const presetKenzoFixedRef = useRef(false);
  const presetRosterSyncedRef = useRef(false);
  const presetMembersSyncedRef = useRef(false);
  const supersededRefreshCloseIdsRef = useRef<Set<number>>(new Set());

  const showToast = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Persist tab-scoped active shift (survives page refresh, clears when tab/browser closes)
  useEffect(() => {
    try {
      if (appState.currentUser?.name) {
        const shift: TabShiftSession = {
          currentUser: appState.currentUser,
          activeRole: appState.activeRole,
        };
        sessionStorage.setItem(TAB_SHIFT_KEY, JSON.stringify(shift));
      } else {
        sessionStorage.removeItem(TAB_SHIFT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [appState.currentUser, appState.activeRole]);

  // On mount: cancel transient pagehide clock-out & restore POS session if refresh, or close POS & flush beacon if tab had closed
  useEffect(() => {
    const reconcileTabCloseClockOut = async () => {
      try {
        const tabShiftRaw = sessionStorage.getItem(TAB_SHIFT_KEY);
        const pendingCloseRaw = sessionStorage.getItem(PENDING_CLOSE_KEY);

        if (tabShiftRaw && pendingCloseRaw) {
          const pending = JSON.parse(pendingCloseRaw) as PendingCloseBeacon;
          sessionStorage.removeItem(PENDING_CLOSE_KEY);
          localStorage.removeItem(CLOSE_BEACON_KEY);
          if (pending?.closeId) {
            const closeIdNum = Number(pending.closeId);
            supersededRefreshCloseIdsRef.current.add(closeIdNum);
            const targetRef = doc(db, 'attendance_logs', String(closeIdNum));
            await deleteDoc(targetRef).catch(() => {});
            setTimeout(() => {
              void deleteDoc(targetRef).catch(() => {});
            }, 2000);
          }
          if (pending?.userName && Array.isArray(pending.openStoreIds)) {
            for (const storeId of pending.openStoreIds) {
              if (!storeId) continue;
              await setDoc(doc(db, 'open_shop_sessions', storeId), {
                workspaceId: WORKSPACE_ID,
                storeId,
                staffName: pending.userName,
                openedAt: new Date().toISOString(),
                actorUid: pending.actorUid || getStaffActorId(pending.userName),
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }
          }
          return;
        }

        if (!tabShiftRaw) {
          setAppState((prev) =>
            prev.activeShopStore ? { ...prev, activeShopStore: '' } : prev
          );
          const beaconRaw = localStorage.getItem(CLOSE_BEACON_KEY);
          if (beaconRaw) {
            const beacon = JSON.parse(beaconRaw) as PendingCloseBeacon;
            localStorage.removeItem(CLOSE_BEACON_KEY);
            if (Array.isArray(beacon?.openStoreIds)) {
              for (const storeId of beacon.openStoreIds) {
                if (!storeId) continue;
                await deleteDoc(doc(db, 'open_shop_sessions', storeId)).catch(
                  () => {}
                );
              }
            }
            if (beacon?.closeId && beacon?.userName) {
              const docRef = doc(db, 'attendance_logs', String(beacon.closeId));
              const snap = await getDoc(docRef);
              if (!snap.exists()) {
                await setDoc(docRef, {
                  workspaceId: WORKSPACE_ID,
                  id: beacon.closeId,
                  userName: beacon.userName,
                  role: beacon.role || 'พนักงาน',
                  action: 'ออกงานอัตโนมัติ (ปิดเว็บ)',
                  timestamp: beacon.timestamp,
                  isoTime: beacon.isoTime,
                  actorUid: beacon.actorUid || getStaffActorId(beacon.userName),
                  createdAt: serverTimestamp(),
                });
              }
            }
          }
        }
      } catch {
        // ignore storage/network errors
      }
    };
    void reconcileTabCloseClockOut();
  }, []);

  // Auto clock-out & auto close POS store session when website/tab closes (pagehide with keepalive Firestore REST commit)
  useEffect(() => {
    const userName = appState.currentUser?.name || '';
    if (!userName) return;
    const role = appState.activeRole || 'พนักงาน';

    const handlePageHide = () => {
      try {
        // If user already logged out explicitly, skip auto clock-out
        if (!sessionStorage.getItem(TAB_SHIFT_KEY)) return;
        const closeId = createUniqueIntId();
        const now = new Date();
        const timestamp = now.toLocaleString('th-TH', {
          dateStyle: 'short',
          timeStyle: 'medium',
        });
        const isoTime = now.toISOString();
        const actorUid = getStaffActorId(userName);

        const targetNameKey = normalizeStaffDisplayName(userName).toLowerCase();
        const openStoreIdSet = new Set<string>();
        Object.entries(openShopSessionsRef.current || {}).forEach(
          ([storeId, sess]) => {
            if (
              sess &&
              storeId &&
              normalizeStaffDisplayName(sess.staffName).toLowerCase() ===
                targetNameKey
            ) {
              openStoreIdSet.add(storeId);
            }
          }
        );
        if (activeScreenRef.current.activeShopStore) {
          openStoreIdSet.add(activeScreenRef.current.activeShopStore);
        }
        const openStoreIds = Array.from(openStoreIdSet);

        const beacon: PendingCloseBeacon = {
          closeId,
          userName,
          role,
          timestamp,
          isoTime,
          actorUid,
          openStoreIds,
        };
        sessionStorage.setItem(PENDING_CLOSE_KEY, JSON.stringify(beacon));
        localStorage.setItem(CLOSE_BEACON_KEY, JSON.stringify(beacon));

        const docPath = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/attendance_logs/${String(closeId)}`;
        const commitUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents:commit?key=${firebaseConfig.apiKey}`;
        void fetch(commitUrl, {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            writes: [
              {
                update: {
                  name: docPath,
                  fields: {
                    workspaceId: { stringValue: WORKSPACE_ID },
                    id: { integerValue: String(closeId) },
                    userName: { stringValue: userName },
                    role: { stringValue: role },
                    action: { stringValue: 'ออกงานอัตโนมัติ (ปิดเว็บ)' },
                    timestamp: { stringValue: timestamp },
                    isoTime: { stringValue: isoTime },
                    actorUid: { stringValue: actorUid },
                  },
                },
                currentDocument: { exists: false },
                updateTransforms: [
                  { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                ],
              },
            ],
          }),
        }).catch(() => {});

        if (openStoreIds.length > 0) {
          void fetch(commitUrl, {
            method: 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              writes: openStoreIds.map((storeId) => ({
                delete: `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/open_shop_sessions/${storeId}`,
              })),
            }),
          }).catch(() => {});
        }
      } catch {
        // ignore pagehide errors
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [appState.currentUser?.name, appState.activeRole]);

  // Persist local per-client UI session (carts, filters, active stores)
  useEffect(() => {
    try {
      const sessionPayload: ClientLocalSession = {
        activeShopStore: appState.activeShopStore,
        activeShopSubTab: appState.activeShopSubTab,
        shopCarts: appState.shopCarts,
        shopDiscounts: appState.shopDiscounts,
        shopSelectedMemberByStore: appState.shopSelectedMemberByStore,
        activeStockStore: appState.activeStockStore,
        stockQuantities: appState.stockQuantities,
        stockMenuCounts: appState.stockMenuCounts,
        stockHistoryFilter: appState.stockHistoryFilter,
        memberStatusFilter: appState.memberStatusFilter,
        pnlDatePreset: appState.pnlDatePreset,
      };
      localStorage.setItem(CLIENT_SESSION_KEY, JSON.stringify(sessionPayload));
    } catch {
      // ignore storage errors
    }
  }, [
    appState.activeShopStore,
    appState.activeShopSubTab,
    appState.shopCarts,
    appState.shopDiscounts,
    appState.shopSelectedMemberByStore,
    appState.activeStockStore,
    appState.stockQuantities,
    appState.stockMenuCounts,
    appState.stockHistoryFilter,
    appState.memberStatusFilter,
    appState.pnlDatePreset,
  ]);

  // Global button soft click sound + audio unlock across user gestures
  useEffect(() => {
    const clickHandler = (e: MouseEvent) => {
      unlockAudioContext();
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button')) {
        playSoftClickSound();
      }
    };
    const unlockHandler = () => {
      unlockAudioContext();
    };
    document.addEventListener('click', clickHandler);
    document.addEventListener('pointerdown', unlockHandler, { passive: true });
    document.addEventListener('keydown', unlockHandler, { passive: true });
    return () => {
      document.removeEventListener('click', clickHandler);
      document.removeEventListener('pointerdown', unlockHandler);
      document.removeEventListener('keydown', unlockHandler);
    };
  }, []);

  // Bootstrap initial workspace & preset staff if empty, and attach real-time Firestore listeners
  useEffect(() => {
    let cancelled = false;

    const ensureWorkspaceBootstrapped = async () => {
      if (bootstrappedRef.current) return;
      bootstrappedRef.current = true;
      try {
        const wsRef = doc(db, 'workspaces', WORKSPACE_ID);
        const wsSnap = await getDoc(wsRef);
        if (!wsSnap.exists() && !cancelled) {
          const batch = writeBatch(db);
          batch.set(wsRef, {
            workspaceId: WORKSPACE_ID,
            roles: ['บอดี้การ์ด', 'ร้านอาหาร', 'อู่ LS', 'นักร้อง', 'Admin'],
            lsInventoryBalances: {},
            rolePaymentRules: getDefaultRolePaymentRules(),
            questConfigs: getDefaultQuestConfigs(),
            goldTaelConfig: getDefaultGoldTaelConfig(),
            updatedAt: serverTimestamp(),
          });
          PRESET_STAFF_DIRECTORY.forEach((preset, idx) => {
            const staffRef = doc(db, 'staff_users', `staff_${idx}`);
            const docData: Record<string, unknown> = {
              workspaceId: WORKSPACE_ID,
              id: 1000 + idx,
              name: preset.name,
              role: preset.role,
              actorUid: 'staff:system',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (preset.pin) docData.pin = preset.pin;
            if (preset.accessType) docData.accessType = preset.accessType;
            if (preset.allowedStore) docData.allowedStore = preset.allowedStore;
            if (preset.accessLabel) docData.accessLabel = preset.accessLabel;
            batch.set(staffRef, docData);
          });
          await batch.commit();
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `workspaces/${WORKSPACE_ID}`);
      }
    };

    void ensureWorkspaceBootstrapped();

    const unsubscribers: (() => void)[] = [];

    // 1. Workspace config (roles & LS inventory)
    unsubscribers.push(
      onSnapshot(
        doc(db, 'workspaces', WORKSPACE_ID),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data() as {
            roles?: string[];
            lsInventoryBalances?: Record<string, number>;
            menuPriceOverrides?: Record<string, number>;
            weeklyShareRules?: AppState['weeklyShareRules'];
            rolePaymentRules?: RolePaymentRule[];
            questConfigs?: StoreQuestConfig[];
            goldTaelConfig?: Partial<GoldTaelConfig>;
          };
          const mergedRoles =
            Array.isArray(data.roles) && data.roles.length > 0
              ? Array.from(
                  new Set([
                    'บอดี้การ์ด',
                    'ร้านอาหาร',
                    'อู่ LS',
                    'นักร้อง',
                    'Admin',
                    ...data.roles,
                  ])
                )
              : ['บอดี้การ์ด', 'ร้านอาหาร', 'อู่ LS', 'นักร้อง', 'Admin'];
          const loadedShareRules =
            Array.isArray(data.weeklyShareRules) && data.weeklyShareRules.length > 0
              ? data.weeklyShareRules
              : getDefaultWeeklyShareRuleConfigs();
          const loadedRoleRules = mergeRolePaymentRules(
            mergedRoles,
            Array.isArray(data.rolePaymentRules) && data.rolePaymentRules.length > 0
              ? data.rolePaymentRules
              : getDefaultRolePaymentRules()
          );
          const loadedQuestConfigs = mergeQuestConfigs(
            Array.isArray(data.questConfigs) ? data.questConfigs : []
          );
          const loadedGoldTaelConfig = sanitizeGoldTaelConfig(data.goldTaelConfig);
          setAppState((prev) => ({
            ...prev,
            roles: mergedRoles,
            lsInventoryBalances: data.lsInventoryBalances || {},
            menuPriceOverrides: data.menuPriceOverrides || {},
            weeklyShareRules: loadedShareRules,
            rolePaymentRules: loadedRoleRules,
            questConfigs: loadedQuestConfigs,
            goldTaelConfig: loadedGoldTaelConfig,
          }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.GET, `workspaces/${WORKSPACE_ID}`)
      )
    );

    // 2. Staff Users
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'staff_users'), where('workspaceId', '==', WORKSPACE_ID)),
        (snap) => {
          const nextMap = new Map<string, string>();
          const presetLookup = new Map<string, Omit<StaffUser, 'id'>>();
          PRESET_STAFF_DIRECTORY.forEach((p) =>
            presetLookup.set(p.name.trim().toLowerCase(), p)
          );

          const list: StaffUser[] = snap.docs.map((d) => {
            const raw = d.data() as StaffUser;
            const cleanName = normalizeStaffDisplayName(raw.name);
            const nameKey = cleanName.toLowerCase();
            nextMap.set(String(raw.id), d.id);
            nextMap.set(`name:${nameKey}`, d.id);
            const preset = presetLookup.get(nameKey);
            return {
              ...raw,
              name: cleanName,
              role: raw.role || preset?.role || 'ร้านอาหาร',
              pin: raw.pin !== undefined ? String(raw.pin) : preset?.pin || '',
              accessType:
                raw.accessType !== undefined
                  ? String(raw.accessType)
                  : preset?.accessType || '',
              allowedStore:
                raw.allowedStore !== undefined
                  ? String(raw.allowedStore)
                  : preset?.allowedStore || '',
              allowedStores: normalizeAllowedStores(
                raw.allowedStores,
                raw.allowedStore !== undefined
                  ? String(raw.allowedStore)
                  : preset?.allowedStore
              ),
              accessLabel:
                raw.accessLabel !== undefined
                  ? String(raw.accessLabel)
                  : preset?.accessLabel || '',
            };
          });

          if (list.length > 0) {
            staffDocIdsRef.current = nextMap;
            const docById = new Map(snap.docs.map((d) => [d.id, d]));

            if (!presetClareSyncedRef.current && !snap.metadata.fromCache) {
              presetClareSyncedRef.current = true;
              const hasClare = list.some(
                (u) => String(u.name || '').trim().toLowerCase() === 'clare lucie'
              );
              if (!hasClare && !docById.has('staff_clare_lucie')) {
                void setDoc(doc(db, 'staff_users', 'staff_clare_lucie'), {
                  workspaceId: WORKSPACE_ID,
                  id: createUniqueIntId(),
                  name: 'Clare Lucie',
                  role: 'ร้านอาหาร',
                  actorUid: 'staff:system',
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }).catch((err) =>
                  handleFirestoreError(
                    err,
                    OperationType.CREATE,
                    'staff_users/staff_clare_lucie'
                  )
                );
              }
            }

            if (!presetKenzoFixedRef.current && !snap.metadata.fromCache) {
              presetKenzoFixedRef.current = true;
              const typoDocs = snap.docs.filter(
                (d) =>
                  String((d.data() as StaffUser).name || '')
                    .trim()
                    .toLowerCase() === 'kenzo wamg'
              );
              if (typoDocs.length > 0) {
                const existingKenzoDoc =
                  docById.get('staff_kenzo_wang') ||
                  snap.docs.find(
                    (d) =>
                      String((d.data() as StaffUser).name || '')
                        .trim()
                        .toLowerCase() === 'kenzo wang'
                  );
                const batch = writeBatch(db);
                typoDocs.forEach((d) => {
                  if (!existingKenzoDoc || d.id !== existingKenzoDoc.id) {
                    batch.delete(d.ref);
                  }
                });
                if (!existingKenzoDoc && !docById.has('staff_kenzo_wang')) {
                  batch.set(doc(db, 'staff_users', 'staff_kenzo_wang'), {
                    workspaceId: WORKSPACE_ID,
                    id: createUniqueIntId(),
                    name: 'Kenzo Wang',
                    role: 'Admin',
                    pin: '2323',
                    accessType: 'full_admin',
                    accessLabel: 'เทียบเท่าแอดมิน (ทุกระบบ)',
                    actorUid: 'staff:system',
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                }
                void batch
                  .commit()
                  .catch((err) =>
                    handleFirestoreError(err, OperationType.WRITE, 'staff_users')
                  );
              }
            }

            if (!presetRosterSyncedRef.current && !snap.metadata.fromCache) {
              presetRosterSyncedRef.current = true;
              const ops: BatchOp[] = [];
              const sequentialReplacements: {
                ref: (typeof snap.docs)[number]['ref'];
                data: Record<string, unknown>;
              }[] = [];
              const targetSyncedPresets = PRESET_STAFF_DIRECTORY.filter(
                (p) =>
                  p.accessType === 'full_admin' || p.accessType === 'pnl_store'
              );
              targetSyncedPresets.forEach((preset) => {
                const key = preset.name.trim().toLowerCase();
                const safeDocId = `staff_${preset.name
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '_')
                  .replace(/^_+|_+$/g, '')}`;
                const matchingDocs = snap.docs.filter((d) => {
                  const rawName = String((d.data() as StaffUser).name || '')
                    .trim()
                    .toLowerCase();
                  if (key === 'meanarin wang' && rawName === 'meannarin wang') {
                    return true;
                  }
                  return rawName === key;
                });
                const isAlreadySynced =
                  matchingDocs.length === 1 &&
                  (() => {
                    const raw = matchingDocs[0].data() as StaffUser;
                    if (
                      key === 'meanarin wang' &&
                      raw.name.trim().toLowerCase() === 'meannarin wang'
                    ) {
                      return false;
                    }
                    if (raw.accessType === undefined) return false;
                    if (preset.accessType === 'pnl_store' && raw.role === 'Admin') {
                      return false;
                    }
                    return true;
                  })();

                if (!isAlreadySynced) {
                  const docAtSafeId = docById.get(safeDocId);
                  const existingRaw = (docAtSafeId?.data() ||
                    matchingDocs[0]?.data()) as
                    | (StaffUser & {
                        actorUid?: string;
                        createdAt?: unknown;
                      })
                    | undefined;
                  const resolvedRole =
                    preset.accessType === 'full_admin'
                      ? 'Admin'
                      : existingRaw?.role &&
                          existingRaw.role.toLowerCase() !== 'admin'
                        ? existingRaw.role
                        : preset.role;
                  const newDocData: Record<string, unknown> = {
                    workspaceId: WORKSPACE_ID,
                    id: existingRaw?.id || createUniqueIntId(),
                    name: preset.name,
                    role: resolvedRole,
                    actorUid: 'staff:system',
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  };
                  if (preset.pin) newDocData.pin = preset.pin;
                  if (preset.accessType) newDocData.accessType = preset.accessType;
                  if (preset.allowedStore)
                    newDocData.allowedStore = preset.allowedStore;
                  if (preset.accessLabel)
                    newDocData.accessLabel = preset.accessLabel;

                  if (docAtSafeId) {
                    // Delete only duplicate docs whose ID !== safeDocId
                    matchingDocs.forEach((d) => {
                      if (d.id !== safeDocId) {
                        ops.push((batch) => batch.delete(d.ref));
                      }
                    });
                    const safeRaw = docAtSafeId.data() as StaffUser & {
                      actorUid?: string;
                      createdAt?: unknown;
                    };
                    const canInPlaceUpdate =
                      String(safeRaw.name || '').trim() === preset.name &&
                      typeof safeRaw.actorUid === 'string' &&
                      safeRaw.createdAt !== undefined &&
                      safeRaw.createdAt !== null;
                    if (canInPlaceUpdate) {
                      const updateFields: Record<string, unknown> = {
                        role: resolvedRole,
                        updatedAt: serverTimestamp(),
                      };
                      if (preset.pin && !safeRaw.pin) updateFields.pin = preset.pin;
                      if (preset.accessType)
                        updateFields.accessType = preset.accessType;
                      if (preset.allowedStore && !safeRaw.allowedStore)
                        updateFields.allowedStore = preset.allowedStore;
                      if (preset.accessLabel && !safeRaw.accessLabel)
                        updateFields.accessLabel = preset.accessLabel;
                      ops.push((batch) =>
                        batch.update(docAtSafeId.ref, updateFields)
                      );
                    } else {
                      sequentialReplacements.push({
                        ref: docAtSafeId.ref,
                        data: newDocData,
                      });
                    }
                  } else {
                    matchingDocs.forEach((d) => {
                      ops.push((batch) => batch.delete(d.ref));
                    });
                    ops.push((batch) =>
                      batch.set(doc(db, 'staff_users', safeDocId), newDocData)
                    );
                  }
                }
              });

              const runRosterSync = async () => {
                if (ops.length > 0) {
                  await commitBatchOps(ops);
                }
                for (const rep of sequentialReplacements) {
                  await deleteDoc(rep.ref);
                  await setDoc(rep.ref, rep.data);
                }
              };

              if (ops.length > 0 || sequentialReplacements.length > 0) {
                void runRosterSync().catch((err) =>
                  handleFirestoreError(err, OperationType.WRITE, 'staff_users')
                );
              }
            }

            list.sort((a, b) =>
              String(a.name || '').localeCompare(String(b.name || ''), 'en', {
                sensitivity: 'base',
              })
            );
            setAppState((prev) => ({ ...prev, users: list }));
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'staff_users')
      )
    );

    // 3. Attendance Logs
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'attendance_logs'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<number, string>();
          const logs: AttendanceLog[] = [];
          snap.docs.forEach((d) => {
            const raw = d.data() as AttendanceLog;
            const rawId = Number(raw.id);
            if (supersededRefreshCloseIdsRef.current.has(rawId)) {
              void deleteDoc(d.ref).catch(() => {});
              return;
            }
            idMap.set(rawId, d.id);
            logs.push({
              ...raw,
              userName: normalizeStaffDisplayName(raw.userName),
            });
          });
          logs.sort((a, b) => Number(b.id) - Number(a.id));
          const trimmedLogs = logs.slice(0, 1000);
          attendanceDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, attendanceLogs: trimmedLogs }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'attendance_logs')
      )
    );

    // 4. Salary Records
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'salary_records'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<number, string>();
          const records: SalaryRecord[] = snap.docs
            .map((d) => {
              const raw = d.data() as SalaryRecord;
              idMap.set(Number(raw.id), d.id);
              return {
                ...raw,
                employeeName: normalizeStaffDisplayName(raw.employeeName),
              };
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          salaryDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, salaryRecords: records }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'salary_records')
      )
    );

    // 5. Payout Cancel Logs
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'payout_cancel_logs'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const logs: PayoutCancelLog[] = snap.docs
            .map((d) => d.data() as PayoutCancelLog)
            .sort((a, b) => Number(b.id) - Number(a.id));
          setAppState((prev) => ({ ...prev, payoutCancelLogs: logs }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, 'payout_cancel_logs')
      )
    );

    // 6. Open Shop Sessions
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'open_shop_sessions'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const sessions: Record<string, OpenShopSession> = {};
          snap.docs.forEach((d) => {
            const raw = d.data() as OpenShopSession;
            if (raw.storeId) sessions[raw.storeId] = raw;
          });
          setAppState((prev) => ({ ...prev, openShopSessions: sessions }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, 'open_shop_sessions')
      )
    );

    // 7. Shop Orders + Store-Specific Kitchen Sound Alert
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'shop_orders'), where('workspaceId', '==', WORKSPACE_ID)),
        (snap) => {
          const idMap = new Map<number, string>();
          const orders: ShopOrder[] = snap.docs
            .map((d) => {
              const raw = d.data() as ShopOrder;
              idMap.set(Number(raw.id), d.id);
              return raw;
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          orderDocIdsRef.current = idMap;

          if (!ordersHydratedRef.current) {
            ordersHydratedRef.current = true;
            snap.docs.forEach((d) => knownOrderDocIdsRef.current.add(d.id));
          } else {
            snap.docChanges().forEach((change) => {
              if (
                change.type === 'added' &&
                !knownOrderDocIdsRef.current.has(change.doc.id)
              ) {
                knownOrderDocIdsRef.current.add(change.doc.id);
                const newOrd = change.doc.data() as ShopOrder;
                const screen = activeScreenRef.current;
                const isSameTabSubmission =
                  recentlySubmittedOrderIdsRef.current.has(change.doc.id);
                if (isSameTabSubmission) {
                  recentlySubmittedOrderIdsRef.current.delete(change.doc.id);
                }
                // Play sound ONLY for users who currently have THIS store open in POS or Kitchen
                if (
                  newOrd.status === 'kitchen' &&
                  screen.currentView === 'shop' &&
                  screen.activeShopStore === newOrd.storeId
                ) {
                  if (screen.activeShopSubTab === 'kitchen') {
                    playKitchenOrderChime();
                    if (!isSameTabSubmission) {
                      showToast(
                        `🔔 ออเดอร์ใหม่เข้าครัว (${newOrd.storeName}): ${newOrd.billNo} · ${newOrd.customerName}`,
                        'warning'
                      );
                    }
                  } else {
                    playPosOrderSentChime();
                    if (!isSameTabSubmission) {
                      showToast(
                        `🔔 มีออเดอร์ใหม่ (${newOrd.storeName}): ${newOrd.billNo} · ${newOrd.customerName}`,
                        'info'
                      );
                    }
                  }
                }
              }
            });
          }

          setAppState((prev) => ({ ...prev, shopOrders: orders }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'shop_orders')
      )
    );

    // 8. Stock Logs
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'stock_logs'), where('workspaceId', '==', WORKSPACE_ID)),
        (snap) => {
          const idMap = new Map<number, string>();
          const logs: StockLog[] = snap.docs
            .map((d) => {
              const raw = d.data() as StockLog;
              idMap.set(Number(raw.id), d.id);
              return raw;
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          stockDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, stockLogs: logs }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'stock_logs')
      )
    );

    // 9. Members
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'members'), where('workspaceId', '==', WORKSPACE_ID)),
        (snap) => {
          const idMap = new Map<number, string>();
          const membersList: Member[] = snap.docs
            .map((d) => {
              const raw = d.data() as Member;
              idMap.set(Number(raw.id), d.id);
              return raw;
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          memberDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, members: membersList }));

          if (!presetMembersSyncedRef.current && !snap.metadata.fromCache) {
            presetMembersSyncedRef.current = true;
            const hasPresetSeed = snap.docs.some((d) =>
              d.id.startsWith('preset_mem_')
            );
            if (!hasPresetSeed) {
              const existingNames = new Set(
                membersList.map((m) =>
                  String(m.name || '').trim().toLowerCase()
                )
              );
              const toSeed = PRESET_MEMBERS.filter(
                (p) => !existingNames.has(p.name.trim().toLowerCase())
              );
              if (toSeed.length > 0) {
                const ops: BatchOp[] = toSeed.map((p) => (batch) => {
                  batch.set(doc(db, 'members', p.docId), {
                    workspaceId: WORKSPACE_ID,
                    id: p.id,
                    code: p.code,
                    name: p.name,
                    phone: '',
                    tier: p.tier,
                    expiresAt: p.expiresAt,
                    actorUid: 'staff:system',
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                });
                void commitBatchOps(ops).catch((err) =>
                  handleFirestoreError(err, OperationType.WRITE, 'members')
                );
              }
            }
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'members')
      )
    );

    // 10. Custom Menus & Recipes
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'custom_menus'), where('workspaceId', '==', WORKSPACE_ID)),
        (snap) => {
          const idMap = new Map<string, string>();
          const menusList: MenuItem[] = snap.docs.map((d) => {
            const raw = d.data() as MenuItem;
            idMap.set(String(raw.id), d.id);
            return { ...raw, isCustom: true };
          });
          customMenuDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, customMenus: menusList }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'custom_menus')
      )
    );

    // 11. Custom Set Menus
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'custom_set_menus'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<string, string>();
          const setsList: TropicalSetMenu[] = snap.docs.map((d) => {
            const raw = d.data() as TropicalSetMenu;
            idMap.set(String(raw.id), d.id);
            return { ...raw, isCustom: true };
          });
          customSetDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, customSetMenus: setsList }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'custom_set_menus')
      )
    );

    // 12. Custom Stock Raw Materials
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'custom_stock_items'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<string, string>();
          const stockList: StockItem[] = snap.docs.map((d) => {
            const raw = d.data() as StockItem;
            idMap.set(String(raw.id), d.id);
            return { ...raw, isCustom: true };
          });
          customStockDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, customStockItems: stockList }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, 'custom_stock_items')
      )
    );

    // 13. Stock Delete Audit Logs
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'stock_delete_logs'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const deleteLogs: StockDeleteLog[] = snap.docs
            .map((d) => d.data() as StockDeleteLog)
            .sort((a, b) => Number(b.id) - Number(a.id));
          setAppState((prev) => ({ ...prev, stockDeleteLogs: deleteLogs }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, 'stock_delete_logs')
      )
    );

    // 14. Bag Expense Logs
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'bag_logs'), where('workspaceId', '==', WORKSPACE_ID)),
        (snap) => {
          const idMap = new Map<number, string>();
          const logs: BagLog[] = snap.docs
            .map((d) => {
              const raw = d.data() as BagLog;
              idMap.set(Number(raw.id), d.id);
              return raw;
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          bagLogDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, bagLogs: logs }));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'bag_logs')
      )
    );

    // 15. Weekly Profit Shares
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'weekly_profit_shares'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<number, string>();
          const shares: WeeklyProfitShare[] = snap.docs
            .map((d) => {
              const raw = d.data() as WeeklyProfitShare;
              idMap.set(Number(raw.id), d.id);
              return raw;
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          weeklyShareDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, weeklyProfitShares: shares }));
        },
        (error) =>
          handleFirestoreError(
            error,
            OperationType.LIST,
            'weekly_profit_shares'
          )
      )
    );

    // 16. Gold Tael Redemptions
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'gold_tael_redemptions'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<number, string>();
          const redemptions: GoldTaelRedemption[] = snap.docs
            .map((d) => {
              const raw = d.data() as GoldTaelRedemption & {
                createdAt?: { toDate?: () => Date };
              };
              idMap.set(Number(raw.id), d.id);
              const derivedIso =
                raw.redeemedAtIso ||
                (raw.createdAt && typeof raw.createdAt.toDate === 'function'
                  ? raw.createdAt.toDate().toISOString()
                  : '');
              return {
                ...raw,
                redeemedAtIso: derivedIso,
              };
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          goldTaelRedemptionDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, goldTaelRedemptions: redemptions }));
        },
        (error) =>
          handleFirestoreError(
            error,
            OperationType.LIST,
            'gold_tael_redemptions'
          )
      )
    );

    // 17. Admin Notifications (Member PIN reset, Stock delete, POS delete)
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'admin_notifications'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<number, string>();
          const notifications: AdminNotification[] = snap.docs
            .map((d) => {
              const raw = d.data() as AdminNotification;
              idMap.set(Number(raw.id), d.id);
              return raw;
            })
            .sort((a, b) => Number(b.id) - Number(a.id))
            .slice(0, 150);
          adminNotificationDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, adminNotifications: notifications }));
        },
        (error) =>
          handleFirestoreError(
            error,
            OperationType.LIST,
            'admin_notifications'
          )
      )
    );

    // 18. Gold Tael Monthly Reset Logs
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'gold_tael_reset_logs'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const logs: GoldTaelResetLog[] = snap.docs
            .map((d) => d.data() as GoldTaelResetLog)
            .sort((a, b) => Number(b.id) - Number(a.id));
          setAppState((prev) => ({ ...prev, goldTaelResetLogs: logs }));
        },
        (error) =>
          handleFirestoreError(
            error,
            OperationType.LIST,
            'gold_tael_reset_logs'
          )
      )
    );

    // 19. Gold Tael Quest Claims (Daily 00:00 reset & Cycle quests)
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'gold_tael_quest_claims'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<number, string>();
          const claims: GoldTaelQuestClaim[] = snap.docs
            .map((d) => {
              const raw = d.data() as GoldTaelQuestClaim & {
                createdAt?: { toDate?: () => Date };
              };
              idMap.set(Number(raw.id), d.id);
              const derivedIso =
                raw.claimedAtIso ||
                (raw.createdAt && typeof raw.createdAt.toDate === 'function'
                  ? raw.createdAt.toDate().toISOString()
                  : '');
              return {
                ...raw,
                claimedAtIso: derivedIso,
              };
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          goldTaelQuestClaimDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, goldTaelQuestClaims: claims }));
        },
        (error) =>
          handleFirestoreError(
            error,
            OperationType.LIST,
            'gold_tael_quest_claims'
          )
      )
    );

    // 20. Gold Tael Quest Photo Submissions & Admin Approval Queue
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'gold_tael_quest_submissions'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<number, string>();
          const subs: GoldTaelQuestSubmission[] = snap.docs
            .map((d) => {
              const raw = d.data() as GoldTaelQuestSubmission & {
                createdAt?: { toDate?: () => Date };
              };
              idMap.set(Number(raw.id), d.id);
              const derivedIso =
                raw.submittedAtIso ||
                (raw.createdAt && typeof raw.createdAt.toDate === 'function'
                  ? raw.createdAt.toDate().toISOString()
                  : '');
              return {
                ...raw,
                submittedAtIso: derivedIso,
              };
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          goldTaelQuestSubmissionDocIdsRef.current = idMap;
          setAppState((prev) => ({ ...prev, goldTaelQuestSubmissions: subs }));
        },
        (error) =>
          handleFirestoreError(
            error,
            OperationType.LIST,
            'gold_tael_quest_submissions'
          )
      )
    );

    // 21. Weekly POS Sale Submissions
    unsubscribers.push(
      onSnapshot(
        query(
          collection(db, 'weekly_pos_sales'),
          where('workspaceId', '==', WORKSPACE_ID)
        ),
        (snap) => {
          const idMap = new Map<number, string>();
          const submissions: WeeklyPosSaleSubmission[] = snap.docs
            .map((d) => {
              const raw = d.data() as WeeklyPosSaleSubmission;
              idMap.set(Number(raw.id), d.id);
              return raw;
            })
            .sort((a, b) => Number(b.id) - Number(a.id));
          weeklyPosSaleDocIdsRef.current = idMap;
          setAppState((prev) => ({
            ...prev,
            weeklyPosSaleSubmissions: submissions,
          }));
        },
        (error) =>
          handleFirestoreError(error, OperationType.LIST, 'weekly_pos_sales')
      )
    );

    return () => {
      cancelled = true;
      ordersHydratedRef.current = false;
      knownOrderDocIdsRef.current.clear();
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [showToast]);

  // Auth & Permissions helpers
  const currentUserRecord = appState.currentUser?.name
    ? appState.users.find(
        (u) =>
          String(u.name || '').trim().toLowerCase() ===
          String(appState.currentUser?.name || '').trim().toLowerCase()
      ) || null
    : null;

  const isFullAdmin = Boolean(
    appState.currentUser?.name &&
      currentUserRecord?.accessType !== 'pnl_store' &&
      (currentUserRecord?.accessType === 'full_admin' ||
        ['admin', 'แอดมิน'].includes(
          String(appState.activeRole || '').trim().toLowerCase()
        ) ||
        ['admin', 'แอดมิน'].includes(
          String(currentUserRecord?.role || '').trim().toLowerCase()
        ))
  );

  const userPnlStores =
    currentUserRecord?.accessType === 'pnl_store'
      ? normalizeAllowedStores(
          currentUserRecord.allowedStores,
          currentUserRecord.allowedStore
        )
      : [];

  const allowedPnlStores: string[] | 'all' | null = isFullAdmin
    ? 'all'
    : userPnlStores.length > 0
      ? userPnlStores
      : null;

  const canAccessPnL =
    allowedPnlStores === 'all' ||
    (Array.isArray(allowedPnlStores) && allowedPnlStores.length > 0);
  const canAccessQuest = canAccessPnL;

  useEffect(() => {
    if (
      currentUserRecord?.accessType === 'pnl_store' &&
      ['admin', 'แอดมิน'].includes(
        String(appState.activeRole || '').trim().toLowerCase()
      )
    ) {
      setAppState((prev) => ({
        ...prev,
        activeRole: currentUserRecord.role || 'ร้านอาหาร',
      }));
    }
  }, [currentUserRecord?.accessType, currentUserRecord?.role, appState.activeRole]);

  useEffect(() => {
    if (currentView === 'home' || currentView === 'member_portal') return;
    if (!appState.currentUser?.name) {
      setCurrentView('home');
      return;
    }
    if ((currentView === 'wangdynasty' || currentView === 'admin') && !isFullAdmin) {
      setCurrentView('home');
      return;
    }
    if (currentView === 'pnl' && !canAccessPnL) {
      setCurrentView('home');
      return;
    }
    if (currentView === 'quest' && !canAccessQuest) {
      setCurrentView('home');
    }
  }, [
    currentView,
    appState.currentUser?.name,
    isFullAdmin,
    canAccessPnL,
    canAccessQuest,
  ]);

  const calculateSalariesFromAttendance = useCallback(
    async (
      rangeStartDate: string,
      rangeEndDate: string,
      selectedEmployeeName: string
    ): Promise<PayrollCalculationSummary | null> => {
      if (!isFullAdmin || calcRunningRef.current) return null;
      calcRunningRef.current = true;
      try {
        const effectiveStartDate = rangeStartDate
          ? getSunSatWeekBounds(rangeStartDate).startKey
          : '';
        const effectiveEndDate = rangeEndDate
          ? getSunSatWeekBounds(rangeEndDate).endKey
          : '';

        let buckets = buildWeeklySalaryBuckets(
          appState.attendanceLogs,
          appState.users,
          effectiveStartDate,
          effectiveEndDate,
          Date.now(),
          appState.rolePaymentRules
        );

        if (selectedEmployeeName && selectedEmployeeName !== 'all') {
          const targetKey = normalizeStaffDisplayName(
            selectedEmployeeName
          ).toLowerCase();
          buckets = buckets.filter(
            (b) =>
              normalizeStaffDisplayName(b.employeeName).toLowerCase() ===
              targetKey
          );
        }

        if (buckets.length === 0) {
          showToast(
            'ไม่พบชั่วโมงทำงานของพนักงานในตำแหน่งที่เปิดคำนวณเงินเดือนในช่วงสัปดาห์ที่เลือก',
            'info'
          );
          return null;
        }

        const ops: BatchOp[] = [];
        let createdCount = 0;
        let updatedCount = 0;

        buckets.forEach((bucket) => {
          const matching = appState.salaryRecords.filter((rec) =>
            matchSalaryRecordToWeeklyBucket(rec, bucket)
          );
          const unpaidRec = matching.find((r) => !r.isPaid);
          const hasPaidOnly = matching.length > 0 && !unpaidRec;

          if (unpaidRec) {
            const curHours = Number(unpaidRec.hours || 0);
            const curBase = Number(
              unpaidRec.baseSalary ?? unpaidRec.amount ?? 0
            );
            if (
              Math.abs(curHours - bucket.hours) >= 0.01 ||
              curBase !== bucket.baseSalary ||
              (unpaidRec.role || '') !== bucket.primaryRole
            ) {
              const docId =
                salaryDocIdsRef.current.get(unpaidRec.id) ||
                String(unpaidRec.id);
              const inc = Number(unpaidRec.incentive || 0);
              ops.push((batch) => {
                batch.update(doc(db, 'salary_records', docId), {
                  role: bucket.primaryRole,
                  hours: bucket.hours,
                  baseSalary: bucket.baseSalary,
                  amount: bucket.baseSalary + inc,
                  updatedAt: serverTimestamp(),
                });
              });
              updatedCount++;
            }
          } else if (!hasPaidOnly) {
            const newId = createUniqueIntId();
            const docId = String(newId);
            ops.push((batch) => {
              batch.set(doc(db, 'salary_records', docId), {
                workspaceId: WORKSPACE_ID,
                id: newId,
                employeeName: bucket.employeeName,
                role: bucket.primaryRole,
                hours: bucket.hours,
                baseSalary: bucket.baseSalary,
                incentive: 0,
                amount: bucket.baseSalary,
                isPaid: false,
                paidAt: '',
                date: bucket.thaiDateRange,
                sentToSummary: false,
                actorUid: getStaffActorId(appState.currentUser?.name),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
            createdCount++;
          }
        });

        const rangeLabel =
          effectiveStartDate && effectiveEndDate
            ? `${effectiveStartDate} ถึง ${effectiveEndDate}`
            : getSunSatWeekBounds(new Date()).thaiRangeLabel;

        const summary = buildPayrollCalculationSummaryFromBuckets(
          buckets,
          rangeLabel,
          appState.rolePaymentRules,
          createdCount,
          updatedCount
        );

        if (createdCount > 0 || updatedCount > 0) {
          await commitBatchOps(ops);
          showToast(
            `คำนวณตามเงื่อนไขสำเร็จ: เพิ่ม ${createdCount} · อัปเดต ${updatedCount} รายการ · เฉลี่ย ${summary.avgBaseSalaryPerPerson.toLocaleString('th-TH')} ฿/คน`,
            'success'
          );
        } else {
          showToast(
            `ยอดเงินเดือนตรงตามเงื่อนไขแล้ว · ค่าเฉลี่ย ${summary.avgBaseSalaryPerPerson.toLocaleString('th-TH')} ฿/คน (${summary.avgHourlyRate.toLocaleString('th-TH')} ฿/ชม.)`,
            'info'
          );
        }

        return summary;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'salary_records');
        return null;
      } finally {
        calcRunningRef.current = false;
      }
    },
    [
      isFullAdmin,
      appState.attendanceLogs,
      appState.users,
      appState.salaryRecords,
      appState.rolePaymentRules,
      appState.currentUser?.name,
      showToast,
    ]
  );

  const availableRoles = Array.from(
    new Set(['บอดี้การ์ด', 'ร้านอาหาร', 'อู่ LS', 'นักร้อง', 'Admin', ...appState.roles])
  ).filter(
    (r) => isFullAdmin || (r.toLowerCase() !== 'admin' && r !== 'แอดมิน')
  );

  const isFullAdminAccount = (
    userName: string,
    existingUser: StaffUser | null
  ): boolean => {
    if (existingUser?.accessType === 'pnl_store') return false;
    if (existingUser?.accessType === 'full_admin') return true;
    const roleLower = String(existingUser?.role || '').trim().toLowerCase();
    if (roleLower === 'admin' || roleLower === 'แอดมิน') return true;
    return String(userName || '').trim().toLowerCase() === 'admin';
  };

  const handleNavigate = (viewName: AppViewName) => {
    if (viewName === 'member_portal') {
      setCurrentView('member_portal');
      return;
    }
    const isLoggedIn = Boolean(appState.currentUser?.name);
    if (viewName !== 'home' && !isLoggedIn) {
      showToast('กรุณาเข้าสู่ระบบ (Login) ก่อนใช้งานเมนูต่างๆ', 'error');
      setLoginModalOpen(true);
      return;
    }
    if ((viewName === 'wangdynasty' || viewName === 'admin') && !isFullAdmin) {
      showToast('เมนูนี้เข้าดูได้เฉพาะตำแหน่ง Admin เท่านั้น', 'error');
      setCurrentView('home');
      return;
    }
    if (viewName === 'pnl' && !canAccessPnL) {
      showToast('คุณไม่มีสิทธิ์เข้าดูหน้างบกำไรขาดทุน', 'error');
      setCurrentView('home');
      return;
    }
    if (viewName === 'quest' && !canAccessQuest) {
      showToast('คุณไม่มีสิทธิ์เข้าดูหน้า Quest (เฉพาะ Admin และผู้ดูแลร้าน)', 'error');
      setCurrentView('home');
      return;
    }
    setCurrentView(viewName);
  };

  // ==================== ADMIN NOTIFICATIONS & MEMBER PIN HELPERS ====================
  const createAdminNotification = async (payload: {
    type: AdminNotification['type'];
    title: string;
    message: string;
    memberId?: number;
    memberName?: string;
    memberCode?: string;
    targetId?: number;
    storeId?: string;
    storeName?: string;
    billNo?: string;
    requestedBy: string;
  }): Promise<boolean> => {
    const id = createUniqueIntId();
    const docId = String(id);
    const requestedAt = new Date().toLocaleString('th-TH', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
    const docData: Record<string, unknown> = {
      workspaceId: WORKSPACE_ID,
      id,
      type: payload.type,
      title: String(payload.title || '').trim().slice(0, 160),
      message: String(payload.message || '').trim().slice(0, 400),
      requestedBy: String(payload.requestedBy || 'ระบบ').trim().slice(0, 120) || 'ระบบ',
      requestedAt: requestedAt.slice(0, 80),
      isResolved: false,
      actorUid: getStaffActorId(payload.requestedBy),
      createdAt: serverTimestamp(),
    };
    if (payload.memberId !== undefined) docData.memberId = Number(payload.memberId);
    if (payload.memberName) docData.memberName = String(payload.memberName).slice(0, 120);
    if (payload.memberCode) docData.memberCode = String(payload.memberCode).slice(0, 40);
    if (payload.targetId !== undefined) docData.targetId = Number(payload.targetId);
    if (payload.storeId) docData.storeId = String(payload.storeId).slice(0, 64);
    if (payload.storeName) docData.storeName = String(payload.storeName).slice(0, 120);
    if (payload.billNo) docData.billNo = String(payload.billNo).slice(0, 40);

    try {
      await setDoc(doc(db, 'admin_notifications', docId), docData);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `admin_notifications/${docId}`);
      return false;
    }
  };

  const resolveAdminNotificationsByFilter = async (
    predicate: (n: AdminNotification) => boolean
  ) => {
    const matching = appState.adminNotifications.filter(
      (n) => !n.isResolved && predicate(n)
    );
    if (matching.length === 0) return;
    const resolverName = appState.currentUser?.name || 'Admin';
    const resolvedAt = new Date().toLocaleString('th-TH', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
    const ops: BatchOp[] = matching.map((n) => (batch) => {
      const docId = adminNotificationDocIdsRef.current.get(n.id) || String(n.id);
      batch.update(doc(db, 'admin_notifications', docId), {
        isResolved: true,
        resolvedBy: String(resolverName).slice(0, 120),
        resolvedAt: resolvedAt.slice(0, 80),
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await commitBatchOps(ops);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'admin_notifications');
    }
  };

  const handleUpdateMemberPin = async (
    memberId: number,
    nextPin: string,
    notifId?: number,
    allowCustomerFirstSetup = false
  ): Promise<boolean> => {
    const member = appState.members.find((m) => Number(m.id) === Number(memberId));
    if (!member) return false;
    const cleanPin = String(nextPin || '').trim();
    if (cleanPin !== '' && !isValidFourDigitPin(cleanPin)) {
      showToast('รหัส PIN ต้องเป็นตัวเลข 4 หลักเท่านั้น', 'error');
      return false;
    }
    if (!allowCustomerFirstSetup && !isFullAdmin) {
      showToast('เฉพาะตำแหน่ง Admin เท่านั้นที่แก้ไข PIN ลูกค้าได้', 'error');
      return false;
    }
    if (allowCustomerFirstSetup && isValidFourDigitPin(member.pin)) {
      showToast('บัญชีนี้ตั้งรหัส PIN ไปแล้ว หากลืมรหัสกรุณากดปุ่มแจ้ง Admin', 'error');
      return false;
    }

    const docId = memberDocIdsRef.current.get(memberId) || String(memberId);
    try {
      await updateDoc(doc(db, 'members', docId), {
        pin: cleanPin,
        updatedAt: serverTimestamp(),
      });
      if (isFullAdmin) {
        await resolveAdminNotificationsByFilter(
          (n) =>
            n.type === 'member_pin_reset' &&
            ((notifId !== undefined && Number(n.id) === Number(notifId)) ||
              Number(n.memberId) === Number(memberId))
        );
      }
      showToast(
        cleanPin
          ? `บันทึกรหัส PIN 4 หลักของ ${member.name} เรียบร้อยแล้ว`
          : `ล้างรหัส PIN ของ ${member.name} แล้ว ลูกค้าสามารถตั้งรหัสใหม่ได้ทันที`,
        'success'
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `members/${docId}`);
      return false;
    }
  };

  const handleRedeemGoldTaelRewardAction = async (params: {
    member: Member;
    reward: GoldTaelRewardItem;
    note?: string;
    redeemedBy: string;
    enforceAdminOnly: boolean;
  }): Promise<boolean> => {
    if (params.enforceAdminOnly && !isFullAdmin) {
      showToast('เฉพาะ Admin เท่านั้นที่ทำรายการแลกรางวัลได้', 'error');
      return false;
    }
    const id = createUniqueIntId();
    const docId = String(id);
    const now = new Date();
    const nowIso = now.toISOString();
    const redeemedAtStr = now.toLocaleString('th-TH', {
      dateStyle: 'short',
      timeStyle: 'short',
    });

    try {
      const result = await runTransaction(db, async (tx) => {
        const wsRef = doc(db, 'workspaces', WORKSPACE_ID);
        const wsSnap = await tx.get(wsRef);
        const freshConfig = sanitizeGoldTaelConfig(
          wsSnap.exists() ? wsSnap.data().goldTaelConfig : appState.goldTaelConfig
        );
        const freshReward = freshConfig.rewards.find(
          (r) => r.id === params.reward.id
        );
        if (!freshReward || !freshReward.enabled) {
          throw new Error('ไม่พบของรางวัลนี้ หรือของรางวัลถูกปิดการใช้งานแล้ว');
        }
        const hasFiniteStock =
          typeof freshReward.stockQty === 'number' &&
          Number.isFinite(freshReward.stockQty);
        if (hasFiniteStock && Number(freshReward.stockQty) <= 0) {
          throw new Error('ของรางวัลนี้ถูกแลกหมดแล้ว');
        }

        const rows = buildMemberPosAccumulations({
          members: [params.member],
          shopOrders: appState.shopOrders,
          redemptions: appState.goldTaelRedemptions,
          questClaims: appState.goldTaelQuestClaims,
          goldTaelConfig: freshConfig,
          startDate: '',
          endDate: '',
          storeId: 'all',
        });
        const liveRemaining = rows[0]?.remainingTaels ?? 0;
        const taelsNeeded = Math.max(
          1,
          Math.round(Number(freshReward.taelsRequired || 1))
        );
        if (liveRemaining < taelsNeeded) {
          throw new Error(
            `ตำลึงทองไม่พอแลก (มี ${liveRemaining} ตำลึง ต้องใช้ ${taelsNeeded} ตำลึง)`
          );
        }

        tx.set(doc(db, 'gold_tael_redemptions', docId), {
          workspaceId: WORKSPACE_ID,
          id,
          memberId: Number(params.member.id),
          memberName: String(params.member.name || '').slice(0, 120),
          memberCode: String(params.member.code || '').slice(0, 40),
          rewardId: String(freshReward.id || '').slice(0, 64),
          rewardName: String(freshReward.name || '').slice(0, 120),
          taelsSpent: taelsNeeded,
          redeemedBy: String(
            params.redeemedBy || params.member.name || 'Member'
          ).slice(0, 120),
          redeemedAt: redeemedAtStr.slice(0, 80),
          redeemedAtIso: nowIso,
          note: String(params.note || '').slice(0, 200),
          isFulfilled: false,
          actorUid: getStaffActorId(
            params.redeemedBy || params.member.name || 'Member'
          ),
          createdAt: serverTimestamp(),
        });

        if (hasFiniteStock) {
          const nextRewards = freshConfig.rewards.map((r) =>
            r.id === freshReward.id
              ? {
                  ...r,
                  stockQty: Math.max(0, Number(r.stockQty || 0) - 1),
                  updatedAtIso: nowIso,
                }
              : r
          );
          const nextConfig = sanitizeGoldTaelConfig({
            ...freshConfig,
            rewards: nextRewards,
            updatedAtIso: nowIso,
          });
          tx.update(wsRef, {
            goldTaelConfig: nextConfig,
            updatedAt: serverTimestamp(),
          });
        }

        return {
          rewardName: freshReward.name,
          taelsNeeded,
        };
      });

      showToast(
        `แลกรางวัล "${result.rewardName}" ให้ ${params.member.name} (-${result.taelsNeeded} ตำลึง) เรียบร้อยแล้ว`,
        'success'
      );
      return true;
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes('หมดแล้ว') ||
          error.message.includes('ไม่พอ') ||
          error.message.includes('ไม่พบของรางวัล'))
      ) {
        showToast(error.message, 'error');
      } else {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          `gold_tael_redemptions/${docId}`
        );
      }
      return false;
    }
  };

  const handleClaimGoldTaelQuestAction = async (params: {
    member: Member;
    quest: GoldTaelQuestItem;
    note?: string;
    claimedBy: string;
    enforceAdminOnly: boolean;
  }): Promise<boolean> => {
    if (params.enforceAdminOnly && !isFullAdmin) {
      showToast('เฉพาะ Admin เท่านั้นที่ทำรายการรับรางวัลเควสให้ลูกค้าได้', 'error');
      return false;
    }
    const id = createUniqueIntId();
    const now = new Date();
    const nowIso = now.toISOString();
    const todayDateKey = toLocalDateStr(now);
    const claimedAtStr = now.toLocaleString('th-TH', {
      dateStyle: 'short',
      timeStyle: 'short',
    });

    try {
      const result = await runTransaction(db, async (tx) => {
        const wsRef = doc(db, 'workspaces', WORKSPACE_ID);
        const wsSnap = await tx.get(wsRef);
        const freshConfig = sanitizeGoldTaelConfig(
          wsSnap.exists() ? wsSnap.data().goldTaelConfig : appState.goldTaelConfig
        );
        const freshQuest = (freshConfig.quests || []).find(
          (q) => q.id === params.quest.id
        );
        if (!freshQuest || !freshQuest.enabled) {
          throw new Error('ไม่พบเควสนี้ หรือเควสถูกปิดการใช้งานแล้ว');
        }

        const rows = buildMemberPosAccumulations({
          members: [params.member],
          shopOrders: appState.shopOrders,
          redemptions: appState.goldTaelRedemptions,
          questClaims: appState.goldTaelQuestClaims,
          goldTaelConfig: freshConfig,
          startDate: '',
          endDate: '',
          storeId: 'all',
          nowDateKey: todayDateKey,
        });
        const memberRow = rows[0];
        if (!memberRow) {
          throw new Error('ไม่พบข้อมูลสมาชิก Member');
        }
        const progress = evaluateMemberQuestProgress({
          quest: freshQuest,
          memberRow,
          goldTaelConfig: freshConfig,
          questClaims: appState.goldTaelQuestClaims,
          questSubmissions: appState.goldTaelQuestSubmissions,
          nowDateKey: todayDateKey,
        });
        if (!progress.isSpendMet) {
          throw new Error('ยอดสะสมยังไม่ถึงเป้าของเควสนี้');
        }
        if (progress.allowPhotoUpload && !progress.hasValidPhoto) {
          throw new Error('กรุณาอัปโหลดรูปหลักฐานของเควสนี้ก่อนกดรับของรางวัล');
        }
        if (progress.requireAdminApproval && !progress.isSubmissionApproved) {
          if (progress.isSubmissionPending) {
            throw new Error('รายการนี้อยู่ระหว่างรอแอดมินตรวจสอบและยืนยันก่อนรับของรางวัล');
          }
          if (progress.isSubmissionRejected) {
            throw new Error('หลักฐานเควสไม่ผ่านการตรวจสอบ กรุณาอัปโหลดรูปส่งตรวจใหม่');
          }
          throw new Error('เควสนี้ต้องส่งตรวจและรอแอดมินยืนยันก่อนกดรับของรางวัล');
        }
        if (progress.isClaimed) {
          throw new Error('รับของรางวัลเควสนี้ในรอบนี้ไปแล้ว');
        }

        const cleanQuestId = String(freshQuest.id)
          .replace(/[^a-zA-Z0-9_\-]/g, '_')
          .slice(0, 48);
        const cleanPeriodKey = String(progress.periodKey)
          .replace(/[^a-zA-Z0-9_\-]/g, '_')
          .slice(0, 48);
        const claimDocId = `qc_${Number(params.member.id)}_${cleanQuestId}_${cleanPeriodKey}`.slice(
          0,
          128
        );
        const claimRef = doc(db, 'gold_tael_quest_claims', claimDocId);
        const existingSnap = await tx.get(claimRef);
        if (existingSnap.exists()) {
          throw new Error('รับของรางวัลเควสนี้ในรอบนี้ไปแล้ว');
        }

        const rewardTaels = Math.max(0, Math.round(Number(freshQuest.rewardTaels || 0)));
        const actorName = String(
          params.claimedBy || params.member.name || 'Member'
        ).slice(0, 120);

        tx.set(claimRef, {
          workspaceId: WORKSPACE_ID,
          id,
          questId: String(freshQuest.id).slice(0, 64),
          questTitle: String(freshQuest.title).slice(0, 120),
          questType: freshQuest.questType === 'daily' ? 'daily' : 'cycle',
          targetSpendBaht: Math.max(0, Math.round(Number(freshQuest.targetSpendBaht || 0))),
          rewardName: String(freshQuest.rewardName).slice(0, 120),
          rewardTaels,
          rewardImageUrl: String(freshQuest.rewardImageUrl || '').slice(0, 500),
          claimPeriodKey: String(progress.periodKey).slice(0, 64),
          memberId: Number(params.member.id),
          memberName: String(params.member.name || '').slice(0, 120),
          memberCode: String(params.member.code || '').slice(0, 40),
          claimedBy: actorName,
          claimedAt: claimedAtStr.slice(0, 80),
          claimedAtIso: nowIso,
          note: String(params.note || '').slice(0, 200),
          isFulfilled: false,
          actorUid: getStaffActorId(actorName),
          createdAt: serverTimestamp(),
        });

        return {
          questTitle: freshQuest.title,
          rewardName: freshQuest.rewardName,
          rewardTaels,
        };
      });

      showToast(
        result.rewardTaels > 0
          ? `รับของรางวัลเควส "${result.questTitle}" (${result.rewardName} +${result.rewardTaels} ตำลึง) เรียบร้อยแล้ว`
          : `รับของรางวัลเควส "${result.questTitle}" (${result.rewardName}) เรียบร้อยแล้ว`,
        'success'
      );
      return true;
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes('ยังไม่ถึงเป้า') ||
          error.message.includes('รับของรางวัลเควสนี้') ||
          error.message.includes('ไม่พบเควสนี้') ||
          error.message.includes('ไม่พบข้อมูลสมาชิก') ||
          error.message.includes('อัปโหลดรูป') ||
          error.message.includes('รอแอดมิน') ||
          error.message.includes('ส่งตรวจ'))
      ) {
        showToast(error.message, 'error');
      } else {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          'gold_tael_quest_claims'
        );
      }
      return false;
    }
  };

  const handleSubmitGoldTaelQuestProof = async (params: {
    member: Member;
    quest: GoldTaelQuestItem;
    photoDataUrl?: string;
    note?: string;
  }): Promise<boolean> => {
    const freshConfig = sanitizeGoldTaelConfig(appState.goldTaelConfig);
    const freshQuest = (freshConfig.quests || []).find(
      (q) => q.id === params.quest.id && q.enabled
    );
    if (!freshQuest) {
      showToast('ไม่พบเควสนี้หรือเควสถูกปิดใช้งานแล้ว', 'error');
      return false;
    }
    const cleanPhoto = String(params.photoDataUrl || '');
    if (freshQuest.allowPhotoUpload && !cleanPhoto) {
      showToast('กรุณาเลือกรูปภาพหลักฐานก่อนกดส่ง', 'error');
      return false;
    }
    if (cleanPhoto.length > 350000) {
      showToast('ไฟล์รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกรูปอื่น', 'error');
      return false;
    }

    const now = new Date();
    const todayDateKey = toLocalDateStr(now);
    const periodKey = getQuestPeriodKey(freshQuest.questType, freshConfig, todayDateKey);
    const cleanQuestId = String(freshQuest.id)
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 48);
    const cleanPeriodKey = String(periodKey)
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 48);
    const subDocId = `qs_${Number(params.member.id)}_${cleanQuestId}_${cleanPeriodKey}`.slice(
      0,
      128
    );
    const subRef = doc(db, 'gold_tael_quest_submissions', subDocId);
    const nowIso = now.toISOString();
    const submittedAtStr = now
      .toLocaleString('th-TH', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
      .slice(0, 80);

    try {
      const existingSnap = await getDoc(subRef);
      let submissionIntId = createUniqueIntId();
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as GoldTaelQuestSubmission;
        submissionIntId = Number(existingData.id || submissionIntId);
        await updateDoc(subRef, {
          photoDataUrl: cleanPhoto,
          note: String(params.note || '').slice(0, 200),
          status: 'pending',
          submittedAt: submittedAtStr,
          submittedAtIso: nowIso,
          reviewedBy: '',
          reviewedAt: '',
          reviewedAtIso: '',
          reviewNote: '',
          updatedAt: serverTimestamp(),
        });
      } else {
        const actorName = String(params.member.name || 'Member').slice(0, 120);
        await setDoc(subRef, {
          workspaceId: WORKSPACE_ID,
          id: submissionIntId,
          questId: String(freshQuest.id).slice(0, 64),
          questTitle: String(freshQuest.title).slice(0, 120),
          questType: freshQuest.questType === 'daily' ? 'daily' : 'cycle',
          periodKey: String(periodKey).slice(0, 64),
          memberId: Number(params.member.id),
          memberName: String(params.member.name || '').slice(0, 120),
          memberCode: String(params.member.code || '').slice(0, 40),
          photoDataUrl: cleanPhoto,
          note: String(params.note || '').slice(0, 200),
          status: 'pending',
          submittedAt: submittedAtStr,
          submittedAtIso: nowIso,
          reviewedBy: '',
          reviewedAt: '',
          reviewedAtIso: '',
          reviewNote: '',
          actorUid: getStaffActorId(actorName),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (freshQuest.requireAdminApproval) {
        const hasOpenNotif = appState.adminNotifications.some(
          (n) =>
            !n.isResolved &&
            n.type === 'quest_submission_review' &&
            Number(n.targetId) === Number(submissionIntId)
        );
        if (!hasOpenNotif) {
          await createAdminNotification({
            type: 'quest_submission_review',
            title: 'ลูกค้าส่งหลักฐานเควสขอให้ Admin ยืนยัน',
            message: `${params.member.name} (${params.member.code}) ส่งหลักฐานเควส "${freshQuest.title}" (${freshQuest.questType === 'daily' ? 'รายวัน' : 'ประจำรอบ'}) รอตรวจสอบ`,
            memberId: params.member.id,
            memberName: params.member.name,
            memberCode: params.member.code,
            targetId: submissionIntId,
            requestedBy: params.member.name,
          });
        }
        showToast(
          'ส่งหลักฐานเควสให้ Admin ตรวจสอบแล้ว เมื่อยืนยันแล้วจะกดรับของรางวัลได้',
          'success'
        );
      } else {
        showToast('อัปโหลดรูปหลักฐานเควสเรียบร้อยแล้ว สามารถกดรับของรางวัลได้เลย', 'success');
      }
      return true;
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `gold_tael_quest_submissions/${subDocId}`
      );
      return false;
    }
  };

  const handleReviewGoldTaelQuestSubmission = async (params: {
    submissionId: number;
    decision: 'approved' | 'rejected';
    reviewNote?: string;
  }): Promise<boolean> => {
    if (!isFullAdmin) {
      showToast('เฉพาะ Admin เท่านั้นที่ตรวจสอบและยืนยันเควสลูกค้าได้', 'error');
      return false;
    }
    const target = appState.goldTaelQuestSubmissions.find(
      (s) => Number(s.id) === Number(params.submissionId)
    );
    const docId =
      goldTaelQuestSubmissionDocIdsRef.current.get(params.submissionId) ||
      String(params.submissionId);
    const adminName = String(appState.currentUser?.name || 'Admin').slice(0, 120);
    const now = new Date();
    const reviewedAtStr = now
      .toLocaleString('th-TH', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
      .slice(0, 80);
    const nowIso = now.toISOString();

    try {
      await updateDoc(doc(db, 'gold_tael_quest_submissions', docId), {
        status: params.decision,
        reviewedBy: adminName,
        reviewedAt: reviewedAtStr,
        reviewedAtIso: nowIso,
        reviewNote: String(params.reviewNote || '').slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      await resolveAdminNotificationsByFilter(
        (n) =>
          n.type === 'quest_submission_review' &&
          Number(n.targetId) === Number(params.submissionId)
      );
      showToast(
        params.decision === 'approved'
          ? `ยืนยันเควส "${target?.questTitle || ''}" ของคุณ ${target?.memberName || ''} แล้ว (ลูกค้ากดรับรางวัลได้ทันที)`
          : `ส่งกลับหลักฐานเควส "${target?.questTitle || ''}" ของคุณ ${target?.memberName || ''} ให้ลูกค้าส่งใหม่แล้ว`,
        params.decision === 'approved' ? 'success' : 'info'
      );
      return true;
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `gold_tael_quest_submissions/${docId}`
      );
      return false;
    }
  };

  const handleDeleteGoldTaelQuestSubmission = async (
    submissionId: number
  ): Promise<void> => {
    if (!isFullAdmin) return;
    const docId =
      goldTaelQuestSubmissionDocIdsRef.current.get(submissionId) ||
      String(submissionId);
    try {
      await deleteDoc(doc(db, 'gold_tael_quest_submissions', docId));
      await resolveAdminNotificationsByFilter(
        (n) =>
          n.type === 'quest_submission_review' &&
          Number(n.targetId) === Number(submissionId)
      );
      showToast('ลบรายการส่งหลักฐานเควสเรียบร้อยแล้ว', 'info');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `gold_tael_quest_submissions/${docId}`
      );
    }
  };

  // Helper to write attendance log to Firestore
  const recordAttendance = async (
    userName: string,
    role: string,
    action: string
  ) => {
    if (!userName) return;
    const now = new Date();
    const id = createUniqueIntId();
    const docId = String(id);
    try {
      await setDoc(doc(db, 'attendance_logs', docId), {
        workspaceId: WORKSPACE_ID,
        id,
        userName,
        role,
        action,
        timestamp: now.toLocaleString('th-TH', {
          dateStyle: 'short',
          timeStyle: 'medium',
        }),
        isoTime: now.toISOString(),
        actorUid: getStaffActorId(userName),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `attendance_logs/${docId}`);
    }
  };

  // Staff Shift Auth Flow
  const finalizeUserLogin = async (
    userName: string,
    roleName: string,
    existingUser: StaffUser | null,
    actionLabel = 'ลงชื่อเข้างาน'
  ) => {
    const roleFinal = roleName || 'ร้านอาหาร';

    setAppState((prev) => ({
      ...prev,
      currentUser: { name: userName },
      activeRole: roleFinal,
    }));

    const nameKey = `name:${userName.trim().toLowerCase()}`;
    const existingDocId =
      staffDocIdsRef.current.get(nameKey) ||
      (existingUser ? staffDocIdsRef.current.get(String(existingUser.id)) : undefined);

    try {
      if (!existingDocId) {
        const newId = createUniqueIntId();
        const docId = String(newId);
        await setDoc(doc(db, 'staff_users', docId), {
          workspaceId: WORKSPACE_ID,
          id: newId,
          name: userName,
          role: roleFinal,
          actorUid: getStaffActorId(userName),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (!isFullAdminAccount(userName, existingUser)) {
        await updateDoc(doc(db, 'staff_users', existingDocId), {
          role: roleFinal,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'staff_users');
    }

    void recordAttendance(userName, roleFinal, actionLabel);
    showToast(`${actionLabel}: ${userName} (${roleFinal})`, 'success');
  };

  const handleLoginNameSubmit = (userName: string) => {
    const existingUser =
      appState.users.find(
        (u) =>
          String(u.name || '').trim().toLowerCase() ===
          userName.trim().toLowerCase()
      ) || null;

    if (!existingUser) {
      showToast(
        'ไม่พบรายชื่อนี้ในระบบ กรุณาเลือกจากรายชื่อพนักงานที่มีอยู่เท่านั้น',
        'error'
      );
      return;
    }

    setLoginModalOpen(false);

    if (existingUser.pin) {
      setPendingLoginAttempt({ userName: existingUser.name, existingUser });
      return;
    }

    if (isFullAdminAccount(existingUser.name, existingUser)) {
      void finalizeUserLogin(
        existingUser.name,
        'Admin',
        existingUser,
        'ลงชื่อเข้างาน'
      );
    } else {
      setPendingRoleSelectionUser({
        userName: existingUser.name,
        existingUser,
      });
    }
  };

  const handlePinSubmit = (enteredPin: string) => {
    if (!pendingLoginAttempt) return;
    const { userName, existingUser } = pendingLoginAttempt;
    if (enteredPin !== String(existingUser?.pin)) {
      showToast('รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง', 'error');
      return;
    }
    setPendingLoginAttempt(null);
    if (isFullAdminAccount(userName, existingUser)) {
      void finalizeUserLogin(userName, 'Admin', existingUser, 'ลงชื่อเข้างาน');
    } else {
      setPendingRoleSelectionUser({ userName, existingUser });
    }
  };

  const handlePickRole = (pickedRole: string) => {
    if (!pendingRoleSelectionUser) return;
    const { userName, existingUser } = pendingRoleSelectionUser;
    const isSwitch = Boolean(
      appState.currentUser && appState.currentUser.name === userName
    );
    setPendingRoleSelectionUser(null);
    void finalizeUserLogin(
      userName,
      pickedRole,
      existingUser,
      isSwitch ? 'สลับตำแหน่งงาน' : 'ลงชื่อเข้างาน'
    );
  };

  const handleSwitchActiveRole = async (newRole: string) => {
    if (!newRole) return;
    if (
      !isFullAdmin &&
      (newRole.toLowerCase() === 'admin' || newRole === 'แอดมิน')
    ) {
      showToast('คุณไม่มีสิทธิ์สลับเป็นตำแหน่ง Admin', 'error');
      return;
    }
    const userName = appState.currentUser?.name || '';
    setAppState((prev) => ({ ...prev, activeRole: newRole }));

    if (userName) {
      const nameKey = `name:${userName.trim().toLowerCase()}`;
      const docId = staffDocIdsRef.current.get(nameKey);
      const userObj = appState.users.find(
        (u) => String(u.name || '').trim().toLowerCase() === userName.trim().toLowerCase()
      ) || null;
      if (docId && !isFullAdminAccount(userName, userObj)) {
        try {
          await updateDoc(doc(db, 'staff_users', docId), {
            role: newRole,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `staff_users/${docId}`);
        }
      }
      void recordAttendance(userName, newRole, 'สลับตำแหน่งงาน');
    }
    showToast(`สลับงานเป็น "${newRole}" เรียบร้อยแล้ว`, 'info');
  };

  const clearUserOpenSessions = async (staffName: string) => {
    const targetKey = normalizeStaffDisplayName(staffName).toLowerCase();
    if (!targetKey) return;
    const entries = Object.entries(appState.openShopSessions).filter(
      ([, sess]) =>
        normalizeStaffDisplayName(sess?.staffName).toLowerCase() === targetKey
    );
    for (const [storeId] of entries) {
      try {
        await deleteDoc(doc(db, 'open_shop_sessions', storeId));
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `open_shop_sessions/${storeId}`
        );
      }
    }
  };

  const handleLogout = async () => {
    const userName = appState.currentUser?.name || '';
    const roleBeforeLogout = appState.activeRole || 'พนักงาน';
    try {
      sessionStorage.removeItem(TAB_SHIFT_KEY);
      sessionStorage.removeItem(PENDING_CLOSE_KEY);
      localStorage.removeItem(CLOSE_BEACON_KEY);
    } catch {
      // ignore
    }
    setAppState((prev) => ({
      ...prev,
      currentUser: null,
      activeRole: '',
      activeShopStore: '',
      activeStockStore: '',
    }));
    setCurrentView('home');

    if (userName) {
      await clearUserOpenSessions(userName);
      await recordAttendance(userName, roleBeforeLogout, 'ออกงาน');
    }
    showToast('ออกงานเรียบร้อยแล้ว', 'info');
  };

  // ==================== SHOP HANDLERS ====================
  const setUserOpenShopStore = async (storeId: string) => {
    const staffName = appState.currentUser?.name || 'พนักงาน';

    await clearUserOpenSessions(staffName);

    if (storeId) {
      try {
        await setDoc(doc(db, 'open_shop_sessions', storeId), {
          workspaceId: WORKSPACE_ID,
          storeId,
          staffName,
          openedAt: new Date().toISOString(),
          actorUid: getStaffActorId(staffName),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          `open_shop_sessions/${storeId}`
        );
      }
    }
  };

  const handleSelectShopStore = (storeId: string) => {
    setAppState((prev) => ({
      ...prev,
      activeShopStore: storeId,
      shopSidebarOpen: false,
    }));
    void setUserOpenShopStore(storeId);
  };

  const handleOpenShopLanding = () => {
    setAppState((prev) => ({ ...prev, activeShopStore: '' }));
    void setUserOpenShopStore('');
  };

  const handleAddMenuToCart = (menuId: string) => {
    const storeId = appState.activeShopStore;
    const memberMenu = POS_MEMBER_MENUS.find((m) => m.id === menuId);
    if (memberMenu) {
      setAppState((prev) => {
        const curCart = [...(prev.shopCarts[storeId] || [])];
        const idx = curCart.findIndex(
          (c) => c.menuId === memberMenu.id && !c.isSet
        );
        if (idx >= 0) {
          curCart[idx] = { ...curCart[idx], qty: curCart[idx].qty + 1 };
        } else {
          curCart.push({
            uid: createUniqueIntId(),
            menuId: memberMenu.id,
            name: memberMenu.name,
            image: '',
            qty: 1,
            unitPrice: memberMenu.price,
            isSet: false,
            subItems: [{ name: memberMenu.name, qty: 1 }],
          });
        }
        return {
          ...prev,
          shopCarts: { ...prev.shopCarts, [storeId]: curCart },
        };
      });
      showToast(
        `เพิ่ม "${memberMenu.name}" (${memberMenu.price.toLocaleString('th-TH')} ฿) ลงบิลแล้ว (ไม่รวมยอด POS ร้าน & Quest)`,
        'success'
      );
      return;
    }

    const menus = getMergedStoreMenus(
      storeId,
      appState.customMenus,
      appState.menuPriceOverrides
    );
    const menu = menus.find((m) => m.id === menuId);
    if (!menu) return;

    const unitPrice = Math.max(0, Number(menu.price || 0));

    setAppState((prev) => {
      const curCart = [...(prev.shopCarts[storeId] || [])];
      const idx = curCart.findIndex((c) => c.menuId === menuId && !c.isSet);
      if (idx >= 0) {
        curCart[idx] = { ...curCart[idx], qty: curCart[idx].qty + 1 };
      } else {
        curCart.push({
          uid: createUniqueIntId(),
          menuId: menu.id,
          name: menu.name,
          image: menu.image,
          qty: 1,
          unitPrice,
          isSet: false,
          subItems: [{ name: menu.name, qty: 1 }],
        });
      }
      return {
        ...prev,
        shopCarts: { ...prev.shopCarts, [storeId]: curCart },
      };
    });
    showToast(`เพิ่ม "${menu.name}" ลงบิลแล้ว`, 'success');
  };

  const handleAddTropicalSetToCart = (setId: string) => {
    const storeId = appState.activeShopStore;
    const setMenus = getMergedStoreSetMenus(
      storeId,
      appState.customSetMenus,
      appState.menuPriceOverrides
    );
    const setObj = setMenus.find((s) => s.id === setId);
    if (!setObj) return;
    if (setObj.isCustomWelcomeSet) {
      setWelcomeSetModalOpen(true);
      return;
    }
    let nextQty = 1;
    setAppState((prev) => {
      const curCart = [...(prev.shopCarts[storeId] || [])];
      const idx = curCart.findIndex((c) => c.isSet && c.menuId === setObj.id);
      if (idx >= 0) {
        nextQty = Number(curCart[idx].qty || 1) + 1;
        curCart[idx] = { ...curCart[idx], qty: nextQty };
      } else {
        const setImage =
          setObj.image && isSafeHttpUrl(setObj.image)
            ? setObj.image
            : 'https://i.postimg.cc/MZhryJfC/image.png';
        curCart.push({
          uid: createUniqueIntId(),
          menuId: setObj.id,
          name: `${setObj.code} - ${setObj.name}`,
          image: setImage,
          qty: 1,
          unitPrice: Number(setObj.price || 0),
          isSet: true,
          subItems: structuredClone(setObj.items || []),
        });
      }
      return {
        ...prev,
        shopCarts: { ...prev.shopCarts, [storeId]: curCart },
      };
    });
    showToast(
      nextQty > 1
        ? `เพิ่มเซ็ต "${setObj.name}" (×${nextQty}) ลงบิลแล้ว`
        : `เพิ่มเซ็ต "${setObj.name}" ลงบิลแล้ว`,
      'success'
    );
  };

  const handleConfirmWelcomeSet = (foodName: string, drinkName: string) => {
    const storeId = appState.activeShopStore || 'tropical_heights';
    const welcomeName = `SET 06 - Welcome Set (${foodName} + ${drinkName})`;
    let nextQty = 1;
    setAppState((prev) => {
      const curCart = [...(prev.shopCarts[storeId] || [])];
      const idx = curCart.findIndex(
        (c) => c.isSet && c.menuId === 'set_06' && c.name === welcomeName
      );
      if (idx >= 0) {
        nextQty = Number(curCart[idx].qty || 1) + 1;
        curCart[idx] = { ...curCart[idx], qty: nextQty };
      } else {
        curCart.push({
          uid: createUniqueIntId(),
          menuId: 'set_06',
          name: welcomeName,
          image: 'https://i.postimg.cc/MZhryJfC/image.png',
          qty: 1,
          unitPrice: 0,
          isSet: true,
          subItems: [
            { name: foodName, qty: 1 },
            { name: drinkName, qty: 1 },
          ],
        });
      }
      return {
        ...prev,
        shopCarts: { ...prev.shopCarts, [storeId]: curCart },
      };
    });
    setWelcomeSetModalOpen(false);
    showToast(
      nextQty > 1
        ? `เพิ่ม Welcome Set (WANG MEMBER) (×${nextQty}) ลงบิลแล้ว`
        : 'เพิ่ม Welcome Set (WANG MEMBER) ลงบิลแล้ว',
      'success'
    );
  };

  const handleSubmitOrderToKitchen = async () => {
    unlockAudioContext();
    const storeId = appState.activeShopStore;
    const storeObj = getStoreObj(storeId);
    const cart = appState.shopCarts[storeId] || [];
    if (cart.length === 0) {
      showToast('กรุณาเลือกรายการอาหารอย่างน้อย 1 รายการก่อนส่งเข้าครัว', 'error');
      return;
    }

    const customerName =
      (shopCustomerNames[storeId] || '').trim().slice(0, 120) || 'ลูกค้าทั่วไป';
    const disc = appState.shopDiscounts[storeId] || {
      preset: 'none',
      percent: 0,
      staffPercent: 20,
    };
    const bagCount = Math.max(
      0,
      Math.min(10000, Math.floor(Number(shopBagCounts[storeId] || 0)))
    );
    const bagCost = bagCount * BAG_UNIT_PRICE;
    const foodSubtotal = cart.reduce(
      (sum, item) =>
        isMemberPosCartItem(item)
          ? sum
          : sum + Number(item.unitPrice || 0) * Number(item.qty || 0),
      0
    );
    const memberSubtotal = cart.reduce(
      (sum, item) =>
        isMemberPosCartItem(item)
          ? sum + Number(item.unitPrice || 0) * Number(item.qty || 0)
          : sum,
      0
    );
    const subtotal = foodSubtotal + memberSubtotal;
    const percent = Number(disc.percent || 0);
    const discountAmount = Math.round(foodSubtotal * (percent / 100));
    const grandTotal =
      Math.max(0, foodSubtotal - discountAmount) + bagCost + memberSubtotal;
    const memberId = String(appState.shopSelectedMemberByStore[storeId] || '');
    const discountLabel =
      disc.preset === 'staff' ? `ส่วนลดพนักงาน ${percent}%` : `${percent}%`;

    const checklist = buildAggregatedChecklist(cart, createUniqueIntId);

    const now = new Date();
    const editingId = appState.editingShopOrderId;
    const itemsClone = structuredClone(cart);

    setAppState((prev) => ({
      ...prev,
      editingShopOrderId: null,
      shopCarts: { ...prev.shopCarts, [storeId]: [] },
      shopSelectedMemberByStore: {
        ...prev.shopSelectedMemberByStore,
        [storeId]: '',
      },
      shopDiscounts: {
        ...prev.shopDiscounts,
        [storeId]: {
          ...(prev.shopDiscounts[storeId] || { staffPercent: 20 }),
          preset: 'none',
          percent: 0,
        },
      },
    }));
    setShopCustomerNames((prev) => ({ ...prev, [storeId]: '' }));
    setShopBagCounts((prev) => ({ ...prev, [storeId]: 0 }));

    try {
      if (editingId) {
        const docId = orderDocIdsRef.current.get(editingId) || String(editingId);
        await updateDoc(doc(db, 'shop_orders', docId), {
          customerName,
          memberId,
          items: itemsClone,
          checklist,
          discountPercent: percent,
          discountLabel,
          subtotal,
          discountAmount,
          grandTotal,
          bagCount,
          bagCost,
          updatedAt: serverTimestamp(),
        });
        showToast('บันทึกการแก้ไขบิลเรียบร้อยแล้ว', 'success');
      } else {
        const orderId = createUniqueIntId();
        const docId = String(orderId);
        recentlySubmittedOrderIdsRef.current.add(docId);
        await setDoc(doc(db, 'shop_orders', docId), {
          workspaceId: WORKSPACE_ID,
          id: orderId,
          billNo: 'ORD-' + String(Date.now()).slice(-5),
          storeId,
          storeName: storeObj.name,
          customerName,
          memberId,
          items: itemsClone,
          checklist,
          discountPercent: percent,
          discountLabel,
          subtotal,
          discountAmount,
          grandTotal,
          bagCount,
          bagCost,
          status: 'kitchen',
          createdAt: now.toISOString(),
          createdTime: now.toLocaleTimeString('th-TH', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          staffName: appState.currentUser?.name || 'พนักงาน',
          actorUid: getStaffActorId(appState.currentUser?.name),
          serverCreatedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`ส่งออเดอร์ของ "${customerName}" เข้าครัวเรียบร้อยแล้ว`, 'success');
      }
    } catch (error) {
      handleFirestoreError(
        error,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        'shop_orders'
      );
    }
  };

  const handleSaveKitchenOrderEdit = async (
    orderId: number,
    payload: KitchenOrderEditPayload
  ) => {
    const existingOrd = appState.shopOrders.find((o) => o.id === orderId);
    if (!existingOrd) return;

    const isAlreadyCookedOrServed =
      existingOrd.status === 'cooked' || existingOrd.status === 'served';

    const nextChecklist = buildAggregatedChecklist(
      payload.items,
      createUniqueIntId,
      existingOrd.checklist || [],
      isAlreadyCookedOrServed
    );

    const docId = orderDocIdsRef.current.get(orderId) || String(orderId);
    setKitchenEditingOrder(null);

    try {
      await updateDoc(doc(db, 'shop_orders', docId), {
        customerName: payload.customerName,
        memberId: payload.memberId,
        items: structuredClone(payload.items),
        checklist: nextChecklist,
        discountPercent: payload.discountPercent,
        discountLabel: payload.discountLabel,
        subtotal: payload.subtotal,
        discountAmount: payload.discountAmount,
        grandTotal: payload.grandTotal,
        bagCount: payload.bagCount,
        bagCost: payload.bagCost,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `บันทึกการแก้ไขบิล ${existingOrd.billNo} เรียบร้อยแล้ว`,
        'success'
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `shop_orders/${docId}`
      );
    }
  };

  const handleRequestDeletePosOrder = async (orderId: number) => {
    const ord = appState.shopOrders.find((o) => o.id === orderId);
    if (!ord) return;
    const docId = orderDocIdsRef.current.get(orderId) || String(orderId);
    const requester = appState.currentUser?.name || 'พนักงาน';
    const requestedAt = new Date().toLocaleString('th-TH', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
    try {
      await updateDoc(doc(db, 'shop_orders', docId), {
        pendingDelete: true,
        deleteRequestedBy: String(requester).slice(0, 120),
        deleteRequestedAt: requestedAt.slice(0, 64),
        updatedAt: serverTimestamp(),
      });
      await createAdminNotification({
        type: 'pos_delete_request',
        title: 'พนักงานแจ้งลบบิล POS',
        message: `${requester} แจ้งขอลบบิล ${ord.billNo} (${ord.storeName}) · ลูกค้า ${ord.customerName} ยอด ${Number(ord.grandTotal || 0).toLocaleString('th-TH')} ฿`,
        targetId: ord.id,
        storeId: ord.storeId,
        storeName: ord.storeName,
        billNo: ord.billNo,
        requestedBy: requester,
      });
      showToast(
        `ส่งคำขอลบบิล POS ${ord.billNo} ไปยังกระดิ่งแจ้งเตือน Admin แล้ว`,
        'warning'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `shop_orders/${docId}`);
    }
  };

  const handleConfirmDeleteKitchenOrder = async (orderId: number) => {
    const ord = appState.shopOrders.find((o) => o.id === orderId);
    const docId = orderDocIdsRef.current.get(orderId) || String(orderId);
    setKitchenDeletingOrder(null);
    if (!isFullAdmin) {
      await handleRequestDeletePosOrder(orderId);
      return;
    }
    try {
      await deleteDoc(doc(db, 'shop_orders', docId));
      await resolveAdminNotificationsByFilter(
        (n) => n.type === 'pos_delete_request' && Number(n.targetId) === Number(orderId)
      );
      showToast(
        `ลบบิลออเดอร์ ${ord?.billNo || ''} ออกจากระบบเรียบร้อยแล้ว`,
        'info'
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `shop_orders/${docId}`
      );
    }
  };

  // ==================== MENU, SET MENU, PRICE & MATERIAL HANDLERS ====================
  const activeEditorStoreId =
    menuModalState.mode === 'stock'
      ? appState.activeStockStore || 'tropical_heights'
      : appState.activeShopStore || 'tropical_heights';

  const handleSaveCustomMenu = async (payload: {
    id?: string;
    name: string;
    type: 'food' | 'drink';
    price: number;
    image: string;
    recipe: Record<string, number>;
  }) => {
    const storeId = activeEditorStoreId;
    const rawId = payload.id || `menu_${createUniqueIntId()}`;
    const menuId = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const existingDocId = customMenuDocIdsRef.current.get(menuId);
    const cleanName = payload.name.trim().slice(0, 120);
    const cleanPrice = Math.max(0, Math.min(10000000, Math.round(Number(payload.price) || 0)));
    const cleanImage = (payload.image || '').trim().slice(0, 500);
    const cleanRecipe: Record<string, number> = {};
    Object.entries(payload.recipe || {}).forEach(([k, v]) => {
      const qty = Math.floor(Number(v) || 0);
      if (qty > 0) cleanRecipe[k] = qty;
    });

    setMenuModalState((prev) => ({ ...prev, open: false, editingMenu: null }));

    try {
      if (existingDocId) {
        await updateDoc(doc(db, 'custom_menus', existingDocId), {
          name: cleanName,
          type: payload.type,
          price: cleanPrice,
          image: cleanImage,
          recipe: cleanRecipe,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'custom_menus', menuId), {
          workspaceId: WORKSPACE_ID,
          id: menuId,
          storeId,
          name: cleanName,
          type: payload.type,
          price: cleanPrice,
          image: cleanImage,
          recipe: cleanRecipe,
          actorUid: getStaffActorId(appState.currentUser?.name),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (
        appState.menuPriceOverrides[menuId] !== undefined &&
        Number(appState.menuPriceOverrides[menuId]) !== cleanPrice
      ) {
        await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
          menuPriceOverrides: {
            ...appState.menuPriceOverrides,
            [menuId]: cleanPrice,
          },
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`บันทึกเมนู "${cleanName}" เรียบร้อยแล้ว`, 'success');
    } catch (error) {
      handleFirestoreError(
        error,
        existingDocId ? OperationType.UPDATE : OperationType.CREATE,
        `custom_menus/${existingDocId || menuId}`
      );
    }
  };

  const handleDeleteCustomMenu = async (menuId: string) => {
    const docId = customMenuDocIdsRef.current.get(menuId) || menuId;
    setMenuModalState((prev) => ({ ...prev, open: false, editingMenu: null }));
    try {
      await deleteDoc(doc(db, 'custom_menus', docId));
      showToast('ลบเมนูเรียบร้อยแล้ว', 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `custom_menus/${docId}`);
    }
  };

  const handleSaveCustomSetMenu = async (payload: {
    id?: string;
    code: string;
    name: string;
    price: number;
    image?: string;
    items: { name: string; qty: number }[];
  }) => {
    const storeId = appState.activeShopStore || 'tropical_heights';
    const rawId = payload.id || `set_${createUniqueIntId()}`;
    const setId = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const existingDocId = customSetDocIdsRef.current.get(setId);
    const cleanCode = payload.code.trim().slice(0, 40) || 'SET';
    const cleanName = payload.name.trim().slice(0, 120);
    const cleanPrice = Math.max(0, Math.min(10000000, Math.round(Number(payload.price) || 0)));
    const rawImg = String(payload.image || '').trim();
    const cleanImage = rawImg && isSafeHttpUrl(rawImg) ? rawImg.slice(0, 500) : '';
    const cleanItems = payload.items
      .filter((it) => it.name.trim() && it.qty > 0)
      .slice(0, 50)
      .map((it) => ({ name: it.name.trim().slice(0, 100), qty: Math.max(1, Math.floor(it.qty)) }));
    if (cleanItems.length === 0) return;
    const summary = cleanItems
      .map((it) => `${it.qty} × ${it.name}`)
      .join(' · ')
      .slice(0, 500);

    setSetMenuModalOpen(false);
    setEditingSetMenu(null);

    try {
      if (existingDocId) {
        await updateDoc(doc(db, 'custom_set_menus', existingDocId), {
          code: cleanCode,
          name: cleanName,
          price: cleanPrice,
          image: cleanImage,
          summary,
          items: cleanItems,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'custom_set_menus', setId), {
          workspaceId: WORKSPACE_ID,
          id: setId,
          storeId,
          code: cleanCode,
          name: cleanName,
          price: cleanPrice,
          image: cleanImage,
          summary,
          items: cleanItems,
          actorUid: getStaffActorId(appState.currentUser?.name),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (
        appState.menuPriceOverrides[setId] !== undefined &&
        Number(appState.menuPriceOverrides[setId]) !== cleanPrice
      ) {
        await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
          menuPriceOverrides: {
            ...appState.menuPriceOverrides,
            [setId]: cleanPrice,
          },
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`บันทึกเมนูเซ็ท "${cleanName}" เรียบร้อยแล้ว`, 'success');
    } catch (error) {
      handleFirestoreError(
        error,
        existingDocId ? OperationType.UPDATE : OperationType.CREATE,
        `custom_set_menus/${existingDocId || setId}`
      );
    }
  };

  const handleDeleteCustomSetMenu = async (setId: string) => {
    const docId = customSetDocIdsRef.current.get(setId) || setId;
    setSetMenuModalOpen(false);
    setEditingSetMenu(null);
    try {
      await deleteDoc(doc(db, 'custom_set_menus', docId));
      showToast('ลบเมนูเซ็ทเรียบร้อยแล้ว', 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `custom_set_menus/${docId}`);
    }
  };

  const handleSaveMenuPriceOverrides = async (nextOverrides: Record<string, number>) => {
    const merged = {
      ...appState.menuPriceOverrides,
      ...nextOverrides,
    };
    setPricingModalOpen(false);
    try {
      await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
        menuPriceOverrides: merged,
        updatedAt: serverTimestamp(),
      });
      showToast('บันทึกราคาอาหารและเมนูเซ็ทเรียบร้อยแล้ว', 'success');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `workspaces/${WORKSPACE_ID}`
      );
    }
  };

  const handleSaveCustomMaterial = async (payload: {
    id?: string;
    storeId: string;
    name: string;
    price: number;
    category: string;
    icon: string;
  }) => {
    const rawId = payload.id || `mat_${createUniqueIntId()}`;
    const matId = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const existingDocId = customStockDocIdsRef.current.get(matId);
    const cleanName = payload.name.trim().slice(0, 120);
    const cleanCategory = payload.category.trim().slice(0, 80) || 'อื่นๆ';
    const cleanIcon = (payload.icon || '📦').trim().slice(0, 20) || '📦';
    const cleanPrice = Math.max(0, Math.min(10000000, Math.round(Number(payload.price) || 0)));
    const cleanStoreId = (payload.storeId || 'restaurant_all').slice(0, 64);

    setMaterialModalOpen(false);
    setEditingMaterial(null);

    try {
      if (existingDocId) {
        await updateDoc(doc(db, 'custom_stock_items', existingDocId), {
          name: cleanName,
          price: cleanPrice,
          category: cleanCategory,
          icon: cleanIcon,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'custom_stock_items', matId), {
          workspaceId: WORKSPACE_ID,
          id: matId,
          storeId: cleanStoreId,
          name: cleanName,
          price: cleanPrice,
          category: cleanCategory,
          icon: cleanIcon,
          actorUid: getStaffActorId(appState.currentUser?.name),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`บันทึกวัตถุดิบ "${cleanName}" เรียบร้อยแล้ว`, 'success');
    } catch (error) {
      handleFirestoreError(
        error,
        existingDocId ? OperationType.UPDATE : OperationType.CREATE,
        `custom_stock_items/${existingDocId || matId}`
      );
    }
  };

  const handleDeleteCustomMaterial = async (itemId: string) => {
    const docId = customStockDocIdsRef.current.get(itemId) || itemId;
    setMaterialModalOpen(false);
    setEditingMaterial(null);
    try {
      await deleteDoc(doc(db, 'custom_stock_items', docId));
      showToast('ลบวัตถุดิบเรียบร้อยแล้ว', 'info');
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `custom_stock_items/${docId}`
      );
    }
  };

  // ==================== STOCK HANDLERS ====================
  const handleOpenStockConfirmPreview = () => {
    const storeId = appState.activeStockStore;
    const storeObj = getStoreObj(storeId);
    const catalog = getMergedStockCatalog(storeId, appState.customStockItems);
    const manualMap = appState.stockQuantities[storeId] || {};
    const menuCounts = appState.stockMenuCounts[storeId] || {};
    const menus = getMergedStoreMenus(
      storeId,
      appState.customMenus,
      appState.menuPriceOverrides
    );

    const fromMenusMap: Record<string, number> = {};
    menus.forEach((m) => {
      const count = Number(menuCounts[m.id] || 0);
      if (count > 0 && m.recipe) {
        Object.entries(m.recipe).forEach(([matId, perDish]) => {
          fromMenusMap[matId] = (fromMenusMap[matId] || 0) + perDish * count;
        });
      }
    });

    const selectedItems: StockLogItem[] = catalog
      .map((item) => {
        const qty =
          Number(fromMenusMap[item.id] || 0) + Number(manualMap[item.id] || 0);
        return { ...item, qty, lineTotal: qty * item.price };
      })
      .filter((it) => it.qty > 0);

    if (selectedItems.length === 0) {
      showToast('กรุณาเลือกวัตถุดิบอย่างน้อย 1 รายการก่อนกดยืนยัน', 'error');
      return;
    }

    const totalPieces = selectedItems.reduce((s, it) => s + it.qty, 0);
    const rawSubtotal = selectedItems.reduce((s, it) => s + it.lineTotal, 0);
    const vatExempt = Boolean(storeObj.vatExempt);
    const { subtotal, vatAmount, grandTotal } = calculateStockTaxSummary(
      rawSubtotal,
      vatExempt
    );
    const now = new Date();
    const dateTimeStr = now.toLocaleString('th-TH', {
      dateStyle: 'short',
      timeStyle: 'short',
    });

    const isEventPurchase = Boolean(stockEventPurchaseByStore[storeId]);

    const draft: StockLog = {
      id: createUniqueIntId(),
      storeId,
      storeName: storeObj.name,
      vatExempt,
      requester: appState.currentUser?.name || 'พนักงาน',
      dateTime: dateTimeStr,
      createdAt: now.toISOString(),
      items: selectedItems,
      totalPieces,
      grandTotal,
      pendingDelete: false,
      isEventPurchase,
    };
    draft.receiptDataUrl = buildStockReceiptCanvasDataUrl({
      ...draft,
      subtotal,
      vatAmount,
    });

    setPendingStockDraft(draft);
    setReceiptModalState({
      open: true,
      title: isEventPurchase
        ? 'ตรวจสอบใบสรุปรายการวัตถุดิบ (ซื้อออก Event)'
        : 'ตรวจสอบใบสรุปรายการวัตถุดิบ',
      subtitle: `${isEventPurchase ? 'ซื้อออก Event (ไม่คำนวณเข้าต้นทุนร้าน) · ' : ''}${
        vatExempt
          ? 'ยกเว้นภาษี 5% (LS) · ตรวจสอบรายการให้ถูกต้อง กดยืนยันอีกครั้งเพื่อบันทึกและคัดลอกรูปภาพ'
          : `รวมภาษี 5% (+${vatAmount.toLocaleString('th-TH')} ฿) แล้ว · ตรวจสอบรายการให้ถูกต้อง กดยืนยันอีกครั้งเพื่อบันทึกและคัดลอกรูปภาพ`
      }`,
      imageUrl: draft.receiptDataUrl,
      isPreviewConfirm: true,
    });
  };

  const handleConfirmSubmitStockOrder = async () => {
    if (!pendingStockDraft) return;
    const draft = pendingStockDraft;
    const copied = await copyImageDataUrlToClipboard(draft.receiptDataUrl || '');

    setAppState((prev) => ({
      ...prev,
      stockQuantities: { ...prev.stockQuantities, [draft.storeId]: {} },
      stockMenuCounts: { ...prev.stockMenuCounts, [draft.storeId]: {} },
    }));
    setStockEventPurchaseByStore((prev) => ({
      ...prev,
      [draft.storeId]: false,
    }));
    setPendingStockDraft(null);
    setReceiptModalState((prev) => ({ ...prev, open: false }));

    const docId = String(draft.id);
    const payload: Record<string, unknown> = {
      workspaceId: WORKSPACE_ID,
      id: draft.id,
      storeId: draft.storeId,
      storeName: draft.storeName,
      vatExempt: draft.vatExempt,
      requester: draft.requester,
      dateTime: draft.dateTime,
      createdAt: draft.createdAt,
      items: draft.items,
      totalPieces: draft.totalPieces,
      grandTotal: draft.grandTotal,
      pendingDelete: false,
      isEventPurchase: Boolean(draft.isEventPurchase),
      actorUid: getStaffActorId(appState.currentUser?.name || draft.requester),
      serverCreatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (draft.receiptDataUrl && draft.receiptDataUrl.length <= 390000) {
      payload.receiptDataUrl = draft.receiptDataUrl;
    }

    try {
      await setDoc(doc(db, 'stock_logs', docId), payload);
      if (draft.storeId === 'ls_customs') {
        const nextBalances = { ...appState.lsInventoryBalances };
        (draft.items || []).forEach((it) => {
          nextBalances[it.id] =
            Number(nextBalances[it.id] || 0) + Number(it.qty || 0);
        });
        await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
          lsInventoryBalances: nextBalances,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `stock_logs/${docId}`);
    }

    showToast(
      copied
        ? 'บันทึกเข้าหลังบ้านออนไลน์และคัดลอกรูปภาพลง Clipboard อัตโนมัติแล้ว!'
        : 'บันทึกข้อมูลเข้าหลังบ้านออนไลน์เรียบร้อยแล้ว',
      'success'
    );
  };

  const availableRolePickerRoles = Array.from(
    new Set(['บอดี้การ์ด', 'ร้านอาหาร', 'อู่ LS', 'นักร้อง', ...appState.roles])
  ).filter(
    (r) =>
      (pendingRoleSelectionUser &&
        isFullAdminAccount(
          pendingRoleSelectionUser.userName,
          pendingRoleSelectionUser.existingUser
        )) ||
      (r.toLowerCase() !== 'admin' && r !== 'แอดมิน')
  );

  const adminDeleteLog = adminDeleteStockId
    ? appState.stockLogs.find((l) => l.id === adminDeleteStockId) || null
    : null;

  const pendingStockDeleteLogs = appState.stockLogs.filter((l) => l.pendingDelete);
  const pendingPosDeleteOrders = appState.shopOrders.filter((o) => o.pendingDelete);
  const approvalQuestIdSet = new Set(
    (appState.goldTaelConfig.quests || [])
      .filter((q) => Boolean(q.requireAdminApproval))
      .map((q) => String(q.id))
  );
  const pendingQuestSubmissions = appState.goldTaelQuestSubmissions.filter(
    (s) => s.status === 'pending' && approvalQuestIdSet.has(String(s.questId))
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        currentUser={appState.currentUser}
        activeRole={appState.activeRole}
        availableRoles={availableRoles}
        isFullAdmin={isFullAdmin}
        canAccessPnL={canAccessPnL}
        canAccessQuest={canAccessQuest}
        openShopSessions={appState.openShopSessions}
        adminNotifications={appState.adminNotifications}
        pendingStockDeleteLogs={pendingStockDeleteLogs}
        pendingPosDeleteOrders={pendingPosDeleteOrders}
        pendingQuestSubmissions={pendingQuestSubmissions}
        onSwitchRole={handleSwitchActiveRole}
        onLogout={handleLogout}
        onResolveNotification={(notifId) =>
          void resolveAdminNotificationsByFilter(
            (n) => Number(n.id) === Number(notifId)
          )
        }
        onResolveAllNotifications={() =>
          void resolveAdminNotificationsByFilter(() => true)
        }
        onQuickResetMemberPinFromBell={(memberId, newPin, notifId) =>
          handleUpdateMemberPin(memberId, newPin, notifId, false)
        }
        onGoToMemberView={() => handleNavigate('member')}
        onOpenQuestSubmissionsFromBell={() => {
          setAppState((prev) => ({
            ...prev,
            activeWangdynastyTab: 'reward_redemptions',
          }));
          setQuestSubmissionsFocusNonce((n) => n + 1);
          handleNavigate('wangdynasty');
        }}
        onOpenStockDeleteFromBell={(logId) => setAdminDeleteStockId(logId)}
        onApprovePosDeleteFromBell={(orderId) =>
          void handleConfirmDeleteKitchenOrder(orderId)
        }
        onCancelPosDeleteFromBell={async (orderId) => {
          const docId = orderDocIdsRef.current.get(orderId) || String(orderId);
          try {
            await updateDoc(doc(db, 'shop_orders', docId), {
              pendingDelete: false,
              updatedAt: serverTimestamp(),
            });
            await resolveAdminNotificationsByFilter(
              (n) =>
                n.type === 'pos_delete_request' &&
                Number(n.targetId) === Number(orderId)
            );
            showToast('ยกเลิกคำขอลบบิล POS แล้ว', 'info');
          } catch (error) {
            handleFirestoreError(
              error,
              OperationType.UPDATE,
              `shop_orders/${docId}`
            );
          }
        }}
      />

      <main className="flex-1 w-full">
        {currentView === 'home' && (
          <HomeView
            currentUser={appState.currentUser}
            activeRole={appState.activeRole}
            isFullAdmin={isFullAdmin}
            canAccessPnL={canAccessPnL}
            canAccessQuest={canAccessQuest}
            onOpenLogin={() => setLoginModalOpen(true)}
            onOpenQuickRoleSwitch={() => {
              if (!appState.currentUser?.name) {
                setLoginModalOpen(true);
                return;
              }
              setPendingRoleSelectionUser({
                userName: appState.currentUser.name,
                existingUser: currentUserRecord,
              });
            }}
            onLogout={handleLogout}
            onNavigate={handleNavigate}
          />
        )}

        {currentView === 'member_portal' && (
          <MemberPortalView
            members={appState.members}
            shopOrders={appState.shopOrders}
            goldTaelConfig={appState.goldTaelConfig}
            goldTaelRedemptions={appState.goldTaelRedemptions}
            goldTaelQuestClaims={appState.goldTaelQuestClaims}
            goldTaelQuestSubmissions={appState.goldTaelQuestSubmissions}
            loggedInMemberId={memberPortalSessionId}
            onLoginMember={(memberId) => setMemberPortalSessionId(memberId)}
            onLogoutMember={() => setMemberPortalSessionId(null)}
            onBackHome={() => setCurrentView('home')}
            onSetupMemberPin={(memberId, pin) =>
              handleUpdateMemberPin(memberId, pin, undefined, true)
            }
            onRequestPinReset={async (member, note) => {
              const hasOpen = appState.adminNotifications.some(
                (n) =>
                  !n.isResolved &&
                  n.type === 'member_pin_reset' &&
                  Number(n.memberId) === Number(member.id)
              );
              if (hasOpen) {
                showToast(
                  'คำขอแจ้งเปลี่ยนรหัสของคุณถูกส่งไปที่ Admin แล้ว กรุณารอสักครู่',
                  'info'
                );
                return true;
              }
              const ok = await createAdminNotification({
                type: 'member_pin_reset',
                title: 'ลูกค้าแจ้งลืมรหัส PIN (Member)',
                message: note
                  ? `ลูกค้า ${member.name} (${member.code}) แจ้งลืมรหัส/ขอเปลี่ยนรหัส PIN · หมายเหตุ: ${note}`
                  : `ลูกค้า ${member.name} (${member.code}) แจ้งลืมรหัส PIN / ขอรีเซ็ตรหัสเข้าใช้งาน Member`,
                memberId: member.id,
                memberName: member.name,
                memberCode: member.code,
                requestedBy: member.name,
              });
              if (ok) {
                showToast(
                  'ส่งแจ้งเตือนไปยังกระดิ่ง Admin เรียบร้อยแล้ว',
                  'success'
                );
              }
              return ok;
            }}
            onMemberRedeemReward={({ member, reward, note }) =>
              handleRedeemGoldTaelRewardAction({
                member,
                reward,
                note,
                redeemedBy: member.name,
                enforceAdminOnly: false,
              })
            }
            onMemberSubmitQuestProof={({ member, quest, photoDataUrl, note }) =>
              handleSubmitGoldTaelQuestProof({
                member,
                quest,
                photoDataUrl,
                note,
              })
            }
            onMemberClaimQuest={({ member, quest, note }) =>
              handleClaimGoldTaelQuestAction({
                member,
                quest,
                note,
                claimedBy: member.name,
                enforceAdminOnly: false,
              })
            }
          />
        )}

        {currentView === 'wangdynasty' && isFullAdmin && (
          <WangdynastyView
            activeTab={appState.activeWangdynastyTab}
            payoutStatusFilter={appState.payoutStatusFilter}
            roles={appState.roles}
            rolePaymentRules={appState.rolePaymentRules}
            users={appState.users}
            salaryRecords={appState.salaryRecords}
            attendanceLogs={appState.attendanceLogs}
            payoutCancelLogs={appState.payoutCancelLogs}
            lsInventoryBalances={appState.lsInventoryBalances}
            goldTaelConfig={appState.goldTaelConfig}
            goldTaelRedemptions={appState.goldTaelRedemptions}
            goldTaelQuestClaims={appState.goldTaelQuestClaims}
            goldTaelQuestSubmissions={appState.goldTaelQuestSubmissions}
            goldTaelResetLogs={appState.goldTaelResetLogs}
            members={appState.members}
            shopOrders={appState.shopOrders}
            isFullAdmin={isFullAdmin}
            questSubmissionsFocusNonce={questSubmissionsFocusNonce}
            onReviewGoldTaelQuestSubmission={handleReviewGoldTaelQuestSubmission}
            onDeleteGoldTaelQuestSubmission={handleDeleteGoldTaelQuestSubmission}
            onSwitchTab={(tab: WangdynastyTab) =>
              setAppState((prev) => ({ ...prev, activeWangdynastyTab: tab }))
            }
            onSetPayoutStatusFilter={(filter: PayoutStatusFilter) =>
              setAppState((prev) => ({ ...prev, payoutStatusFilter: filter }))
            }
            onSaveRolePaymentRules={async (nextRules) => {
              if (!isFullAdmin) return false;
              const cleanRules = (nextRules || []).map((r) =>
                sanitizeRolePaymentRule(r)
              );
              try {
                await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
                  rolePaymentRules: cleanRules,
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  'บันทึกเงื่อนไขการจ่ายเงินตามตำแหน่งงานเรียบร้อยแล้ว',
                  'success'
                );
                return true;
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
                return false;
              }
            }}
            onSaveGoldTaelConfig={async (nextConfig) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะ Admin สูงสุดเท่านั้นที่สามารถตั้งค่าสะสมตำลึงทองได้',
                  'error'
                );
                return false;
              }
              const sanitized = sanitizeGoldTaelConfig({
                ...nextConfig,
                updatedBy: appState.currentUser?.name || 'Admin',
                updatedAtIso: new Date().toISOString(),
              });
              try {
                await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
                  goldTaelConfig: sanitized,
                  updatedAt: serverTimestamp(),
                });
                const limitNote = sanitized.dailySpendLimitBaht
                  ? ` · ลิมิต ${sanitized.dailySpendLimitBaht.toLocaleString('th-TH')} ฿/วัน`
                  : ' · ไม่จำกัดลิมิต/วัน';
                const questCount = (sanitized.quests || []).length;
                showToast(
                  `บันทึกการตั้งค่าสะสมตำลึงทอง (${sanitized.bahtPerTael.toLocaleString('th-TH')} ฿ = 1 ตำลึง · ตัวคูณ ×${sanitized.taelMultiplier ?? 1}${limitNote} · ${sanitized.rewards.length} รางวัล · ${questCount} เควส) แล้ว`,
                  'success'
                );
                return true;
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
                return false;
              }
            }}
            onConfirmMonthlyGoldTaelReset={async (payload) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะ Admin สูงสุดเท่านั้นที่ยืนยันรีเซ็ทตำลึงทองประจำเดือนได้',
                  'error'
                );
                return false;
              }
              const resetLogId = createUniqueIntId();
              const now = new Date();
              const nowIso = now.toISOString();
              const resetAtDisplay = now.toLocaleString('th-TH', {
                dateStyle: 'short',
                timeStyle: 'short',
              });
              const adminName = appState.currentUser?.name || 'Admin';
              const nextConfig = sanitizeGoldTaelConfig({
                ...appState.goldTaelConfig,
                activeCycleStartIso: nowIso,
                lastResetMonthKey: payload.cycleMonthKey,
                lastResetBy: adminName,
                lastResetAtIso: nowIso,
                updatedBy: adminName,
                updatedAtIso: nowIso,
              });
              try {
                const batch = writeBatch(db);
                batch.set(doc(db, 'gold_tael_reset_logs', String(resetLogId)), {
                  workspaceId: WORKSPACE_ID,
                  id: resetLogId,
                  cycleMonthKey: String(payload.cycleMonthKey || '').slice(0, 20),
                  cycleMonthLabel: String(payload.cycleMonthLabel || '').slice(0, 120),
                  resetAtIso: nowIso,
                  resetAtDisplay: resetAtDisplay.slice(0, 80),
                  confirmedBy: String(adminName).slice(0, 120),
                  affectedMembers: Math.max(0, Math.round(payload.affectedMembers || 0)),
                  clearedTaels: Math.max(0, Math.round(payload.clearedTaels || 0)),
                  note: String(payload.note || '').slice(0, 200),
                  actorUid: getStaffActorId(adminName),
                  createdAt: serverTimestamp(),
                });
                batch.update(doc(db, 'workspaces', WORKSPACE_ID), {
                  goldTaelConfig: nextConfig,
                  updatedAt: serverTimestamp(),
                });
                await batch.commit();
                showToast(
                  `ยืนยันรีเซ็ทสะสมตำลึงทองประจำเดือน (${payload.cycleMonthLabel}) โดย ${adminName} แล้ว`,
                  'success'
                );
                return true;
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
                return false;
              }
            }}
            onRedeemGoldTaelReward={({ member, reward, note }) =>
              handleRedeemGoldTaelRewardAction({
                member,
                reward,
                note,
                redeemedBy: appState.currentUser?.name || 'Admin',
                enforceAdminOnly: true,
              })
            }
            onToggleRedemptionFulfilled={async (redemptionId, nextFulfilled) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะ Admin เท่านั้นที่อัปเดตสถานะการรับของรางวัลได้',
                  'error'
                );
                return;
              }
              const target = appState.goldTaelRedemptions.find(
                (r) => Number(r.id) === Number(redemptionId)
              );
              const docId =
                goldTaelRedemptionDocIdsRef.current.get(redemptionId) ||
                String(redemptionId);
              const staffName = String(
                appState.currentUser?.name || 'Admin'
              ).slice(0, 120);
              const now = new Date();
              const nowDisplay = now
                .toLocaleString('th-TH', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
                .slice(0, 80);
              const nowIso = now.toISOString();
              try {
                await updateDoc(doc(db, 'gold_tael_redemptions', docId), {
                  isFulfilled: nextFulfilled,
                  fulfilledBy: nextFulfilled ? staffName : '',
                  fulfilledAt: nextFulfilled ? nowDisplay : '',
                  fulfilledAtIso: nextFulfilled ? nowIso : '',
                });
                showToast(
                  nextFulfilled
                    ? `ติ๊ก "ลูกค้าได้รับแล้ว" สำหรับ ${target?.rewardName || 'ของรางวัล'} (${target?.memberName || ''}) แล้ว`
                    : `เปลี่ยนสถานะ "${target?.rewardName || 'ของรางวัล'}" เป็น "ยังไม่ได้รับ" แล้ว`,
                  nextFulfilled ? 'success' : 'info'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `gold_tael_redemptions/${docId}`
                );
              }
            }}
            onDeleteGoldTaelRedemption={async (redemptionId) => {
              if (!isFullAdmin) return;
              const target = appState.goldTaelRedemptions.find(
                (r) => Number(r.id) === Number(redemptionId)
              );
              const docId =
                goldTaelRedemptionDocIdsRef.current.get(redemptionId) ||
                String(redemptionId);
              try {
                const batch = writeBatch(db);
                batch.delete(doc(db, 'gold_tael_redemptions', docId));
                if (target?.rewardId) {
                  const currentConfig = sanitizeGoldTaelConfig(
                    appState.goldTaelConfig
                  );
                  const matchedReward = currentConfig.rewards.find(
                    (rw) => rw.id === target.rewardId
                  );
                  if (
                    matchedReward &&
                    typeof matchedReward.stockQty === 'number' &&
                    Number.isFinite(matchedReward.stockQty)
                  ) {
                    const nextConfig = sanitizeGoldTaelConfig({
                      ...currentConfig,
                      rewards: currentConfig.rewards.map((rw) =>
                        rw.id === target.rewardId
                          ? {
                              ...rw,
                              stockQty: Number(rw.stockQty || 0) + 1,
                              updatedAtIso: new Date().toISOString(),
                            }
                          : rw
                      ),
                      updatedAtIso: new Date().toISOString(),
                    });
                    batch.update(doc(db, 'workspaces', WORKSPACE_ID), {
                      goldTaelConfig: nextConfig,
                      updatedAt: serverTimestamp(),
                    });
                  }
                }
                await batch.commit();
                showToast('ลบประวัติการแลกรางวัลและคืนตำลึงทองให้สมาชิกแล้ว', 'info');
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.DELETE,
                  `gold_tael_redemptions/${docId}`
                );
              }
            }}
            onToggleQuestClaimFulfilled={async (claimId, nextFulfilled) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะ Admin เท่านั้นที่อัปเดตสถานะการรับของรางวัลเควสได้',
                  'error'
                );
                return;
              }
              const target = appState.goldTaelQuestClaims.find(
                (c) => Number(c.id) === Number(claimId)
              );
              const docId =
                goldTaelQuestClaimDocIdsRef.current.get(claimId) ||
                String(claimId);
              const staffName = String(
                appState.currentUser?.name || 'Admin'
              ).slice(0, 120);
              const now = new Date();
              const nowDisplay = now
                .toLocaleString('th-TH', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
                .slice(0, 80);
              const nowIso = now.toISOString();
              try {
                await updateDoc(doc(db, 'gold_tael_quest_claims', docId), {
                  isFulfilled: nextFulfilled,
                  fulfilledBy: nextFulfilled ? staffName : '',
                  fulfilledAt: nextFulfilled ? nowDisplay : '',
                  fulfilledAtIso: nextFulfilled ? nowIso : '',
                });
                showToast(
                  nextFulfilled
                    ? `ติ๊ก "ลูกค้าได้รับของรางวัลเควสแล้ว" สำหรับ ${target?.questTitle || 'เควส'} (${target?.memberName || ''}) แล้ว`
                    : `เปลี่ยนสถานะของรางวัลเควส "${target?.questTitle || ''}" เป็น "ยังไม่ได้รับ" แล้ว`,
                  nextFulfilled ? 'success' : 'info'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `gold_tael_quest_claims/${docId}`
                );
              }
            }}
            onDeleteGoldTaelQuestClaim={async (claimId) => {
              if (!isFullAdmin) return;
              const docId =
                goldTaelQuestClaimDocIdsRef.current.get(claimId) ||
                String(claimId);
              try {
                await deleteDoc(doc(db, 'gold_tael_quest_claims', docId));
                showToast('ลบประวัติการรับของรางวัลเควสเรียบร้อยแล้ว', 'info');
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.DELETE,
                  `gold_tael_quest_claims/${docId}`
                );
              }
            }}
            onDeleteCustomerAccumulationRange={async (payload) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะ Admin เท่านั้นที่ลบข้อมูลยอดสะสมลูกค้าได้',
                  'error'
                );
                return false;
              }
              const adminName = appState.currentUser?.name || 'Admin';
              const nowIso = new Date().toISOString();
              const orderIdSet =
                payload.orderIds && payload.orderIds.length > 0
                  ? new Set(payload.orderIds.map((x) => Number(x)))
                  : null;
              const matchingOrders = appState.shopOrders.filter((ord) => {
                if (ord.status !== 'paid' || ord.accumulationDeleted) return false;
                if (orderIdSet) return orderIdSet.has(Number(ord.id));
                const matchedMember = matchOrderToMember(ord, appState.members);
                if (!matchedMember) return false;
                if (
                  payload.memberId !== 'all' &&
                  Number(matchedMember.id) !== Number(payload.memberId)
                ) {
                  return false;
                }
                if (
                  payload.storeId !== 'all' &&
                  ord.storeId !== payload.storeId
                ) {
                  return false;
                }
                const { dateKey } = getOrderDateKeyAndMs(ord);
                return isDateKeyInPeriod(dateKey, payload.startDate, payload.endDate);
              });

              const matchingRedemptions = payload.includeRedemptions
                ? appState.goldTaelRedemptions.filter((r) => {
                    if (
                      payload.memberId !== 'all' &&
                      Number(r.memberId) !== Number(payload.memberId)
                    ) {
                      return false;
                    }
                    const rDateKey = r.redeemedAtIso
                      ? toLocalDateStr(new Date(r.redeemedAtIso))
                      : '';
                    return isDateKeyInPeriod(
                      rDateKey,
                      payload.startDate,
                      payload.endDate
                    );
                  })
                : [];

              if (matchingOrders.length === 0 && matchingRedemptions.length === 0) {
                showToast('ไม่พบรายการยอดสะสมในช่วงวันที่ที่เลือก', 'info');
                return false;
              }

              const ops: BatchOp[] = [];
              matchingOrders.forEach((ord) => {
                const docId = orderDocIdsRef.current.get(ord.id) || String(ord.id);
                ops.push((b) =>
                  b.update(doc(db, 'shop_orders', docId), {
                    accumulationDeleted: true,
                    accumulationDeletedBy: String(adminName).slice(0, 120),
                    accumulationDeletedAt: nowIso,
                    updatedAt: serverTimestamp(),
                  })
                );
              });
              matchingRedemptions.forEach((r) => {
                const docId =
                  goldTaelRedemptionDocIdsRef.current.get(r.id) || String(r.id);
                ops.push((b) =>
                  b.delete(doc(db, 'gold_tael_redemptions', docId))
                );
              });

              try {
                await commitBatchOps(ops);
                showToast(
                  `ลบข้อมูลยอดสะสมเรียบร้อยแล้ว (${matchingOrders.length} บิล${
                    matchingRedemptions.length > 0
                      ? ` · ${matchingRedemptions.length} ประวัติแลกรางวัล`
                      : ''
                  })`,
                  'success'
                );
                return true;
              } catch (error) {
                handleFirestoreError(error, OperationType.UPDATE, 'shop_orders');
                return false;
              }
            }}
            onCalculateSalaryNow={(rangeStart, rangeEnd, empName) =>
              calculateSalariesFromAttendance(rangeStart, rangeEnd, empName)
            }
            onAddManualWeeklySalary={async (
              empName,
              roleName,
              hours,
              incentive,
              weekDateLabel
            ) => {
              const baseSalary = calculateWeeklyBaseSalary(
                roleName,
                hours,
                appState.rolePaymentRules
              );
              const netAmount = baseSalary + incentive;
              const dateStr =
                weekDateLabel || getSunSatWeekBounds(new Date()).thaiRangeLabel;
              const id = createUniqueIntId();
              const docId = String(id);
              try {
                await setDoc(doc(db, 'salary_records', docId), {
                  workspaceId: WORKSPACE_ID,
                  id,
                  employeeName: empName,
                  role: roleName,
                  hours,
                  baseSalary,
                  incentive,
                  amount: netAmount,
                  isPaid: false,
                  paidAt: '',
                  date: dateStr,
                  sentToSummary: false,
                  actorUid: getStaffActorId(appState.currentUser?.name),
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  `เพิ่มสรุปเงินเดือนรายสัปดาห์ของ ${empName} (${netAmount.toLocaleString(
                    'th-TH'
                  )} ฿) แล้ว รอ Admin กดยืนยันส่งไปหน้าสรุป`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.CREATE,
                  `salary_records/${docId}`
                );
              }
            }}
            onUpdateSalaryRecordHours={async (recId, newHours) => {
              const rec = appState.salaryRecords.find((r) => r.id === recId);
              if (!rec) return;
              const docId = salaryDocIdsRef.current.get(recId) || String(recId);
              const hours = Math.max(0, Number(newHours) || 0);
              const baseSalary = calculateWeeklyBaseSalary(
                rec.role || 'บอดี้การ์ด',
                hours,
                appState.rolePaymentRules
              );
              const amount = baseSalary + Number(rec.incentive || 0);
              try {
                await updateDoc(doc(db, 'salary_records', docId), {
                  role: rec.role || 'บอดี้การ์ด',
                  hours,
                  baseSalary,
                  amount,
                  updatedAt: serverTimestamp(),
                });
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `salary_records/${docId}`
                );
              }
            }}
            onUpdateSalaryRecordBaseSalary={async (recId, newBase) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะตำแหน่ง Admin เท่านั้นที่สามารถแก้ไขยอดฐานเงินเดือนได้',
                  'error'
                );
                return;
              }
              const rec = appState.salaryRecords.find((r) => r.id === recId);
              if (!rec) return;
              const docId = salaryDocIdsRef.current.get(recId) || String(recId);
              const baseSalary = Math.max(0, Math.round(Number(newBase) || 0));
              const amount = baseSalary + Number(rec.incentive || 0);
              try {
                await updateDoc(doc(db, 'salary_records', docId), {
                  role: rec.role || 'บอดี้การ์ด',
                  hours: Number(rec.hours ?? 0),
                  baseSalary,
                  amount,
                  updatedAt: serverTimestamp(),
                });
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `salary_records/${docId}`
                );
              }
            }}
            onUpdateSalaryRecordIncentive={async (recId, newInc) => {
              const rec = appState.salaryRecords.find((r) => r.id === recId);
              if (!rec) return;
              const docId = salaryDocIdsRef.current.get(recId) || String(recId);
              const incentive = Math.max(0, Number(newInc) || 0);
              const baseSal =
                rec.baseSalary !== undefined
                  ? Number(rec.baseSalary)
                  : Number(rec.amount || 0);
              try {
                await updateDoc(doc(db, 'salary_records', docId), {
                  incentive,
                  amount: baseSal + incentive,
                  updatedAt: serverTimestamp(),
                });
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `salary_records/${docId}`
                );
              }
            }}
            onConfirmSendSalaryToSummary={async (recIds) => {
              if (!isFullAdmin || recIds.length === 0) return;
              try {
                const ops: BatchOp[] = recIds.map((recId) => (batch) => {
                  const docId =
                    salaryDocIdsRef.current.get(recId) || String(recId);
                  batch.update(doc(db, 'salary_records', docId), {
                    sentToSummary: true,
                    updatedAt: serverTimestamp(),
                  });
                });
                await commitBatchOps(ops);
                showToast(
                  `ยืนยันส่งข้อมูลสรุปเงินเดือน ${recIds.length} รายการ ไปยังหน้า "1. สรุปเงินเดือน" แล้ว`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  'salary_records'
                );
              }
            }}
            onDeleteSalaryRecord={async (recId) => {
              const docId = salaryDocIdsRef.current.get(recId) || String(recId);
              try {
                await deleteDoc(doc(db, 'salary_records', docId));
                showToast('ลบรายการเงินเดือนแล้ว', 'info');
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.DELETE,
                  `salary_records/${docId}`
                );
              }
            }}
            onClearAttendanceLogs={async () => {
              try {
                const ops: BatchOp[] = appState.attendanceLogs.map(
                  (log) => (batch) => {
                    const docId =
                      attendanceDocIdsRef.current.get(log.id) || String(log.id);
                    batch.delete(doc(db, 'attendance_logs', docId));
                  }
                );
                await commitBatchOps(ops);
                showToast('ล้างประวัติการลงเวลาทำงานเรียบร้อยแล้ว', 'info');
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.DELETE,
                  'attendance_logs'
                );
              }
            }}
            onToggleEmployeePayoutPaid={async (employeeName) => {
              const targetKey = normalizeStaffDisplayName(employeeName).toLowerCase();
              const matching = appState.salaryRecords.filter(
                (r) =>
                  normalizeStaffDisplayName(r.employeeName).toLowerCase() ===
                    targetKey &&
                  (typeof r.sentToSummary === 'boolean'
                    ? r.sentToSummary
                    : Boolean(r.isPaid))
              );
              if (matching.length === 0) return;

              const cleanEmployeeName = normalizeStaffDisplayName(
                matching[0].employeeName
              );
              const allPaid = matching.every((r) => Boolean(r.isPaid));
              try {
                if (allPaid) {
                  if (!isFullAdmin) {
                    showToast(
                      'รายการนี้ติ๊กจ่ายแล้ว หากต้องการยกเลิกต้องให้ Admin เป็นผู้กดยกเลิกเท่านั้น',
                      'error'
                    );
                    return;
                  }
                  const adminIdLabel = currentUserRecord?.id
                    ? `#${currentUserRecord.id}`
                    : '#ADMIN';
                  const adminName = appState.currentUser?.name || 'Admin';
                  const canceledTotal = matching.reduce((sum, r) => {
                    const baseSal =
                      r.baseSalary !== undefined
                        ? Number(r.baseSalary)
                        : Number(r.amount || 0);
                    return sum + baseSal + Number(r.incentive || 0);
                  }, 0);

                  const cancelId = createUniqueIntId();
                  const ops: BatchOp[] = [
                    (batch) => {
                      batch.set(
                        doc(db, 'payout_cancel_logs', String(cancelId)),
                        {
                          workspaceId: WORKSPACE_ID,
                          id: cancelId,
                          timestamp: new Date().toLocaleString('th-TH', {
                            dateStyle: 'short',
                            timeStyle: 'medium',
                          }),
                          adminId: adminIdLabel,
                          adminName,
                          employeeName: cleanEmployeeName,
                          amount: canceledTotal,
                          actorUid: getStaffActorId(adminName),
                          createdAt: serverTimestamp(),
                        }
                      );
                    },
                    ...matching.map((rec) => (batch: ReturnType<typeof writeBatch>) => {
                      const docId =
                        salaryDocIdsRef.current.get(rec.id) || String(rec.id);
                      batch.update(doc(db, 'salary_records', docId), {
                        isPaid: false,
                        paidAt: '',
                        updatedAt: serverTimestamp(),
                      });
                    }),
                  ];
                  await commitBatchOps(ops);
                  showToast(
                    `Admin (${adminIdLabel} ${adminName}) ยกเลิกการจ่ายเงินของ "${cleanEmployeeName}" และบันทึกประวัติแล้ว`,
                    'warning'
                  );
                } else {
                  const paidTimeStr = new Date().toLocaleString('th-TH', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  });
                  const ops: BatchOp[] = matching.map((rec) => (batch) => {
                    const docId =
                      salaryDocIdsRef.current.get(rec.id) || String(rec.id);
                    batch.update(doc(db, 'salary_records', docId), {
                      isPaid: true,
                      paidAt: paidTimeStr,
                      updatedAt: serverTimestamp(),
                    });
                  });
                  await commitBatchOps(ops);
                  showToast(
                    `ติ๊กจ่ายเงินเดือนให้ "${cleanEmployeeName}" เรียบร้อยแล้ว`,
                    'success'
                  );
                }
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.WRITE,
                  'salary_records'
                );
              }
            }}
            onStepLsInventory={async (itemId, delta) => {
              const nextBalances = {
                ...appState.lsInventoryBalances,
                [itemId]: Math.max(
                  0,
                  Number(appState.lsInventoryBalances[itemId] || 0) + delta
                ),
              };
              try {
                await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
                  lsInventoryBalances: nextBalances,
                  updatedAt: serverTimestamp(),
                });
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
              }
            }}
            onSetLsInventory={async (itemId, val) => {
              const nextBalances = {
                ...appState.lsInventoryBalances,
                [itemId]: Math.max(0, Math.floor(Number(val) || 0)),
              };
              try {
                await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
                  lsInventoryBalances: nextBalances,
                  updatedAt: serverTimestamp(),
                });
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
              }
            }}
            onSyncAllLsPurchased={async () => {
              const lsLogs = appState.stockLogs.filter(
                (l) => l.storeId === 'ls_customs'
              );
              if (lsLogs.length === 0) {
                showToast(
                  'ยังไม่มีรายการเบิกซื้อของ LS Customs ในระบบ Stock',
                  'info'
                );
                return;
              }
              const totals: Record<string, number> = {};
              lsLogs.forEach((log) => {
                (log.items || []).forEach((it) => {
                  totals[it.id] = (totals[it.id] || 0) + Number(it.qty || 0);
                });
              });
              try {
                await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
                  lsInventoryBalances: {
                    ...appState.lsInventoryBalances,
                    ...totals,
                  },
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  'ซิงค์ยอดซื้อ Stock LS เข้าจำนวนคงเหลือเรียบร้อยแล้ว',
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
              }
            }}
          />
        )}

        {currentView === 'shop' && (
          <ShopView
            activeShopStore={appState.activeShopStore}
            shopSidebarOpen={appState.shopSidebarOpen}
            activeShopSubTab={appState.activeShopSubTab}
            shopCarts={appState.shopCarts}
            shopDiscounts={appState.shopDiscounts}
            shopSelectedMemberByStore={appState.shopSelectedMemberByStore}
            editingShopOrderId={appState.editingShopOrderId}
            shopOrders={appState.shopOrders}
            customMenus={appState.customMenus}
            customSetMenus={appState.customSetMenus}
            menuPriceOverrides={appState.menuPriceOverrides}
            members={appState.members}
            questConfigs={appState.questConfigs}
            goldTaelConfig={appState.goldTaelConfig}
            customerNameInput={
              appState.activeShopStore
                ? shopCustomerNames[appState.activeShopStore] || ''
                : ''
            }
            bagCount={
              appState.activeShopStore
                ? shopBagCounts[appState.activeShopStore] || 0
                : 0
            }
            onChangeBagCount={(count) => {
              const storeId = appState.activeShopStore;
              if (!storeId) return;
              const safeCount = Math.max(
                0,
                Math.min(10000, Math.floor(Number(count) || 0))
              );
              setShopBagCounts((prev) => ({ ...prev, [storeId]: safeCount }));
            }}
            onChangeCustomerName={(name) => {
              const storeId = appState.activeShopStore;
              if (!storeId) return;
              setShopCustomerNames((prev) => ({ ...prev, [storeId]: name }));
            }}
            onOpenStoreLanding={handleOpenShopLanding}
            onToggleSidebar={() =>
              setAppState((prev) => ({
                ...prev,
                shopSidebarOpen: !prev.shopSidebarOpen,
              }))
            }
            onSelectStore={handleSelectShopStore}
            onSwitchSubTab={(tab: ShopSubTab) =>
              setAppState((prev) => ({ ...prev, activeShopSubTab: tab }))
            }
            onOpenAddMenu={() =>
              setMenuModalState({ open: true, mode: 'shop', editingMenu: null })
            }
            onOpenEditMenu={(menu) =>
              setMenuModalState({ open: true, mode: 'shop', editingMenu: menu })
            }
            onOpenAddSetMenu={() => {
              setEditingSetMenu(null);
              setSetMenuModalOpen(true);
            }}
            onOpenEditSetMenu={(setMenu) => {
              setEditingSetMenu(setMenu);
              setSetMenuModalOpen(true);
            }}
            onOpenMenuPricing={() => setPricingModalOpen(true)}
            onAddMenuToCart={handleAddMenuToCart}
            onAddTropicalSetToCart={handleAddTropicalSetToCart}
            onStepCartRowQty={(uid, delta) => {
              const storeId = appState.activeShopStore;
              setAppState((prev) => {
                const curCart = (prev.shopCarts[storeId] || [])
                  .map((c) => (c.uid === uid ? { ...c, qty: c.qty + delta } : c))
                  .filter((c) => c.qty > 0);
                return {
                  ...prev,
                  shopCarts: { ...prev.shopCarts, [storeId]: curCart },
                };
              });
            }}
            onUpdateCartRowPrice={(uid, newPrice) => {
              const storeId = appState.activeShopStore;
              setAppState((prev) => ({
                ...prev,
                shopCarts: {
                  ...prev.shopCarts,
                  [storeId]: (prev.shopCarts[storeId] || []).map((c) =>
                    c.uid === uid
                      ? { ...c, unitPrice: Math.max(0, Number(newPrice) || 0) }
                      : c
                  ),
                },
              }));
            }}
            onResetCart={() => {
              const storeId = appState.activeShopStore;
              if (!storeId) return;
              setShopCustomerNames((prev) => ({ ...prev, [storeId]: '' }));
              setShopBagCounts((prev) => ({ ...prev, [storeId]: 0 }));
              setAppState((prev) => ({
                ...prev,
                editingShopOrderId: null,
                shopCarts: { ...prev.shopCarts, [storeId]: [] },
                shopSelectedMemberByStore: {
                  ...prev.shopSelectedMemberByStore,
                  [storeId]: '',
                },
                shopDiscounts: {
                  ...prev.shopDiscounts,
                  [storeId]: {
                    ...(prev.shopDiscounts[storeId] || { staffPercent: 20 }),
                    preset: 'none',
                    percent: 0,
                  },
                },
              }));
            }}
            onOpenMemberPicker={() => setMemberPickerOpen(true)}
            onClearSelectedMember={() => {
              const storeId = appState.activeShopStore;
              setAppState((prev) => {
                const disc = prev.shopDiscounts[storeId] || {
                  preset: 'none',
                  percent: 0,
                  staffPercent: 20,
                };
                return {
                  ...prev,
                  shopSelectedMemberByStore: {
                    ...prev.shopSelectedMemberByStore,
                    [storeId]: '',
                  },
                  shopDiscounts: {
                    ...prev.shopDiscounts,
                    [storeId]:
                      disc.preset === 'member'
                        ? { ...disc, preset: 'none', percent: 0 }
                        : disc,
                  },
                };
              });
            }}
            onSetDiscountPreset={(preset, percent) => {
              const storeId = appState.activeShopStore;
              setAppState((prev) => {
                const cur = prev.shopDiscounts[storeId] || {
                  preset: 'none',
                  percent: 0,
                  staffPercent: 20,
                };
                return {
                  ...prev,
                  shopDiscounts: {
                    ...prev.shopDiscounts,
                    [storeId]: {
                      ...cur,
                      preset,
                      percent:
                        preset === 'staff'
                          ? Number(cur.staffPercent ?? 20)
                          : Number(percent || 0),
                    },
                  },
                };
              });
            }}
            onSetStaffDiscountPercent={(val) => {
              const storeId = appState.activeShopStore;
              const num = Math.max(0, Math.min(100, Number(val) || 0));
              setAppState((prev) => {
                const cur = prev.shopDiscounts[storeId] || {
                  preset: 'none',
                  percent: 0,
                  staffPercent: 20,
                };
                return {
                  ...prev,
                  shopDiscounts: {
                    ...prev.shopDiscounts,
                    [storeId]: {
                      ...cur,
                      staffPercent: num,
                      percent: cur.preset === 'staff' ? num : cur.percent,
                    },
                  },
                };
              });
            }}
            onSubmitOrderToKitchen={handleSubmitOrderToKitchen}
            onToggleKitchenChecklistItem={async (orderId, itemId) => {
              const ord = appState.shopOrders.find((o) => o.id === orderId);
              if (!ord) return;
              const docId = orderDocIdsRef.current.get(orderId) || String(orderId);
              const nextChecklist = (ord.checklist || []).map((c) =>
                c.id === itemId ? { ...c, done: !c.done } : c
              );
              try {
                await updateDoc(doc(db, 'shop_orders', docId), {
                  checklist: nextChecklist,
                  updatedAt: serverTimestamp(),
                });
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `shop_orders/${docId}`
                );
              }
            }}
            onMarkOrderCooked={async (orderId) => {
              const ord = appState.shopOrders.find((o) => o.id === orderId);
              if (!ord) return;
              const docId = orderDocIdsRef.current.get(orderId) || String(orderId);
              const nextChecklist = (ord.checklist || []).map((c) => ({
                ...c,
                done: true,
              }));
              try {
                await updateDoc(doc(db, 'shop_orders', docId), {
                  status: 'cooked',
                  checklist: nextChecklist,
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  `ทำอาหารออเดอร์ ${ord.billNo} เสร็จครบทุกรายการแล้ว รอเสิร์ฟ`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `shop_orders/${docId}`
                );
              }
            }}
            onMarkOrderServed={async (orderId) => {
              const ord = appState.shopOrders.find((o) => o.id === orderId);
              if (!ord) return;
              const docId = orderDocIdsRef.current.get(orderId) || String(orderId);
              const nextChecklist = (ord.checklist || []).map((c) => ({
                ...c,
                done: true,
              }));
              try {
                await updateDoc(doc(db, 'shop_orders', docId), {
                  status: 'served',
                  checklist: nextChecklist,
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  `เสิร์ฟออเดอร์ ${ord.billNo} (${ord.customerName}) เรียบร้อยแล้ว รอรับชำระเงิน`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `shop_orders/${docId}`
                );
              }
            }}
            onMarkOrderPaid={async (orderId) => {
              const ord = appState.shopOrders.find((o) => o.id === orderId);
              if (!ord) return;
              const docId = orderDocIdsRef.current.get(orderId) || String(orderId);
              try {
                await updateDoc(doc(db, 'shop_orders', docId), {
                  status: 'paid',
                  paidAt: new Date().toISOString(),
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  `รับชำระเงินบิล ${ord.billNo} (${Number(
                    ord.grandTotal || 0
                  ).toLocaleString('th-TH')} ฿) ลงบัญชีรายได้ร้านแล้ว`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `shop_orders/${docId}`
                );
              }
            }}
            onOpenKitchenEditModal={(ord) => setKitchenEditingOrder(ord)}
            onOpenKitchenDeleteModal={(ord) => setKitchenDeletingOrder(ord)}
          />
        )}

        {currentView === 'quest' && canAccessQuest && (
          <QuestView
            allowedStores={allowedPnlStores}
            isFullAdmin={isFullAdmin}
            questConfigs={appState.questConfigs}
            shopOrders={appState.shopOrders}
            onSaveStoreQuestConfig={async (nextCfg) => {
              if (
                !canAccessQuest ||
                (!isFullAdmin &&
                  !(
                    Array.isArray(allowedPnlStores) &&
                    allowedPnlStores.includes(nextCfg.storeId)
                  ))
              ) {
                showToast('คุณไม่มีสิทธิ์แก้ไข Quest ของร้านนี้', 'error');
                return false;
              }
              const sanitized = sanitizeStoreQuestConfig({
                ...nextCfg,
                updatedAtIso: new Date().toISOString(),
                updatedBy: appState.currentUser?.name || 'Admin',
              });
              const baseList = mergeQuestConfigs(appState.questConfigs);
              const exists = baseList.some(
                (q) => q.storeId === sanitized.storeId
              );
              const nextConfigs = exists
                ? baseList.map((q) =>
                    q.storeId === sanitized.storeId ? sanitized : q
                  )
                : [...baseList, sanitized];

              try {
                await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
                  questConfigs: nextConfigs,
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  `${sanitized.enabled ? 'เปิด' : 'ปิด'}และบันทึก Quest ร้าน ${getStoreObj(sanitized.storeId).name} (เป้า ${sanitized.targetAmount.toLocaleString('th-TH')} ฿) แล้ว`,
                  'success'
                );
                return true;
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
                return false;
              }
            }}
          />
        )}

        {currentView === 'stock' && (
          <StockView
            activeStockStore={appState.activeStockStore}
            stockSidebarOpen={appState.stockSidebarOpen}
            stockQuantities={appState.stockQuantities}
            stockMenuCounts={appState.stockMenuCounts}
            stockLogs={appState.stockLogs}
            stockHistoryFilter={appState.stockHistoryFilter}
            customMenus={appState.customMenus}
            customStockItems={appState.customStockItems}
            menuPriceOverrides={appState.menuPriceOverrides}
            currentUserName={appState.currentUser?.name || ''}
            isEventPurchase={Boolean(
              appState.activeStockStore &&
                stockEventPurchaseByStore[appState.activeStockStore]
            )}
            onToggleEventPurchase={() => {
              const storeId = appState.activeStockStore;
              if (!storeId) return;
              setStockEventPurchaseByStore((prev) => ({
                ...prev,
                [storeId]: !prev[storeId],
              }));
            }}
            onOpenStoreLanding={() =>
              setAppState((prev) => ({ ...prev, activeStockStore: '' }))
            }
            onToggleSidebar={() =>
              setAppState((prev) => ({
                ...prev,
                stockSidebarOpen: !prev.stockSidebarOpen,
              }))
            }
            onSelectStore={(storeId) =>
              setAppState((prev) => ({
                ...prev,
                activeStockStore: storeId,
                stockSidebarOpen: false,
              }))
            }
            onOpenAddMenuRecipe={() =>
              setMenuModalState({ open: true, mode: 'stock', editingMenu: null })
            }
            onOpenEditMenuRecipe={(menu) =>
              setMenuModalState({ open: true, mode: 'stock', editingMenu: menu })
            }
            onOpenAddMaterial={() => {
              setEditingMaterial(null);
              setMaterialModalOpen(true);
            }}
            onOpenEditMaterial={(item) => {
              setEditingMaterial(item);
              setMaterialModalOpen(true);
            }}
            onAdjustMenuQty={(menuId, delta) => {
              const storeId = appState.activeStockStore;
              setAppState((prev) => {
                const curMap = prev.stockMenuCounts[storeId] || {};
                const nextQty = Math.max(0, Number(curMap[menuId] || 0) + delta);
                return {
                  ...prev,
                  stockMenuCounts: {
                    ...prev.stockMenuCounts,
                    [storeId]: { ...curMap, [menuId]: nextQty },
                  },
                };
              });
            }}
            onStepStockQty={(itemId, delta) => {
              const storeId = appState.activeStockStore;
              setAppState((prev) => {
                const curMap = prev.stockQuantities[storeId] || {};
                const nextQty = Math.max(0, Number(curMap[itemId] || 0) + delta);
                return {
                  ...prev,
                  stockQuantities: {
                    ...prev.stockQuantities,
                    [storeId]: { ...curMap, [itemId]: nextQty },
                  },
                };
              });
            }}
            onUpdateStockQty={(itemId, val) => {
              const storeId = appState.activeStockStore;
              setAppState((prev) => ({
                ...prev,
                stockQuantities: {
                  ...prev.stockQuantities,
                  [storeId]: {
                    ...(prev.stockQuantities[storeId] || {}),
                    [itemId]: Math.max(0, Math.floor(Number(val) || 0)),
                  },
                },
              }));
            }}
            onResetQuantities={() => {
              const storeId = appState.activeStockStore;
              if (!storeId) return;
              setAppState((prev) => ({
                ...prev,
                stockQuantities: { ...prev.stockQuantities, [storeId]: {} },
                stockMenuCounts: { ...prev.stockMenuCounts, [storeId]: {} },
              }));
              setStockEventPurchaseByStore((prev) => ({
                ...prev,
                [storeId]: false,
              }));
              showToast('รีเฟรชเคลียร์จำนวนรายการทั้งหมดเรียบร้อยแล้ว', 'info');
            }}
            onOpenStockAiModal={() => {
              setStockAiModalOpen(true);
            }}
            onOpenConfirmPreview={handleOpenStockConfirmPreview}
            onSetHistoryFilter={(mode: StockHistoryFilter) =>
              setAppState((prev) => ({ ...prev, stockHistoryFilter: mode }))
            }
            onViewSavedReceipt={(logId) => {
              const log = appState.stockLogs.find((l) => l.id === logId);
              if (!log) return;
              const dataUrl = buildStockReceiptCanvasDataUrl(log);
              setReceiptModalState({
                open: true,
                title: `ใบสรุปรายการ (${log.storeName})`,
                subtitle: `บันทึกเมื่อ ${log.dateTime} โดย ${log.requester}`,
                imageUrl: dataUrl,
                isPreviewConfirm: false,
              });
            }}
            onCopySavedReceipt={async (logId) => {
              const log = appState.stockLogs.find((l) => l.id === logId);
              if (!log) return;
              const dataUrl = buildStockReceiptCanvasDataUrl(log);
              const ok = await copyImageDataUrlToClipboard(dataUrl);
              showToast(
                ok
                  ? 'คัดลอกรูปภาพใบสรุปรายการลง Clipboard แล้ว'
                  : 'ไม่สามารถคัดลอกอัตโนมัติได้ กรุณากดดูรูป',
                ok ? 'success' : 'warning'
              );
            }}
            onRequestDeleteLog={async (logId) => {
              const targetLog = appState.stockLogs.find((l) => l.id === logId);
              const docId = stockDocIdsRef.current.get(logId) || String(logId);
              const requester = appState.currentUser?.name || targetLog?.requester || 'พนักงาน';
              try {
                await updateDoc(doc(db, 'stock_logs', docId), {
                  pendingDelete: true,
                  updatedAt: serverTimestamp(),
                });
                await createAdminNotification({
                  type: 'stock_delete_request',
                  title: 'พนักงานแจ้งลบบิล Stock',
                  message: `${requester} แจ้งขอลบบิล Stock ร้าน ${targetLog?.storeName || ''} ยอด ${Number(targetLog?.grandTotal || 0).toLocaleString('th-TH')} ฿`,
                  targetId: logId,
                  storeId: targetLog?.storeId,
                  storeName: targetLog?.storeName,
                  requestedBy: requester,
                });
                if (isFullAdmin) {
                  setAdminDeleteStockId(logId);
                }
                showToast(
                  isFullAdmin
                    ? 'เปิดหน้าต่างยืนยันลบบิล Stock แล้ว'
                    : 'ส่งคำขอลบบิล Stock ไปยังกระดิ่งแจ้งเตือน Admin แล้ว',
                  'warning'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `stock_logs/${docId}`
                );
              }
            }}
            onOpenAdminDeleteModal={(logId) => setAdminDeleteStockId(logId)}
          />
        )}

        {currentView === 'member' && (
          <MemberView
            members={appState.members}
            statusFilter={appState.memberStatusFilter}
            isFullAdmin={isFullAdmin}
            onSetStatusFilter={(status: MemberStatusFilter) =>
              setAppState((prev) => ({ ...prev, memberStatusFilter: status }))
            }
            onUpdateMemberPin={(memberId, newPin) =>
              handleUpdateMemberPin(memberId, newPin, undefined, false)
            }
            onRegisterMember={async (name, phone, useWangpass) => {
              const startTier = useWangpass ? 'BLACK' : 'VVIP';
              const expiresDate = new Date(
                Date.now() + 30 * 24 * 60 * 60 * 1000
              ).toISOString();
              const code =
                '#MEM-' + String(Math.floor(1000 + Math.random() * 9000));
              const id = createUniqueIntId();
              const docId = String(id);
              try {
                await setDoc(doc(db, 'members', docId), {
                  workspaceId: WORKSPACE_ID,
                  id,
                  code,
                  name,
                  phone,
                  tier: startTier,
                  expiresAt: expiresDate,
                  actorUid: getStaffActorId(appState.currentUser?.name),
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  `สมัครสมาชิก ${name} (${startTier} MEMBER) เรียบร้อยแล้ว`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.CREATE,
                  `members/${docId}`
                );
              }
            }}
            onRenewMember={async (memberId) => {
              const tierOrder: ('VVIP' | 'SILVER' | 'GOLD' | 'RED' | 'BLACK')[] = [
                'VVIP',
                'SILVER',
                'GOLD',
                'RED',
                'BLACK',
              ];
              const m = appState.members.find((item) => item.id === memberId);
              if (!m) return;
              const currentIdx = tierOrder.indexOf(m.tier);
              const nextTier =
                currentIdx >= 0 && currentIdx < tierOrder.length - 1
                  ? tierOrder[currentIdx + 1]
                  : 'BLACK';
              const baseTime = Math.max(
                Date.now(),
                new Date(m.expiresAt).getTime()
              );
              const nextExp = new Date(
                baseTime + 30 * 24 * 60 * 60 * 1000
              ).toISOString();
              const docId =
                memberDocIdsRef.current.get(memberId) || String(memberId);

              try {
                await updateDoc(doc(db, 'members', docId), {
                  tier: nextTier,
                  expiresAt: nextExp,
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  `ต่ออายุ 1 เดือนให้ ${m.name} อัปเกรดเป็น ${nextTier} MEMBER เรียบร้อยแล้ว`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `members/${docId}`
                );
              }
            }}
            onUpgradeWangpass={async (memberId) => {
              const m = appState.members.find((item) => item.id === memberId);
              if (!m) return;
              const baseTime = Math.max(
                Date.now(),
                new Date(m.expiresAt).getTime()
              );
              const nextExp = new Date(
                baseTime + 30 * 24 * 60 * 60 * 1000
              ).toISOString();
              const docId =
                memberDocIdsRef.current.get(memberId) || String(memberId);

              try {
                await updateDoc(doc(db, 'members', docId), {
                  tier: 'BLACK',
                  expiresAt: nextExp,
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  `ใช้สิทธิ์ Wangpass อัปเกรด ${m.name} เป็น BLACK MEMBER (30%) แล้ว`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `members/${docId}`
                );
              }
            }}
            onDeleteMember={async (memberId) => {
              const docId =
                memberDocIdsRef.current.get(memberId) || String(memberId);
              try {
                await deleteDoc(doc(db, 'members', docId));
                showToast('ลบข้อมูลสมาชิกออกจากระบบแล้ว', 'info');
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.DELETE,
                  `members/${docId}`
                );
              }
            }}
          />
        )}

        {currentView === 'pnl' && canAccessPnL && (
          <PnLView
            allowedStores={allowedPnlStores}
            shopOrders={appState.shopOrders}
            stockLogs={appState.stockLogs}
            stockDeleteLogs={appState.stockDeleteLogs}
            bagLogs={appState.bagLogs}
            weeklyProfitShares={appState.weeklyProfitShares}
            weeklyPosSaleSubmissions={appState.weeklyPosSaleSubmissions}
            weeklyShareRules={appState.weeklyShareRules}
            users={appState.users}
            isFullAdmin={isFullAdmin}
            pnlDatePreset={appState.pnlDatePreset}
            onSetDatePreset={(preset: PnLDatePreset) =>
              setAppState((prev) => ({ ...prev, pnlDatePreset: preset }))
            }
            onSaveWeeklyShareRules={async (nextRules) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะตำแหน่ง Admin เท่านั้นที่สามารถแก้ไขกติกาส่วนแบ่งได้',
                  'error'
                );
                return;
              }
              try {
                await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
                  weeklyShareRules: structuredClone(nextRules),
                  updatedAt: serverTimestamp(),
                });
                showToast(
                  'บันทึกอัตราส่วนแบ่งและรายชื่อผู้รับเงินเรียบร้อยแล้ว',
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
              }
            }}
            onEditShopOrder={(orderId) => {
              const ord = appState.shopOrders.find((o) => o.id === orderId);
              if (!ord) return;
              const pct = Math.max(
                0,
                Math.min(100, Number(ord.discountPercent || 0))
              );
              const lbl = String(ord.discountLabel || '');
              let preset = 'none';
              if (lbl.includes('พนักงาน')) {
                preset = 'staff';
              } else if (ord.memberId && pct > 0) {
                preset = 'member';
              } else if (pct === 0) {
                preset = 'none';
              } else if ([10, 15, 20, 25, 30].includes(pct)) {
                preset = `wang${pct}`;
              } else {
                preset = 'staff';
              }
              setShopCustomerNames((prev) => ({
                ...prev,
                [ord.storeId]: ord.customerName || '',
              }));
              setShopBagCounts((prev) => ({
                ...prev,
                [ord.storeId]: Math.max(0, Number(ord.bagCount || 0)),
              }));
              setAppState((prev) => ({
                ...prev,
                activeShopStore: ord.storeId,
                activeShopSubTab: 'order',
                editingShopOrderId: ord.id,
                shopCarts: {
                  ...prev.shopCarts,
                  [ord.storeId]: structuredClone(ord.items || []),
                },
                shopSelectedMemberByStore: {
                  ...prev.shopSelectedMemberByStore,
                  [ord.storeId]: ord.memberId || '',
                },
                shopDiscounts: {
                  ...prev.shopDiscounts,
                  [ord.storeId]: {
                    preset,
                    percent: pct,
                    staffPercent:
                      preset === 'staff'
                        ? pct
                        : (prev.shopDiscounts[ord.storeId]?.staffPercent ?? 20),
                  },
                },
              }));
              setCurrentView('shop');
              showToast(`โหลดบิล ${ord.billNo} กลับมาแก้ไขแล้ว`, 'info');
            }}
            onDeleteShopOrder={async (orderId) => {
              if (!isFullAdmin) {
                await handleRequestDeletePosOrder(orderId);
                return;
              }
              const ord = appState.shopOrders.find((o) => o.id === orderId);
              const docId = orderDocIdsRef.current.get(orderId) || String(orderId);
              try {
                await deleteDoc(doc(db, 'shop_orders', docId));
                await resolveAdminNotificationsByFilter(
                  (n) =>
                    n.type === 'pos_delete_request' &&
                    Number(n.targetId) === Number(orderId)
                );
                showToast(
                  `ลบบิล ${ord?.billNo || ''} ออกจากระบบงบกำไรขาดทุนเรียบร้อยแล้ว`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.DELETE,
                  `shop_orders/${docId}`
                );
              }
            }}
            onViewStockReceipt={(logId) => {
              const log = appState.stockLogs.find((l) => l.id === logId);
              if (!log) return;
              const dataUrl = buildStockReceiptCanvasDataUrl(log);
              setReceiptModalState({
                open: true,
                title: `ใบสรุปรายการ (${log.storeName})`,
                subtitle: `บันทึกเมื่อ ${log.dateTime} โดย ${log.requester}`,
                imageUrl: dataUrl,
                isPreviewConfirm: false,
              });
            }}
            onRequestDeleteStockLog={async (logId) => {
              const targetLog = appState.stockLogs.find((l) => l.id === logId);
              const docId = stockDocIdsRef.current.get(logId) || String(logId);
              const requester = appState.currentUser?.name || targetLog?.requester || 'พนักงาน';
              try {
                await updateDoc(doc(db, 'stock_logs', docId), {
                  pendingDelete: true,
                  updatedAt: serverTimestamp(),
                });
                await createAdminNotification({
                  type: 'stock_delete_request',
                  title: 'พนักงานแจ้งลบบิล Stock',
                  message: `${requester} แจ้งขอลบบิล Stock ร้าน ${targetLog?.storeName || ''} ยอด ${Number(targetLog?.grandTotal || 0).toLocaleString('th-TH')} ฿`,
                  targetId: logId,
                  storeId: targetLog?.storeId,
                  storeName: targetLog?.storeName,
                  requestedBy: requester,
                });
                showToast(
                  'ส่งคำขออนุมัติลบบิล Stock ไปยังกระดิ่ง Admin แล้ว',
                  'warning'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `stock_logs/${docId}`
                );
              }
            }}
            onCancelPendingStockLog={async (logId) => {
              const docId = stockDocIdsRef.current.get(logId) || String(logId);
              try {
                await updateDoc(doc(db, 'stock_logs', docId), {
                  pendingDelete: false,
                  updatedAt: serverTimestamp(),
                });
                await resolveAdminNotificationsByFilter(
                  (n) =>
                    n.type === 'stock_delete_request' &&
                    Number(n.targetId) === Number(logId)
                );
                showToast('ยกเลิกคำขอลบบิล Stock แล้ว', 'info');
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `stock_logs/${docId}`
                );
              }
            }}
            onApproveDeleteStockLog={async (logId) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะตำแหน่ง Admin เท่านั้นที่สามารถอนุมัติลบบิลถาวรได้',
                  'error'
                );
                return;
              }
              const targetLog = appState.stockLogs.find((l) => l.id === logId);
              if (!targetLog) return;
              if (!targetLog.pendingDelete) {
                showToast(
                  'บิลนี้ยังไม่ได้แจ้งขอลบ กรุณากด "แจ้งขอลบบิล" ก่อนอนุมัติลบ',
                  'warning'
                );
                return;
              }
              const docId = stockDocIdsRef.current.get(logId) || String(logId);
              const cancellerName = appState.currentUser?.name || 'Admin';
              const delLogId = createUniqueIntId();
              const cancelledAtStr = new Date().toLocaleString('th-TH', {
                dateStyle: 'short',
                timeStyle: 'short',
              });
              try {
                const batch = writeBatch(db);
                batch.delete(doc(db, 'stock_logs', docId));
                batch.set(doc(db, 'stock_delete_logs', String(delLogId)), {
                  workspaceId: WORKSPACE_ID,
                  id: delLogId,
                  stockLogId: targetLog.id,
                  storeId: targetLog.storeId,
                  storeName: targetLog.storeName,
                  requester: targetLog.requester,
                  dateTime: targetLog.dateTime,
                  totalPieces: Number(targetLog.totalPieces || 0),
                  grandTotal: Number(targetLog.grandTotal || 0),
                  cancelledBy: cancellerName,
                  note: `ยกเลิก โดย ${cancellerName}`,
                  cancelledAt: cancelledAtStr,
                  actorUid: getStaffActorId(cancellerName),
                  createdAt: serverTimestamp(),
                });
                await batch.commit();
                await resolveAdminNotificationsByFilter(
                  (n) =>
                    n.type === 'stock_delete_request' &&
                    Number(n.targetId) === Number(logId)
                );
                showToast(
                  `อนุมัติลบ Bill Stock และบันทึก "ยกเลิก โดย ${cancellerName}" แล้ว`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.DELETE,
                  `stock_logs/${docId}`
                );
              }
            }}
            onAddBagLog={async (storeId, bagCount, dateKey, note) => {
              const safeCount = Math.max(
                1,
                Math.min(10000, Math.floor(Number(bagCount) || 0))
              );
              const safeStoreId =
                allowedPnlStores === 'all'
                  ? storeId
                  : Array.isArray(allowedPnlStores) &&
                      allowedPnlStores.length > 0
                    ? allowedPnlStores.includes(storeId)
                      ? storeId
                      : allowedPnlStores[0]
                    : storeId;
              const storeObj = getStoreObj(safeStoreId);
              const logId = createUniqueIntId();
              const docId = String(logId);
              const recordedBy = appState.currentUser?.name || 'Admin';
              const totalCost = safeCount * BAG_UNIT_PRICE;
              try {
                await setDoc(doc(db, 'bag_logs', docId), {
                  workspaceId: WORKSPACE_ID,
                  id: logId,
                  storeId: safeStoreId,
                  storeName: storeObj.name,
                  bagCount: safeCount,
                  unitPrice: BAG_UNIT_PRICE,
                  totalCost,
                  dateKey: String(dateKey || '').slice(0, 32),
                  note: String(note || '').trim().slice(0, 200),
                  recordedBy,
                  actorUid: getStaffActorId(recordedBy),
                  createdAt: serverTimestamp(),
                });
                showToast(
                  `บันทึกค่าใช้จ่ายถุง ${safeStoreId ? storeObj.name : ''} จำนวน ${safeCount.toLocaleString('th-TH')} ใบ (${totalCost.toLocaleString('th-TH')} ฿) แล้ว`,
                  'success'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.CREATE,
                  `bag_logs/${docId}`
                );
              }
            }}
            onDeleteBagLog={async (logId) => {
              const docId = bagLogDocIdsRef.current.get(logId) || String(logId);
              try {
                await deleteDoc(doc(db, 'bag_logs', docId));
                showToast('ลบรายการค่าใช้จ่ายถุงเรียบร้อยแล้ว', 'info');
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.DELETE,
                  `bag_logs/${docId}`
                );
              }
            }}
            onConfirmWeeklyProfitShare={async (draft) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะตำแหน่ง Admin เท่านั้นที่สามารถยืนยันสรุปงบกำไรขาดทุนรายสัปดาห์ได้',
                  'error'
                );
                return false;
              }
              const safeNum = (v: unknown) => {
                const n = Number(v);
                return Number.isFinite(n) ? n : 0;
              };
              const shareId = createUniqueIntId();
              const docId = String(shareId);
              const confirmedBy =
                String(appState.currentUser?.name || 'Admin').trim().slice(0, 120) ||
                'Admin';
              const confirmedAt = new Date()
                .toLocaleString('th-TH', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
                .slice(0, 80);
              const cleanStores = structuredClone(draft.stores || []).map((st) => ({
                ...st,
                posRevenue: safeNum(st.posRevenue),
                stockCost: safeNum(st.stockCost),
                bagCost: safeNum(st.bagCost),
                bagCount: Math.max(0, Math.floor(safeNum(st.bagCount))),
                totalCost: safeNum(st.totalCost),
                netProfit: safeNum(st.netProfit),
                divisor: Math.max(1, Math.floor(safeNum(st.divisor) || 1)),
                sharePerPerson: safeNum(st.sharePerPerson),
                isEqualSplit: st.isEqualSplit !== false,
                recipients: Array.isArray(st.recipients) ? st.recipients : [],
                recipientShares: Array.isArray(st.recipientShares)
                  ? st.recipientShares.map((rs) => ({
                      name: String(rs.name || ''),
                      percent: safeNum(rs.percent),
                      amount: safeNum(rs.amount),
                    }))
                  : [],
              }));
              const cleanRecipients = structuredClone(
                draft.recipientTotals || []
              ).map((rec) => ({
                name: String(rec.name || ''),
                totalShare: safeNum(rec.totalShare),
                breakdown: Array.isArray(rec.breakdown)
                  ? rec.breakdown.map((b) => ({
                      storeId: String(b.storeId || ''),
                      storeName: String(b.storeName || ''),
                      amount: safeNum(b.amount),
                    }))
                  : [],
              }));
              const rangeLabel =
                String(draft.rangeLabel || '').trim().slice(0, 120) ||
                'ทั้งหมดในระบบ';
              const newShareRecord: WeeklyProfitShare = {
                id: shareId,
                startDate: String(draft.startDate || '').slice(0, 32),
                endDate: String(draft.endDate || '').slice(0, 32),
                rangeLabel,
                stores: cleanStores,
                recipientTotals: cleanRecipients,
                totalPosRevenue: Math.max(0, safeNum(draft.totalPosRevenue)),
                totalStockCost: Math.max(0, safeNum(draft.totalStockCost)),
                totalBagCost: Math.max(0, safeNum(draft.totalBagCost)),
                totalNetProfit: safeNum(draft.totalNetProfit),
                confirmedBy,
                confirmedAt,
              };
              try {
                await setDoc(doc(db, 'weekly_profit_shares', docId), {
                  workspaceId: WORKSPACE_ID,
                  ...newShareRecord,
                  actorUid: getStaffActorId(confirmedBy),
                  createdAt: serverTimestamp(),
                });
                weeklyShareDocIdsRef.current.set(shareId, docId);
                setAppState((prev) => {
                  const exists = prev.weeklyProfitShares.some(
                    (s) => s.id === shareId
                  );
                  if (exists) return prev;
                  return {
                    ...prev,
                    weeklyProfitShares: [
                      newShareRecord,
                      ...prev.weeklyProfitShares,
                    ],
                  };
                });
                showToast(
                  `ยืนยันบันทึกงบกำไรขาดทุน Week (${rangeLabel}) ลงระบบเรียบร้อยแล้ว`,
                  'success'
                );
                return true;
              } catch (error) {
                console.error(
                  'Save weekly_profit_shares failed:',
                  error
                );
                showToast(
                  'ไม่สามารถบันทึกสรุปงบรายสัปดาห์ได้ กรุณาลองใหม่อีกครั้ง',
                  'error'
                );
                return false;
              }
            }}
            onDeleteWeeklyProfitShare={async (shareId) => {
              if (!isFullAdmin) {
                showToast(
                  'เฉพาะตำแหน่ง Admin เท่านั้นที่สามารถลบบันทึกสรุปงบรายสัปดาห์ได้',
                  'error'
                );
                return;
              }
              const docId =
                weeklyShareDocIdsRef.current.get(shareId) || String(shareId);
              const deleterName =
                String(appState.currentUser?.name || 'Admin').trim().slice(0, 120) ||
                'Admin';
              const deletedAt = new Date()
                .toLocaleString('th-TH', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
                .slice(0, 80);
              try {
                await updateDoc(doc(db, 'weekly_profit_shares', docId), {
                  isDeleted: true,
                  deletedBy: deleterName,
                  deletedAt,
                  updatedAt: serverTimestamp(),
                });
                setAppState((prev) => ({
                  ...prev,
                  weeklyProfitShares: prev.weeklyProfitShares.map((s) =>
                    s.id === shareId
                      ? { ...s, isDeleted: true, deletedBy: deleterName, deletedAt }
                      : s
                  ),
                }));
                showToast(
                  `ลบประวัติสรุปงบกำไรขาดทุนรายสัปดาห์แล้ว (บันทึกผู้ลบ: ${deleterName})`,
                  'info'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `weekly_profit_shares/${docId}`
                );
              }
            }}
            onSubmitWeeklyPosSale={async (payload) => {
              const incomingOrders = (payload.orders || []).filter(
                (o) => o && o.status === 'paid'
              );
              if (incomingOrders.length === 0) {
                showToast('กรุณาเลือกบิล POS อย่างน้อย 1 บิลก่อนกดส่งยอด', 'error');
                return false;
              }
              const actorName =
                String(appState.currentUser?.name || 'พนักงาน').trim().slice(0, 120) ||
                'พนักงาน';
              const now = new Date();
              const nowDisplay = now
                .toLocaleString('th-TH', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
                .slice(0, 80);

              const existingSub = payload.targetSubmissionId
                ? appState.weeklyPosSaleSubmissions.find(
                    (s) => Number(s.id) === Number(payload.targetSubmissionId)
                  ) || null
                : null;

              const orderById = new Map<number, ShopOrder>();
              (appState.shopOrders || []).forEach((o) => {
                if (o.status === 'paid') {
                  orderById.set(Number(o.id), o);
                }
              });

              const combinedOrderIdSet = new Set<number>();
              if (existingSub) {
                (existingSub.orderIds || []).forEach((id) =>
                  combinedOrderIdSet.add(Number(id))
                );
              }
              let newlyAddedCount = 0;
              incomingOrders.forEach((o) => {
                const oid = Number(o.id);
                if (!combinedOrderIdSet.has(oid)) {
                  newlyAddedCount += 1;
                }
                combinedOrderIdSet.add(oid);
                orderById.set(oid, o);
              });

              if (existingSub && newlyAddedCount === 0) {
                showToast(
                  'บิลที่เลือกทั้งหมดถูกรวมอยู่ในรอบส่งยอดนี้แล้ว (กรุณาเลือกบิลอื่นเพิ่มเติม)',
                  'info'
                );
                return false;
              }

              if (combinedOrderIdSet.size > 500) {
                showToast(
                  'จำนวนบิลรวมต่อรอบส่งยอดสูงสุด 500 บิล กรุณาแยกส่งรอบใหม่',
                  'error'
                );
                return false;
              }

              const combinedOrders = Array.from(combinedOrderIdSet)
                .map((id) => orderById.get(id))
                .filter((o): o is ShopOrder => Boolean(o))
                .sort((a, b) => Number(b.id) - Number(a.id));

              if (combinedOrders.length === 0) {
                showToast('ไม่พบข้อมูลบิล POS ที่สามารถส่งยอดได้', 'error');
                return false;
              }

              const billNos = combinedOrders.map((o, idx) =>
                String(o.billNo || `BILL-${o.id || idx + 1}`).slice(0, 40)
              );
              const storeAgg = new Map<string, WeeklyPosSaleStoreEntry>();
              let posStoreRevenue = 0;
              let memberRevenue = 0;
              let discountAmount = 0;
              let bagCount = 0;
              let bagCost = 0;
              let grandTotal = 0;

              combinedOrders.forEach((o) => {
                const sp = splitShopOrderRevenue(o);
                const ordBagCount = Math.max(0, Math.floor(Number(o.bagCount || 0)));
                const ordBagCost = Math.max(
                  0,
                  Number(
                    o.bagCost !== undefined ? o.bagCost : ordBagCount * BAG_UNIT_PRICE
                  )
                );
                const ordDisc = Math.max(0, Number(o.discountAmount || 0));
                const ordGrand = Math.max(0, Number(o.grandTotal || 0));

                posStoreRevenue += sp.posStoreRevenue;
                memberRevenue += sp.memberTotalRevenue;
                discountAmount += ordDisc;
                bagCount += ordBagCount;
                bagCost += ordBagCost;
                grandTotal += ordGrand;

                const sid = String(o.storeId || 'unknown').slice(0, 64);
                const sname = String(o.storeName || sid).slice(0, 120);
                const cur = storeAgg.get(sid) || {
                  storeId: sid,
                  storeName: sname,
                  billCount: 0,
                  posStoreRevenue: 0,
                  memberRevenue: 0,
                  discountAmount: 0,
                  bagCount: 0,
                  bagCost: 0,
                  grandTotal: 0,
                };
                cur.billCount += 1;
                cur.posStoreRevenue += sp.posStoreRevenue;
                cur.memberRevenue += sp.memberTotalRevenue;
                cur.discountAmount += ordDisc;
                cur.bagCount += ordBagCount;
                cur.bagCost += ordBagCost;
                cur.grandTotal += ordGrand;
                storeAgg.set(sid, cur);
              });

              const storeBreakdown = Array.from(storeAgg.values()).map((st) => ({
                ...st,
                posStoreRevenue: Math.round(st.posStoreRevenue * 100) / 100,
                memberRevenue: Math.round(st.memberRevenue * 100) / 100,
                discountAmount: Math.round(st.discountAmount * 100) / 100,
                bagCost: Math.round(st.bagCost * 100) / 100,
                grandTotal: Math.round(st.grandTotal * 100) / 100,
              }));

              const safePosStoreRevenue = Math.round(posStoreRevenue * 100) / 100;
              const safeMemberRevenue = Math.round(memberRevenue * 100) / 100;
              const safeDiscountAmount = Math.round(discountAmount * 100) / 100;
              const safeBagCost = Math.round(bagCost * 100) / 100;
              const safeGrandTotal = Math.round(grandTotal * 100) / 100;

              const cleanWeekLabel =
                String(payload.weekLabel || '').trim().slice(0, 160) ||
                'ยอดขาย POS ประจำสัปดาห์';
              const cleanNote = String(payload.note || '').trim().slice(0, 240);
              const distinctStoreNames = Array.from(
                new Set(storeBreakdown.map((s) => s.storeName))
              );
              const resolvedStoreId =
                storeBreakdown.length === 1
                  ? storeBreakdown[0].storeId
                  : String(payload.storeId || 'all').slice(0, 64) || 'all';
              const resolvedStoreName =
                distinctStoreNames.length === 1
                  ? distinctStoreNames[0]
                  : String(payload.storeName || `รวม ${distinctStoreNames.length} ร้าน`).slice(
                      0,
                      120
                    );

              try {
                if (existingSub) {
                  const docId =
                    weeklyPosSaleDocIdsRef.current.get(existingSub.id) ||
                    String(existingSub.id);
                  const orderIds = combinedOrders.map((o) => Number(o.id));
                  const mergedNote = cleanNote || existingSub.note || '';
                  const updateFields: Record<string, unknown> = {
                    orderIds,
                    billNos,
                    billCount: combinedOrders.length,
                    posStoreRevenue: safePosStoreRevenue,
                    memberRevenue: safeMemberRevenue,
                    discountAmount: safeDiscountAmount,
                    bagCount,
                    bagCost: safeBagCost,
                    grandTotal: safeGrandTotal,
                    storeBreakdown,
                    storeId: resolvedStoreId,
                    storeName: resolvedStoreName,
                    hasAdditionalBills: true,
                    lastAddedBy: actorName,
                    lastAddedAt: nowDisplay,
                    updatedAt: serverTimestamp(),
                  };
                  if (mergedNote) {
                    updateFields.note = mergedNote;
                  }
                  await updateDoc(doc(db, 'weekly_pos_sales', docId), updateFields);
                  const imageUrl = buildWeeklyPosSaleReceiptCanvasDataUrl({
                    weekLabel: existingSub.weekLabel,
                    storeName: resolvedStoreName,
                    submittedBy: existingSub.submittedBy,
                    submittedAt: nowDisplay,
                    billCount: combinedOrders.length,
                    billNos,
                    posStoreRevenue: safePosStoreRevenue,
                    memberRevenue: safeMemberRevenue,
                    discountAmount: safeDiscountAmount,
                    bagCount,
                    bagCost: safeBagCost,
                    grandTotal: safeGrandTotal,
                    note: mergedNote,
                    hasAdditionalBills: true,
                    storeBreakdown,
                  });
                  const copied = imageUrl
                    ? await copyImageDataUrlToClipboard(imageUrl)
                    : false;
                  if (imageUrl) {
                    setReceiptModalState({
                      open: true,
                      title: 'ส่งบิลเพิ่มเติมยอดขาย POS ประจำสัปดาห์แล้ว',
                      subtitle: `${existingSub.weekLabel} · เพิ่มอีก ${newlyAddedCount} บิล (รวม ${combinedOrders.length} บิล)`,
                      imageUrl,
                      isPreviewConfirm: false,
                    });
                  }
                  showToast(
                    copied
                      ? `เพิ่มอีก ${newlyAddedCount} บิลเข้ารอบ "${existingSub.weekLabel}" และคัดลอกรูปสรุปยอดแล้ว`
                      : `เพิ่มอีก ${newlyAddedCount} บิลเข้ารอบ "${existingSub.weekLabel}" เรียบร้อยแล้ว`,
                    'success'
                  );
                  return true;
                }

                const submissionId = createUniqueIntId();
                const docId = String(submissionId);
                const orderIds = combinedOrders.map((o) => Number(o.id));
                const docPayload: Record<string, unknown> = {
                  workspaceId: WORKSPACE_ID,
                  id: submissionId,
                  weekLabel: cleanWeekLabel,
                  startDate: String(payload.startDate || '').slice(0, 32),
                  endDate: String(payload.endDate || '').slice(0, 32),
                  storeId: resolvedStoreId,
                  storeName: resolvedStoreName,
                  orderIds,
                  billNos,
                  billCount: combinedOrders.length,
                  posStoreRevenue: safePosStoreRevenue,
                  memberRevenue: safeMemberRevenue,
                  discountAmount: safeDiscountAmount,
                  bagCount,
                  bagCost: safeBagCost,
                  grandTotal: safeGrandTotal,
                  storeBreakdown,
                  hasAdditionalBills: false,
                  submittedBy: actorName,
                  submittedAt: nowDisplay,
                  submittedAtIso: now.toISOString().slice(0, 64),
                  actorUid: getStaffActorId(actorName),
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                };
                if (cleanNote) {
                  docPayload.note = cleanNote;
                }
                await setDoc(doc(db, 'weekly_pos_sales', docId), docPayload);
                weeklyPosSaleDocIdsRef.current.set(submissionId, docId);
                const imageUrl = buildWeeklyPosSaleReceiptCanvasDataUrl({
                  weekLabel: cleanWeekLabel,
                  storeName: resolvedStoreName,
                  submittedBy: actorName,
                  submittedAt: nowDisplay,
                  billCount: combinedOrders.length,
                  billNos,
                  posStoreRevenue: safePosStoreRevenue,
                  memberRevenue: safeMemberRevenue,
                  discountAmount: safeDiscountAmount,
                  bagCount,
                  bagCost: safeBagCost,
                  grandTotal: safeGrandTotal,
                  note: cleanNote,
                  hasAdditionalBills: false,
                  storeBreakdown,
                });
                const copied = imageUrl
                  ? await copyImageDataUrlToClipboard(imageUrl)
                  : false;
                if (imageUrl) {
                  setReceiptModalState({
                    open: true,
                    title: 'ส่งยอดขาย POS ประจำสัปดาห์เรียบร้อยแล้ว',
                    subtitle: `${cleanWeekLabel} · รวม ${combinedOrders.length} บิล (${safePosStoreRevenue.toLocaleString('th-TH')} ฿)`,
                    imageUrl,
                    isPreviewConfirm: false,
                  });
                }
                showToast(
                  copied
                    ? `ส่งยอดขาย POS ประจำสัปดาห์ (${combinedOrders.length} บิล) และคัดลอกรูปสรุปยอดแล้ว`
                    : `ส่งยอดขาย POS ประจำสัปดาห์ (${combinedOrders.length} บิล) เรียบร้อยแล้ว`,
                  'success'
                );
                return true;
              } catch (error) {
                handleFirestoreError(
                  error,
                  existingSub ? OperationType.UPDATE : OperationType.CREATE,
                  `weekly_pos_sales/${existingSub ? existingSub.id : 'new'}`
                );
                return false;
              }
            }}
            onDeleteWeeklyPosSale={async (submissionId) => {
              const docId =
                weeklyPosSaleDocIdsRef.current.get(submissionId) ||
                String(submissionId);
              try {
                await deleteDoc(doc(db, 'weekly_pos_sales', docId));
                showToast(
                  'ลบประวัติการส่งยอดขาย POS ประจำสัปดาห์เรียบร้อยแล้ว',
                  'info'
                );
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.DELETE,
                  `weekly_pos_sales/${docId}`
                );
              }
            }}
            onPreviewWeeklyPosSaleImage={(submission) => {
              const imageUrl = buildWeeklyPosSaleReceiptCanvasDataUrl({
                weekLabel: submission.weekLabel,
                storeName: submission.storeName,
                submittedBy: submission.submittedBy,
                submittedAt: submission.lastAddedAt || submission.submittedAt,
                billCount: submission.billCount,
                billNos: submission.billNos || [],
                posStoreRevenue: submission.posStoreRevenue,
                memberRevenue: submission.memberRevenue,
                discountAmount: submission.discountAmount,
                bagCount: submission.bagCount,
                bagCost: submission.bagCost,
                grandTotal: submission.grandTotal,
                note: submission.note,
                hasAdditionalBills: Boolean(submission.hasAdditionalBills),
                storeBreakdown: submission.storeBreakdown || [],
              });
              if (!imageUrl) return;
              setReceiptModalState({
                open: true,
                title: 'ใบสรุปยอดขาย POS ประจำสัปดาห์',
                subtitle: `${submission.weekLabel} · ${submission.billCount} บิล · ส่งโดย ${submission.submittedBy}`,
                imageUrl,
                isPreviewConfirm: false,
              });
            }}
          />
        )}

        {currentView === 'admin' && isFullAdmin && (
          <AdminView
            roles={appState.roles}
            users={appState.users}
            onAddRole={async (roleName) => {
              if (
                appState.roles.some(
                  (r) => r.toLowerCase() === roleName.toLowerCase()
                )
              ) {
                showToast('มีตำแหน่งงานนี้อยู่ในระบบแล้ว', 'error');
                return;
              }
              try {
                await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
                  roles: [...appState.roles, roleName],
                  updatedAt: serverTimestamp(),
                });
                showToast(`เพิ่มตำแหน่งงาน "${roleName}" เรียบร้อยแล้ว`, 'success');
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
              }
            }}
            onDeleteRole={async (roleName) => {
              const nextRoles = appState.roles.filter((r) => r !== roleName);
              if (nextRoles.length === 0) return;
              try {
                await updateDoc(doc(db, 'workspaces', WORKSPACE_ID), {
                  roles: nextRoles,
                  updatedAt: serverTimestamp(),
                });
                showToast(`ลบตำแหน่ง "${roleName}" แล้ว`, 'info');
              } catch (error) {
                handleFirestoreError(
                  error,
                  OperationType.UPDATE,
                  `workspaces/${WORKSPACE_ID}`
                );
              }
            }}
            onAddUser={async (empName, payload: StaffAccessPayload) => {
              const cleanName = empName.trim().slice(0, 120);
              if (!cleanName) return;
              const existing = appState.users.find(
                (u) =>
                  String(u.name || '').trim().toLowerCase() ===
                  cleanName.toLowerCase()
              );
              try {
                if (existing) {
                  const docId =
                    staffDocIdsRef.current.get(`name:${cleanName.toLowerCase()}`) ||
                    staffDocIdsRef.current.get(String(existing.id));
                  if (docId) {
                    await updateDoc(doc(db, 'staff_users', docId), {
                      role: payload.role,
                      pin: payload.pin,
                      accessType: payload.accessType,
                      allowedStore: payload.allowedStore,
                      allowedStores: payload.allowedStores,
                      accessLabel: payload.accessLabel,
                      updatedAt: serverTimestamp(),
                    });
                  }
                  showToast(
                    `อัปเดตข้อมูลพนักงาน ${cleanName} (${payload.role}) เรียบร้อยแล้ว`,
                    'success'
                  );
                } else {
                  const newId = createUniqueIntId();
                  const docId = String(newId);
                  await setDoc(doc(db, 'staff_users', docId), {
                    workspaceId: WORKSPACE_ID,
                    id: newId,
                    name: cleanName,
                    role: payload.role,
                    pin: payload.pin,
                    accessType: payload.accessType,
                    allowedStore: payload.allowedStore,
                    allowedStores: payload.allowedStores,
                    accessLabel: payload.accessLabel,
                    actorUid: getStaffActorId(appState.currentUser?.name),
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                  showToast(
                    `เพิ่มพนักงาน ${cleanName} (${payload.role}) เรียบร้อยแล้ว`,
                    'success'
                  );
                }
              } catch (error) {
                handleFirestoreError(error, OperationType.WRITE, 'staff_users');
              }
            }}
            onUpdateUserRole={async (userId, newRole) => {
              const target = appState.users.find((u) => u.id === userId);
              if (!target) return;
              const docId =
                staffDocIdsRef.current.get(String(userId)) ||
                staffDocIdsRef.current.get(
                  `name:${target.name.trim().toLowerCase()}`
                );
              const isSelf =
                appState.currentUser &&
                appState.currentUser.name.trim().toLowerCase() ===
                  target.name.trim().toLowerCase();
              if (isSelf) {
                setAppState((prev) => ({ ...prev, activeRole: newRole }));
              }
              if (docId) {
                try {
                  await updateDoc(doc(db, 'staff_users', docId), {
                    role: newRole,
                    updatedAt: serverTimestamp(),
                  });
                } catch (error) {
                  handleFirestoreError(
                    error,
                    OperationType.UPDATE,
                    `staff_users/${docId}`
                  );
                }
              }
              showToast(
                `เปลี่ยนตำแหน่งของ ${target.name} เป็น "${newRole}" แล้ว`,
                'info'
              );
            }}
            onUpdateUserSettings={async (userId, payload: StaffAccessPayload) => {
              const target = appState.users.find((u) => u.id === userId);
              if (!target) return;
              const docId =
                staffDocIdsRef.current.get(String(userId)) ||
                staffDocIdsRef.current.get(
                  `name:${target.name.trim().toLowerCase()}`
                );
              const isSelf =
                appState.currentUser &&
                appState.currentUser.name.trim().toLowerCase() ===
                  target.name.trim().toLowerCase();
              if (isSelf) {
                setAppState((prev) => ({ ...prev, activeRole: payload.role }));
              }
              if (docId) {
                try {
                  await updateDoc(doc(db, 'staff_users', docId), {
                    role: payload.role,
                    pin: payload.pin,
                    accessType: payload.accessType,
                    allowedStore: payload.allowedStore,
                    allowedStores: payload.allowedStores,
                    accessLabel: payload.accessLabel,
                    updatedAt: serverTimestamp(),
                  });
                  showToast(
                    `บันทึกสิทธิ์และรหัสผ่านของ ${target.name} เรียบร้อยแล้ว`,
                    'success'
                  );
                } catch (error) {
                  handleFirestoreError(
                    error,
                    OperationType.UPDATE,
                    `staff_users/${docId}`
                  );
                }
              }
            }}
            onDeleteUser={async (userId) => {
              const target = appState.users.find((u) => u.id === userId);
              const docId =
                staffDocIdsRef.current.get(String(userId)) ||
                (target
                  ? staffDocIdsRef.current.get(
                      `name:${target.name.trim().toLowerCase()}`
                    )
                  : undefined);
              if (docId) {
                try {
                  await deleteDoc(doc(db, 'staff_users', docId));
                  showToast('ลบรายชื่อพนักงานออกจากระบบแล้ว', 'info');
                } catch (error) {
                  handleFirestoreError(
                    error,
                    OperationType.DELETE,
                    `staff_users/${docId}`
                  );
                }
              }
            }}
          />
        )}
      </main>

      {/* Modals */}
      <LoginModal
        open={loginModalOpen}
        users={appState.users}
        initialValue={appState.currentUser?.name || ''}
        onClose={() => setLoginModalOpen(false)}
        onSubmitName={handleLoginNameSubmit}
      />

      <PinVerifyModal
        open={Boolean(pendingLoginAttempt)}
        userName={pendingLoginAttempt?.userName || ''}
        onClose={() => setPendingLoginAttempt(null)}
        onSubmitPin={handlePinSubmit}
      />

      <RolePickerModal
        open={Boolean(pendingRoleSelectionUser)}
        userName={pendingRoleSelectionUser?.userName || ''}
        roles={availableRolePickerRoles}
        onClose={() => setPendingRoleSelectionUser(null)}
        onPickRole={handlePickRole}
      />

      <WelcomeSetModal
        open={welcomeSetModalOpen}
        onClose={() => setWelcomeSetModalOpen(false)}
        onConfirm={handleConfirmWelcomeSet}
      />

      <ShopMemberPickerModal
        open={memberPickerOpen}
        members={appState.members}
        onClose={() => setMemberPickerOpen(false)}
        onSelectMember={(memberId) => {
          const storeId = appState.activeShopStore;
          const member = appState.members.find((m) => m.id === memberId);
          if (!storeId || !member) return;
          setShopCustomerNames((prev) => ({ ...prev, [storeId]: member.name }));
          const tierObj =
            MEMBER_TIERS.find((t) => t.id === member.tier) || MEMBER_TIERS[0];
          const daysLeft = getMemberDaysRemaining(member.expiresAt);

          setAppState((prev) => {
            const curDisc = prev.shopDiscounts[storeId] || {
              preset: 'none',
              percent: 0,
              staffPercent: 20,
            };
            const nextDisc =
              daysLeft >= 0
                ? {
                    ...curDisc,
                    preset: 'member',
                    percent: tierObj.discount,
                  }
                : curDisc.preset === 'member'
                  ? {
                      ...curDisc,
                      preset: 'none',
                      percent: 0,
                    }
                  : curDisc;
            return {
              ...prev,
              shopSelectedMemberByStore: {
                ...prev.shopSelectedMemberByStore,
                [storeId]: member.id,
              },
              shopDiscounts: {
                ...prev.shopDiscounts,
                [storeId]: nextDisc,
              },
            };
          });

          if (daysLeft < 0) {
            showToast(
              `แจ้งเตือน: บัตรสมาชิกของ ${member.name} หมดอายุแล้ว กรุณาต่ออายุในเมนู Member`,
              'error'
            );
          } else if (daysLeft <= 7) {
            showToast(
              `แจ้งเตือน: บัตรสมาชิกของ ${member.name} ใกล้หมดอายุ (เหลืออีก ${daysLeft} วัน)`,
              'warning'
            );
          } else {
            showToast(
              `ใช้สิทธิ์ ${tierObj.label} ลด ${tierObj.discount}% สำหรับ ${member.name}`,
              'success'
            );
          }
          setMemberPickerOpen(false);
        }}
        onClearMember={() => {
          const storeId = appState.activeShopStore;
          setAppState((prev) => {
            const curDisc = prev.shopDiscounts[storeId] || {
              preset: 'none',
              percent: 0,
              staffPercent: 20,
            };
            return {
              ...prev,
              shopSelectedMemberByStore: {
                ...prev.shopSelectedMemberByStore,
                [storeId]: '',
              },
              shopDiscounts:
                curDisc.preset === 'member'
                  ? {
                      ...prev.shopDiscounts,
                      [storeId]: { ...curDisc, preset: 'none', percent: 0 },
                    }
                  : prev.shopDiscounts,
            };
          });
        }}
      />

      <StockReceiptModal
        open={receiptModalState.open}
        title={receiptModalState.title}
        subtitle={receiptModalState.subtitle}
        imageUrl={receiptModalState.imageUrl}
        isPreviewConfirm={receiptModalState.isPreviewConfirm}
        onClose={() =>
          setReceiptModalState((prev) => ({ ...prev, open: false }))
        }
        onConfirmSubmit={handleConfirmSubmitStockOrder}
        onCopyImage={async () => {
          if (!receiptModalState.imageUrl) return;
          const ok = await copyImageDataUrlToClipboard(receiptModalState.imageUrl);
          showToast(
            ok
              ? 'คัดลอกรูปภาพใบสรุปรายการลง Clipboard แล้ว'
              : 'ไม่สามารถคัดลอกอัตโนมัติได้ กรุณากดคลิกขวาคัดลอกรูปภาพ',
            ok ? 'success' : 'warning'
          );
        }}
      />

      <AdminDeleteStockModal
        open={Boolean(adminDeleteStockId)}
        log={adminDeleteLog}
        onClose={() => setAdminDeleteStockId(null)}
        onCancelPending={async () => {
          if (!adminDeleteStockId) return;
          const docId =
            stockDocIdsRef.current.get(adminDeleteStockId) ||
            String(adminDeleteStockId);
          setAdminDeleteStockId(null);
          try {
            await updateDoc(doc(db, 'stock_logs', docId), {
              pendingDelete: false,
              updatedAt: serverTimestamp(),
            });
            await resolveAdminNotificationsByFilter(
              (n) =>
                n.type === 'stock_delete_request' &&
                Number(n.targetId) === Number(adminDeleteStockId)
            );
            showToast('ยกเลิกคำขอลบรายการแล้ว', 'info');
          } catch (error) {
            handleFirestoreError(
              error,
              OperationType.UPDATE,
              `stock_logs/${docId}`
            );
          }
        }}
        onConfirmDelete={async () => {
          if (!isFullAdmin) {
            showToast(
              'เฉพาะตำแหน่ง Admin เท่านั้นที่สามารถยืนยันการลบถาวรได้',
              'error'
            );
            return;
          }
          if (!adminDeleteStockId) return;
          const targetLog = appState.stockLogs.find(
            (l) => l.id === adminDeleteStockId
          );
          if (!targetLog || !targetLog.pendingDelete) {
            setAdminDeleteStockId(null);
            showToast('ไม่พบบิลที่รออนุมัติลบรายการนี้แล้ว', 'warning');
            return;
          }
          const docId =
            stockDocIdsRef.current.get(adminDeleteStockId) ||
            String(adminDeleteStockId);
          const approvedStockId = adminDeleteStockId;
          setAdminDeleteStockId(null);
          try {
            const batch = writeBatch(db);
            batch.delete(doc(db, 'stock_logs', docId));
            if (targetLog) {
              const cancellerName = appState.currentUser?.name || 'Admin';
              const delLogId = createUniqueIntId();
              batch.set(doc(db, 'stock_delete_logs', String(delLogId)), {
                workspaceId: WORKSPACE_ID,
                id: delLogId,
                stockLogId: targetLog.id,
                storeId: targetLog.storeId,
                storeName: targetLog.storeName,
                requester: targetLog.requester,
                dateTime: targetLog.dateTime,
                totalPieces: Number(targetLog.totalPieces || 0),
                grandTotal: Number(targetLog.grandTotal || 0),
                cancelledBy: cancellerName,
                note: `ยกเลิก โดย ${cancellerName}`,
                cancelledAt: new Date().toLocaleString('th-TH', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }),
                actorUid: getStaffActorId(cancellerName),
                createdAt: serverTimestamp(),
              });
            }
            await batch.commit();
            await resolveAdminNotificationsByFilter(
              (n) =>
                n.type === 'stock_delete_request' &&
                Number(n.targetId) === Number(approvedStockId)
            );
            showToast('Admin ยืนยันลบรายการ Stock และบันทึกประวัติเรียบร้อยแล้ว', 'success');
          } catch (error) {
            handleFirestoreError(
              error,
              OperationType.DELETE,
              `stock_logs/${docId}`
            );
          }
        }}
      />

      <StockAiModal
        open={stockAiModalOpen}
        onClose={() => setStockAiModalOpen(false)}
      />

      <MenuAndRecipeModal
        open={menuModalState.open}
        storeId={activeEditorStoreId}
        storeName={getStoreObj(activeEditorStoreId).name}
        initialMode={menuModalState.mode}
        editingMenu={menuModalState.editingMenu}
        stockCatalog={getMergedStockCatalog(
          activeEditorStoreId,
          appState.customStockItems
        )}
        onClose={() =>
          setMenuModalState((prev) => ({ ...prev, open: false, editingMenu: null }))
        }
        onQuickAddMaterial={() => {
          setEditingMaterial(null);
          setMaterialModalOpen(true);
        }}
        onSaveMenu={handleSaveCustomMenu}
        onDeleteCustomMenu={handleDeleteCustomMenu}
      />

      <SetMenuEditorModal
        open={setMenuModalOpen}
        storeName={getStoreObj(appState.activeShopStore || 'tropical_heights').name}
        storeMenus={getMergedStoreMenus(
          appState.activeShopStore || 'tropical_heights',
          appState.customMenus,
          appState.menuPriceOverrides
        )}
        editingSet={editingSetMenu}
        onClose={() => {
          setSetMenuModalOpen(false);
          setEditingSetMenu(null);
        }}
        onSaveSet={handleSaveCustomSetMenu}
        onDeleteCustomSet={handleDeleteCustomSetMenu}
      />

      <MenuPricingModal
        open={pricingModalOpen}
        storeName={getStoreObj(appState.activeShopStore || 'tropical_heights').name}
        menus={getMergedStoreMenus(
          appState.activeShopStore || 'tropical_heights',
          appState.customMenus,
          appState.menuPriceOverrides
        )}
        setMenus={getMergedStoreSetMenus(
          appState.activeShopStore || 'tropical_heights',
          appState.customSetMenus,
          appState.menuPriceOverrides
        )}
        onClose={() => setPricingModalOpen(false)}
        onSavePrices={handleSaveMenuPriceOverrides}
      />

      <StockMaterialModal
        open={materialModalOpen}
        storeId={
          menuModalState.open
            ? activeEditorStoreId
            : appState.activeStockStore || 'tropical_heights'
        }
        storeName={
          getStoreObj(
            menuModalState.open
              ? activeEditorStoreId
              : appState.activeStockStore || 'tropical_heights'
          ).name
        }
        editingItem={editingMaterial}
        onClose={() => {
          setMaterialModalOpen(false);
          setEditingMaterial(null);
        }}
        onSaveMaterial={handleSaveCustomMaterial}
        onDeleteCustomMaterial={handleDeleteCustomMaterial}
      />

      <KitchenEditOrderModal
        open={Boolean(kitchenEditingOrder)}
        order={kitchenEditingOrder}
        storeMenus={
          kitchenEditingOrder
            ? getMergedStoreMenus(
                kitchenEditingOrder.storeId,
                appState.customMenus,
                appState.menuPriceOverrides
              )
            : []
        }
        storeSetMenus={
          kitchenEditingOrder
            ? getMergedStoreSetMenus(
                kitchenEditingOrder.storeId,
                appState.customSetMenus,
                appState.menuPriceOverrides
              )
            : []
        }
        members={appState.members}
        onClose={() => setKitchenEditingOrder(null)}
        onSaveEdit={handleSaveKitchenOrderEdit}
      />

      <KitchenDeleteOrderModal
        open={Boolean(kitchenDeletingOrder)}
        order={kitchenDeletingOrder}
        isFullAdmin={isFullAdmin}
        onClose={() => setKitchenDeletingOrder(null)}
        onConfirmDelete={handleConfirmDeleteKitchenOrder}
      />

      {/* Top-Right Toast Container */}
      <div className="fixed top-20 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => {
          const colors = {
            success: 'bg-emerald-700 text-white border-amber-400/50',
            error: 'bg-red-800 text-amber-100 border-amber-400/60',
            warning: 'bg-amber-500 text-red-950 border-amber-300',
            info: 'bg-[#240707] text-amber-200 border-amber-500/50',
          };
          return (
            <div
              key={t.id}
              className={`pointer-events-auto px-4 py-3 rounded-2xl border shadow-lg text-xs sm:text-sm font-bold flex items-center justify-between gap-3 transition-all ${colors[t.type]}`}
            >
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
