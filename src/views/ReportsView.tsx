import React, { useMemo, useState } from 'react';
import { FileDown, Printer } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateFinancialSummary } from '../utils/accounting';
import { formatMoney, PAYMENT_LABELS, t } from '../utils/i18n';
import { exportToCSV, exportToExcel } from '../utils/exportUtils';

type ReportKey =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'profits'
  | 'expenses'
  | 'inventory'
  | 'top_products'
  | 'staff'
  | 'customers'
  | 'suppliers'
  | 'returns'
  | 'taxes'
  | 'payments'
  | 'shifts';

const REPORT_LIST: { id: ReportKey; ar: string; en: string }[] = [
  { id: 'daily', ar: 'المبيعات اليومية', en: 'Daily Sales' },
  { id: 'weekly', ar: 'المبيعات الأسبوعية', en: 'Weekly Sales' },
  { id: 'monthly', ar: 'المبيعات الشهرية', en: 'Monthly Sales' },
  { id: 'yearly', ar: 'المبيعات السنوية', en: 'Yearly Sales' },
  { id: 'profits', ar: 'تقرير الأرباح', en: 'Profits' },
  { id: 'expenses', ar: 'تقرير المصروفات', en: 'Expenses' },
  { id: 'inventory', ar: 'تقرير المخزون', en: 'Inventory' },
  { id: 'top_products', ar: 'الأكثر مبيعًا', en: 'Top Products' },
  { id: 'staff', ar: 'أداء الموظفين', en: 'Staff' },
  { id: 'customers', ar: 'العملاء', en: 'Customers' },
  { id: 'suppliers', ar: 'الموردون', en: 'Suppliers' },
  { id: 'returns', ar: 'المرتجعات', en: 'Returns' },
  { id: 'taxes', ar: 'الضرائب', en: 'Taxes' },
  { id: 'payments', ar: 'طرق الدفع', en: 'Payment Methods' },
  { id: 'shifts', ar: 'الورديات', en: 'Shifts' },
];

