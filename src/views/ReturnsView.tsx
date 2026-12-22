import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { round2 } from '../utils/accounting';
import { formatMoney, t } from '../utils/i18n';

export const ReturnsView: React.FC = () => {
  const { data, lang, createReturn, notifyToast } = useStore();
  const currency = data.settings.currency;

  const eligibleSales = useMemo(() => data.sales.filter((s) => s.status !== 'voided' && s.status !== 'returned'), [data.sales]);
  const [selectedSaleId, setSelectedSaleId] = useState(eligibleSales[0]?.id || '');
  const [refundMethod, setRefundMethod] = useState<'cash' | 'card' | 'wallet' | 'credit_adjust'>('cash');
  const [reason, setReason] = useState('');
  const [returnQtys, setReturnQtys] = useState<Record<string, number>>({});
  const [restockFlags, setRestockFlags] = useState<Record<string, boolean>>({});

  const sale = data.sales.find((s) => s.id === selectedSaleId);

  const alreadyRefunded = useMemo(
    () => (sale ? round2(data.returns.filter((r) => r.saleId === sale.id).reduce((s, r) => s + r.totalRefund, 0)) : 0),
    [data.returns, sale]
  );

  const maxRefundable = sale ? round2(Math.max(0, sale.total - alreadyRefunded)) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sale) return;
    const items = sale.items
      .map((it) => {
        const qty = Math.min(it.qty, Math.max(0, Number(returnQtys[it.productId]) || 0));
        if (!qty) return null;
        const unitNet = it.qty > 0 ? (it.unitPrice * it.qty - it.discount) / it.qty : it.unitPrice;
        const withTax = round2(unitNet * (1 + (sale.taxRate || 0) / 100));
        return {
          productId: it.productId,
          name: it.name,
          qty,
          unitPrice: it.unitPrice,
          unitCost: it.costPrice,
          refundAmount: round2(Math.min(maxRefundable, qty * withTax)),
          restock: restockFlags[it.productId] !== false,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (!items.length) {
      notifyToast(t(lang, 'حدد كمية مرتجعة لمنتج واحد على الأقل', 'Select return quantity for at least one item'), 'error');
      return;
    }

    const res = createReturn({
      saleId: sale.id,
      items,
      refundMethod,
      reason: reason.trim() || t(lang, 'مرتجع عميل', 'Customer return'),
    });
    if (!res.ok) {
      notifyToast(res.error || 'Error', 'error');
      return;
    }
    setReturnQtys({});
    setReason('');
    notifyToast(`${t(lang, 'تم تسجيل المرتجع', 'Return recorded')}: ${res.record?.returnNumber}`);
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <RotateCcw className="w-4 h-4 text-[var(--accent-violet)]" />
          {t(lang, 'تسجيل مرتجع واسترداد مبلغ', 'Process Return & Refund')}
        </h2>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'الفاتورة الأصلية', 'Original Invoice')}</label>
            <select
              value={selectedSaleId}
              onChange={(e) => {
                setSelectedSaleId(e.target.value);
                setReturnQtys({});
              }}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
            >
              <option value="">{t(lang, 'اختر فاتورة...', 'Select invoice...')}</option>
              {eligibleSales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.invoiceNumber} — {s.customerName} ({formatMoney(s.total, currency, lang)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'طريقة الاسترداد', 'Refund Method')}</label>
            <select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value as typeof refundMethod)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
              <option value="cash">{t(lang, 'نقدي', 'Cash')}</option>
              <option value="card">{t(lang, 'بطاقة بنكية', 'Card')}</option>
              <option value="wallet">{t(lang, 'محفظة إلكترونية', 'Wallet')}</option>
              <option value="credit_adjust">{t(lang, 'خصم من رصيد آجل', 'Adjust Credit Balance')}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'سبب الإرجاع', 'Reason')}</label>
            <input required type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t(lang, 'عيب تصنيع / تغيير رأي...', 'Damaged / customer request...')} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          </div>
        </div>

        {sale && (
          <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3">
            <div className="text-xs text-[var(--text-secondary)] tabular-nums">
              {t(lang, 'الحد الأقصى المتاح للاسترداد', 'Max refundable balance')}:{' '}
              <strong className="text-[var(--accent-gold)]">{formatMoney(maxRefundable, currency, lang)}</strong>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs tabular-nums">
                <thead className="text-[var(--text-secondary)] border-b border-[var(--border-hairline)]">
                  <tr>
                    <th className="py-2 text-start font-medium">{t(lang, 'المنتج', 'Item')}</th>
                    <th className="py-2 text-end font-medium">{t(lang, 'المباع', 'Sold')}</th>
                    <th className="py-2 text-end font-medium">{t(lang, 'الكمية المرتجعة', 'Return Qty')}</th>
                    <th className="py-2 text-center font-medium">{t(lang, 'إرجاع للمخزون', 'Restock')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {sale.items.map((it) => (
                    <tr key={it.productId}>
                      <td className="py-2 font-medium">{it.name}</td>
                      <td className="py-2 text-end">{it.qty}</td>
                      <td className="py-2 text-end">
                        <input
                          type="number"
                          min="0"
                          max={it.qty}
                          value={returnQtys[it.productId] || 0}
                          onChange={(e) => setReturnQtys({ ...returnQtys, [it.productId]: Math.min(it.qty, Math.max(0, Number(e.target.value) || 0)) })}
                          className="w-20 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-end"
                        />
                      </td>
                      <td className="py-2 text-center">
                        <input
                          type="checkbox"
                          checked={restockFlags[it.productId] !== false}
                          onChange={(e) => setRestockFlags({ ...restockFlags, [it.productId]: e.target.checked })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end pt-2">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold hover:bg-[var(--accent-violet-hover)]">
                {t(lang, 'تنفيذ المرتجع', 'Submit Return')}
              </button>
            </div>
          </div>
        )}
      </form>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold">{t(lang, 'سجل المرتجعات', 'Returns Ledger')}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'رقم المرتجع', 'Return #')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الفاتورة', 'Invoice')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'السبب', 'Reason')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الموظف', 'Staff')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'المبلغ المسترد', 'Refund')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {data.returns.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--text-muted)]">
                    {t(lang, 'لا توجد مرتجعات مسجلة', 'No returns recorded yet')}
                  </td>
                </tr>
              ) : (
                data.returns.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4 font-semibold">{r.returnNumber}</td>
                    <td className="py-2.5 px-4">{r.invoiceNumber}</td>
                    <td className="py-2.5 px-4 text-[var(--text-secondary)]">{r.reason}</td>
                    <td className="py-2.5 px-4 text-[var(--text-secondary)]">{r.staffName}</td>
                    <td className="py-2.5 px-4 text-end font-semibold text-amber-400">{formatMoney(r.totalRefund, currency, lang)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
