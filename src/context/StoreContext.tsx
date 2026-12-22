import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AppDataState,
  BusinessSettings,
  CartItem,
  Category,
  Employee,
  Expense,
  HeldOrder,
  InventoryMovement,
  Language,
  Party,
  PaymentMethod,
  Permission,
  Product,
  PurchaseItem,
  PurchaseOrder,
  ReturnItem,
  ReturnRecord,
  RoleId,
  Sale,
  SalePaymentBreakdown,
  ThemeMode,
  Unit,
} from '../types/pos';
import { createInitialWorkspace } from '../services/seedData';
import {
  clearSyncQueue,
  enqueueSyncItem,
  getSyncQueue,
  loadWorkspaceFromIDB,
  saveWorkspaceToIDB,
} from '../services/indexedDb';
import {
  auth,
  logOutFirebase,
  signInWithGoogle,
  testFirestoreConnection,
} from '../services/firebase';
import {
  createSyncItem,
  ensureUserProfileAndBusiness,
  flushSyncQueue,
  pushBusinessSettings,
} from '../services/cloudSync';
import {
  calculateCartTotals,
  calculatePaymentSettlement,
  calculateShiftExpectedCash,
  calculateWeightedAverageCost,
  round2,
  validateReturnAmount,
} from '../utils/accounting';
import { hasPermission } from '../utils/permissions';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export interface ActiveSession {
  mode: 'firebase' | 'local';
  uid: string;
  businessId: string;
  displayName: string;
  email: string;
  role: RoleId;
  permissions: Permission[];
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface StoreContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  fastMode: boolean;
  setFastMode: (v: boolean) => void;
  isOnline: boolean;
  authReady: boolean;
  session: ActiveSession | null;
  data: AppDataState;
  pendingSyncCount: number;
  isSyncing: boolean;
  activeBranchId: string;
  setActiveBranchId: (id: string) => void;
  toast: ToastMessage | null;
  notifyToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  can: (perm: Permission) => boolean;
  // Auth
  loginWithGoogle: () => Promise<void>;
  startLocalWorkspace: (opts: { businessName: string; ownerName: string; phone: string; email: string; currency: string }) => void;
  logout: () => Promise<void>;
  switchDemoRole: (emp: Employee) => void;
  triggerSync: () => Promise<void>;
  // Actions
  completeSale: (input: {
    items: CartItem[];
    orderDiscount: number;
    orderDiscountType: 'amount' | 'percent';
    paymentMethod: PaymentMethod;
    tenderedCash: number;
    splitAmounts?: Partial<SalePaymentBreakdown>;
    customerId?: string;
    notes?: string;
    idempotencyKey: string;
  }) => { ok: boolean; sale?: Sale; error?: string };
  voidSale: (saleId: string, reason: string, restock: boolean) => { ok: boolean; error?: string };
  holdOrder: (order: Omit<HeldOrder, 'id' | 'createdAt'>) => void;
  removeHeldOrder: (id: string) => void;
  createReturn: (input: {
    saleId: string;
    items: ReturnItem[];
    refundMethod: 'cash' | 'card' | 'wallet' | 'credit_adjust';
    reason: string;
  }) => { ok: boolean; record?: ReturnRecord; error?: string };
  saveProduct: (product: Omit<Product, 'id' | 'updatedAt'> & { id?: string }) => void;
  archiveProduct: (id: string, archived: boolean) => void;
  addCategory: (cat: Omit<Category, 'id'>) => Category;
  addUnit: (unit: Omit<Unit, 'id'>) => Unit;
  adjustInventory: (input: {
    productId: string;
    type: InventoryMovement['type'];
    qtyChange: number;
    note: string;
    targetBranchId?: string;
  }) => { ok: boolean; error?: string };
  addExpense: (exp: Omit<Expense, 'id' | 'createdAt'>) => void;
  saveParty: (party: Omit<Party, 'id' | 'balance' | 'totalVolume' | 'payments' | 'createdAt'> & { id?: string }) => Party;
  recordPartyPayment: (partyId: string, amount: number, method: 'cash' | 'card' | 'wallet', note: string) => { ok: boolean; error?: string };
  createPurchaseOrder: (input: {
    supplierId: string;
    items: PurchaseItem[];
    discount: number;
    taxAmount: number;
    paidAmount: number;
    notes?: string;
  }) => { ok: boolean; po?: PurchaseOrder; error?: string };
  receivePurchaseOrder: (poId: string) => { ok: boolean; error?: string };
  openShift: (openingFloat: number, notes?: string) => { ok: boolean; error?: string };
  recordCashMovement: (type: 'deposit' | 'withdrawal', amount: number, reason: string) => { ok: boolean; error?: string };
  closeShift: (actualCash: number, notes?: string) => { ok: boolean; error?: string };
  saveEmployee: (emp: Omit<Employee, 'id' | 'createdAt'> & { id?: string }) => void;
  toggleEmployeeActive: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<BusinessSettings>) => void;
  restoreBackup: (backup: AppDataState) => { ok: boolean; error?: string };
  resetToFreshCatalog: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const PREF_KEY = 'cashier_pro_prefs_v1';
