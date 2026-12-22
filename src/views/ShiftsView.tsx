import React, { useState } from 'react';
import { Clock, Printer } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney, t } from '../utils/i18n';

export const ShiftsView: React.FC = () => {
  const { data, lang, openShift, recordCashMovement, closeShift, notifyToast } = useStore();
  const currency = data.settings.currency;
  const activeShift = data.shifts.find((s) => s.status === 'open');

  const [openingFloat, setOpeningFloat] = useState('1000');
  const [movType, setMovType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [movAmount, setMovAmount] = useState('');
  const [movReason, setMovReason] = useState('');
  const [actualCash, setActualCash] = useState('');

  const handleOpen = (e: React.FormEvent) => {
    e.preventDefault();
    const res = openShift(Number(openingFloat) || 0);
    if (!res.ok) notifyToast(res.error || 'Error', 'error');
    else notifyToast(t(lang, 'تم فتح الوردية بنجاح', 'Shift opened'));
  };

  const handleMovement = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordCashMovement(movType, Number(movAmount) || 0, movReason.trim() || movType);
    if (!res.ok) {
      notifyToast(res.error || 'Error', 'error');
      return;
    }
    setMovAmount('');
    setMovReason('');
    notifyToast(t(lang, 'تم تسجيل حركة الصندوق', 'Cash drawer movement logged'));
  };

  const handleClose = (e: React.FormEvent) => {
    e.preventDefault();
    const res = closeShift(Number(actualCash) || 0);
    if (!res.ok) {
      notifyToast(res.error || 'Error', 'error');
      return;
    }
    setActualCash('');
    notifyToast(t(lang, 'تم إغلاق الوردية وحساب الفرق', 'Shift closed & variance calculated'));
  };

  return (
    <div className="space-y-6">
      {!activeShift ? (
        <form onSubmit={handleOpen} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4 max-w-lg">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent-violet)]" />
            {t(lang, 'فتح وردية جديدة', 'Open New Shift')}
          </h2>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'رصيد بداية الوردية', 'Opening Float')}</label>
            <input type="number" min="0" step="0.01" required value={openingFloat} onChange={(e) => setOpeningFloat(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold">
            {t(lang, 'بدء الوردية', 'Start Shift')}
          </button>
        </form>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3 tabular-nums">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">{t(lang, 'الوردية المفتوحة الحالية', 'Active Shift')}</h2>
              <span className="text-xs text-[var(--accent-gold)]">{activeShift.cashierName}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-lg bg-[var(--bg-canvas)]">
                <div className="text-[var(--text-muted)]">{t(lang, 'رصيد البداية', 'Opening')}</div>
                <div className="font-bold mt-0.5">{formatMoney(activeShift.openingFloat, currency, lang)}</div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg-canvas)]">
                <div className="text-[var(--text-muted)]">{t(lang, 'مبيعات نقدية', 'Cash Sales')}</div>
                <div className="font-bold mt-0.5">{formatMoney(activeShift.cashSales, currency, lang)}</div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg-canvas)]">
                <div className="text-[var(--text-muted)]">{t(lang, 'إيداعات / سحوبات', 'In / Out')}</div>
                <div className="font-bold mt-0.5">+{activeShift.deposits} / -{activeShift.withdrawals}</div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--bg-elevated)]">
                <div className="text-[var(--text-muted)]">{t(lang, 'الرصيد المتوقع بالصندوق', 'Expected Cash')}</div>
                <div className="font-bold text-[var(--accent-gold)] mt-0.5">{formatMoney(activeShift.expectedCash, currency, lang)}</div>
              </div>
            </div>

            <form onSubmit={handleMovement} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <select value={movType} onChange={(e) => setMovType(e.target.value as 'deposit' | 'withdrawal')} className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
                <option value="deposit">{t(lang, 'إيداع نقدي', 'Deposit')}</option>
                <option value="withdrawal">{t(lang, 'سحب نقدي', 'Withdrawal')}</option>
              </select>
              <input required type="number" min="0.01" step="0.01" placeholder={t(lang, 'المبلغ', 'Amount')} value={movAmount} onChange={(e) => setMovAmount(e.target.value)} className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
              <input type="text" placeholder={t(lang, 'السبب', 'Reason')} value={movReason} onChange={(e) => setMovReason(e.target.value)} className="px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
              <button type="submit" className="sm:col-span-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-elevated)]">
                {t(lang, 'تسجيل حركة الصندوق', 'Record Cash Movement')}
              </button>
            </form>
          </div>

          <form onSubmit={handleClose} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold">{t(lang, 'إغلاق الوردية وجرد الصندوق', 'Close Shift & Count Drawer')}</h2>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'الرصيد الفعلي بعد الجرد', 'Actual Counted Cash')}</label>
              <input required type="number" min="0" step="0.01" placeholder={activeShift.expectedCash.toFixed(2)} value={actualCash} onChange={(e) => setActualCash(e.target.value)} className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
            </div>
            {actualCash !== '' && (
              <div className="text-xs tabular-nums flex justify-between p-3 rounded-lg bg-[var(--bg-canvas)]">
                <span>{t(lang, 'الفرق (الفعلي - المتوقع)', 'Variance')}</span>
                <span className={(Number(actualCash) - activeShift.expectedCash) < 0 ? 'text-red-400 font-semibold' : 'text-[var(--accent-gold)] font-semibold'}>
                  {formatMoney(Number(actualCash) - activeShift.expectedCash, currency, lang)}
                </span>
              </div>
            )}
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold hover:bg-[var(--accent-violet-hover)]">
              {t(lang, 'إغلاق الوردية وحفظ التقرير', 'Close Shift & Save Report')}
            </button>
          </form>
        </div>
      )}

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="text-sm font-semibold">{t(lang, 'سجل الورديات السابقة', 'Shift History')}</h2>
          <button type="button" onClick={() => window.print()} className="flex items-center gap-1 text-xs px-2.5 py-1 rounded border border-[var(--border-hairline)]">
            <Printer className="w-3.5 h-3.5" /> {t(lang, 'طباعة', 'Print')}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الكاشير', 'Cashier')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'البداية', 'Opening')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'المتوقع', 'Expected')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'الفعلي', 'Actual')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'الفرق', 'Variance')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الحالة', 'Status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {data.shifts.map((sh) => (
                <tr key={sh.id}>
                  <td className="py-2.5 px-4 font-medium">{sh.cashierName}</td>
                  <td className="py-2.5 px-4 text-end">{formatMoney(sh.openingFloat, currency, lang)}</td>
                  <td className="py-2.5 px-4 text-end">{formatMoney(sh.expectedCash, currency, lang)}</td>
                  <td className="py-2.5 px-4 text-end">{sh.actualCash !== undefined ? formatMoney(sh.actualCash, currency, lang) : '—'}</td>
                  <td className="py-2.5 px-4 text-end">{sh.variance !== undefined ? formatMoney(sh.variance, currency, lang) : '—'}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{sh.status === 'open' ? t(lang, 'مفتوحة', 'Open') : t(lang, 'مغلقة', 'Closed')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
