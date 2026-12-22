import React, { useState } from 'react';
import { UserCog, Plus, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Employee, Permission, RoleId } from '../types/pos';
import { ALL_PERMISSIONS, ROLE_DEFAULT_PERMISSIONS } from '../utils/permissions';
import { formatMoney, PERMISSION_LABELS, ROLE_LABELS, t } from '../utils/i18n';

export const EmployeesView: React.FC = () => {
  const { data, lang, saveEmployee, toggleEmployeeActive, switchDemoRole, notifyToast } = useStore();
  const currency = data.settings.currency;

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<RoleId>('cashier');
  const [perms, setPerms] = useState<Permission[]>(ROLE_DEFAULT_PERMISSIONS.cashier);

  const handleRoleChange = (nextRole: RoleId) => {
    setRole(nextRole);
    setPerms([...ROLE_DEFAULT_PERMISSIONS[nextRole]]);
  };

  const togglePerm = (p: Permission) => {
    setPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) return;
    saveEmployee({
      name: name.trim(),
      username: username.trim(),
      phone: phone.trim(),
      role,
      permissions: perms,
      active: true,
    });
    setName('');
    setUsername('');
    setPhone('');
    notifyToast(t(lang, 'تمت إضافة الموظف وتعيين الصلاحيات', 'Employee added with role permissions'));
  };

  const getStats = (emp: Employee) => {
    const empSales = data.sales.filter((s) => s.status !== 'voided' && (s.cashierName === emp.name || s.cashierId === emp.id));
    return {
      count: empSales.length,
      total: empSales.reduce((sum, s) => sum + s.total, 0),
    };
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleAdd} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <UserCog className="w-4 h-4 text-[var(--accent-violet)]" />
          {t(lang, 'إضافة موظف وتحديد الصلاحيات', 'Add Employee & Assign Permissions')}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <input required type="text" placeholder={t(lang, 'اسم الموظف', 'Full Name')} value={name} onChange={(e) => setName(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          <input required type="text" placeholder={t(lang, 'اسم المستخدم', 'Username')} value={username} onChange={(e) => setUsername(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          <input type="tel" placeholder={t(lang, 'رقم الهاتف', 'Phone')} value={phone} onChange={(e) => setPhone(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums" />
          <select value={role} onChange={(e) => handleRoleChange(e.target.value as RoleId)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
            {(Object.keys(ROLE_LABELS) as RoleId[]).map((r) => (
              <option key={r} value={r}>{ROLE_LABELS[r][lang]}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-2 border-t border-[var(--border-hairline)]">
          {ALL_PERMISSIONS.map((p) => (
            <label key={p} className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={perms.includes(p)} onChange={() => togglePerm(p)} />
              <span className="truncate">{PERMISSION_LABELS[p][lang]}</span>
            </label>
          ))}
        </div>
        <div className="flex justify-end">
          <button type="submit" className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold">
            <Plus className="w-3.5 h-3.5" /> {t(lang, 'إضافة الموظف', 'Save Employee')}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'الموظف', 'Employee')}</th>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'الدور', 'Role')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'الفواتير', 'Invoices')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'إجمالي المبيعات', 'Sales Volume')}</th>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'الحالة', 'Status')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'إجراءات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {data.employees.map((emp) => {
                const st = getStats(emp);
                return (
                  <tr key={emp.id}>
                    <td className="py-3 px-4 font-medium">
                      <div>{emp.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{emp.username} · {emp.phone}</div>
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">{ROLE_LABELS[emp.role][lang]}</td>
                    <td className="py-3 px-4 text-end">{st.count}</td>
                    <td className="py-3 px-4 text-end font-semibold">{formatMoney(st.total, currency, lang)}</td>
                    <td className="py-3 px-4">
                      {emp.active ? t(lang, 'نشط', 'Active') : t(lang, 'موقوف', 'Disabled')}
                    </td>
                    <td className="py-3 px-4 text-end whitespace-nowrap space-x-2 space-x-reverse">
                      <button type="button" onClick={() => switchDemoRole(emp)} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]">
                        <ShieldCheck className="w-3 h-3" /> {t(lang, 'معاينة الصلاحيات', 'Preview Role')}
                      </button>
                      {emp.role !== 'owner' && (
                        <button type="button" onClick={() => toggleEmployeeActive(emp.id)} className="px-2 py-1 rounded border border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]">
                          {emp.active ? t(lang, 'إيقاف', 'Disable') : t(lang, 'تفعيل', 'Enable')}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold">{t(lang, 'سجل العمليات الحساسة', 'Activity Audit Log')}</h2>
        </div>
        <div className="divide-y divide-[var(--border-hairline)] max-h-64 overflow-y-auto text-xs">
          {data.activityLogs.slice(0, 30).map((log) => (
            <div key={log.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-semibold">{log.action}</span> · {log.actor} · <span className="text-[var(--text-secondary)]">{log.details}</span>
              </div>
              <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                {new Date(log.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
