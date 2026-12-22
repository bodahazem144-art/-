import React, { useMemo, useRef, useState } from 'react';
import {
  Barcode,
  Search,
  Plus,
  Minus,
  Trash2,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  ShoppingCart,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CartItem, PaymentMethod, Product, Sale } from '../types/pos';
import { calculateCartTotals, calculatePaymentSettlement, round2 } from '../utils/accounting';
import { formatMoney, t } from '../utils/i18n';

const SHORT_PAYMENT_LABELS: Record<PaymentMethod, { ar: string; en: string }> = {
  cash: { ar: 'نقدي', en: 'Cash' },
  card: { ar: 'بطاقة', en: 'Card' },
  wallet: { ar: 'محفظة', en: 'Wallet' },
  split: { ar: 'مختلط', en: 'Split' },
  credit: { ar: 'آجل', en: 'Credit' },
};
import { ReceiptModal } from '../components/ReceiptModal';

export const PosView: React.FC = () => {
  const {
    data,
    lang,
    can,
    notifyToast,
    completeSale,
    holdOrder,
    removeHeldOrder,
  } = useStore();
  const currency = data.settings.currency;

  const [query, setQuery] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [orderDiscount, setOrderDiscount] = useState(0);
  const [orderDiscountType, setOrderDiscountType] = useState<'amount' | 'percent'>('amount');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [tenderedCash, setTenderedCash] = useState('');
  const [splitCash, setSplitCash] = useState('');
  const [splitCard, setSplitCard] = useState('');
  const [splitWallet, setSplitWallet] = useState('');
  const [splitCredit, setSplitCredit] = useState('');
  const [showHeld, setShowHeld] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);

  const submittingRef = useRef(false);
  const idempotencyRef = useRef<string>(`ik-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  const customers = useMemo(() => data.parties.filter((p) => p.type === 'customer'), [data.parties]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.products.filter((p) => {
      if (p.archived) return false;
      if (categoryId !== 'all' && p.categoryId !== categoryId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [data.products, query, categoryId]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const pagedProducts = filteredProducts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totals = useMemo(
    () =>
      calculateCartTotals({
        items: cart,
        orderDiscount,
        orderDiscountType,
        taxEnabled: data.settings.taxEnabled,
        taxRate: data.settings.taxRate,
      }),
    [cart, orderDiscount, orderDiscountType, data.settings.taxEnabled, data.settings.taxRate]
  );

  const numericTendered = paymentMethod === 'cash' && tenderedCash === '' ? totals.total : Number(tenderedCash) || 0;
  const settlement = useMemo(
    () =>
      calculatePaymentSettlement(
        totals.total,
        paymentMethod,
        numericTendered,
        {
          cash: Number(splitCash) || 0,
          card: Number(splitCard) || 0,
          wallet: Number(splitWallet) || 0,
          credit: Number(splitCredit) || 0,
        },
        can('credit_sale')
      ),
    [totals.total, paymentMethod, numericTendered, splitCash, splitCard, splitWallet, splitCredit, can]
  );

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((it) => it.productId === product.id);
      if (existing) {
        return prev.map((it) => (it.productId === product.id ? { ...it, qty: it.qty + 1 } : it));
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          unitPrice: product.salePrice,
          originalPrice: product.salePrice,
          costPrice: product.costPrice,
          qty: 1,
          discount: 0,
        },
      ];
    });
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim().toLowerCase();
    if (!code) return;
    const match = data.products.find(
      (p) => !p.archived && (p.barcode.toLowerCase() === code || p.sku.toLowerCase() === code)
    );
    if (match) {
      addToCart(match);
      setBarcodeInput('');
      notifyToast(`${t(lang, 'تمت إضافة', 'Added')}: ${match.name}`, 'success');
    } else {
      notifyToast(t(lang, 'لم يتم العثور على منتج بهذا الباركود', 'Product barcode not found'), 'error');
    }
  };

  const updateCartItem = (productId: string, patch: Partial<CartItem>) => {
    setCart((prev) =>
      prev
        .map((it) => (it.productId === productId ? { ...it, ...patch } : it))
        .filter((it) => it.qty > 0)
    );
  };

  const handleHold = () => {
    if (!cart.length) return;
    holdOrder({
      label: `${t(lang, 'طلب معلق', 'Held')} · ${cart.length} ${t(lang, 'أصناف', 'items')}`,
      customerId: customerId || undefined,
      items: cart,
      discount: orderDiscount,
      discountType: orderDiscountType,
    });
    setCart([]);
    setOrderDiscount(0);
    setTenderedCash('');
    notifyToast(t(lang, 'تم تعليق الطلب بنجاح', 'Order held'), 'info');
  };

  const handleCheckout = () => {
    if (submittingRef.current || !cart.length) return;
    submittingRef.current = true;
    try {
      const res = completeSale({
        items: cart,
        orderDiscount,
        orderDiscountType,
        paymentMethod,
        tenderedCash: numericTendered,
        splitAmounts: {
          cash: Number(splitCash) || 0,
          card: Number(splitCard) || 0,
          wallet: Number(splitWallet) || 0,
          credit: Number(splitCredit) || 0,
        },
        customerId: customerId || undefined,
        idempotencyKey: idempotencyRef.current,
      });
      if (!res.ok) {
        notifyToast(res.error || t(lang, 'فشل إتمام البيع', 'Checkout failed'), 'error');
        return;
      }
      setLastSale(res.sale || null);
      setCart([]);
      setOrderDiscount(0);
      setTenderedCash('');
      setSplitCash('');
      setSplitCard('');
      setSplitWallet('');
      setSplitCredit('');
      setCustomerId('');
      idempotencyRef.current = `ik-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      notifyToast(
        `${t(lang, 'تم إتمام البيع', 'Sale completed')} · ${res.sale?.invoiceNumber}`,
        'success'
      );
    } finally {
      window.setTimeout(() => {
        submittingRef.current = false;
      }, 300);
    }
  };

  return (
    <div className="grid xl:grid-cols-12 gap-4 items-start min-w-0">
      {/* Catalog Side */}
      <div className="xl:col-span-7 2xl:col-span-8 space-y-4 min-w-0">
        {/* Search & Barcode */}
        <div className="grid sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-7 relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={t(lang, 'بحث باسم المنتج أو الرمز...', 'Search product or SKU...')}
              className="w-full ps-9 pe-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
            />
          </div>
          <form onSubmit={handleBarcodeSubmit} className="sm:col-span-5 relative flex gap-2">
            <div className="relative flex-1">
              <Barcode className="w-4 h-4 text-[var(--accent-gold)] absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder={t(lang, 'امسح الباركود + Enter', 'Scan barcode + Enter')}
                className="w-full ps-9 pe-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm tabular-nums"
              />
            </div>
          </form>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setCategoryId('all');
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
              categoryId === 'all'
                ? 'bg-[var(--accent-violet)] border-[var(--accent-violet)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t(lang, 'الكل', 'All')}
          </button>
          {data.categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategoryId(cat.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                categoryId === cat.id
                  ? 'bg-[var(--accent-violet)] border-[var(--accent-violet)] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {lang === 'en' && cat.nameEn ? cat.nameEn : cat.name}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        {pagedProducts.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
            {t(lang, 'لا توجد منتجات مطابقة للبحث', 'No matching products found')}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {pagedProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => addToCart(p)}
                className="group text-start rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-violet)] overflow-hidden transition-colors flex flex-col"
              >
                <div className="aspect-[4/3] w-full bg-[var(--bg-elevated)] overflow-hidden relative">
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-[var(--text-muted)] tracking-wider">
                      {p.sku}
                    </div>
                  )}
                </div>
                <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                  <div className="text-xs font-medium line-clamp-2 leading-snug">{p.name}</div>
                  <div className="flex items-center justify-between gap-1 pt-1">
                    <span className="text-xs font-bold tabular-nums text-[var(--accent-gold)]">
                      {formatMoney(p.salePrice, currency, lang)}
                    </span>
                    <span className={`text-[11px] tabular-nums ${p.stock <= p.minStock ? 'text-amber-400' : 'text-[var(--text-muted)]'}`}>
                      {p.stock}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs disabled:opacity-40"
            >
              {t(lang, 'السابق', 'Prev')}
            </button>
            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs disabled:opacity-40"
            >
              {t(lang, 'التالي', 'Next')}
            </button>
          </div>
        )}
      </div>

      {/* Cart & Checkout Panel */}
      <div className="xl:col-span-5 2xl:col-span-4 min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col overflow-hidden xl:sticky xl:top-20">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShoppingCart className="w-4 h-4 text-[var(--accent-violet)]" />
            <span>{t(lang, 'سلة البيع', 'Cart')}</span>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">({cart.reduce((s, i) => s + i.qty, 0)})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowHeld(!showHeld)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)] whitespace-nowrap"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              {t(lang, 'المعلقة', 'Held')} ({data.heldOrders.length})
            </button>
            <button
              type="button"
              disabled={!cart.length}
              onClick={handleHold}
              title={t(lang, 'تعليق الطلب', 'Hold order')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)] disabled:opacity-40"
            >
              <PauseCircle className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Held orders drawer */}
        {showHeld && data.heldOrders.length > 0 && (
          <div className="p-3 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] space-y-2">
            {data.heldOrders.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">{h.label}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setCart(h.items);
                      setCustomerId(h.customerId || '');
                      setOrderDiscount(h.discount);
                      setOrderDiscountType(h.discountType);
                      removeHeldOrder(h.id);
                      setShowHeld(false);
                    }}
                    className="text-[var(--accent-violet)] font-medium hover:underline"
                  >
                    {t(lang, 'استكمال', 'Resume')}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeHeldOrder(h.id)}
                    className="text-red-400 hover:underline"
                  >
                    {t(lang, 'حذف', 'Remove')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Cart Items */}
        <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-hairline)] px-4">
          {cart.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              {t(lang, 'اضغط على أي منتج أو امسح الباركود لإضافته للسلة', 'Tap a product or scan barcode to add items')}
            </div>
          ) : (
            cart.map((it) => (
              <div key={it.productId} className="py-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{it.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)] tabular-nums">{it.sku}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateCartItem(it.productId, { qty: 0 })}
                    aria-label={`${t(lang, 'حذف', 'Remove')} ${it.name}`}
                    className="text-[var(--text-muted)] hover:text-red-400 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <div className="flex items-center gap-1 border border-[var(--border-hairline)] rounded-lg">
                    <button
                      type="button"
                      onClick={() => updateCartItem(it.productId, { qty: it.qty - 1 })}
                      aria-label={t(lang, 'إنقاص الكمية', 'Decrease quantity')}
                      className="p-1.5 hover:bg-[var(--bg-elevated)]"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-2 font-semibold">{it.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateCartItem(it.productId, { qty: it.qty + 1 })}
                      aria-label={t(lang, 'زيادة الكمية', 'Increase quantity')}
                      className="p-1.5 hover:bg-[var(--bg-elevated)]"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {can('edit_price') ? (
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={it.unitPrice}
                      onChange={(e) => updateCartItem(it.productId, { unitPrice: Math.max(0, Number(e.target.value) || 0) })}
                      aria-label={t(lang, 'سعر الوحدة', 'Unit price')}
                      className="w-20 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-end"
                    />
                  ) : (
                    <span>{it.unitPrice.toFixed(2)}</span>
                  )}

                  <span className="font-semibold">{round2(it.unitPrice * it.qty - it.discount).toFixed(2)}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Customer, Discount & Payment */}
        <div className="p-4 border-t border-[var(--border-hairline)] space-y-3 bg-[var(--bg-surface)]">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">{t(lang, 'العميل', 'Customer')}</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
              >
                <option value="">{t(lang, 'عميل نقدي', 'Walk-in')}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">{t(lang, 'خصم الفاتورة', 'Discount')}</label>
              <div className="flex gap-1">
                <input
                  type="number"
                  min="0"
                  value={orderDiscount}
                  onChange={(e) => setOrderDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full min-w-0 px-2 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setOrderDiscountType((t0) => (t0 === 'amount' ? 'percent' : 'amount'))}
                  className="px-2 rounded-lg border border-[var(--border-hairline)] text-xs shrink-0"
                >
                  {orderDiscountType === 'percent' ? '%' : currency}
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[var(--text-secondary)] mb-1.5">{t(lang, 'طريقة الدفع', 'Payment Method')}</div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1">
              {(['cash', 'card', 'wallet', 'split', 'credit'] as PaymentMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={m === 'credit' && !can('credit_sale')}
                  onClick={() => setPaymentMethod(m)}
                  className={`py-1.5 px-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap disabled:opacity-35 ${
                    paymentMethod === m
                      ? 'bg-[var(--accent-violet)] border-[var(--accent-violet)] text-white'
                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {SHORT_PAYMENT_LABELS[m][lang]}
                </button>
              ))}
            </div>
          </div>

          {paymentMethod === 'cash' && (
            <div className="flex items-center gap-2 text-xs">
              <label className="text-[var(--text-secondary)] whitespace-nowrap">{t(lang, 'المدفوع', 'Tendered')}</label>
              <input
                type="number"
                min="0"
                placeholder={totals.total.toFixed(2)}
                value={tenderedCash}
                onChange={(e) => setTenderedCash(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums"
              />
              <span className="text-[var(--accent-gold)] font-semibold tabular-nums whitespace-nowrap">
                {t(lang, 'الباقي', 'Change')}: {settlement.changeAmount.toFixed(2)}
              </span>
            </div>
          )}

          {paymentMethod === 'credit' && (
            <div className="flex items-center gap-2 text-xs">
              <label className="text-[var(--text-secondary)] whitespace-nowrap">{t(lang, 'مقدم مدفوع', 'Down payment')}</label>
              <input
                type="number"
                min="0"
                value={tenderedCash}
                onChange={(e) => setTenderedCash(e.target.value)}
                placeholder="0.00"
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums"
              />
            </div>
          )}

          {paymentMethod === 'split' && (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input type="number" min="0" placeholder={t(lang, 'نقدي', 'Cash')} value={splitCash} onChange={(e) => setSplitCash(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums" />
              <input type="number" min="0" placeholder={t(lang, 'بطاقة', 'Card')} value={splitCard} onChange={(e) => setSplitCard(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums" />
              <input type="number" min="0" placeholder={t(lang, 'محفظة', 'Wallet')} value={splitWallet} onChange={(e) => setSplitWallet(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums" />
              {can('credit_sale') && (
                <input type="number" min="0" placeholder={t(lang, 'آجل', 'Credit')} value={splitCredit} onChange={(e) => setSplitCredit(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] tabular-nums" />
              )}
            </div>
          )}

          {/* Totals Summary */}
          <div className="space-y-1 text-xs pt-2 border-t border-[var(--border-hairline)] tabular-nums">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>{t(lang, 'المجموع الفرعي', 'Subtotal')}</span>
              <span>{formatMoney(totals.grossSubtotal, currency, lang)}</span>
            </div>
            {totals.discountTotal > 0 && (
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>{t(lang, 'الخصومات', 'Discounts')}</span>
                <span>-{formatMoney(totals.discountTotal, currency, lang)}</span>
              </div>
            )}
            {data.settings.taxEnabled && (
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>{data.settings.taxLabel} ({data.settings.taxRate}%)</span>
                <span>{formatMoney(totals.taxAmount, currency, lang)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold pt-1.5 border-t border-[var(--border-hairline)]">
              <span>{t(lang, 'الإجمالي', 'Total')}</span>
              <span className="text-[var(--accent-gold)]">{formatMoney(totals.total, currency, lang)}</span>
            </div>
            {settlement.remainingAmount > 0 && (
              <div className="flex justify-between text-amber-400 font-medium">
                <span>{t(lang, 'المتبقي', 'Remaining')}</span>
                <span>{formatMoney(settlement.remainingAmount, currency, lang)}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!cart.length || !settlement.valid}
            onClick={handleCheckout}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-lg bg-[var(--accent-violet)] hover:bg-[var(--accent-violet-hover)] text-white text-sm font-semibold transition-colors disabled:opacity-40"
          >
            <CheckCircle2 className="w-4 h-4" />
            {t(lang, 'إنهاء عملية البيع وإصدار الفاتورة', 'Complete Sale & Print')}
          </button>
        </div>
      </div>

      {lastSale && (
        <ReceiptModal sale={lastSale} settings={data.settings} lang={lang} onClose={() => setLastSale(null)} />
      )}
    </div>
  );
};