const LOCAL_WORKSPACE_KEY = 'local_workspace';

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      return saved.lang === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      return saved.theme === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [fastMode, setFastModeState] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      return Boolean(saved.fastMode);
    } catch {
      return false;
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [data, setData] = useState<AppDataState>(() => createInitialWorkspace());
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeBranchId, setActiveBranchId] = useState('br-main');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const usedIdempotencyKeys = useRef<Set<string>>(new Set());
  const saveTimerRef = useRef<number | null>(null);

  const notifyToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  // Sync HTML attributes for RTL/LTR, Dark/Light, Fast mode
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    html.classList.toggle('dark', theme === 'dark');
    if (fastMode) {
      html.setAttribute('data-perf', 'fast');
    } else {
      html.removeAttribute('data-perf');
    }
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ lang, theme, fastMode }));
    } catch {
      // ignore storage quota
    }
  }, [lang, theme, fastMode]);

  const setLang = useCallback((l: Language) => setLangState(l), []);
  const setTheme = useCallback((t: ThemeMode) => setThemeState(t), []);
  const setFastMode = useCallback((v: boolean) => setFastModeState(v), []);

  // Persist workspace to IndexedDB (debounced) whenever data changes
  useEffect(() => {
    if (!session) return;
    const key = session.mode === 'firebase' ? `fb_${session.uid}` : LOCAL_WORKSPACE_KEY;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveWorkspaceToIDB(key, data);
    }, 250);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [data, session]);

  const refreshQueueCount = useCallback(async () => {
    const q = await getSyncQueue();
    setPendingSyncCount(q.length);
  }, []);

  // Initial Firebase connectivity check + auth listener
  useEffect(() => {
    void testFirestoreConnection();
    void refreshQueueCount();

    const params = new URLSearchParams(window.location.search);
    const wantsAutostart = params.get('autostart') === '1';

    const unsub = onAuthStateChanged(auth, async (fbUser: User | null) => {
      if (fbUser) {
        const stored = await loadWorkspaceFromIDB(`fb_${fbUser.uid}`);
        const base = stored || createInitialWorkspace('CASHIER PRO Store', fbUser.displayName || 'Owner', fbUser.email || '');
        setData(base);
        usedIdempotencyKeys.current = new Set(base.sales.map((s) => s.idempotencyKey));
        try {
          const bizId = await ensureUserProfileAndBusiness(
            fbUser.uid,
            fbUser.displayName || 'Owner',
            fbUser.email || '',
            base.settings.name,
            base
          );
          setSession({
            mode: 'firebase',
            uid: fbUser.uid,
            businessId: bizId,
            displayName: fbUser.displayName || fbUser.email || 'Owner',
            email: fbUser.email || '',
            role: 'owner',
            permissions: base.employees[0]?.permissions || [],
          });
        } catch (err) {
          console.error('Cloud bootstrap fallback to local cache:', err);
          setSession({
            mode: 'local',
            uid: fbUser.uid,
            businessId: `biz_${fbUser.uid}`,
            displayName: fbUser.displayName || 'Owner',
            email: fbUser.email || '',
            role: 'owner',
            permissions: base.employees[0]?.permissions || [],
          });
        }
        setAuthReady(true);
        return;
      }

      // Check local offline session flag or ?autostart=1
      let savedLocal = false;
      try {
        savedLocal = localStorage.getItem('cashier_pro_local_active') === '1';
      } catch {
        savedLocal = false;
      }

      if (savedLocal || wantsAutostart) {
        const stored = await loadWorkspaceFromIDB(LOCAL_WORKSPACE_KEY);
        const base = stored || createInitialWorkspace('CASHIER PRO — المتجر الرئيسي', 'المالك', 'owner@cashierpro.local');
        setData(base);
        usedIdempotencyKeys.current = new Set(base.sales.map((s) => s.idempotencyKey));
        setSession({
          mode: 'local',
          uid: 'local-owner',
          businessId: base.settings.id,
          displayName: base.settings.ownerName,
          email: base.settings.email,
          role: 'owner',
          permissions: base.employees[0]?.permissions || [],
        });
      } else {
        setSession(null);
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, [refreshQueueCount]);

  const queueCloudRecord = useCallback(
    async (entityType: string, recordId: string, payload: Record<string, unknown>) => {
      if (!session || session.mode !== 'firebase') return;
      await enqueueSyncItem(createSyncItem(entityType, recordId, payload));
      await refreshQueueCount();
    },
    [session, refreshQueueCount]
  );

  const triggerSync = useCallback(async () => {
    if (!session || session.mode !== 'firebase') {
      notifyToast(
        lang === 'ar'
          ? 'أنت تعمل حاليًا بالوضع المحلي (IndexedDB). سجّل الدخول بـ Google لتفعيل المزامنة السحابية.'
          : 'Currently in Local IndexedDB mode. Sign in with Google to enable cloud sync.',
        'info'
      );
      return;
    }
    if (!isOnline) {
      notifyToast(lang === 'ar' ? 'لا يوجد اتصال بالإنترنت حاليًا — تم الحفظ في قائمة المزامنة.' : 'Offline — records queued safely.', 'info');
      return;
    }
    setIsSyncing(true);
    try {
      await pushBusinessSettings(session.businessId, data.settings);
      const { syncedIds, failedCount } = await flushSyncQueue(session.businessId);
      if (syncedIds.length > 0) {
        const syncedSet = new Set(syncedIds);
        setData((prev) => ({
          ...prev,
          sales: prev.sales.map((s) => (syncedSet.has(s.id) ? { ...s, syncStatus: 'synced' } : s)),
        }));
      }
      await refreshQueueCount();
      if (failedCount > 0) {
        notifyToast(
          lang === 'ar' ? `فشل مزامنة ${failedCount} عملية — ستبقى محفوظة محليًا.` : `${failedCount} records failed to sync and remain queued.`,
          'error'
        );
      } else {
        notifyToast(
          lang === 'ar' ? `تمت المزامنة السحابية بنجاح (${syncedIds.length} عملية).` : `Cloud sync completed (${syncedIds.length} records).`,
          'success'
        );
      }
    } finally {
      setIsSyncing(false);
    }
  }, [session, isOnline, data.settings, lang, notifyToast, refreshQueueCount]);

  // Auto-sync when returning online with Firebase session
  useEffect(() => {
    if (isOnline && session?.mode === 'firebase' && pendingSyncCount > 0 && !isSyncing) {
      void triggerSync();
    }
  }, [isOnline, session, pendingSyncCount, isSyncing, triggerSync]);

  const can = useCallback(
    (perm: Permission) => {
      if (!session) return false;
      return hasPermission(session.role, session.permissions, perm);
    },
    [session]
  );

  const loginWithGoogle = useCallback(async () => {
    await signInWithGoogle();
    try {
      localStorage.removeItem('cashier_pro_local_active');
    } catch {
      // ignore
    }
  }, []);

  const startLocalWorkspace = useCallback(
    (opts: { businessName: string; ownerName: string; phone: string; email: string; currency: string }) => {
      const fresh = createInitialWorkspace(opts.businessName, opts.ownerName, opts.email);
      fresh.settings.phone = opts.phone;
      fresh.settings.currency = opts.currency || 'ج.م';
      setData(fresh);
      usedIdempotencyKeys.current = new Set(fresh.sales.map((s) => s.idempotencyKey));
      try {
        localStorage.setItem('cashier_pro_local_active', '1');
      } catch {
        // ignore
      }
      void saveWorkspaceToIDB(LOCAL_WORKSPACE_KEY, fresh);
      setSession({
        mode: 'local',
        uid: 'local-owner',
        businessId: fresh.settings.id,
        displayName: opts.ownerName,
        email: opts.email,
        role: 'owner',
        permissions: fresh.employees[0].permissions,
      });
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      localStorage.removeItem('cashier_pro_local_active');
    } catch {
      // ignore
    }
    if (session?.mode === 'firebase') {
      await logOutFirebase();
    }
    setSession(null);
  }, [session]);

  const switchDemoRole = useCallback(
    (emp: Employee) => {
      if (!session) return;
      setSession({
        ...session,
        displayName: emp.name,
        role: emp.role,
        permissions: emp.permissions,
      });
      notifyToast(
        lang === 'ar' ? `تم التبديل إلى حساب: ${emp.name}` : `Switched active user to: ${emp.name}`,
        'info'
      );
    },
    [session, lang, notifyToast]
  );

  const appendLog = useCallback(
    (prev: AppDataState, action: string, entity: string, details: string) => ({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actor: session?.displayName || 'System',
      role: session?.role || 'owner',
      action,
      entity,
      details,
      createdAt: new Date().toISOString(),
    }),
    [session]
  );

  const completeSale: StoreContextValue['completeSale'] = useCallback(
    (input) => {
      if (!can('create_invoice')) {
        return { ok: false, error: lang === 'ar' ? 'ليس لديك صلاحية إنشاء فاتورة' : 'Permission denied' };
      }
      if (!input.items.length) {
        return { ok: false, error: lang === 'ar' ? 'السلة فارغة' : 'Cart is empty' };
      }
      if (usedIdempotencyKeys.current.has(input.idempotencyKey)) {
        return { ok: false, error: lang === 'ar' ? 'تم تسجيل هذه العملية مسبقًا (منع التكرار)' : 'Duplicate sale blocked' };
      }

      const totals = calculateCartTotals({
        items: input.items,
        orderDiscount: input.orderDiscount,
        orderDiscountType: input.orderDiscountType,
        taxEnabled: data.settings.taxEnabled,
        taxRate: data.settings.taxRate,
      });

      const settlement = calculatePaymentSettlement(
        totals.total,
        input.paymentMethod,
        input.tenderedCash,
        input.splitAmounts,
        can('credit_sale')
      );

      if (!settlement.valid) {
        return { ok: false, error: settlement.error || (lang === 'ar' ? 'خطأ في بيانات الدفع' : 'Invalid payment') };
      }

      usedIdempotencyKeys.current.add(input.idempotencyKey);
      const now = new Date().toISOString();
      const nextSeq = 1001 + data.sales.length;
      const invoiceNumber = `INV-${nextSeq}`;
      const openShift = data.shifts.find((s) => s.status === 'open');
      const customer = input.customerId ? data.parties.find((p) => p.id === input.customerId) : undefined;

      const sale: Sale = {
        id: `sale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        invoiceNumber,
        idempotencyKey: input.idempotencyKey,
        branchId: activeBranchId,
        shiftId: openShift?.id,
        customerId: customer?.id,
        customerName: customer?.name || (lang === 'ar' ? 'عميل نقدي' : 'Walk-in Customer'),
        cashierId: session?.uid || 'local-owner',
        cashierName: session?.displayName || 'Owner',
        items: input.items.map((it) => ({ ...it })),
        subtotal: totals.grossSubtotal,
        discountTotal: totals.discountTotal,
        taxRate: data.settings.taxEnabled ? data.settings.taxRate : 0,
        taxAmount: totals.taxAmount,
        total: totals.total,
        cogsTotal: totals.cogsTotal,
        paymentMethod: input.paymentMethod,
        payments: settlement.payments,
        paidAmount: settlement.paidAmount,
        remainingAmount: settlement.remainingAmount,
        changeAmount: settlement.changeAmount,
        status: 'completed',
        notes: input.notes,
        syncStatus: session?.mode === 'firebase' ? 'pending' : 'local_only',
        auditTrail: [{ at: now, action: 'created', by: session?.displayName || 'Owner' }],
        createdAt: now,
      };

      setData((prev) => {
        const newMovements: InventoryMovement[] = [];
        const newNotifs = [...prev.notifications];
        const nextProducts = prev.products.map((prod) => {
          const soldQty = input.items
            .filter((it) => it.productId === prod.id)
            .reduce((sum, it) => sum + it.qty, 0);
          if (soldQty === 0) return prod;
          const prevStock = prod.stock;
          const newStock = round2(prevStock - soldQty);
          newMovements.push({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: prod.id,
            productName: prod.name,
            branchId: activeBranchId,
            type: 'sale',
            qtyChange: -soldQty,
            previousStock: prevStock,
            newStock,
            unitCost: prod.costPrice,
            referenceId: sale.invoiceNumber,
            note: `بيع فاتورة ${sale.invoiceNumber}`,
            staffName: session?.displayName || 'Owner',
            createdAt: now,
          });
          if (newStock <= prod.minStock) {
            newNotifs.unshift({
              id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              type: 'low_stock',
              title: lang === 'ar' ? 'تنبيه نقص مخزون' : 'Low Stock Alert',
              message: `${prod.name}: ${newStock} (${lang === 'ar' ? 'الحد الأدنى' : 'Min'} ${prod.minStock})`,
              read: false,
              createdAt: now,
            });
          }
          return { ...prod, stock: newStock, updatedAt: now };
        });

        const nextParties = customer
          ? prev.parties.map((p) =>
              p.id === customer.id
                ? {
                    ...p,
                    balance: round2(p.balance + settlement.remainingAmount),
                    totalVolume: round2(p.totalVolume + sale.total),
                  }
                : p
            )
          : prev.parties;

        const nextShifts = openShift
          ? prev.shifts.map((sh) => {
              if (sh.id !== openShift.id) return sh;
              const cashSales = round2(sh.cashSales + settlement.payments.cash);
              const nextSh = { ...sh, cashSales };
              return { ...nextSh, expectedCash: calculateShiftExpectedCash(nextSh) };
            })
          : prev.shifts;

        newNotifs.unshift({
          id: `notif-sale-${Date.now()}`,
          type: 'sale',
          title: lang === 'ar' ? 'فاتورة بيع جديدة' : 'New Sale Completed',
          message: `${sale.invoiceNumber} · ${sale.total.toFixed(2)} ${prev.settings.currency}`,
          read: false,
          createdAt: now,
        });

        return {
          ...prev,
          products: nextProducts,
          inventoryMovements: [...newMovements, ...prev.inventoryMovements],
          sales: [sale, ...prev.sales],
          parties: nextParties,
          shifts: nextShifts,
          notifications: newNotifs.slice(0, 80),
          activityLogs: [appendLog(prev, 'إنشاء فاتورة', sale.invoiceNumber, `${sale.total.toFixed(2)} ${prev.settings.currency}`), ...prev.activityLogs].slice(0, 200),
        };
      });

      void queueCloudRecord('sale', sale.id, sale as unknown as Record<string, unknown>);
      return { ok: true, sale };
    },
    [can, lang, data, activeBranchId, session, appendLog, queueCloudRecord]
  );

  const voidSale = useCallback(
    (saleId: string, reason: string, restock: boolean) => {
      if (!can('cancel_invoice')) {
        return { ok: false, error: lang === 'ar' ? 'ليس لديك صلاحية إلغاء فاتورة' : 'Permission denied' };
      }
      const target = data.sales.find((s) => s.id === saleId);
      if (!target) return { ok: false, error: 'Sale not found' };
      if (target.status === 'voided') return { ok: false, error: lang === 'ar' ? 'الفاتورة ملغاة بالفعل' : 'Already voided' };
      const now = new Date().toISOString();

      setData((prev) => {
        const nextProducts = restock
          ? prev.products.map((prod) => {
              const qty = target.items.filter((it) => it.productId === prod.id).reduce((s, it) => s + it.qty, 0);
              return qty ? { ...prod, stock: round2(prod.stock + qty), updatedAt: now } : prod;
            })
          : prev.products;

        const nextSales = prev.sales.map((s) =>
          s.id === saleId
            ? {
                ...s,
                status: 'voided' as const,
                auditTrail: [...s.auditTrail, { at: now, action: 'voided', by: session?.displayName || 'Owner', note: reason }],
              }
            : s
        );

        const nextParties = target.customerId && target.remainingAmount > 0
          ? prev.parties.map((p) =>
              p.id === target.customerId ? { ...p, balance: round2(Math.max(0, p.balance - target.remainingAmount)) } : p
            )
          : prev.parties;

        const nextShifts = target.shiftId && target.payments.cash > 0
          ? prev.shifts.map((sh) => {
              if (sh.id !== target.shiftId || sh.status !== 'open') return sh;
              const cashRefunds = round2(sh.cashRefunds + target.payments.cash);
              const nextSh = { ...sh, cashRefunds };
              return { ...nextSh, expectedCash: calculateShiftExpectedCash(nextSh) };
            })
          : prev.shifts;

        return {
          ...prev,
          products: nextProducts,
          sales: nextSales,
          parties: nextParties,
          shifts: nextShifts,
          activityLogs: [appendLog(prev, 'إلغاء فاتورة', target.invoiceNumber, reason || 'Voided'), ...prev.activityLogs].slice(0, 200),
        };
      });
      return { ok: true };
    },
    [can, lang, data.sales, session, appendLog]
  );

  const holdOrder = useCallback((order: Omit<HeldOrder, 'id' | 'createdAt'>) => {
    const held: HeldOrder = {
      ...order,
      id: `hold-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, heldOrders: [held, ...prev.heldOrders] }));
  }, []);

  const removeHeldOrder = useCallback((id: string) => {
    setData((prev) => ({ ...prev, heldOrders: prev.heldOrders.filter((h) => h.id !== id) }));
  }, []);

  const createReturn: StoreContextValue['createReturn'] = useCallback(
    (input) => {
      const sale = data.sales.find((s) => s.id === input.saleId);
      if (!sale) return { ok: false, error: lang === 'ar' ? 'الفاتورة غير موجودة' : 'Invoice not found' };
      const totalRefund = round2(input.items.reduce((sum, it) => sum + it.refundAmount, 0));
      const check = validateReturnAmount(sale, data.returns, totalRefund);
      if (!check.valid) {
        return { ok: false, error: check.error };
      }

      const now = new Date().toISOString();
      const record: ReturnRecord = {
        id: `ret-${Date.now()}`,
        returnNumber: `RET-${2001 + data.returns.length}`,
        saleId: sale.id,
        invoiceNumber: sale.invoiceNumber,
        items: input.items,
        totalRefund,
        refundMethod: input.refundMethod,
        reason: input.reason,
        staffName: session?.displayName || 'Owner',
        createdAt: now,
      };

      setData((prev) => {
        const movements: InventoryMovement[] = [];
        const nextProducts = prev.products.map((prod) => {
          const restockQty = input.items
            .filter((it) => it.productId === prod.id && it.restock)
            .reduce((sum, it) => sum + it.qty, 0);
          if (!restockQty) return prod;
          movements.push({
            id: `mov-ret-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            productId: prod.id,
            productName: prod.name,
            branchId: sale.branchId,
            type: 'return_restock',
            qtyChange: restockQty,
            previousStock: prod.stock,
            newStock: round2(prod.stock + restockQty),
            unitCost: prod.costPrice,
            referenceId: record.returnNumber,
            note: `مرتجع من ${sale.invoiceNumber}: ${input.reason}`,
            staffName: session?.displayName || 'Owner',
            createdAt: now,
          });
          return { ...prod, stock: round2(prod.stock + restockQty), updatedAt: now };
        });

        const totalReturnedAfter = round2(
          prev.returns.filter((r) => r.saleId === sale.id).reduce((sum, r) => sum + r.totalRefund, 0) + totalRefund
        );
        const nextSales = prev.sales.map((s) =>
          s.id === sale.id
            ? {
                ...s,
                status: totalReturnedAfter >= s.total - 0.01 ? ('returned' as const) : ('partial_return' as const),
                auditTrail: [...s.auditTrail, { at: now, action: `return:${record.returnNumber}`, by: session?.displayName || 'Owner', note: input.reason }],
              }
            : s
        );

        const nextShifts = input.refundMethod === 'cash'
          ? prev.shifts.map((sh) => {
              if (sh.status !== 'open') return sh;
              const cashRefunds = round2(sh.cashRefunds + totalRefund);
              const nextSh = { ...sh, cashRefunds };
              return { ...nextSh, expectedCash: calculateShiftExpectedCash(nextSh) };
            })
          : prev.shifts;

        const nextParties = input.refundMethod === 'credit_adjust' && sale.customerId
          ? prev.parties.map((p) =>
              p.id === sale.customerId ? { ...p, balance: round2(Math.max(0, p.balance - totalRefund)) } : p
            )
          : prev.parties;

        return {
          ...prev,
          products: nextProducts,
          inventoryMovements: [...movements, ...prev.inventoryMovements],
          sales: nextSales,
          returns: [record, ...prev.returns],
          shifts: nextShifts,
          parties: nextParties,
          notifications: [
            {
              id: `notif-ret-${Date.now()}`,
              type: 'return' as const,
              title: lang === 'ar' ? 'عملية مرتجع مسجلة' : 'Return Recorded',
              message: `${record.returnNumber} · ${sale.invoiceNumber} · ${totalRefund.toFixed(2)} ${prev.settings.currency}`,
              read: false,
              createdAt: now,
            },
            ...prev.notifications,
          ].slice(0, 80),
          activityLogs: [appendLog(prev, 'تسجيل مرتجع', record.returnNumber, `${totalRefund} from ${sale.invoiceNumber}`), ...prev.activityLogs].slice(0, 200),
        };
      });

      void queueCloudRecord('return', record.id, record as unknown as Record<string, unknown>);
      return { ok: true, record };
    },
    [data.sales, data.returns, lang, session, appendLog, queueCloudRecord]
  );

  const saveProduct: StoreContextValue['saveProduct'] = useCallback(
    (prodInput) => {
      const now = new Date().toISOString();
      const id = prodInput.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const full: Product = { ...prodInput, id, updatedAt: now };
      setData((prev) => {
        const exists = prev.products.some((p) => p.id === id);
        return {
          ...prev,
          products: exists ? prev.products.map((p) => (p.id === id ? full : p)) : [full, ...prev.products],
          activityLogs: [appendLog(prev, exists ? 'تعديل منتج' : 'إضافة منتج', full.sku, full.name), ...prev.activityLogs].slice(0, 200),
        };
      });
      void queueCloudRecord('product', id, full as unknown as Record<string, unknown>);
    },
    [appendLog, queueCloudRecord]
  );

  const archiveProduct = useCallback((id: string, archived: boolean) => {
    setData((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === id ? { ...p, archived, updatedAt: new Date().toISOString() } : p)),
    }));
  }, []);

  const addCategory = useCallback((cat: Omit<Category, 'id'>) => {
    const item: Category = { ...cat, id: `cat-${Date.now()}` };
    setData((prev) => ({ ...prev, categories: [...prev.categories, item] }));
    return item;
  }, []);

  const addUnit = useCallback((unit: Omit<Unit, 'id'>) => {
    const item: Unit = { ...unit, id: `unit-${Date.now()}` };
    setData((prev) => ({ ...prev, units: [...prev.units, item] }));
    return item;
  }, []);

  const adjustInventory: StoreContextValue['adjustInventory'] = useCallback(
    (input) => {
      if (!can('manage_inventory')) {
        return { ok: false, error: lang === 'ar' ? 'ليس لديك صلاحية إدارة المخزون' : 'Permission denied' };
      }
      const prod = data.products.find((p) => p.id === input.productId);
      if (!prod) return { ok: false, error: 'Product not found' };
      const now = new Date().toISOString();
      const nextStock = round2(prod.stock + input.qtyChange);
      if (nextStock < 0) {
        return { ok: false, error: lang === 'ar' ? 'لا يمكن أن يصبح المخزون سالبًا' : 'Stock cannot be negative' };
      }
      const movement: InventoryMovement = {
        id: `mov-${Date.now()}`,
        productId: prod.id,
        productName: prod.name,
        branchId: input.targetBranchId || prod.branchId,
        type: input.type,
        qtyChange: input.qtyChange,
        previousStock: prod.stock,
        newStock: nextStock,
        unitCost: prod.costPrice,
        note: input.note,
        staffName: session?.displayName || 'Owner',
        createdAt: now,
      };
      setData((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === prod.id ? { ...p, stock: nextStock, branchId: input.targetBranchId && input.type === 'transfer_in' ? input.targetBranchId : p.branchId, updatedAt: now } : p)),
        inventoryMovements: [movement, ...prev.inventoryMovements],
        activityLogs: [appendLog(prev, 'حركة مخزون', prod.sku, `${input.type}: ${input.qtyChange}`), ...prev.activityLogs].slice(0, 200),
      }));
      void queueCloudRecord('inventory_movement', movement.id, movement as unknown as Record<string, unknown>);
      return { ok: true };
    },
    [can, lang, data.products, session, appendLog, queueCloudRecord]
  );

  const addExpense = useCallback(
    (exp: Omit<Expense, 'id' | 'createdAt'>) => {
      const now = new Date().toISOString();
      const item: Expense = { ...exp, id: `exp-${Date.now()}`, createdAt: now };
      setData((prev) => ({
        ...prev,
        expenses: [item, ...prev.expenses],
        notifications: [
          {
            id: `notif-exp-${Date.now()}`,
            type: 'expense' as const,
            title: lang === 'ar' ? 'مصروف جديد مسجل' : 'Expense Recorded',
            message: `${item.title} · ${item.amount.toFixed(2)} ${prev.settings.currency}`,
            read: false,
            createdAt: now,
          },
          ...prev.notifications,
        ].slice(0, 80),
        activityLogs: [appendLog(prev, 'إضافة مصروف', item.category, `${item.title}: ${item.amount}`), ...prev.activityLogs].slice(0, 200),
      }));
      void queueCloudRecord('expense', item.id, item as unknown as Record<string, unknown>);
    },
    [lang, appendLog, queueCloudRecord]
  );

  const saveParty: StoreContextValue['saveParty'] = useCallback((input) => {
    const id = input.id || `party-${Date.now()}`;
    let saved!: Party;
    setData((prev) => {
      const existing = prev.parties.find((p) => p.id === id);
      saved = existing
        ? { ...existing, ...input, id }
        : {
            ...input,
            id,
            balance: 0,
            totalVolume: 0,
            payments: [],
            createdAt: new Date().toISOString(),
          };
      return {
        ...prev,
        parties: existing ? prev.parties.map((p) => (p.id === id ? saved : p)) : [saved, ...prev.parties],
      };
    });
    return saved;
  }, []);

  const recordPartyPayment = useCallback(
    (partyId: string, amount: number, method: 'cash' | 'card' | 'wallet', note: string) => {
      if (amount <= 0) return { ok: false, error: lang === 'ar' ? 'أدخل مبلغًا صحيحًا' : 'Invalid amount' };
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        parties: prev.parties.map((p) =>
          p.id === partyId
            ? {
                ...p,
                balance: round2(Math.max(0, p.balance - amount)),
                payments: [{ id: `pay-${Date.now()}`, amount, method, note, createdAt: now }, ...p.payments],
              }
            : p
        ),
        activityLogs: [appendLog(prev, 'سداد رصيد', partyId, `${amount} (${method})`), ...prev.activityLogs].slice(0, 200),
      }));
      return { ok: true };
    },
    [lang, appendLog]
  );

  const createPurchaseOrder: StoreContextValue['createPurchaseOrder'] = useCallback(
    (input) => {
      const supplier = data.parties.find((p) => p.id === input.supplierId && p.type === 'supplier');
      if (!supplier) return { ok: false, error: lang === 'ar' ? 'اختر موردًا صالحًا' : 'Select a valid supplier' };
      if (!input.items.length) return { ok: false, error: lang === 'ar' ? 'أضف أصنافًا لفاتورة الشراء' : 'Add items' };
      const subtotal = round2(input.items.reduce((s, it) => s + it.qty * it.unitCost, 0));
      const total = round2(Math.max(0, subtotal - input.discount + input.taxAmount));
      const paidAmount = round2(Math.min(total, Math.max(0, input.paidAmount)));
      const remainingAmount = round2(total - paidAmount);
      const po: PurchaseOrder = {
        id: `po-${Date.now()}`,
        poNumber: `PO-${5001 + data.purchases.length}`,
        supplierId: supplier.id,
        supplierName: supplier.name,
        branchId: activeBranchId,
        items: input.items,
        subtotal,
        discount: input.discount,
        taxAmount: input.taxAmount,
        total,
        paidAmount,
        remainingAmount,
        status: 'ordered', // IMPORTANT: Stock is NOT added until explicitly received!
        notes: input.notes,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        purchases: [po, ...prev.purchases],
        parties: prev.parties.map((p) =>
          p.id === supplier.id
            ? { ...p, balance: round2(p.balance + remainingAmount), totalVolume: round2(p.totalVolume + total) }
            : p
        ),
        activityLogs: [appendLog(prev, 'إنشاء أمر شراء', po.poNumber, `${supplier.name} · ${total}`), ...prev.activityLogs].slice(0, 200),
      }));
      return { ok: true, po };
    },
    [data.parties, data.purchases.length, activeBranchId, lang, appendLog]
  );

  const receivePurchaseOrder = useCallback(
    (poId: string) => {
      const po = data.purchases.find((p) => p.id === poId);
      if (!po) return { ok: false, error: 'PO not found' };
      if (po.status === 'received') return { ok: false, error: lang === 'ar' ? 'تم الاستلام مسبقًا' : 'Already received' };
      const now = new Date().toISOString();
      setData((prev) => {
        const movements: InventoryMovement[] = [];
        const nextProducts = prev.products.map((prod) => {
          const line = po.items.find((it) => it.productId === prod.id);
          if (!line) return prod;
          const newCost = calculateWeightedAverageCost(prod.stock, prod.costPrice, line.qty, line.unitCost);
          const newStock = round2(prod.stock + line.qty);
          movements.push({
            id: `mov-po-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            productId: prod.id,
            productName: prod.name,
            branchId: po.branchId,
            type: 'purchase_receive',
            qtyChange: line.qty,
            previousStock: prod.stock,
            newStock,
            unitCost: line.unitCost,
            referenceId: po.poNumber,
            note: `استلام بضاعة ${po.poNumber} (متوسط التكلفة الجديد: ${newCost})`,
            staffName: session?.displayName || 'Owner',
            createdAt: now,
          });
          return { ...prod, stock: newStock, costPrice: newCost, updatedAt: now };
        });
        return {
          ...prev,
          products: nextProducts,
          inventoryMovements: [...movements, ...prev.inventoryMovements],
          purchases: prev.purchases.map((p) => (p.id === poId ? { ...p, status: 'received' as const, receivedAt: now } : p)),
          activityLogs: [appendLog(prev, 'استلام مشتريات', po.poNumber, 'تمت إضافة الكميات وتحديث متوسط التكلفة المرجح'), ...prev.activityLogs].slice(0, 200),
        };
      });
      return { ok: true };
    },
    [data.purchases, lang, session, appendLog]
  );

  const openShift = useCallback(
    (openingFloat: number, notes?: string) => {
      if (data.shifts.some((s) => s.status === 'open')) {
        return { ok: false, error: lang === 'ar' ? 'توجد وردية مفتوحة بالفعل' : 'A shift is already open' };
      }
      const now = new Date().toISOString();
      const shift = {
        id: `shift-${Date.now()}`,
        cashierId: session?.uid || 'local-owner',
        cashierName: session?.displayName || 'Owner',
        branchId: activeBranchId,
        openingFloat: round2(Math.max(0, openingFloat)),
        cashSales: 0,
        cashRefunds: 0,
        deposits: 0,
        withdrawals: 0,
        expectedCash: round2(Math.max(0, openingFloat)),
        status: 'open' as const,
        openedAt: now,
        notes,
      };
      setData((prev) => ({
        ...prev,
        shifts: [shift, ...prev.shifts],
        activityLogs: [appendLog(prev, 'فتح وردية', shift.id, `رصيد البداية ${shift.openingFloat}`), ...prev.activityLogs].slice(0, 200),
      }));
      return { ok: true };
    },
    [data.shifts, lang, session, activeBranchId, appendLog]
  );

  const recordCashMovement = useCallback(
    (type: 'deposit' | 'withdrawal', amount: number, reason: string) => {
      const open = data.shifts.find((s) => s.status === 'open');
      if (!open) return { ok: false, error: lang === 'ar' ? 'لا توجد وردية مفتوحة' : 'No open shift' };
      if (amount <= 0) return { ok: false, error: lang === 'ar' ? 'أدخل مبلغًا صحيحًا' : 'Invalid amount' };
      const now = new Date().toISOString();
      const mov = {
        id: `cm-${Date.now()}`,
        shiftId: open.id,
        type,
        amount: round2(amount),
        reason,
        staffName: session?.displayName || 'Owner',
        createdAt: now,
      };
      setData((prev) => ({
        ...prev,
        cashMovements: [mov, ...prev.cashMovements],
        shifts: prev.shifts.map((sh) => {
          if (sh.id !== open.id) return sh;
          const deposits = type === 'deposit' ? round2(sh.deposits + amount) : sh.deposits;
          const withdrawals = type === 'withdrawal' ? round2(sh.withdrawals + amount) : sh.withdrawals;
          const next = { ...sh, deposits, withdrawals };
          return { ...next, expectedCash: calculateShiftExpectedCash(next) };
        }),
      }));
      return { ok: true };
    },
    [data.shifts, lang, session]
  );

  const closeShift = useCallback(
    (actualCash: number, notes?: string) => {
      const open = data.shifts.find((s) => s.status === 'open');
      if (!open) return { ok: false, error: lang === 'ar' ? 'لا توجد وردية مفتوحة' : 'No open shift' };
      const now = new Date().toISOString();
      const variance = round2(actualCash - open.expectedCash);
      setData((prev) => ({
        ...prev,
        shifts: prev.shifts.map((sh) =>
          sh.id === open.id ? { ...sh, status: 'closed' as const, actualCash: round2(actualCash), variance, closedAt: now, notes } : sh
        ),
        notifications: [
          {
            id: `notif-shift-${Date.now()}`,
            type: 'shift' as const,
            title: lang === 'ar' ? 'إغلاق وردية' : 'Shift Closed',
            message: `${open.cashierName} · ${lang === 'ar' ? 'الفرق' : 'Variance'}: ${variance.toFixed(2)} ${prev.settings.currency}`,
            read: false,
            createdAt: now,
          },
          ...prev.notifications,
        ].slice(0, 80),
        activityLogs: [appendLog(prev, 'إغلاق وردية', open.id, `Expected ${open.expectedCash} / Actual ${actualCash} / Diff ${variance}`), ...prev.activityLogs].slice(0, 200),
      }));
      return { ok: true };
    },
    [data.shifts, lang, appendLog]
  );

  const saveEmployee: StoreContextValue['saveEmployee'] = useCallback((empInput) => {
    const id = empInput.id || `emp-${Date.now()}`;
    setData((prev) => {
      const exists = prev.employees.some((e) => e.id === id);
      const record: Employee = exists
        ? { ...prev.employees.find((e) => e.id === id)!, ...empInput, id }
        : { ...empInput, id, createdAt: new Date().toISOString() };
      return {
        ...prev,
        employees: exists ? prev.employees.map((e) => (e.id === id ? record : e)) : [...prev.employees, record],
      };
    });
  }, []);

  const toggleEmployeeActive = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === id && e.role !== 'owner' ? { ...e, active: !e.active } : e)),
    }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<BusinessSettings>) => {
      setData((prev) => {
        const nextSettings = { ...prev.settings, ...patch };
        if (session?.mode === 'firebase') {
          void pushBusinessSettings(session.businessId, nextSettings);
        }
        return { ...prev, settings: nextSettings };
      });
    },
    [session]
  );

  const restoreBackup = useCallback((backup: AppDataState) => {
    if (!backup || !backup.settings || !Array.isArray(backup.products) || !Array.isArray(backup.sales)) {
      return { ok: false, error: lang === 'ar' ? 'ملف النسخة الاحتياطية غير صالح' : 'Invalid backup file' };
    }
    setData(backup);
    usedIdempotencyKeys.current = new Set(backup.sales.map((s) => s.idempotencyKey));
    return { ok: true };
  }, [lang]);

  const resetToFreshCatalog = useCallback(() => {
    const fresh = createInitialWorkspace(data.settings.name, data.settings.ownerName, data.settings.email);
    setData(fresh);
    usedIdempotencyKeys.current = new Set(fresh.sales.map((s) => s.idempotencyKey));
    void clearSyncQueue();
    setPendingSyncCount(0);
  }, [data.settings.name, data.settings.ownerName, data.settings.email]);

  const value = useMemo<StoreContextValue>(
    () => ({
      lang,
      setLang,
      theme,
      setTheme,
      fastMode,
      setFastMode,
      isOnline,
      authReady,
      session,
      data,
      pendingSyncCount,
      isSyncing,
      activeBranchId,
      setActiveBranchId,
      toast,
      notifyToast,
      can,
      loginWithGoogle,
      startLocalWorkspace,
      logout,
      switchDemoRole,
      triggerSync,
      completeSale,
      voidSale,
      holdOrder,
      removeHeldOrder,
      createReturn,
      saveProduct,
      archiveProduct,
      addCategory,
      addUnit,
      adjustInventory,
      addExpense,
      saveParty,
      recordPartyPayment,
      createPurchaseOrder,
      receivePurchaseOrder,
      openShift,
      recordCashMovement,
      closeShift,
      saveEmployee,
      toggleEmployeeActive,
      markNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      restoreBackup,
      resetToFreshCatalog,
    }),
    [
      lang,
      setLang,
      theme,
      setTheme,
      fastMode,
      setFastMode,
      isOnline,
      authReady,
      session,
      data,
      pendingSyncCount,
      isSyncing,
      activeBranchId,
      toast,
      notifyToast,
      can,
      loginWithGoogle,
      startLocalWorkspace,
      logout,
      switchDemoRole,
      triggerSync,
      completeSale,
      voidSale,
      holdOrder,
      removeHeldOrder,
      createReturn,
      saveProduct,
      archiveProduct,
      addCategory,
      addUnit,
      adjustInventory,
      addExpense,
      saveParty,
      recordPartyPayment,
      createPurchaseOrder,
      receivePurchaseOrder,
      openShift,
      recordCashMovement,
      closeShift,
      saveEmployee,
      toggleEmployeeActive,
      markNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      restoreBackup,
      resetToFreshCatalog,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
