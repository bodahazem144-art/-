import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  calculateFinancialSummary,
  calculatePaymentSettlement,
  calculateShiftExpectedCash,
  calculateWeightedAverageCost,
  validateReturnAmount,
} from './accounting';
import type { Expense, Party, PurchaseOrder, ReturnRecord, Sale } from '../types/pos';

test('weighted average cost updates correctly on receipt', () => {
  assert.equal(calculateWeightedAverageCost(10, 100, 10, 140), 120);
  assert.equal(calculateWeightedAverageCost(0, 50, 5, 80), 80);
  assert.equal(calculateWeightedAverageCost(10, 60, 0, 100), 60);
});

test('cart totals compute discounts, VAT tax, and gross profit accurately', () => {
  const res = calculateCartTotals({
    items: [
      { productId: 'p1', name: 'Coffee', sku: 'C1', unitPrice: 100, originalPrice: 100, costPrice: 40, qty: 2, discount: 20 },
    ],
    orderDiscount: 10,
    orderDiscountType: 'percent',
    taxEnabled: true,
    taxRate: 14,
  });
  assert.equal(res.grossSubtotal, 200);
  assert.equal(res.itemDiscountTotal, 20);
  assert.equal(res.orderDiscountAmount, 18);
  assert.equal(res.netBeforeTax, 162);
  assert.equal(res.taxAmount, 22.68);
  assert.equal(res.total, 184.68);
  assert.equal(res.cogsTotal, 80);
  assert.equal(res.estimatedGrossProfit, 82);
});

test('payment settlement handles cash change, underpayment, split, and credit permissions', () => {
  const cashOk = calculatePaymentSettlement(150, 'cash', 200);
  assert.equal(cashOk.valid, true);
  assert.equal(cashOk.changeAmount, 50);
  assert.equal(cashOk.payments.cash, 150);

  const cashShort = calculatePaymentSettlement(150, 'cash', 100);
  assert.equal(cashShort.valid, false);

  const creditDenied = calculatePaymentSettlement(150, 'credit', 0, undefined, false);
  assert.equal(creditDenied.valid, false);

  const splitOk = calculatePaymentSettlement(300, 'split', 0, { cash: 100, card: 150, wallet: 50 });
  assert.equal(splitOk.valid, true);
  assert.equal(splitOk.remainingAmount, 0);
  assert.equal(splitOk.payments.card, 150);
});

test('return validation blocks refund exceeding remaining invoice balance', () => {
  const sale: Sale = {
    id: 's1',
    invoiceNumber: 'INV-1',
    idempotencyKey: 'k1',
    branchId: 'b1',
    customerName: 'Walk-in',
    cashierId: 'u1',
    cashierName: 'Ali',
    items: [],
    subtotal: 200,
    discountTotal: 0,
    taxRate: 0,
    taxAmount: 0,
    total: 200,
    cogsTotal: 100,
    paymentMethod: 'cash',
    payments: { cash: 200, card: 0, wallet: 0, credit: 0 },
    paidAmount: 200,
    remainingAmount: 0,
    changeAmount: 0,
    status: 'completed',
    syncStatus: 'local_only',
    auditTrail: [],
    createdAt: new Date().toISOString(),
  };
  const existing: ReturnRecord[] = [
    {
      id: 'r1',
      returnNumber: 'RET-1',
      saleId: 's1',
      invoiceNumber: 'INV-1',
      items: [],
      totalRefund: 120,
      refundMethod: 'cash',
      reason: 'damaged',
      staffName: 'Ali',
      createdAt: new Date().toISOString(),
    },
  ];
  assert.equal(validateReturnAmount(sale, existing, 80).valid, true);
  assert.equal(validateReturnAmount(sale, existing, 81).valid, false);
  assert.equal(validateReturnAmount({ ...sale, status: 'voided' }, [], 10).valid, false);
});

test('shift expected cash and true P&L exclude uncollected credit from cash flow and subtract COGS and expenses', () => {
  assert.equal(
    calculateShiftExpectedCash({ openingFloat: 500, cashSales: 1200, cashRefunds: 100, deposits: 200, withdrawals: 300 }),
    1500
  );

  const sales: Sale[] = [
    {
      id: 's1',
      invoiceNumber: 'INV-1',
      idempotencyKey: 'k1',
      branchId: 'b1',
      customerName: 'Customer',
      cashierId: 'u1',
      cashierName: 'Ali',
      items: [],
      subtotal: 1000,
      discountTotal: 0,
      taxRate: 0,
      taxAmount: 0,
      total: 1000,
      cogsTotal: 600,
      paymentMethod: 'split',
      payments: { cash: 400, card: 0, wallet: 0, credit: 600 },
      paidAmount: 400,
      remainingAmount: 600,
      changeAmount: 0,
      status: 'completed',
      syncStatus: 'local_only',
      auditTrail: [],
      createdAt: new Date().toISOString(),
    },
  ];
  const expenses: Expense[] = [
    { id: 'e1', title: 'Rent', amount: 150, category: 'rent', date: '2026-12-22', paymentMethod: 'cash', staffName: 'Owner', createdAt: '2026-12-22' },
  ];
  const purchases: PurchaseOrder[] = [];
  const parties: Party[] = [
    { id: 'c1', type: 'customer', name: 'Ahmed', phone: '010', email: '', address: '', balance: 600, totalVolume: 1000, payments: [], createdAt: '' },
  ];

  const pnl = calculateFinancialSummary(sales, [], expenses, purchases, parties);
  assert.equal(pnl.grossRevenue, 1000);
  assert.equal(pnl.grossProfit, 400);
  assert.equal(pnl.netProfit, 250);
  assert.equal(pnl.cashCollected, 400);
  assert.equal(pnl.receivables, 600);
  assert.equal(pnl.cashFlowNet, 250); // 400 cash collected - 150 cash expense (credit NOT counted as cash!)
});
