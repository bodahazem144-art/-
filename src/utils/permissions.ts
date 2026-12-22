import { Permission, RoleId } from '../types/pos';

export const ALL_PERMISSIONS: Permission[] = [
  'view_sales',
  'create_invoice',
  'cancel_invoice',
  'view_profits',
  'view_expenses',
  'add_products',
  'edit_products',
  'delete_products',
  'manage_inventory',
  'manage_employees',
  'manage_customers',
  'manage_suppliers',
  'view_reports',
  'manage_settings',
  'edit_price',
  'credit_sale',
];

export const ROLE_DEFAULT_PERMISSIONS: Record<RoleId, Permission[]> = {
  owner: [...ALL_PERMISSIONS],
  manager: [
    'view_sales',
    'create_invoice',
    'cancel_invoice',
    'view_profits',
    'view_expenses',
    'add_products',
    'edit_products',
    'delete_products',
    'manage_inventory',
    'manage_customers',
    'manage_suppliers',
    'view_reports',
    'edit_price',
    'credit_sale',
  ],
  supervisor: [
    'view_sales',
    'create_invoice',
    'cancel_invoice',
    'view_expenses',
    'add_products',
    'edit_products',
    'manage_inventory',
    'manage_customers',
    'view_reports',
    'credit_sale',
  ],
  cashier: ['view_sales', 'create_invoice', 'manage_customers'],
  accountant: ['view_sales', 'view_profits', 'view_expenses', 'manage_customers', 'manage_suppliers', 'view_reports'],
  inventory: ['add_products', 'edit_products', 'manage_inventory', 'manage_suppliers'],
  custom: ['view_sales', 'create_invoice'],
};

export function hasPermission(
  role: RoleId,
  permissions: Permission[] | undefined,
  required: Permission
): boolean {
  if (role === 'owner') return true;
  const list = permissions && permissions.length > 0 ? permissions : ROLE_DEFAULT_PERMISSIONS[role];
  return list.includes(required);
}

export async function hashSecret(input: string): Promise<string> {
  const normalized = input.trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`cashier-pro-v1:${normalized}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}
