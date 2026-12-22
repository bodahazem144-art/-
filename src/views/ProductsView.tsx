import React, { useMemo, useState } from 'react';
import { Plus, Search, Archive, FileDown, Edit3, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product } from '../types/pos';
import { formatMoney, t } from '../utils/i18n';
import { exportToCSV, exportToExcel } from '../utils/exportUtils';

const EMPTY_FORM = {
  id: '',
  name: '',
  sku: '',
  barcode: '',
  categoryId: 'cat-cafe',
  unitId: 'unit-pcs',
  costPrice: 0,
  salePrice: 0,
  wholesalePrice: 0,
  stock: 0,
  minStock: 5,
  branchId: 'br-main',
  expiryDate: '',
  description: '',
  imageUrl: '',
  archived: false,
};

export const ProductsView: React.FC = () => {
  const { data, lang, can, saveProduct, archiveProduct, addCategory, addUnit, notifyToast } = useStore();
  const currency = data.settings.currency;

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [newCatName, setNewCatName] = useState('');
  const [newUnitName, setNewUnitName] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.products.filter((p) => {
      if (showArchived ? !p.archived : p.archived) return false;
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [data.products, search, catFilter, showArchived]);

  const openNew = () => {
    setForm({
      ...EMPTY_FORM,
      categoryId: data.categories[0]?.id || '',
      unitId: data.units[0]?.id || '',
      branchId: data.settings.branches[0]?.id || 'br-main',
      sku: `PRD-${Math.floor(1000 + Math.random() * 9000)}`,
      barcode: `6221${Math.floor(10000000 + Math.random() * 89999999)}`,
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setForm({
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      categoryId: p.categoryId,
      unitId: p.unitId,
      costPrice: p.costPrice,
      salePrice: p.salePrice,
      wholesalePrice: p.wholesalePrice,
      stock: p.stock,
      minStock: p.minStock,
      branchId: p.branchId,
      expiryDate: p.expiryDate || '',
      description: p.description || '',
      imageUrl: p.imageUrl || '',
      archived: p.archived,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    saveProduct({
      id: form.id || undefined,
      name: form.name.trim(),
      sku: form.sku.trim(),
      barcode: form.barcode.trim(),
      categoryId: form.categoryId,
      unitId: form.unitId,
      costPrice: Number(form.costPrice) || 0,
      salePrice: Number(form.salePrice) || 0,
      wholesalePrice: Number(form.wholesalePrice) || 0,
      stock: Number(form.stock) || 0,
      minStock: Number(form.minStock) || 0,
      branchId: form.branchId,
      expiryDate: form.expiryDate || undefined,
      description: form.description || undefined,
      imageUrl: form.imageUrl || undefined,
      archived: form.archived,
    });
    setModalOpen(false);
    notifyToast(t(lang, 'تم حفظ المنتج بنجاح', 'Product saved successfully'));
  };

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    const rows = data.products.map((p) => ({
      SKU: p.sku,
      Barcode: p.barcode,
      Name: p.name,
      Cost: p.costPrice,
      SalePrice: p.salePrice,
      Wholesale: p.wholesalePrice,
      Stock: p.stock,
      MinStock: p.minStock,
    }));
    if (fmt === 'csv') exportToCSV('products.csv', rows);
    else exportToExcel('products.xlsx', 'Products', rows);
  };

  const handleAddCat = () => {
    if (!newCatName.trim()) return;
    const cat = addCategory({ name: newCatName.trim() });
    setNewCatName('');
    setForm((f) => ({ ...f, categoryId: cat.id }));
    notifyToast(t(lang, 'تمت إضافة التصنيف', 'Category added'));
  };

  const handleAddUnit = () => {
    if (!newUnitName.trim()) return;
    const unit = addUnit({ name: newUnitName.trim(), symbol: newUnitName.trim().slice(0, 4) });
    setNewUnitName('');
    setForm((f) => ({ ...f, unitId: unit.id }));
    notifyToast(t(lang, 'تمت إضافة الوحدة', 'Unit added'));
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
              placeholder={t(lang, 'بحث عن منتج...', 'Search products...')}
              className="w-full ps-9 pe-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
          >
            <option value="all">{t(lang, 'كل التصنيفات', 'All categories')}</option>
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowArchived(!showArchived)}
            className={`px-3 py-2 rounded-lg border text-xs whitespace-nowrap ${
              showArchived
                ? 'border-[var(--accent-gold)] text-[var(--accent-gold)] bg-[var(--bg-elevated)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            {showArchived ? t(lang, 'عرض النشطة', 'Show active') : t(lang, 'المؤرشفة', 'Archived')}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs hover:bg-[var(--bg-elevated)]"
          >
            <FileDown className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('xlsx')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs hover:bg-[var(--bg-elevated)]"
          >
            <FileDown className="w-3.5 h-3.5" />
            Excel
          </button>
          {can('add_products') && (
            <button
              type="button"
              onClick={openNew}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-violet)] hover:bg-[var(--accent-violet-hover)] text-white text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {t(lang, 'إضافة منتج جديد', 'Add New Product')}
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-[var(--border-hairline)] text-[var(--text-secondary)]">
              <tr>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'المنتج', 'Product')}</th>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'الباركود / SKU', 'Barcode / SKU')}</th>
                <th className="py-3 px-4 text-start font-medium">{t(lang, 'التصنيف', 'Category')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'سعر الشراء', 'Cost')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'سعر البيع', 'Sale Price')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'الكمية', 'Stock')}</th>
                <th className="py-3 px-4 text-end font-medium">{t(lang, 'إجراءات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] tabular-nums">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[var(--text-muted)]">
                    {t(lang, 'لا توجد منتجات في هذا العرض', 'No products in this view')}
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--bg-elevated)]/60">
                    <td className="py-3 px-4 font-medium">{p.name}</td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">
                      <div>{p.barcode}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{p.sku}</div>
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">
                      {data.categories.find((c) => c.id === p.categoryId)?.name || '—'}
                    </td>
                    <td className="py-3 px-4 text-end">{formatMoney(p.costPrice, currency, lang)}</td>
                    <td className="py-3 px-4 text-end font-semibold text-[var(--accent-gold)]">
                      {formatMoney(p.salePrice, currency, lang)}
                    </td>
                    <td className={`py-3 px-4 text-end font-semibold ${p.stock <= p.minStock ? 'text-amber-400' : ''}`}>
                      {p.stock}
                    </td>
                    <td className="py-3 px-4 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {can('edit_products') && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            aria-label={`${t(lang, 'تعديل', 'Edit')} ${p.name}`}
                            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {can('delete_products') && (
                          <button
                            type="button"
                            onClick={() => {
                              archiveProduct(p.id, !p.archived);
                              notifyToast(p.archived ? t(lang, 'تم استعادة المنتج', 'Restored') : t(lang, 'تمت أرشفة المنتج', 'Archived'));
                            }}
                            aria-label={`${t(lang, 'أرشفة', 'Archive')} ${p.name}`}
                            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-amber-400"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {form.id ? t(lang, 'تعديل المنتج', 'Edit Product') : t(lang, 'إضافة منتج جديد', 'Add New Product')}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} aria-label={t(lang, 'إغلاق', 'Close')}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'اسم المنتج', 'Product Name')}</label>
                  <input required type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">SKU</label>
                  <input required type="text" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'الباركود', 'Barcode')}</label>
                  <input required type="text" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'التصنيف', 'Category')}</label>
                  <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm">
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <div className="flex gap-1 mt-1.5">
                    <input type="text" placeholder={t(lang, 'تصنيف جديد...', 'New category...')} value={newCatName} onChange={(e) => setNewCatName(e.target.value)} className="flex-1 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
                    <button type="button" onClick={handleAddCat} className="px-2.5 py-1 rounded border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]">+</button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'وحدة القياس', 'Unit')}</label>
                  <select value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm">
                    {data.units.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                  <div className="flex gap-1 mt-1.5">
                    <input type="text" placeholder={t(lang, 'وحدة جديدة...', 'New unit...')} value={newUnitName} onChange={(e) => setNewUnitName(e.target.value)} className="flex-1 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
                    <button type="button" onClick={handleAddUnit} className="px-2.5 py-1 rounded border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]">+</button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'سعر الشراء', 'Cost Price')}</label>
                  <input type="number" step="0.01" min="0" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'سعر البيع', 'Sale Price')}</label>
                  <input required type="number" step="0.01" min="0" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'سعر الجملة', 'Wholesale Price')}</label>
                  <input type="number" step="0.01" min="0" value={form.wholesalePrice} onChange={(e) => setForm({ ...form, wholesalePrice: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'الكمية الحالية', 'Stock Quantity')}</label>
                  <input type="number" step="1" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'الحد الأدنى للتنبيه', 'Min Stock Alert')}</label>
                  <input type="number" step="1" min="0" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'تاريخ الصلاحية (اختياري)', 'Expiry Date')}</label>
                  <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-[var(--border-hairline)] text-xs">
                  {t(lang, 'إلغاء', 'Cancel')}
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold">
                  {t(lang, 'حفظ المنتج', 'Save Product')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
