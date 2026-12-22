import React, { useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { InventoryMovement } from '../types/pos';
import { formatMoney, t } from '../utils/i18n';

export const InventoryView: React.FC = () => {
  const { data, lang, adjustInventory, notifyToast } = useStore();
  const currency = data.settings.currency;

  const [productId, setProductId] = useState(data.products[0]?.id || '');
  const [movType, setMovType] = useState<InventoryMovement['type']>('adjustment');
  const [qty, setQty] = useState(0);
  const [note, setNote] = useState('');
  const [targetBranchId, setTargetBranchId] = useState(data.settings.branches[0]?.id || 'br-main');
  const [lowOnly, setLowOnly] = useState(false);

  const inventoryValue = useMemo(
    () => data.products.filter((p) => !p.archived).reduce((sum, p) => sum + p.stock * p.costPrice, 0),
    [data.products]
  );

  const lowStockCount = useMemo(
    () => data.products.filter((p) => !p.archived && p.stock <= p.minStock).length,
    [data.products]
  );

  const visibleProducts = useMemo(
    () => data.products.filter((p) => !p.archived && (!lowOnly || p.stock <= p.minStock)),
    [data.products, lowOnly]
  );

  const handleAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || !qty) return;
    const signed = movType === 'damaged' || movType === 'expired' || movType === 'transfer_out' ? -Math.abs(qty) : qty;
    const res = adjustInventory({
      productId,
      type: movType,
      qtyChange: signed,
      note: note.trim() || movType,
      targetBranchId: movType.startsWith('transfer') ? targetBranchId : undefined,
    });
    if (!res.ok) {
      notifyToast(res.error || 'Error', 'error');
      return;
    }
    setQty(0);
    setNote('');
    notifyToast(t(lang, 'تم تسجيل حركة المخزون وتحديث الرصيد', 'Inventory movement logged'));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'قيمة المخزون بالتكلفة', 'Inventory Value (Cost)')}</div>
          <div className="text-lg font-bold tabular-nums text-[var(--accent-gold)] mt-1">{formatMoney(inventoryValue, currency, lang)}</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'الأصناف النشطة', 'Active SKUs')}</div>
          <div className="text-lg font-bold tabular-nums mt-1">{data.products.filter((p) => !p.archived).length}</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'أصناف تحت الحد الأدنى', 'Low Stock Items')}</div>
          <div className="text-lg font-bold tabular-nums text-amber-400 mt-1">{lowStockCount}</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">{t(lang, 'حركات المخزون المسجلة', 'Recorded Movements')}</div>
          <div className="text-lg font-bold tabular-nums mt-1">{data.inventoryMovements.length}</div>
        </div>
      </div>

      {/* Adjustment Form */}
      <form onSubmit={handleAdjust} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[var(--accent-violet)]" />
          {t(lang, 'تسوية / جرد / تالف / نقل مخزون', 'Adjust / Damage / Expired / Transfer')}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
            {data.products.filter((p) => !p.archived).map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.stock})</option>
            ))}
          </select>
          <select value={movType} onChange={(e) => setMovType(e.target.value as InventoryMovement['type'])} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
            <option value="adjustment">{t(lang, 'تسوية جرد (+/-)', 'Stocktake Adjustment')}</option>
            <option value="damaged">{t(lang, 'تسجيل تالف (-)', 'Damaged')}</option>
            <option value="expired">{t(lang, 'منتهي الصلاحية (-)', 'Expired')}</option>
            <option value="transfer_out">{t(lang, 'نقل صادر (-)', 'Transfer Out')}</option>
            <option value="transfer_in">{t(lang, 'نقل وارد (+)', 'Transfer In')}</option>
          </select>
          <input type="number" required value={qty} onChange={(e) => setQty(Number(e.target.value))} placeholder={t(lang, 'الكمية', 'Qty')} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums" />
          {movType.startsWith('transfer') ? (
            <select value={targetBranchId} onChange={(e) => setTargetBranchId(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
              {data.settings.branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          ) : (
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t(lang, 'السبب / الملاحظات', 'Reason / note')} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          )}
          <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold hover:bg-[var(--accent-violet-hover)]">
            {t(lang, 'تسجيل الحركة', 'Record Movement')}
          </button>
        </div>
      </form>

      {/* Current Levels */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="text-sm font-semibold">{t(lang, 'أرصدة المخزون الحالية', 'Current Stock Levels')}</h2>
          <button type="button" onClick={() => setLowOnly(!lowOnly)} className={`text-xs px-2.5 py-1 rounded border ${lowOnly ? 'border-amber-400 text-amber-400' : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'}`}>
            {t(lang, 'المنخفضة فقط', 'Low stock only')}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'المنتج', 'Product')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'الرصيد', 'Stock')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'الحد الأدنى', 'Min')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'متوسط التكلفة', 'Avg Cost')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'القيمة الإجمالية', 'Total Value')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {visibleProducts.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-medium">{p.name}</td>
                  <td className={`py-2.5 px-4 text-end font-semibold ${p.stock <= p.minStock ? 'text-amber-400' : ''}`}>{p.stock}</td>
                  <td className="py-2.5 px-4 text-end text-[var(--text-secondary)]">{p.minStock}</td>
                  <td className="py-2.5 px-4 text-end">{formatMoney(p.costPrice, currency, lang)}</td>
                  <td className="py-2.5 px-4 text-end font-semibold">{formatMoney(p.stock * p.costPrice, currency, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Ledger */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold">{t(lang, 'سجل حركة المنتجات (غير قابل للتلاعب)', 'Product Movement Ledger')}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'التاريخ', 'Date')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'المنتج', 'Product')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'النوع', 'Type')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'التغيير', 'Change')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'الرصيد بعد', 'After')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الموظف / الملاحظات', 'Staff / Note')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {data.inventoryMovements.slice(0, 50).map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 px-4 text-[var(--text-muted)] whitespace-nowrap">{new Date(m.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}</td>
                  <td className="py-2.5 px-4 font-medium">{m.productName}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{m.type}</td>
                  <td className={`py-2.5 px-4 text-end font-semibold ${m.qtyChange < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange}
                  </td>
                  <td className="py-2.5 px-4 text-end">{m.newStock}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">{m.staffName} · {m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
