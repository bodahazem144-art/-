import React, { useMemo, useState } from 'react';
import { Printer, Search, Ban, FileDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Sale } from '../types/pos';
import { formatMoney, PAYMENT_LABELS, t } from '../utils/i18n';
import { ReceiptModal } from '../components/ReceiptModal';
import { exportToCSV } from '../utils/exportUtils';

export const SalesView: React.FC = () => {
  const { data, lang, can, voidSale, notifyToast } = useStore();
  const currency = data.settings.currency;
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [voidTarget, setVoidTarget] = useState<Sale | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidRestock, setVoidRestock] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.sales.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.cashierName.toLowerCase().includes(q)
      );
    });
  }, [data.sales, search, statusFilter]);

  const handleConfirmVoid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    const res = voidSale(voidTarget.id, voidReason.trim() || 'Voided by user', voidRestock);
    if (!res.ok) {
      notifyToast(res.error || 'Error', 'error');
      return;
    }
    notifyToast(`${t(lang, 'تم إلغاء الفاتورة مع حفظ السجل', 'Invoice voided with audit log')}: ${voidTarget.invoiceNumber}`);
    setVoidTarget(null);
    setVoidReason('');
  };

  const handleExport = () => {
    exportToCSV(
      'sales.csv',
      filtered.map((s) => ({
        Invoice: s.invoiceNumber,
        Date: s.createdAt,
        Customer: s.customerName,
        Cashier: s.cashierName,
        Method: s.paymentMethod,
        Subtotal: s.subtotal,
        Discount: s.discountTotal,
        Tax: s.taxAmount,
        Total: s.total,
        Paid: s.paidAmount,
        Remaining: s.remainingAmount,
        Status: s.status,
        Sync: s.syncStatus,
      }))
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'بحث برقم الفاتورة أو العميل...', 'Search invoice or customer...')}
              className="w-full ps-9 pe-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
          >
            <option value="all">{t(lang, 'كل الحالات', 'All statuses')}</option>
            <option value="completed">{t(lang, 'مكتملة', 'Completed')}</option>
            <option value="partial_return">{t(lang, 'مرتجع جزئي', 'Partial Return')}</option>
            <option value="returned">{t(lang, 'مرتجعة بالكامل', 'Returned')}</option>
            <option value="voided">{t(lang, 'ملغاة', 'Voided')}</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs hover:bg-[var(--bg-elevated)]"
        >
          <FileDown className="w-3.5 h-3.5" />
          CSV
        </button>
      </div>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'رقم الفاتورة', 'Invoice')}</th>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'التاريخ', 'Date')}</th>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'العميل', 'Customer')}</th>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'الدفع / الحالة', 'Method / Status')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'الضريبة', 'Tax')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'الإجمالي', 'Total')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'إجراءات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--bg-elevated)]/60">
                  <td className="py-3 px-4 font-semibold">
                    <div>{s.invoiceNumber}</div>
                    <div className="text-[11px] text-[var(--text-muted)] font-normal">{s.cashierName}</div>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-secondary)] whitespace-nowrap">
                    {new Date(s.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                  </td>
                  <td className="py-3 px-4">{s.customerName}</td>
                  <td className="py-3 px-4 text-[var(--text-secondary)]">
                    <div>{PAYMENT_LABELS[s.paymentMethod]?.[lang]}</div>
                    <div className={`text-[11px] ${s.status === 'voided' ? 'text-red-400' : s.status.includes('return') ? 'text-amber-400' : 'text-[var(--text-muted)]'}`}>
                      {s.status} · {s.syncStatus === 'synced' ? t(lang, 'متزامنة', 'synced') : s.syncStatus === 'pending' ? t(lang, 'بانتظار المزامنة', 'pending') : t(lang, 'محلية', 'local')}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-end text-[var(--text-secondary)]">{formatMoney(s.taxAmount, currency, lang)}</td>
                  <td className="py-3 px-4 text-end font-semibold text-[var(--accent-gold)]">{formatMoney(s.total, currency, lang)}</td>
                  <td className="py-3 px-4 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedSale(s)}
                        aria-label={`${t(lang, 'طباعة', 'Print')} ${s.invoiceNumber}`}
                        className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      {can('cancel_invoice') && s.status !== 'voided' && (
                        <button
                          type="button"
                          onClick={() => setVoidTarget(s)}
                          aria-label={`${t(lang, 'إلغاء', 'Void')} ${s.invoiceNumber}`}
                          className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-red-400"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedSale && (
        <ReceiptModal sale={selectedSale} settings={data.settings} lang={lang} onClose={() => setSelectedSale(null)} />
      )}

      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form onSubmit={handleConfirmVoid} className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-base font-semibold">
              {t(lang, 'إلغاء الفاتورة', 'Void Invoice')} · {voidTarget.invoiceNumber}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {t(lang, 'لن يتم حذف السجل المالي نهائيًا؛ ستُحفظ الفاتورة بحالة "ملغاة" مع سجل تدقيق كامل.', 'Financial records are never permanently deleted; the invoice is preserved as voided with an audit trail.')}
            </p>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'سبب الإلغاء', 'Void Reason')}</label>
              <input required type="text" value={voidReason} onChange={(e) => setVoidReason(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm" />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={voidRestock} onChange={(e) => setVoidRestock(e.target.checked)} />
              {t(lang, 'إرجاع الكميات المباعة إلى المخزون', 'Restock sold quantities back into inventory')}
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setVoidTarget(null)} className="px-4 py-2 rounded-lg border border-[var(--border-hairline)] text-xs">
                {t(lang, 'تراجع', 'Cancel')}
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700">
                {t(lang, 'تأكيد الإلغاء', 'Confirm Void')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
