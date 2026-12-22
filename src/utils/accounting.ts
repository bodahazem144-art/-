import {
  CartItem,
  Expense,
  Party,
  PaymentMethod,
  PurchaseOrder,
  ReturnRecord,
  Sale,
  SalePaymentBreakdown,
  Shift,
} from '../types/pos';

export function round2(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

/**
 * Weighted average unit cost when receiving inventory.
 * Guards against negative stock or zero total quantity.
 */
export function calculateWeightedAverageCost(
  currentStock: number,
  currentUnitCost: number,
  receivedQty: number,
  receivedUnitCost: number
): number {
  const safeCurrentQty = Math.max(0, currentStock);
  const safeReceivedQty = Math.max(0, receivedQty);
  const totalQty = safeCurrentQty + safeReceivedQty;
  if (totalQty === 0) return round2(Math.max(0, receivedUnitCost));
  const totalValue = safeCurrentQty * Math.max(0, currentUnitCost) + safeReceivedQty * Math.max(0, receivedUnitCost);
  return round2(totalValue / totalQty);
}

export interface CartTotalsInput {
  items: CartItem[];
  orderDiscount: number;
  orderDiscountType: 'amount' | 'percent';
  taxEnabled: boolean;
  taxRate: number;
}

export interface CartTotalsResult {
  grossSubtotal: number;
  itemDiscountTotal: number;
  orderDiscountAmount: number;
  discountTotal: number;
  netBeforeTax: number;
  taxAmount: number;
  total: number;
  cogsTotal: number;
  estimatedGrossProfit: number;
}

export function calculateCartTotals(input: CartTotalsInput): CartTotalsResult {
  const grossSubtotal = round2(
    input.items.reduce((sum, item) => sum + Math.max(0, item.unitPrice) * Math.max(0, item.qty), 0)
  );
  const itemDiscountTotal = round2(
    input.items.reduce((sum, item) => {
      const lineGross = Math.max(0, item.unitPrice) * Math.max(0, item.qty);
      return sum + Math.min(lineGross, Math.max(0, item.discount || 0));
    }, 0)
  );
  const afterItemDiscounts = round2(Math.max(0, grossSubtotal - itemDiscountTotal));

  const rawOrderDiscount =
    input.orderDiscountType === 'percent'
      ? afterItemDiscounts * (Math.min(100, Math.max(0, input.orderDiscount)) / 100)
      : Math.max(0, input.orderDiscount);
  const orderDiscountAmount = round2(Math.min(afterItemDiscounts, rawOrderDiscount));
  const discountTotal = round2(itemDiscountTotal + orderDiscountAmount);
  const netBeforeTax = round2(Math.max(0, grossSubtotal - discountTotal));

  const safeTaxRate = input.taxEnabled ? Math.min(100, Math.max(0, input.taxRate)) : 0;
  const taxAmount = round2(netBeforeTax * (safeTaxRate / 100));
  const total = round2(netBeforeTax + taxAmount);

  const cogsTotal = round2(
    input.items.reduce((sum, item) => sum + Math.max(0, item.costPrice) * Math.max(0, item.qty), 0)
  );
  const estimatedGrossProfit = round2(netBeforeTax - cogsTotal);

  return {
    grossSubtotal,
    itemDiscountTotal,
    orderDiscountAmount,
    discountTotal,
    netBeforeTax,
    taxAmount,
    total,
    cogsTotal,
    estimatedGrossProfit,
  };
}

export interface PaymentSettlementResult {
  valid: boolean;
  error?: string;
  payments: SalePaymentBreakdown;
  paidAmount: number;
  remainingAmount: number;
  changeAmount: number;
}

export function calculatePaymentSettlement(
  total: number,
  method: PaymentMethod,
  tenderedCash: number,
  splitAmounts?: Partial<SalePaymentBreakdown>,
  allowCredit = true
): PaymentSettlementResult {
  const safeTotal = round2(Math.max(0, total));
  const payments: SalePaymentBreakdown = { cash: 0, card: 0, wallet: 0, credit: 0 };

  if (method === 'cash') {
    const safeTendered = round2(Math.max(0, tenderedCash));
    if (safeTendered < safeTotal) {
      return {
        valid: false,
        error: 'Cash tendered is less than invoice total',
        payments,
        paidAmount: safeTendered,
        remainingAmount: round2(safeTotal - safeTendered),
        changeAmount: 0,
      };
    }
    payments.cash = safeTotal;
    return {
      valid: true,
      payments,
      paidAmount: safeTendered,
      remainingAmount: 0,
      changeAmount: round2(safeTendered - safeTotal),
    };
  }

  if (method === 'card') {
    payments.card = safeTotal;
    return { valid: true, payments, paidAmount: safeTotal, remainingAmount: 0, changeAmount: 0 };
  }

  if (method === 'wallet') {
    payments.wallet = safeTotal;
    return { valid: true, payments, paidAmount: safeTotal, remainingAmount: 0, changeAmount: 0 };
  }

  if (method === 'credit') {
    if (!allowCredit) {
      return {
        valid: false,
        error: 'Credit sale permission required',
        payments,
        paidAmount: 0,
        remainingAmount: safeTotal,
        changeAmount: 0,
      };
    }
    const downPayment = round2(Math.min(safeTotal, Math.max(0, tenderedCash)));
    payments.cash = downPayment;
    payments.credit = round2(safeTotal - downPayment);
    return {
      valid: true,
      payments,
      paidAmount: downPayment,
      remainingAmount: payments.credit,
      changeAmount: 0,
    };
  }

  // Split payment
  const cash = round2(Math.max(0, splitAmounts?.cash || 0));
  const card = round2(Math.max(0, splitAmounts?.card || 0));
  const wallet = round2(Math.max(0, splitAmounts?.wallet || 0));
  const credit = allowCredit ? round2(Math.max(0, splitAmounts?.credit || 0)) : 0;
  const allocated = round2(cash + card + wallet + credit);

  if (allocated < safeTotal) {
    return {
      valid: false,
      error: 'Split payment amounts do not cover total',
      payments: { cash, card, wallet, credit },
      paidAmount: round2(cash + card + wallet),
      remainingAmount: round2(safeTotal - allocated),
      changeAmount: 0,
    };
  }

  const nonCash = round2(card + wallet + credit);
  const netCashApplied = round2(Math.max(0, safeTotal - nonCash));
  const changeAmount = round2(Math.max(0, allocated - safeTotal));

  return {
    valid: true,
    payments: { cash: netCashApplied, card, wallet, credit },
    paidAmount: round2(cash + card + wallet),
    remainingAmount: credit,
    changeAmount,
  };
}

export function validateReturnAmount(
  sale: Sale,
  existingReturns: ReturnRecord[],
  requestedRefund: number
): { valid: boolean; maxRefundable: number; error?: string } {
  if (sale.status === 'voided') {
    return { valid: false, maxRefundable: 0, error: 'Cannot return items from a voided invoice' };
  }
  const alreadyRefunded = round2(
    existingReturns
      .filter((r) => r.saleId === sale.id)
      .reduce((sum, r) => sum + r.totalRefund, 0)
  );
  const maxRefundable = round2(Math.max(0, sale.total - alreadyRefunded));
  if (requestedRefund <= 0) {
    return { valid: false, maxRefundable, error: 'Refund amount must be greater than zero' };
  }
  if (round2(requestedRefund) > maxRefundable + 0.001) {
    return { valid: false, maxRefundable, error: 'Refund exceeds remaining refundable invoice amount' };
  }
  return { valid: true, maxRefundable };
}

export function calculateShiftExpectedCash(shift: Pick<Shift, 'openingFloat' | 'cashSales' | 'cashRefunds' | 'deposits' | 'withdrawals'>): number {
  return round2(shift.openingFloat + shift.cashSales + shift.deposits - shift.cashRefunds - shift.withdrawals);
}

export interface FinancialSummary {
  grossRevenue: number;
  discounts: number;
  returnsTotal: number;
  taxCollected: number;
  netSalesExTax: number;
  cogsNet: number;
  grossProfit: number;
  expensesTotal: number;
  netProfit: number;
  purchasesTotal: number;
  receivables: number;
  payables: number;
  cashCollected: number;
  cardCollected: number;
  walletCollected: number;
  cashFlowNet: number;
  invoiceCount: number;
}

/**
 * Strict accounting P&L summary.
 * Never treats gross sales as profit, and never counts uncollected credit sales as cash in drawer.
 */
export function calculateFinancialSummary(
  sales: Sale[],
  returns: ReturnRecord[],
  expenses: Expense[],
  purchases: PurchaseOrder[],
  parties: Party[]
): FinancialSummary {
  const validSales = sales.filter((s) => s.status !== 'voided');

  const grossRevenue = round2(validSales.reduce((sum, s) => sum + s.total, 0));
  const discounts = round2(validSales.reduce((sum, s) => sum + s.discountTotal, 0));
  const taxCollected = round2(validSales.reduce((sum, s) => sum + s.taxAmount, 0));

  const validSaleIds = new Set(validSales.map((s) => s.id));
  const linkedReturns = returns.filter((r) => validSaleIds.has(r.saleId));
  const returnsTotal = round2(linkedReturns.reduce((sum, r) => sum + r.totalRefund, 0));

  const returnedTaxApprox = validSales.reduce((sum, s) => {
    const retAmt = linkedReturns
      .filter((r) => r.saleId === s.id)
      .reduce((acc, r) => acc + r.totalRefund, 0);
    if (s.total <= 0 || retAmt <= 0) return sum;
    return sum + s.taxAmount * Math.min(1, retAmt / s.total);
  }, 0);

  const netSalesExTax = round2(Math.max(0, grossRevenue - taxCollected - (returnsTotal - returnedTaxApprox)));

  const cogsSold = validSales.reduce((sum, s) => sum + s.cogsTotal, 0);
  const cogsRestocked = linkedReturns.reduce(
    (sum, r) => sum + r.items.reduce((acc, it) => acc + (it.restock ? it.unitCost * it.qty : 0), 0),
    0
  );
  const cogsNet = round2(Math.max(0, cogsSold - cogsRestocked));

  const grossProfit = round2(netSalesExTax - cogsNet);
  const expensesTotal = round2(expenses.reduce((sum, e) => sum + e.amount, 0));
  const netProfit = round2(grossProfit - expensesTotal);

  const purchasesTotal = round2(
    purchases.filter((p) => p.status !== 'returned').reduce((sum, p) => sum + p.total, 0)
  );

  const receivables = round2(
    parties.filter((p) => p.type === 'customer' && p.balance > 0).reduce((sum, p) => sum + p.balance, 0)
  );
  const payables = round2(
    parties.filter((p) => p.type === 'supplier' && p.balance > 0).reduce((sum, p) => sum + p.balance, 0)
  );

  const cashCollected = round2(validSales.reduce((sum, s) => sum + (s.payments?.cash || 0), 0));
  const cardCollected = round2(validSales.reduce((sum, s) => sum + (s.payments?.card || 0), 0));
  const walletCollected = round2(validSales.reduce((sum, s) => sum + (s.payments?.wallet || 0), 0));

  const cashRefunds = round2(
    linkedReturns.filter((r) => r.refundMethod === 'cash').reduce((sum, r) => sum + r.totalRefund, 0)
  );
  const cashExpenses = round2(
    expenses.filter((e) => e.paymentMethod === 'cash').reduce((sum, e) => sum + e.amount, 0)
  );
  const cashPurchases = round2(
    purchases.filter((p) => p.status !== 'returned').reduce((sum, p) => sum + p.paidAmount, 0)
  );
  const customerPaymentsIn = round2(
    parties
      .filter((p) => p.type === 'customer')
      .reduce((sum, p) => sum + p.payments.reduce((a, pay) => a + pay.amount, 0), 0)
  );
  const supplierPaymentsOut = round2(
    parties
      .filter((p) => p.type === 'supplier')
      .reduce((sum, p) => sum + p.payments.reduce((a, pay) => a + pay.amount, 0), 0)
  );

  const cashFlowNet = round2(
    cashCollected + cardCollected + walletCollected + customerPaymentsIn - cashRefunds - cashExpenses - cashPurchases - supplierPaymentsOut
  );

  return {
    grossRevenue,
    discounts,
    returnsTotal,
    taxCollected,
    netSalesExTax,
    cogsNet,
    grossProfit,
    expensesTotal,
    netProfit,
    purchasesTotal,
    receivables,
    payables,
    cashCollected,
    cardCollected,
    walletCollected,
    cashFlowNet,
    invoiceCount: validSales.length,
  };
}
