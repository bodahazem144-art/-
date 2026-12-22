import React, { useState } from 'react';
import { Wallet, FileDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney, PAYMENT_LABELS, t } from '../utils/i18n';
import { exportToCSV } from '../utils/exportUtils';

const EXP_CATEGORIES = ['مرافق', 'إيجار', 'رواتب', 'صيانة', 'تسويق', 'نقل وشحن', 'أخرى'];

export const ExpensesView: React.FC = () => {
  const { data, lang, session, addExpense, notifyToast } = useStore();
  const currency = data.settings.currency;

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXP_CATEGORIES[0]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'wallet'>('cash');
  const [notes, setNotes] = useState('');

  const totalExpenses = data.expenses.reduce((s, e) => s + e.amount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || num <= 0) return;
    addExpense({
      title: title.trim(),
      amount: num,
      category,
      date,
      paymentMethod,
      staffName: session?.displayName || 'Owner',
      notes: notes.trim() || undefined,
    });
    setTitle('');
    setAmount('');
    setNotes('');
    notifyToast(t(lang, 'تم تسجيل المصروف بنجاح', 'Expense recorded'));
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[var(--accent-violet)]" />
            {t(lang, 'إضافة مصروف جديد', 'Add Expense')}
          </h2>
          <div className="text-xs text-[var(--text-secondary)] tabular-nums">
            {t(lang, 'الإجمالي', 'Total')}: <strong className="text-[var(--accent-gold)]">{formatMoney(totalExpenses, currency, lang)}</strong>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <input required type="text" placeholder={t(lang, 'اسم المصروف', 'Expense title')} value={title} onChange={(e) => setTitle(e.target.value)} className="lg:col-span-2 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          <input required type="number" min="0.01" step="0.01" placeholder={t(lang, 'القيمة', 'Amount')} value={amount} onChange={(e) => setAmount(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
            {EXP_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
            <option value="cash">{PAYMENT_LABELS.cash[lang]}</option>
            <option value="card">{PAYMENT_LABELS.card[lang]}</option>
            <option value="wallet">{PAYMENT_LABELS.wallet[lang]}</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold hover:bg-[var(--accent-violet-hover)]">
            {t(lang, 'حفظ المصروف', 'Save Expense')}
          </button>
        </div>
        <div className="grid sm:grid-cols-3 gap-2.5">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          <input type="text" placeholder={t(lang, 'ملاحظات (اختياري)', 'Notes (optional)')} value={notes} onChange={(e) => setNotes(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
        </div>
      </form>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="text-sm font-semibold">{t(lang, 'سجل المصروفات', 'Expense Ledger')}</h2>
          <button
            type="button"
            onClick={() => exportToCSV('expenses.csv', data.expenses.map((e) => ({ Date: e.date, Title: e.title, Category: e.category, Method: e.paymentMethod, Amount: e.amount, Staff: e.staffName, Notes: e.notes })))}
            className="flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]"
          >
            <FileDown className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'التاريخ', 'Date')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'البند', 'Title')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'التصنيف', 'Category')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الدفع', 'Method')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'المسؤول', 'Staff')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'القيمة', 'Amount')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {data.expenses.map((e) => (
                <tr key={e.id}>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{e.date}</td>
                  <td className="py-2.5 px-4 font-medium">{e.title}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{e.category}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{PAYMENT_LABELS[e.paymentMethod]?.[lang]}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{e.staffName}</td>
                  <td className="py-2.5 px-4 text-end font-semibold">{formatMoney(e.amount, currency, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
