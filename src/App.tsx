import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreProvider, useStore } from './context/StoreContext';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { PageRoute } from './types/pos';
import { DashboardView } from './views/DashboardView';
import { PosView } from './views/PosView';
import { ProductsView } from './views/ProductsView';
import { InventoryView } from './views/InventoryView';
import { SalesView } from './views/SalesView';
import { ReturnsView } from './views/ReturnsView';
import { AccountingView } from './views/AccountingView';
import { ExpensesView } from './views/ExpensesView';
import { PartiesView } from './views/PartiesView';
import { PurchasesView } from './views/PurchasesView';
import { EmployeesView } from './views/EmployeesView';
import { ShiftsView } from './views/ShiftsView';
import { ReportsView } from './views/ReportsView';
import { NotificationsView } from './views/NotificationsView';
import { SettingsView } from './views/SettingsView';
import { t } from './utils/i18n';

const AppRouter: React.FC = () => {
  const { authReady, session, lang, can } = useStore();
  const [activeRoute, setActiveRoute] = useState<PageRoute>('dashboard');

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div className="text-sm text-[var(--text-secondary)]">
          {t(lang, 'جارٍ تشغيل CASHIER PRO...', 'Loading CASHIER PRO...')}
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  const deny = (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
      <h2 className="text-base font-semibold">{t(lang, 'غير مصرح بالوصول', 'Access Restricted')}</h2>
      <p className="text-xs text-[var(--text-secondary)]">
        {t(lang, 'لا يمتلك دورك الحالي صلاحية عرض هذه الصفحة.', 'Your current role does not have permission to view this page.')}
      </p>
    </div>
  );

  const renderView = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardView onNavigate={setActiveRoute} />;
      case 'pos':
        return can('create_invoice') ? <PosView /> : deny;
      case 'products':
        return <ProductsView />;
      case 'inventory':
        return can('manage_inventory') ? <InventoryView /> : deny;
      case 'sales':
        return can('view_sales') ? <SalesView /> : deny;
      case 'returns':
        return can('view_sales') ? <ReturnsView /> : deny;
      case 'accounting':
        return can('view_profits') ? <AccountingView /> : deny;
      case 'expenses':
        return can('view_expenses') ? <ExpensesView /> : deny;
      case 'parties':
        return <PartiesView />;
      case 'purchases':
        return can('manage_suppliers') ? <PurchasesView /> : deny;
      case 'employees':
        return can('manage_employees') ? <EmployeesView /> : deny;
      case 'shifts':
        return <ShiftsView />;
      case 'reports':
        return can('view_reports') ? <ReportsView /> : deny;
      case 'notifications':
        return <NotificationsView />;
      case 'settings':
        return can('manage_settings') ? <SettingsView /> : deny;
    }
  };

  return (
    <AppShell activeRoute={activeRoute} onNavigate={setActiveRoute}>
      {renderView()}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
