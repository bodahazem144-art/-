export type Language = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';
export type PaperWidth = '58mm' | '80mm' | 'A4';
export type PaymentMethod = 'cash' | 'card' | 'wallet' | 'split' | 'credit';

export type RoleId =
  | 'owner'
  | 'manager'
  | 'supervisor'
  | 'cashier'
  | 'accountant'
  | 'inventory'
  | 'custom';

export type Permission =
  | 'view_sales'
  | 'create_invoice'
  | 'cancel_invoice'
  | 'view_profits'
  | 'view_expenses'
  | 'add_products'
  | 'edit_products'
  | 'delete_products'
  | 'manage_inventory'
  | 'manage_employees'
  | 'manage_customers'
  | 'manage_suppliers'
  | 'view_reports'
  | 'manage_settings'
  | 'edit_price'
  | 'credit_sale';

export type PageRoute =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'inventory'
  | 'sales'
  | 'returns'
  | 'accounting'
  | 'expenses'
  | 'parties'
  | 'purchases'
  | 'employees'
  | 'shifts'
  | 'reports'
  | 'notifications'
  | 'settings';

export interface BusinessSettings {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  logoDataUrl?: string;
  currency: string;
  taxRate: number;
  taxEnabled: boolean;
  taxLabel: string;
  receiptFooter: string;
  paperWidth: PaperWidth;
  enabledPayments: PaymentMethod[];
  branches: Branch[];
  subscription: SubscriptionInfo;
  lastBackupAt?: string;
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  isMain: boolean;
}

export interface SubscriptionInfo {
  plan: 'trial' | 'monthly' | 'yearly';
  status: 'trial' | 'active' | 'expired';
  startDate: string;
  endDate: string;
  maxUsers: number;
  maxProducts: number;
  maxBranches: number;
  history: { id: string; date: string; plan: string; amount: number; status: 'recorded_manual' | 'pending' }[];
}

export interface Category {
  id: string;
  name: string;
  nameEn?: string;
}

export interface Unit {
  id: string;
  name: string;
  symbol: string;
}

export interface ProductVariant {
  id: string;
  label: string;
  sku: string;
  priceDelta: number;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  categoryId: string;
  unitId: string;
  costPrice: number; // weighted average cost
  salePrice: number;
  wholesalePrice: number;
  stock: number;
  minStock: number;
  branchId: string;
  expiryDate?: string;
  description?: string;
  imageUrl?: string;
  archived: boolean;
  variants?: ProductVariant[];
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  branchId: string;
  type: 'sale' | 'purchase_receive' | 'return_restock' | 'adjustment' | 'damaged' | 'expired' | 'transfer_out' | 'transfer_in';
  qtyChange: number;
  previousStock: number;
  newStock: number;
  unitCost: number;
  referenceId?: string;
  note: string;
  staffName: string;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  unitPrice: number;
  originalPrice: number;
  costPrice: number;
  qty: number;
  discount: number; // absolute currency amount for line
  variantLabel?: string;
}

export interface SalePaymentBreakdown {
  cash: number;
  card: number;
  wallet: number;
  credit: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  idempotencyKey: string;
  branchId: string;
  shiftId?: string;
  customerId?: string;
  customerName: string;
  cashierId: string;
  cashierName: string;
  items: CartItem[];
  subtotal: number;
  discountTotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  cogsTotal: number;
  paymentMethod: PaymentMethod;
  payments: SalePaymentBreakdown;
  paidAmount: number;
  remainingAmount: number;
  changeAmount: number;
  status: 'completed' | 'partial_return' | 'returned' | 'voided';
  notes?: string;
  syncStatus: 'local_only' | 'pending' | 'synced';
  auditTrail: { at: string; action: string; by: string; note?: string }[];
  createdAt: string;
}

export interface HeldOrder {
  id: string;
  label: string;
  customerId?: string;
  items: CartItem[];
  discount: number;
  discountType: 'amount' | 'percent';
  createdAt: string;
}

export interface ReturnItem {
  productId: string;
  name: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  refundAmount: number;
  restock: boolean;
}

export interface ReturnRecord {
  id: string;
  returnNumber: string;
  saleId: string;
  invoiceNumber: string;
  items: ReturnItem[];
  totalRefund: number;
  refundMethod: 'cash' | 'card' | 'wallet' | 'credit_adjust';
  reason: string;
  staffName: string;
  createdAt: string;
}

export interface Party {
  id: string;
  type: 'customer' | 'supplier';
  name: string;
  phone: string;
  email: string;
  address: string;
  balance: number; // positive = owed by customer / owed to supplier
  totalVolume: number;
  payments: { id: string; amount: number; method: 'cash' | 'card' | 'wallet'; note: string; createdAt: string }[];
  createdAt: string;
}

export interface PurchaseItem {
  productId: string;
  name: string;
  qty: number;
  unitCost: number;
  total: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  branchId: string;
  items: PurchaseItem[];
  subtotal: number;
  discount: number;
  taxAmount: number;
  total: number;
  paidAmount: number;
  remainingAmount: number;
  status: 'ordered' | 'received' | 'returned';
  receivedAt?: string;
  notes?: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  category: string;
  date: string;
  paymentMethod: 'cash' | 'card' | 'wallet';
  staffName: string;
  notes?: string;
  receiptDataUrl?: string;
  createdAt: string;
}

export interface CashMovement {
  id: string;
  shiftId: string;
  type: 'deposit' | 'withdrawal';
  amount: number;
  reason: string;
  staffName: string;
  createdAt: string;
}

export interface Shift {
  id: string;
  cashierId: string;
  cashierName: string;
  branchId: string;
  openingFloat: number;
  cashSales: number;
  cashRefunds: number;
  deposits: number;
  withdrawals: number;
  expectedCash: number;
  actualCash?: number;
  variance?: number;
  status: 'open' | 'closed';
  openedAt: string;
  closedAt?: string;
  notes?: string;
}

export interface Employee {
  id: string;
  name: string;
  username: string;
  phone: string;
  role: RoleId;
  permissions: Permission[];
  active: boolean;
  pinHash?: string; // hashed PIN / password verification only
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: 'low_stock' | 'sale' | 'return' | 'expense' | 'shift' | 'due_payment' | 'sync_error' | 'system';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  actor: string;
  role: RoleId;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

export interface SyncQueueItem {
  id: string;
  entityType: string;
  recordId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'syncing' | 'failed';
  error?: string;
  attempts: number;
  createdAt: string;
}

export interface AppDataState {
  settings: BusinessSettings;
  categories: Category[];
  units: Unit[];
  products: Product[];
  inventoryMovements: InventoryMovement[];
  sales: Sale[];
  heldOrders: HeldOrder[];
  returns: ReturnRecord[];
  parties: Party[];
  purchases: PurchaseOrder[];
  expenses: Expense[];
  shifts: Shift[];
  cashMovements: CashMovement[];
  employees: Employee[];
  notifications: NotificationItem[];
  activityLogs: ActivityLog[];
}
