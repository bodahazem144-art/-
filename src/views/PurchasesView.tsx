import React, { useMemo, useState } from 'react';
import { Truck, CheckCircle2, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { PurchaseItem } from '../types/pos';
import { formatMoney, t } from '../utils/i18n';

export const PurchasesView: React.FC = () => {
  const { data, lang, createPurchaseOrder, receivePurchaseOrder, notifyToast } = useStore();
  const currency = data.settings.currency;
  const suppliers = useMemo(() => data.parties.filter((p) => p.type === 'supplier'), [data.parties]);

  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [prodId, setProdId] = useState(data.products[0]?.id || '');
  const [qty, setQty] = useState(5);
  const [unitCost, setUnitCost] = useState(data.products[0]?.costPrice || 0);
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);

  const addLine = () => {
    const prod = data.products.find((p) => p.id === prodId);
    if (!prod || qty <= 0) return;
    setItems((prev) => [
      ...prev,
      { productId: prod.id, name: prod.name, qty, unitCost, total: qty * unitCost },
    ]);
  };

  const subtotal = items.reduce((s, it) => s + it.total, 0);
  const poTotal = Math.max(0, subtotal - discount + taxAmount);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createPurchaseOrder({ supplierId, items, discount, taxAmount, paidAmount });
    if (!res.ok) {
      notifyToast(res.error || 'Error', 'error');
      return;
    }
    setItems([]);
    setDiscount(0);
    setTaxAmount(0);
    setPaidAmount(0);
    notifyToast(t(lang, 'تم إنشاء أمر الشراء — لن تُضاف الكميات للمخزون إلا عند الاستلام الفعلي', 'PO created — stock updates only after Goods Receipt'));
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Truck className="w-4 h-4 text-[var(--accent-violet)]" />
          {t(lang, 'إنشاء فاتورة شراء جديدة', 'Create Purchase Order')}
        </h2>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
          <div>
            <label className="block text-[11px] text-[var(--text-secondary)] mb-1">{t(lang, 'المورد', 'Supplier')}</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs">
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[var(--text-secondary)] mb-1">{t(lang, 'المنتج', 'Product')}</label>
            <select
              value={prodId}
              onChange={(e) => {
                setProdId(e.target.value);
                const p = data.products.find((x) => x.id === e.target.value);
                if (p) setUnitCost(p.costPrice);
              }}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
            >
              {data.products.filter((p) => !p.archived).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[var(--text-secondary)] mb-1">{t(lang, 'الكمية', 'Qty')}</label>
            <input type="number" min="1" value={qty} onChange={(e) => setQty(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums" />
          </div>
          <div>
            <label className="block text-[11px] text-[var(--text-secondary)] mb-1">{t(lang, 'سعر الشراء', 'Unit Cost')}</label>
            <input type="number" min="0" step="0.01" value={unitCost} onChange={(e) => setUnitCost(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums" />
          </div>
          <button type="button" onClick={addLine} className="flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-elevated)]">
            <Plus className="w-3.5 h-3.5" />
            {t(lang, 'إضافة صنف', 'Add Line')}
          </button>
        </div>

        {items.length > 0 && (
          <div className="space-y-3 border-t border-[var(--border-hairline)] pt-3">
            <div className="divide-y divide-[var(--border-hairline)] text-xs tabular-nums">
              {items.map((it, idx) => (
                <div key={`${it.productId}-${idx}`} className="py-2 flex items-center justify-between gap-2">
                  <span>{it.name} × {it.qty}</span>
                  <div className="flex items-center gap-3">
                    <span>{formatMoney(it.total, currency, lang)}</span>
                    <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-red-400">×</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid sm:grid-cols-4 gap-2.5 text-xs">
              <input type="number" min="0" placeholder={t(lang, 'الخصم', 'Discount')} value={discount} onChange={(e) => setDiscount(Number(e.target.value) || 0)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums" />
              <input type="number" min="0" placeholder={t(lang, 'الضريبة', 'Tax')} value={taxAmount} onChange={(e) => setTaxAmount(Number(e.target.value) || 0)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums" />
              <input type="number" min="0" placeholder={t(lang, 'المدفوع للمورد', 'Paid')} value={paidAmount} onChange={(e) => setPaidAmount(Number(e.target.value) || 0)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent-violet)] text-white font-semibold hover:bg-[var(--accent-violet-hover)]">
                {t(lang, 'حفظ أمر الشراء', 'Save PO')} ({formatMoney(poTotal, currency, lang)})
              </button>
            </div>
          </div>
        )}
      </form>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)]">
          <h2 className="text-sm font-semibold">{t(lang, 'سجل أوامر الشراء والاستلام', 'Purchase Orders')}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الرقم', 'PO #')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'المورد', 'Supplier')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'الإجمالي', 'Total')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'المتبقي', 'Remaining')}</th>
                <th className="py-2.5 px-4 text-start font-medium">{t(lang, 'الحالة', 'Status')}</th>
                <th className="py-2.5 px-4 text-end font-medium">{t(lang, 'إجراء', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {data.purchases.map((po) => (
                <tr key={po.id}>
                  <td className="py-2.5 px-4 font-semibold">{po.poNumber}</td>
                  <td className="py-2.5 px-4">{po.supplierName}</td>
                  <td className="py-2.5 px-4 text-end">{formatMoney(po.total, currency, lang)}</td>
                  <td className="py-2.5 px-4 text-end text-amber-400">{formatMoney(po.remainingAmount, currency, lang)}</td>
                  <td className="py-2.5 px-4 text-[var(--text-secondary)]">
                    {po.status === 'received' ? t(lang, 'تم الاستلام', 'Received') : t(lang, 'بانتظار الاستلام', 'Pending Receipt')}
                  </td>
                  <td className="py-2.5 px-4 text-end">
                    {po.status === 'ordered' && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = receivePurchaseOrder(po.id);
                          if (res.ok) notifyToast(t(lang, 'تم استلام البضاعة وتحديث الكميات ومتوسط التكلفة', 'Goods received & weighted avg cost updated'));
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--accent-violet)] text-white font-medium hover:bg-[var(--accent-violet-hover)]"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {t(lang, 'استلام البضاعة', 'Receive Goods')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
