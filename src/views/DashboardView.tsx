import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { ShoppingCart, Plus, AlertTriangle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateFinancialSummary } from '../utils/accounting';
import { formatMoney, formatNumber, PAYMENT_LABELS, t } from '../utils/i18n';
import { PageRoute } from '../types/pos';

type Period = 'today' | 'week' | 'month' | 'year' | 'all';

interface DashboardViewProps {
  onNavigate: (r: PageRoute) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { data, lang, can } = useStore();
  const [period, setPeriod] = useState<Period>('month');
  const currency = data.settings.currency;

  const filtered = useMemo(() => {
    const now = Date.now();
    const dayMs = 86400000;
    const cutoff =
      period === 'today'
        ? new Date().setHours(0, 0, 0, 0)
        : period === 'week'
        ? now - 7 * dayMs
        : period === 'month'
        ? now - 30 * dayMs
        : period === 'year'
        ? now - 365 * dayMs
        : 0;

    return {
      sales: data.sales.filter((s) => new Date(s.createdAt).getTime() >= cutoff),
      returns: data.returns.filter((r) => new Date(r.createdAt).getTime() >= cutoff),
      expenses: data.expenses.filter((e) => new Date(e.createdAt).getTime() >= cutoff),
      purchases: data.purchases.filter((p) => new Date(p.createdAt).getTime() >= cutoff),
    };
  }, [data.sales, data.returns, data.expenses, data.purchases, period]);

  const pnl = useMemo(
    () =>
      calculateFinancialSummary(
        filtered.sales,
        filtered.returns,
        filtered.expenses,
        filtered.purchases,
        data.parties
      ),
    [filtered, data.parties]
  );

