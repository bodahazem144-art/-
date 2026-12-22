import React, { useMemo, useState } from 'react';
import { Users, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Party } from '../types/pos';
import { formatMoney, t } from '../utils/i18n';

export const PartiesView: React.FC = () => {
  const { data, lang, saveParty, recordPartyPayment, notifyToast } = useStore();
  const currency = data.settings.currency;

  const [tab, setTab] = useState<'customer' | 'supplier'>('customer');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [payTarget, setPayTarget] = useState<Party | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'card' | 'wallet'>('cash');

  const list = useMemo(() => data.parties.filter((p) => p.type === tab), [data.parties, tab]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveParty({ type: tab, name: name.trim(), phone: phone.trim(), email: email.trim(), address: address.trim() });
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    notifyToast(t(lang, 'تم حفظ السجل بنجاح', 'Party saved'));
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const res = recordPartyPayment(payTarget.id, Number(payAmount) || 0, payMethod, t(lang, 'دفعة سداد', 'Balance payment'));
    if (!res.ok) {
      notifyToast(res.error || 'Error', 'error');
      return;
    }
    notifyToast(t(lang, 'تم تسجيل الدفعة وتحديث الرصيد', 'Payment recorded'));
    setPayTarget(null);
    setPayAmount('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-1 p-1 w-fit rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
        <button type="button" onClick={() => setTab('customer')} className={`px-4 py-2 rounded-md text-xs font-medium ${tab === 'customer' ? 'bg-[var(--accent-violet)] text-white' : 'text-[var(--text-secondary)]'}`}>
          {t(lang, 'العملاء', 'Customers')}
        </button>
        <button type="button" onClick={() => setTab('supplier')} className={`px-4 py-2 rounded-md text-xs font-medium ${tab === 'supplier' ? 'bg-[var(--accent-violet)] text-white' : 'text-[var(--text-secondary)]'}`}>
          {t(lang, 'الموردون', 'Suppliers')}
        </button>
      </div>

      <form onSubmit={handleAdd} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Users className="w-4 h-4 text-[var(--accent-violet)]" />
          {tab === 'customer' ? t(lang, 'إضافة عميل جديد', 'Add Customer') : t(lang, 'إضافة مورد جديد', 'Add Supplier')}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input required type="text" placeholder={t(lang, 'الاسم', 'Name')} value={name} onChange={(e) => setName(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          <input type="tel" placeholder={t(lang, 'رقم الهاتف', 'Phone')} value={phone} onChange={(e) => setPhone(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums" />
          <input type="email" placeholder={t(lang, 'البريد الإلكتروني', 'Email')} value={email} onChange={(e) => setEmail(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          <input type="text" placeholder={t(lang, 'العنوان', 'Address')} value={address} onChange={(e) => setAddress(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          <button type="submit" className="flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold">
            <Plus className="w-3.5 h-3.5" /> {t(lang, 'إضافة', 'Add')}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'الاسم', 'Name')}</th>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'التواصل', 'Contact')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'حجم التعاملات', 'Total Volume')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'الرصيد المستحق', 'Balance Due')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'إجراء', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {list.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-medium">
                    <div>{p.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{p.address}</div>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-secondary)]">
                    <div>{p.phone}</div>
                    <div className="text-[11px]">{p.email}</div>
                  </td>
                  <td className="py-3 px-4 text-end">{formatMoney(p.totalVolume, currency, lang)}</td>
                  <td className={`py-3 px-4 text-end font-semibold ${p.balance > 0 ? 'text-amber-400' : ''}`}>
                    {formatMoney(p.balance, currency, lang)}
                  </td>
                  <td className="py-3 px-4 text-end">
                    {p.balance > 0 && (
                      <button type="button" onClick={() => { setPayTarget(p); setPayAmount(String(p.balance)); }} className="px-2.5 py-1 rounded border border-[var(--accent-violet)] text-[var(--accent-violet)] hover:bg-[var(--accent-violet)] hover:text-white transition-colors">
                        {t(lang, 'تسجيل سداد', 'Record Payment')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form onSubmit={handlePay} className="w-full max-w-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h3 className="text-base font-semibold">{t(lang, 'تسجيل دفعة', 'Record Payment')} · {payTarget.name}</h3>
            <input required type="number" min="0.01" max={payTarget.balance} step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as typeof payMethod)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm">
              <option value="cash">{t(lang, 'نقدي', 'Cash')}</option>
              <option value="card">{t(lang, 'بطاقة', 'Card')}</option>
              <option value="wallet">{t(lang, 'محفظة', 'Wallet')}</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="px-4 py-2 rounded-lg border border-[var(--border-hairline)] text-xs">{t(lang, 'إلغاء', 'Cancel')}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold">{t(lang, 'تأكيد السداد', 'Save Payment')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