export const ReportsView: React.FC = () => {
  const { data, lang } = useStore();
  const currency = data.settings.currency;
  const [selected, setSelected] = useState<ReportKey>('monthly');

  const rows = useMemo<Record<string, string | number>[]>(() => {
    const validSales = data.sales.filter((s) => s.status !== 'voided');
    const pnl = calculateFinancialSummary(data.sales, data.returns, data.expenses, data.purchases, data.parties);

    switch (selected) {
      case 'daily':
      case 'weekly':
      case 'monthly':
      case 'yearly':
        return validSales.map((s) => ({
          Invoice: s.invoiceNumber,
          Date: s.createdAt.slice(0, 10),
          Customer: s.customerName,
          Method: PAYMENT_LABELS[s.paymentMethod]?.[lang] || s.paymentMethod,
          Tax: s.taxAmount,
          Total: s.total,
        }));
      case 'profits':
        return [
          { Metric: t(lang, 'صافي المبيعات', 'Net Sales'), Value: pnl.netSalesExTax },
          { Metric: t(lang, 'تكلفة البضاعة', 'COGS'), Value: pnl.cogsNet },
          { Metric: t(lang, 'مجمل الربح', 'Gross Profit'), Value: pnl.grossProfit },
          { Metric: t(lang, 'المصروفات', 'Expenses'), Value: pnl.expensesTotal },
          { Metric: t(lang, 'صافي الربح', 'Net Profit'), Value: pnl.netProfit },
        ];
      case 'expenses':
        return data.expenses.map((e) => ({ Date: e.date, Title: e.title, Category: e.category, Amount: e.amount }));
      case 'inventory':
        return data.products.map((p) => ({ SKU: p.sku, Product: p.name, Stock: p.stock, AvgCost: p.costPrice, Value: Math.round(p.stock * p.costPrice * 100) / 100 }));
      case 'top_products': {
        const m = new Map<string, { Product: string; Qty: number; Revenue: number }>();
        validSales.forEach((s) => s.items.forEach((it) => {
          const cur = m.get(it.productId) || { Product: it.name, Qty: 0, Revenue: 0 };
          cur.Qty += it.qty;
          cur.Revenue += it.unitPrice * it.qty - it.discount;
          m.set(it.productId, cur);
        }));
        return Array.from(m.values()).sort((a, b) => b.Revenue - a.Revenue);
      }
      case 'staff':
        return data.employees.map((e) => {
          const s = validSales.filter((x) => x.cashierName === e.name);
          return { Staff: e.name, Invoices: s.length, Total: s.reduce((a, b) => a + b.total, 0) };
        });
      case 'customers':
        return data.parties.filter((p) => p.type === 'customer').map((c) => ({ Name: c.name, Phone: c.phone, Volume: c.totalVolume, Due: c.balance }));
      case 'suppliers':
        return data.parties.filter((p) => p.type === 'supplier').map((c) => ({ Name: c.name, Phone: c.phone, Volume: c.totalVolume, Due: c.balance }));
      case 'returns':
        return data.returns.map((r) => ({ Return: r.returnNumber, Invoice: r.invoiceNumber, Reason: r.reason, Refund: r.totalRefund }));
      case 'taxes':
        return validSales.map((s) => ({ Invoice: s.invoiceNumber, Rate: `${s.taxRate}%`, Tax: s.taxAmount, Total: s.total }));
      case 'payments':
        return [
          { Method: PAYMENT_LABELS.cash[lang], Amount: pnl.cashCollected },
          { Method: PAYMENT_LABELS.card[lang], Amount: pnl.cardCollected },
          { Method: PAYMENT_LABELS.wallet[lang], Amount: pnl.walletCollected },
          { Method: PAYMENT_LABELS.credit[lang], Amount: pnl.receivables },
        ];
      case 'shifts':
        return data.shifts.map((sh) => ({ Cashier: sh.cashierName, Opening: sh.openingFloat, Expected: sh.expectedCash, Actual: sh.actualCash ?? 0, Status: sh.status }));
    }
  }, [selected, data, lang]);

  const headers = rows.length ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {REPORT_LIST.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setSelected(r.id)}
            className={`px-3 py-1.5 rounded-lg text-xs border whitespace-nowrap transition-colors ${
              selected === r.id
                ? 'bg-[var(--accent-violet)] border-[var(--accent-violet)] text-white font-medium'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {lang === 'ar' ? r.ar : r.en}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">
            {REPORT_LIST.find((r) => r.id === selected)?.[lang]} ({currency})
          </h2>
          <div className="flex gap-2">
            <button type="button" onClick={() => exportToCSV(`report-${selected}.csv`, rows)} className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]">
              <FileDown className="w-3.5 h-3.5" /> CSV
            </button>
            <button type="button" onClick={() => exportToExcel(`report-${selected}.xlsx`, selected, rows)} className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]">
              <FileDown className="w-3.5 h-3.5" /> Excel
            </button>
            <button type="button" onClick={() => window.print()} className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[var(--accent-violet)] text-white text-xs">
              <Printer className="w-3.5 h-3.5" /> {t(lang, 'طباعة / PDF', 'Print / PDF')}
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          {rows.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              {t(lang, 'لا توجد سجلات لهذا التقرير بعد', 'No records for this report yet')}
            </div>
          ) : (
            <table className="w-full text-xs tabular-nums">
              <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
                <tr>
                  {headers.map((h) => (
                    <th key={h} className="py-2.5 px-4 text-start font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {rows.map((row, idx) => (
                  <tr key={idx}>
                    {headers.map((h) => (
                      <td key={h} className="py-2.5 px-4">
                        {typeof row[h] === 'number' && /Total|Amount|Value|Refund|Revenue|Tax|Due|Volume|Expected|Actual|Opening/.test(h)
                          ? formatMoney(row[h] as number, currency, lang)
                          : String(row[h])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
