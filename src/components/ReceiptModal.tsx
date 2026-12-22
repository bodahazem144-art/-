import React, { useState } from 'react';
import { Printer, X, FileDown } from 'lucide-react';
import { BusinessSettings, Language, PaperWidth, Sale } from '../types/pos';
import { formatMoney, PAYMENT_LABELS, t } from '../utils/i18n';
import { exportToCSV } from '../utils/exportUtils';

interface ReceiptModalProps {
  sale: Sale;
  settings: BusinessSettings;
  lang: Language;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ sale, settings, lang, onClose }) => {
  const [paper, setPaper] = useState<PaperWidth>(settings.paperWidth || '80mm');

  const handlePrint = () => {
    window.print();
  };

  const handleExportCsv = () => {
    exportToCSV(
      `${sale.invoiceNumber}.csv`,
      sale.items.map((it) => ({
        Invoice: sale.invoiceNumber,
        Date: sale.createdAt,
        Item: it.name,
        SKU: it.sku,
        Qty: it.qty,
        UnitPrice: it.unitPrice,
        Discount: it.discount,
        LineTotal: it.unitPrice * it.qty - it.discount,
      }))
    );
  };

  const paperWidthClass = paper === '58mm' ? 'max-w-[260px]' : paper === '80mm' ? 'max-w-[340px]' : 'max-w-[680px]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold whitespace-nowrap">
              {t(lang, 'معاينة الفاتورة', 'Invoice Preview')} · {sale.invoiceNumber}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {(['58mm', '80mm', 'A4'] as PaperWidth[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPaper(w)}
                className={`px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap ${
                  paper === w
                    ? 'bg-[var(--accent-violet)] border-[var(--accent-violet)] text-white'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {w}
              </button>
            ))}
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)] whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md bg-[var(--accent-violet)] text-white hover:bg-[var(--accent-violet-hover)] whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              {t(lang, 'طباعة / PDF', 'Print / PDF')}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t(lang, 'إغلاق', 'Close')}
              className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 flex justify-center bg-[var(--bg-canvas)] max-h-[75vh] overflow-y-auto">
          <div
            id="printable-receipt"
            data-paper={paper}
            className={`w-full ${paperWidthClass} bg-white text-neutral-900 p-5 rounded-lg border border-neutral-200 space-y-3`}
          >
            <div className="text-center border-b border-dashed border-neutral-300 pb-3 space-y-1">
              {settings.logoDataUrl && (
                <img
                  src={settings.logoDataUrl}
                  alt={settings.name}
                  className="h-12 mx-auto object-contain mb-2"
                />
              )}
              <div className="text-lg font-bold tracking-tight">{settings.name}</div>
              <div className="text-xs text-neutral-600">{settings.address}</div>
              <div className="text-xs text-neutral-600 tabular-nums">{settings.phone}</div>
            </div>

            <div className="text-xs space-y-1 border-b border-dashed border-neutral-300 pb-2.5 tabular-nums">
              <div className="flex justify-between">
                <span className="text-neutral-500">{t(lang, 'رقم الفاتورة', 'Invoice')}</span>
                <span className="font-semibold">{sale.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">{t(lang, 'التاريخ', 'Date')}</span>
                <span>{new Date(sale.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">{t(lang, 'الكاشير', 'Cashier')}</span>
                <span>{sale.cashierName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">{t(lang, 'العميل', 'Customer')}</span>
                <span>{sale.customerName}</span>
              </div>
            </div>

            <table className="w-full text-xs border-b border-dashed border-neutral-300">
              <thead>
                <tr className="text-neutral-500 border-b border-neutral-200">
                  <th className="py-1.5 text-start font-medium">{t(lang, 'الصنف', 'Item')}</th>
                  <th className="py-1.5 text-center font-medium">{t(lang, 'كمية', 'Qty')}</th>
                  <th className="py-1.5 text-end font-medium">{t(lang, 'السعر', 'Price')}</th>
                  <th className="py-1.5 text-end font-medium">{t(lang, 'الإجمالي', 'Total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 tabular-nums">
                {sale.items.map((it, idx) => (
                  <tr key={`${it.productId}-${idx}`}>
                    <td className="py-1.5">
                      <div className="font-medium">{it.name}</div>
                      {it.discount > 0 && (
                        <div className="text-[10px] text-neutral-500">
                          {t(lang, 'خصم', 'Disc')}: {formatMoney(it.discount, settings.currency, lang)}
                        </div>
                      )}
                    </td>
                    <td className="py-1.5 text-center">{it.qty}</td>
                    <td className="py-1.5 text-end">{it.unitPrice.toFixed(2)}</td>
                    <td className="py-1.5 text-end font-medium">{(it.unitPrice * it.qty - it.discount).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="text-xs space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span className="text-neutral-500">{t(lang, 'المجموع الفرعي', 'Subtotal')}</span>
                <span>{formatMoney(sale.subtotal, settings.currency, lang)}</span>
              </div>
              {sale.discountTotal > 0 && (
                <div className="flex justify-between text-neutral-700">
                  <span>{t(lang, 'إجمالي الخصومات', 'Discounts')}</span>
                  <span>-{formatMoney(sale.discountTotal, settings.currency, lang)}</span>
                </div>
              )}
              {sale.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">
                    {settings.taxLabel} ({sale.taxRate}%)
                  </span>
                  <span>{formatMoney(sale.taxAmount, settings.currency, lang)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-neutral-300">
                <span>{t(lang, 'الإجمالي النهائي', 'Grand Total')}</span>
                <span>{formatMoney(sale.total, settings.currency, lang)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-neutral-500">{t(lang, 'طريقة الدفع', 'Payment')}</span>
                <span>{PAYMENT_LABELS[sale.paymentMethod]?.[lang] || sale.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">{t(lang, 'المدفوع', 'Paid')}</span>
                <span>{formatMoney(sale.paidAmount, settings.currency, lang)}</span>
              </div>
              {sale.changeAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">{t(lang, 'الباقي للعميل', 'Change')}</span>
                  <span>{formatMoney(sale.changeAmount, settings.currency, lang)}</span>
                </div>
              )}
              {sale.remainingAmount > 0 && (
                <div className="flex justify-between font-semibold text-amber-700">
                  <span>{t(lang, 'المتبقي آجل', 'Balance Due')}</span>
                  <span>{formatMoney(sale.remainingAmount, settings.currency, lang)}</span>
                </div>
              )}
            </div>

            <div className="text-center text-[11px] text-neutral-500 border-t border-dashed border-neutral-300 pt-2.5">
              {settings.receiptFooter}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
