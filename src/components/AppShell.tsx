import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Boxes,
  Receipt,
  RotateCcw,
  Calculator,
  Wallet,
  Users,
  Truck,
  UserCog,
  Clock,
  BarChart3,
  Bell,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
  Globe,
  Zap,
  WifiOff,
  RefreshCw,
  LogOut,
  Download,
} from 'lucide-react';
import { PageRoute, Permission } from '../types/pos';
import { useStore } from '../context/StoreContext';
import { NAV_LABELS, ROLE_LABELS, t } from '../utils/i18n';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface NavItem {
  id: PageRoute;
  icon: React.FC<{ className?: string }>;
  permission?: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', icon: LayoutDashboard },
  { id: 'pos', icon: ShoppingCart, permission: 'create_invoice' },
  { id: 'products', icon: Package },
  { id: 'inventory', icon: Boxes, permission: 'manage_inventory' },
  { id: 'sales', icon: Receipt, permission: 'view_sales' },
  { id: 'returns', icon: RotateCcw, permission: 'view_sales' },
  { id: 'accounting', icon: Calculator, permission: 'view_profits' },
  { id: 'expenses', icon: Wallet, permission: 'view_expenses' },
  { id: 'parties', icon: Users },
  { id: 'purchases', icon: Truck, permission: 'manage_suppliers' },
  { id: 'employees', icon: UserCog, permission: 'manage_employees' },
  { id: 'shifts', icon: Clock },
  { id: 'reports', icon: BarChart3, permission: 'view_reports' },
  { id: 'notifications', icon: Bell },
  { id: 'settings', icon: Settings, permission: 'manage_settings' },
];

interface AppShellProps {
  activeRoute: PageRoute;
  onNavigate: (r: PageRoute) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ activeRoute, onNavigate, children }) => {
  const {
    lang,
    setLang,
    theme,
    setTheme,
    fastMode,
    setFastMode,
    isOnline,
    session,
    data,
    pendingSyncCount,
    isSyncing,
    triggerSync,
    logout,
    can,
    toast,
  } = useStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [iosGuide, setIosGuide] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const unreadCount = data.notifications.filter((n) => !n.read).length;

  const visibleNav = NAV_ITEMS.filter((item) => !item.permission || can(item.permission));

  const handleSelect = (r: PageRoute) => {
    onNavigate(r);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 border-e border-[var(--border-hairline)] bg-[var(--bg-surface)] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-[var(--border-hairline)] shrink-0">
          <img src="/icon.svg" alt="CASHIER PRO" className="w-7 h-7 rounded-md shrink-0" />
          <span className="text-base font-bold tracking-tight truncate">CASHIER PRO</span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5" aria-label={t(lang, 'القائمة الرئيسية', 'Main navigation')}>
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--accent-violet)] text-white font-medium'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{NAV_LABELS[item.id][lang]}</span>
                </span>
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span className={`text-xs tabular-nums ${active ? 'text-white' : 'text-[var(--accent-gold)] font-semibold'}`}>
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border-hairline)] space-y-2 shrink-0">
          <div className="px-2 py-1.5 text-xs space-y-0.5">
            <div className="font-medium text-[var(--text-primary)] truncate">{session?.displayName}</div>
            <div className="text-[var(--text-muted)] truncate">
              {ROLE_LABELS[session?.role || 'owner'][lang]} · {session?.mode === 'firebase' ? t(lang, 'سحابي', 'Cloud') : t(lang, 'محلي', 'Local')}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t(lang, 'تسجيل الخروج', 'Sign Out')}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full flex flex-col bg-[var(--bg-surface)] border-e border-[var(--border-hairline)]">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-2">
                <img src="/icon.svg" alt="CASHIER PRO" className="w-6 h-6 rounded" />
                <span className="font-bold text-sm">CASHIER PRO</span>
              </div>
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label={t(lang, 'إغلاق القائمة', 'Close menu')} className="p-1.5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-0.5">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm whitespace-nowrap ${
                      active ? 'bg-[var(--accent-violet)] text-white font-medium' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{NAV_LABELS[item.id][lang]}</span>
                    </span>
                    {item.id === 'notifications' && unreadCount > 0 && (
                      <span className="text-xs tabular-nums">{unreadCount}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                <LogOut className="w-3.5 h-3.5" />
                {t(lang, 'تسجيل الخروج', 'Sign Out')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col overflow-x-hidden">
        <header className="h-14 lg:h-16 sticky top-0 z-30 flex items-center justify-between gap-3 px-4 lg:px-6 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t(lang, 'فتح القائمة', 'Open menu')}
              className="lg:hidden p-2 -ms-2 rounded-lg hover:bg-[var(--bg-elevated)]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base lg:text-lg font-semibold truncate">{NAV_LABELS[activeRoute][lang]}</h1>
            {!isOnline && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-amber-400 whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" />
                {t(lang, 'دون إنترنت', 'Offline')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={() => (isInstallable ? void install() : setIosGuide(true))}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-elevated)] whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                {t(lang, 'تثبيت', 'Install')}
              </button>
            )}

            <button
              type="button"
              onClick={() => void triggerSync()}
              disabled={isSyncing}
              title={t(lang, 'مزامنة البيانات', 'Sync data')}
              aria-label={t(lang, 'مزامنة البيانات', 'Sync data')}
              className="flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)] whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {pendingSyncCount > 0 && <span className="tabular-nums text-[var(--accent-gold)] font-semibold">{pendingSyncCount}</span>}
            </button>

            <button
              type="button"
              onClick={() => setFastMode(!fastMode)}
              title={t(lang, 'وضع الأداء السريع', 'Fast Performance Mode')}
              aria-label={t(lang, 'وضع الأداء السريع', 'Fast Performance Mode')}
              className={`p-2 rounded-lg border transition-colors ${
                fastMode
                  ? 'border-[var(--accent-gold)] text-[var(--accent-gold)] bg-[var(--bg-elevated)]'
                  : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Zap className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={t(lang, 'تغيير المظهر', 'Toggle theme')}
              className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              aria-label={t(lang, 'تبديل اللغة', 'Switch language')}
              className="flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-elevated)] whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'EN' : 'AR'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 end-5 z-50 px-4 py-2.5 rounded-lg border text-sm font-medium max-w-sm ${
            toast.type === 'error'
              ? 'bg-red-950 border-red-700 text-red-100'
              : toast.type === 'info'
              ? 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--text-primary)]'
              : 'bg-[var(--accent-violet)] border-[var(--accent-violet)] text-white'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* iOS Install Guide */}
      {iosGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-3">
            <h3 className="text-base font-semibold">{t(lang, 'التثبيت على iPhone / iPad', 'Install on iPhone / iPad')}</h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {t(
                lang,
                '1. اضغط على زر المشاركة (Share) في شريط Safari. 2. اختر إضافة إلى الشاشة الرئيسية (Add to Home Screen).',
                '1. Tap Share in Safari. 2. Choose Add to Home Screen.'
              )}
            </p>
            <button
              type="button"
              onClick={() => setIosGuide(false)}
              className="w-full py-2 rounded-lg bg-[var(--accent-violet)] text-white text-sm font-medium"
            >
              {t(lang, 'إغلاق', 'Close')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