  const salesByDay = useMemo(() => {
    const map = new Map<string, { label: string; sales: number; profit: number }>();
    filtered.sales
      .filter((s) => s.status !== 'voided')
      .forEach((s) => {
        const key = s.createdAt.slice(0, 10);
        const cur = map.get(key) || { label: key.slice(5), sales: 0, profit: 0 };
        cur.sales += s.total;
        cur.profit += s.total - s.taxAmount - s.cogsTotal;
        map.set(key, cur);
      });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, v]) => ({ ...v, sales: Math.round(v.sales), profit: Math.round(v.profit) }));
  }, [filtered.sales]);

  const paymentChart = useMemo(
    () => [
      { name: PAYMENT_LABELS.cash[lang], value: Math.round(pnl.cashCollected) },
      { name: PAYMENT_LABELS.card[lang], value: Math.round(pnl.cardCollected) },
      { name: PAYMENT_LABELS.wallet[lang], value: Math.round(pnl.walletCollected) },
      { name: PAYMENT_LABELS.credit[lang], value: Math.round(pnl.receivables) },
    ],
    [pnl, lang]
  );

  const topProducts = useMemo(() => {
    const counts = new Map<string, { name: string; qty: number; revenue: number }>();
    filtered.sales
      .filter((s) => s.status !== 'voided')
      .forEach((s) => {
        s.items.forEach((it) => {
          const cur = counts.get(it.productId) || { name: it.name, qty: 0, revenue: 0 };
          cur.qty += it.qty;
          cur.revenue += it.unitPrice * it.qty - it.discount;
          counts.set(it.productId, cur);
        });
      });
    return Array.from(counts.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [filtered.sales]);

  const lowStock = useMemo(
    () => data.products.filter((p) => !p.archived && p.stock <= p.minStock).slice(0, 5),
    [data.products]
  );

  const staffPerf = useMemo(() => {
    const map = new Map<string, { name: string; count: number; total: number }>();
    filtered.sales
      .filter((s) => s.status !== 'voided')
      .forEach((s) => {
        const cur = map.get(s.cashierName) || { name: s.cashierName, count: 0, total: 0 };
        cur.count += 1;
        cur.total += s.total;
        map.set(s.cashierName, cur);
      });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filtered.sales]);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
          {(
            [
              ['today', t(lang, 'اليوم', 'Today')],
              ['week', t(lang, 'الأسبوع', 'Week')],
              ['month', t(lang, 'الشهر', 'Month')],
              ['year', t(lang, 'السنة', 'Year')],
              ['all', t(lang, 'الكل', 'All')],
            ] as [Period, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriod(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                period === id
                  ? 'bg-[var(--accent-violet)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {can('add_products') && (
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium hover:bg-[var(--bg-elevated)] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {t(lang, 'إضافة منتج', 'Add Product')}
            </button>
          )}
          {can('create_invoice') && (
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-violet)] hover:bg-[var(--accent-violet-hover)] text-white text-xs font-semibold whitespace-nowrap"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              {t(lang, 'فتح الكاشير', 'Open POS')}
            </button>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'إجمالي المبيعات', 'Gross Sales')}</div>
          <div className="text-lg lg:text-2xl font-bold tabular-nums">{formatMoney(pnl.grossRevenue, currency, lang)}</div>
          <div className="text-xs text-[var(--text-muted)] tabular-nums">
            {formatNumber(pnl.invoiceCount, lang)} {t(lang, 'فاتورة', 'invoices')}
          </div>
        </div>

        {can('view_profits') ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'صافي الربح الفعلي', 'Net Profit')}</div>
            <div className="text-lg lg:text-2xl font-bold tabular-nums text-[var(--accent-gold)]">
              {formatMoney(pnl.netProfit, currency, lang)}
            </div>
            <div className="text-xs text-[var(--text-muted)] tabular-nums">
              {t(lang, 'مجمل الربح', 'Gross')}: {formatMoney(pnl.grossProfit, currency, lang)}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'عدد الفواتير', 'Invoices')}</div>
            <div className="text-lg lg:text-2xl font-bold tabular-nums">{formatNumber(pnl.invoiceCount, lang)}</div>
          </div>
        )}

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'المصروفات', 'Expenses')}</div>
          <div className="text-lg lg:text-2xl font-bold tabular-nums">{formatMoney(pnl.expensesTotal, currency, lang)}</div>
          <div className="text-xs text-[var(--text-muted)] tabular-nums">
            {t(lang, 'المنتجات', 'Products')}: {formatNumber(data.products.filter((p) => !p.archived).length, lang)}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'المبالغ المستحقة (آجل)', 'Receivables')}</div>
          <div className="text-lg lg:text-2xl font-bold tabular-nums">{formatMoney(pnl.receivables, currency, lang)}</div>
          <div className="text-xs text-[var(--text-muted)] tabular-nums">
            {t(lang, 'النقد المحصل', 'Cash')}: {formatMoney(pnl.cashCollected, currency, lang)}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t(lang, 'حركة المبيعات والأرباح', 'Sales & Profit Trend')}</h2>
            <span className="text-xs text-[var(--text-muted)]">{currency}</span>
          </div>
          <div className="h-64 w-full" dir="ltr">
            {salesByDay.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[var(--text-muted)]" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                {t(lang, 'لا توجد مبيعات في هذه الفترة', 'No sales in this period')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesByDay} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                  <XAxis dataKey="label" tick={{ fill: '#88889E', fontSize: 11 }} />
                  <YAxis width={46} tick={{ fill: '#88889E', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: '8px',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="sales" name={t(lang, 'المبيعات', 'Sales')} stroke="#7C3AED" fill="#7C3AED" fillOpacity={0.18} strokeWidth={2} />
                  {can('view_profits') && (
                    <Area type="monotone" dataKey="profit" name={t(lang, 'مجمل الربح', 'Profit')} stroke="#C9A45C" fill="#C9A45C" fillOpacity={0.12} strokeWidth={2} />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h2 className="text-sm font-semibold">{t(lang, 'توزيع طرق الدفع', 'Payment Methods')}</h2>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paymentChart} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="name" tick={{ fill: '#88889E', fontSize: 11 }} />
                <YAxis width={46} tick={{ fill: '#88889E', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-hairline)',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" name={currency} fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Tables */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h2 className="text-sm font-semibold">{t(lang, 'الأكثر مبيعًا', 'Top Selling Products')}</h2>
          {topProducts.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">{t(lang, 'لا توجد بيانات بعد', 'No data yet')}</p>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {topProducts.map((item) => (
                <div key={item.name} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{item.name}</div>
                    <div className="text-[var(--text-muted)] tabular-nums">
                      {formatNumber(item.qty, lang)} {t(lang, 'مباع', 'sold')}
                    </div>
                  </div>
                  <div className="font-semibold tabular-nums whitespace-nowrap">{formatMoney(item.revenue, currency, lang)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[var(--accent-gold)]" />
              {t(lang, 'منتجات منخفضة المخزون', 'Low Stock Alerts')}
            </h2>
            <button type="button" onClick={() => onNavigate('inventory')} className="text-xs text-[var(--accent-violet)] hover:underline">
              {t(lang, 'عرض الكل', 'View all')}
            </button>
          </div>
          {lowStock.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">{t(lang, 'جميع الأصناف متوفرة بشكل جيد', 'All products adequately stocked')}</p>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {lowStock.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{p.name}</div>
                    <div className="text-[var(--text-muted)] tabular-nums">{p.sku} · {t(lang, 'الحد الأدنى', 'Min')} {p.minStock}</div>
                  </div>
                  <span className="font-semibold tabular-nums text-amber-400 whitespace-nowrap">{p.stock}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h2 className="text-sm font-semibold">{t(lang, 'أداء الموظفين وآخر العمليات', 'Staff Performance')}</h2>
          <div className="divide-y divide-[var(--border-hairline)]">
            {staffPerf.map((st) => (
              <div key={st.name} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-medium">{st.name}</div>
                  <div className="text-[var(--text-muted)] tabular-nums">
                    {formatNumber(st.count, lang)} {t(lang, 'فاتورة', 'invoices')}
                  </div>
                </div>
                <div className="font-semibold tabular-nums">{formatMoney(st.total, currency, lang)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="text-sm font-semibold">{t(lang, 'آخر الفواتير والعمليات', 'Recent Transactions')}</h2>
          <button type="button" onClick={() => onNavigate('sales')} className="text-xs text-[var(--accent-violet)] hover:underline">
            {t(lang, 'إدارة المبيعات', 'Sales Ledger')}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الفاتورة', 'Invoice')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'العميل', 'Customer')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الكاشير', 'Cashier')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'طريقة الدفع', 'Method')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'الإجمالي', 'Total')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
              {filtered.sales.slice(0, 6).map((s) => (
                <tr key={s.id} className="hover:bg-[var(--bg-elevated)]/60">
                  <td className="py-2.5 px-4 font-medium">{s.invoiceNumber}</td>
                  <td className="py-2.5 px-4">{s.customerName}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{s.cashierName}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{PAYMENT_LABELS[s.paymentMethod]?.[lang]}</td>
                  <td className="py-2.5 px-4 text-end font-semibold">{formatMoney(s.total, currency, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
