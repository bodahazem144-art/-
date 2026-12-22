import React, { useMemo } from 'react';
import { FileDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateFinancialSummary } from '../utils/accounting';
import { formatMoney, t } from '../utils/i18n';
import { exportToCSV, exportToExcel } from '../utils/exportUtils';

export const AccountingView: React.FC = () => {
  const { data, lang } = useStore();
  const currency = data.settings.currency;

  const pnl = useMemo(
    () => calculateFinancialSummary(data.sales, data.returns, data.expenses, data.purchases, data.parties),
    [data.sales, data.returns, data.expenses, data.purchases, data.parties]
  );

  const statementRows = [
    { label: t(lang, 'إجمالي الإيرادات (شامل الضريبة)', 'Gross Revenue (incl. tax)'), value: pnl.grossRevenue, highlight: false },
    { label: t(lang, 'الخصومات الممنوحة', 'Discounts Granted'), value: -pnl.discounts, highlight: false },
    { label: t(lang, 'المرتجعات والمستردات', 'Returns & Refunds'), value: -pnl.returnsTotal, highlight: false },
    { label: t(lang, 'الضرائب المحصلة (أمانة ضريبية)', 'Tax Collected'), value: -pnl.taxCollected, highlight: false },
    { label: t(lang, 'صافي المبيعات (بدون ضريبة)', 'Net Sales (excl. tax)'), value: pnl.netSalesExTax, highlight: true },
    { label: t(lang, 'تكلفة البضاعة المباعة (متوسط مرجح)', 'COGS (Weighted Average)'), value: -pnl.cogsNet, highlight: false },
    { label: t(lang, 'مجمل الربح', 'Gross Profit'), value: pnl.grossProfit, highlight: true },
    { label: t(lang, 'المصروفات التشغيلية', 'Operating Expenses'), value: -pnl.expensesTotal, highlight: false },
    { label: t(lang, 'صافي الربح الحقيقي', 'True Net Profit'), value: pnl.netProfit, highlight: true },
  ];

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    const rows = statementRows.map((r) => ({ LineItem: r.label, Amount: r.value, Currency: currency }));
    if (fmt === 'csv') exportToCSV('profit-and-loss.csv', rows);
    else exportToExcel('profit-and-loss.xlsx', 'P&L', rows);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'صافي الربح الفعلي', 'Net Profit')}</div>
          <div className="text-xl font-bold tabular-nums text-[var(--accent-gold)] mt-1">{formatMoney(pnl.netProfit, currency, lang)}</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'صافي التدفق النقدي المحصل', 'Net Cash Flow')}</div>
          <div className="text-xl font-bold tabular-nums mt-1">{formatMoney(pnl.cashFlowNet, currency, lang)}</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'ديون لنا عند العملاء (آجل)', 'Customer Receivables')}</div>
          <div className="text-xl font-bold tabular-nums text-amber-400 mt-1">{formatMoney(pnl.receivables, currency, lang)}</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'مستحقات للموردين', 'Supplier Payables')}</div>
          <div className="text-xl font-bold tabular-nums mt-1">{formatMoney(pnl.payables, currency, lang)}</div>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">{t(lang, 'قائمة الدخل والأرباح والخسائر (P&L)', 'Profit & Loss Statement')}</h2>
            <p className="text-xs text-[var(--text-muted)]">
              {t(lang, 'لا تُحتسب المبيعات الإجمالية كأرباح ولا يُحتسب البيع الآجل غير المحصل كنقد في الصندوق.', 'Gross sales are not treated as profit, and uncollected credit is excluded from cash in drawer.')}
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => handleExport('csv')} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]">
              <FileDown className="w-3.5 h-3.5" /> CSV
            </button>
            <button type="button" onClick={() => handleExport('xlsx')} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]">
              <FileDown className="w-3.5 h-3.5" /> Excel
            </button>
          </div>
        </div>
        <div className="divide-y divide-[var(--border-hairline)] tabular-nums">
          {statementRows.map((row) => (
            <div
              key={row.label}
              className={`px-5 py-3.5 flex items-center justify-between text-sm ${
                row.highlight ? 'bg-[var(--bg-elevated)]/60 font-semibold' : ''
              }`}
            >
              <span>{row.label}</span>
              <span className={row.value < 0 ? 'text-red-400' : row.highlight ? 'text-[var(--accent-gold)]' : ''}>
                {formatMoney(row.value, currency, lang)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 text-xs tabular-nums">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex justify-between">
          <span className="text-[var(--text-secondary)]">{t(lang, 'تحصيل نقدي', 'Cash Collected')}</span>
          <span className="font-semibold">{formatMoney(pnl.cashCollected, currency, lang)}</span>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex justify-between">
          <span className="text-[var(--text-secondary)]">{t(lang, 'تحصيل بطاقة', 'Card Collected')}</span>
          <span className="font-semibold">{formatMoney(pnl.cardCollected, currency, lang)}</span>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex justify-between">
          <span className="text-[var(--text-secondary)]">{t(lang, 'تحصيل محفظة', 'Wallet Collected')}</span>
          <span className="font-semibold">{formatMoney(pnl.walletCollected, currency, lang)}</span>
        </div>
      </div>
    </div>
  );
};
