import { Language, PageRoute, Permission, RoleId } from '../types/pos';

export function formatMoney(amount: number, currency = 'ج.م', lang: Language = 'ar'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${formatted} ${currency}`;
}

export function formatNumber(value: number, lang: Language = 'ar'): string {
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US').format(Number.isFinite(value) ? value : 0);
}

export const NAV_LABELS: Record<PageRoute, { ar: string; en: string }> = {
  dashboard: { ar: 'لوحة التحكم', en: 'Dashboard' },
  pos: { ar: 'شاشة الكاشير', en: 'POS Cashier' },
  products: { ar: 'المنتجات', en: 'Products' },
  inventory: { ar: 'المخزون', en: 'Inventory' },
  sales: { ar: 'المبيعات والفواتير', en: 'Sales & Invoices' },
  returns: { ar: 'المرتجعات', en: 'Returns' },
  accounting: { ar: 'الحسابات والأرباح', en: 'Accounting' },
  expenses: { ar: 'المصروفات', en: 'Expenses' },
  parties: { ar: 'العملاء والموردون', en: 'Customers & Suppliers' },
  purchases: { ar: 'المشتريات', en: 'Purchases' },
  employees: { ar: 'الموظفون والصلاحيات', en: 'Employees & Roles' },
  shifts: { ar: 'الورديات والصندوق', en: 'Shifts & Drawer' },
  reports: { ar: 'مركز التقارير', en: 'Reports' },
  notifications: { ar: 'الإشعارات', en: 'Notifications' },
  settings: { ar: 'الإعدادات', en: 'Settings' },
};

export const ROLE_LABELS: Record<RoleId, { ar: string; en: string }> = {
  owner: { ar: 'المالك', en: 'Owner' },
  manager: { ar: 'المدير', en: 'Manager' },
  supervisor: { ar: 'المشرف', en: 'Supervisor' },
  cashier: { ar: 'الكاشير', en: 'Cashier' },
  accountant: { ar: 'المحاسب', en: 'Accountant' },
  inventory: { ar: 'مسؤول المخزون', en: 'Inventory Officer' },
  custom: { ar: 'صلاحيات مخصصة', en: 'Custom Role' },
};

export const PERMISSION_LABELS: Record<Permission, { ar: string; en: string }> = {
  view_sales: { ar: 'مشاهدة المبيعات', en: 'View sales' },
  create_invoice: { ar: 'إنشاء فاتورة', en: 'Create invoice' },
  cancel_invoice: { ar: 'إلغاء فاتورة', en: 'Void invoice' },
  view_profits: { ar: 'مشاهدة الأرباح', en: 'View profits' },
  view_expenses: { ar: 'مشاهدة المصروفات', en: 'View expenses' },
  add_products: { ar: 'إضافة منتجات', en: 'Add products' },
  edit_products: { ar: 'تعديل المنتجات', en: 'Edit products' },
  delete_products: { ar: 'أرشفة وحذف المنتجات', en: 'Archive/delete products' },
  manage_inventory: { ar: 'إدارة المخزون', en: 'Manage inventory' },
  manage_employees: { ar: 'إدارة الموظفين', en: 'Manage employees' },
  manage_customers: { ar: 'إدارة العملاء', en: 'Manage customers' },
  manage_suppliers: { ar: 'إدارة الموردين', en: 'Manage suppliers' },
  view_reports: { ar: 'مشاهدة التقارير', en: 'View reports' },
  manage_settings: { ar: 'إدارة الإعدادات', en: 'Manage settings' },
  edit_price: { ar: 'تعديل السعر أثناء البيع', en: 'Override item price' },
  credit_sale: { ar: 'البيع الآجل', en: 'Credit sales' },
};

export const PAYMENT_LABELS: Record<string, { ar: string; en: string }> = {
  cash: { ar: 'نقدي', en: 'Cash' },
  card: { ar: 'بطاقة بنكية', en: 'Card' },
  wallet: { ar: 'محفظة إلكترونية', en: 'Wallet' },
  split: { ar: 'دفع مختلط', en: 'Split' },
  credit: { ar: 'دفع آجل', en: 'Credit' },
};

export const t = (lang: Language, ar: string, en: string) => (lang === 'ar' ? ar : en);
