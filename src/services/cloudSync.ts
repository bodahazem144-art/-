import { doc, getDoc, serverTimestamp, setDoc, collection, getDocs, query, limit } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { AppDataState, BusinessSettings, SyncQueueItem } from '../types/pos';
import { getSyncQueue, removeSyncItem } from './indexedDb';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

export async function ensureUserProfileAndBusiness(
  uid: string,
  displayName: string,
  email: string,
  businessName: string,
  initial: AppDataState
): Promise<string> {
  const businessId = sanitizeId(`biz_${uid}`);
  const profileRef = doc(db, 'userProfiles', uid);
  const bizRef = doc(db, 'businesses', businessId);
  const memberRef = doc(db, 'businesses', businessId, 'members', uid);

  try {
    const existingProfile = await getDoc(profileRef);
    if (!existingProfile.exists()) {
      await setDoc(profileRef, {
        uid,
        displayName: displayName.slice(0, 120) || 'Owner',
        email: (email || 'user@example.com').slice(0, 180),
        activeBusinessId: businessId,
        language: 'ar',
        theme: 'dark',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userProfiles/${uid}`);
  }

  try {
    const existingBiz = await getDoc(bizRef);
    if (!existingBiz.exists()) {
      await setDoc(bizRef, {
        ownerId: uid,
        name: (businessName || initial.settings.name).slice(0, 140),
        phone: (initial.settings.phone || '').slice(0, 40),
        address: (initial.settings.address || '').slice(0, 240),
        currency: initial.settings.currency.slice(0, 12),
        taxRate: initial.settings.taxRate,
        taxEnabled: initial.settings.taxEnabled,
        receiptFooter: initial.settings.receiptFooter.slice(0, 240),
        paperWidth: initial.settings.paperWidth,
        subscriptionPlan: initial.settings.subscription.plan,
        subscriptionStatus: initial.settings.subscription.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(memberRef, {
        uid,
        displayName: displayName.slice(0, 120) || 'Owner',
        role: 'owner',
        permissions: ['view_sales', 'create_invoice', 'cancel_invoice', 'view_profits', 'view_expenses', 'add_products', 'edit_products', 'delete_products', 'manage_inventory', 'manage_employees', 'manage_customers', 'manage_suppliers', 'view_reports', 'manage_settings', 'edit_price', 'credit_sale'],
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}`);
  }

  return businessId;
}

export async function pushBusinessSettings(businessId: string, settings: BusinessSettings): Promise<void> {
  if (!auth.currentUser) return;
  const bizRef = doc(db, 'businesses', sanitizeId(businessId));
  try {
    await setDoc(
      bizRef,
      {
        name: settings.name.slice(0, 140),
        phone: settings.phone.slice(0, 40),
        address: settings.address.slice(0, 240),
        currency: settings.currency.slice(0, 12),
        taxRate: Number(settings.taxRate) || 0,
        taxEnabled: Boolean(settings.taxEnabled),
        receiptFooter: settings.receiptFooter.slice(0, 240),
        paperWidth: settings.paperWidth,
        subscriptionPlan: settings.subscription.plan,
        subscriptionStatus: settings.subscription.status,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `businesses/${businessId}`);
  }
}

export async function pushRecordToCloud(
  businessId: string,
  entityType: string,
  recordId: string,
  payload: Record<string, unknown>,
  status = 'active'
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  const safeBiz = sanitizeId(businessId);
  const safeRec = sanitizeId(recordId);
  const ref = doc(db, 'businesses', safeBiz, 'records', safeRec);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await setDoc(
        ref,
        {
          status: status.slice(0, 40),
          payload,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(ref, {
        id: safeRec,
        businessId: safeBiz,
        entityType: entityType.slice(0, 48),
        status: status.slice(0, 40),
        payload,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    console.error(`Cloud sync error for ${entityType}/${safeRec}:`, err);
    return false;
  }
}

export async function flushSyncQueue(businessId: string): Promise<{ syncedIds: string[]; failedCount: number }> {
  const queue = await getSyncQueue();
  const syncedIds: string[] = [];
  let failedCount = 0;

  for (const item of queue) {
    const ok = await pushRecordToCloud(businessId, item.entityType, item.recordId, item.payload);
    if (ok) {
      await removeSyncItem(item.id);
      syncedIds.push(item.recordId);
    } else {
      failedCount += 1;
    }
  }
  return { syncedIds, failedCount };
}

export async function loadCloudRecords(businessId: string): Promise<Array<{ entityType: string; payload: Record<string, unknown> }>> {
  if (!auth.currentUser) return [];
  const safeBiz = sanitizeId(businessId);
  const colPath = `businesses/${safeBiz}/records`;
  try {
    const q = query(collection(db, colPath), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        entityType: String(data.entityType || ''),
        payload: (data.payload as Record<string, unknown>) || {},
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export function createSyncItem(entityType: string, recordId: string, payload: Record<string, unknown>): SyncQueueItem {
  return {
    id: sanitizeId(`${entityType}_${recordId}`),
    entityType,
    recordId: sanitizeId(recordId),
    idempotencyKey: sanitizeId(`ik_${entityType}_${recordId}`),
    payload,
    status: 'pending',
    attempts: 0,
    createdAt: new Date().toISOString(),
  };
}
