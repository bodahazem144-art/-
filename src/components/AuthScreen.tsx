import React, { useState } from 'react';
import { Globe, Moon, Sun, ShieldCheck, ArrowLeft, ArrowRight, Zap } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { t } from '../utils/i18n';

export const AuthScreen: React.FC = () => {
  const { lang, setLang, theme, setTheme, fastMode, setFastMode, loginWithGoogle, startLocalWorkspace } = useStore();
  const [tab, setTab] = useState<'cloud' | 'local'>('cloud');
  const [businessName, setBusinessName] = useState('CASHIER PRO — المتجر الرئيسي');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [currency, setCurrency] = useState('ج.م');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(lang, 'تعذر تسجيل الدخول عبر Google', 'Failed to sign in with Google')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLocalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim() || !ownerName.trim()) {
      setError(t(lang, 'يرجى إدخال اسم النشاط واسم المالك', 'Please enter business name and owner name'));
      return;
    }
    startLocalWorkspace({
      businessName: businessName.trim(),
      ownerName: ownerName.trim(),
      phone: phone.trim() || '01000000000',
      email: email.trim(),
      currency: currency.trim() || 'ج.م',
    });
  };

  const DirArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] grid lg:grid-cols-12 items-stretch">
      {/* Left / Hero Visual */}
      <div className="relative hidden lg:flex lg:col-span-6 overflow-hidden bg-[#0B0B0F]">
        <img
          src="/src/assets/images/cashier_pro_hero_1797960818016.jpg"
          alt="CASHIER PRO Counter"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0F] via-[#0B0B0F]/45 to-[#0B0B0F]/20" />
        <div className="absolute bottom-10 inset-x-10 space-y-3 text-white">
          <p className="text-xs font-medium tracking-wider text-[#C9A45C]">
            {t(lang, 'نظام نقاط البيع وإدارة الأعمال', 'Point of Sale & Business Management')}
          </p>
          <h2 className="text-3xl font-bold leading-snug max-w-md" style={{ textWrap: 'balance' }}>
            {t(lang, 'تحكم دقيق بالمبيعات، المخزون، والأرباح من شاشة واحدة', 'Precise control over sales, inventory, and true profit')}
          </h2>
          <p className="text-sm text-neutral-300 max-w-md leading-relaxed">
            {t(
              lang,
              'مصمم للمطاعم، الكافيهات، السوبر ماركت، الإلكترونيات، ومتاجر التجزئة مع دعم كامل للعمل دون إنترنت.',
              'Built for restaurants, cafes, supermarkets, electronics, and retail with full offline support.'
            )}
          </p>
        </div>
      </div>

      {/* Auth Panel */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="CASHIER PRO" className="w-8 h-8 rounded-lg" />
            <span className="text-lg font-bold tracking-tight whitespace-nowrap">CASHIER PRO</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFastMode(!fastMode)}
              aria-label={t(lang, 'وضع الأداء السريع', 'Fast Performance Mode')}
              className={`p-2 rounded-lg border text-xs transition-colors ${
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
              aria-label={t(lang, 'تغيير المظهر', 'Toggle Theme')}
              className="p-2 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-elevated)]"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'EN' : 'العربية'}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto py-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight">
              {t(lang, 'تسجيل الدخول إلى مساحة العمل', 'Sign in to your workspace')}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {t(
                lang,
                'اختر المزامنة السحابية أو التشغيل المحلي الفوري على جهازك.',
                'Choose Firebase cloud sync or launch an instant local workspace.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => {
                setTab('cloud');
                setError('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'cloud'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(lang, 'حساب سحابي (Google)', 'Cloud Account (Google)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('local');
                setError('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'local'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(lang, 'تشغيل محلي (IndexedDB)', 'Local Mode (IndexedDB)')}
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-400">
              {error}
            </div>
          )}

          {tab === 'cloud' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-2 text-[var(--text-primary)] font-medium">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-gold)]" />
                  {t(lang, 'حماية متعددة الطبقات وعزل بيانات النشاط', 'Multi-layer tenant isolation & sync')}
                </div>
                <p>
                  {t(
                    lang,
                    'يتم حفظ بياناتك في Firebase Firestore مع نسخة محلية في IndexedDB للعمل حتى عند انقطاع الإنترنت.',
                    'Data syncs securely to Firebase Firestore with an IndexedDB offline cache.'
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogle}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[var(--accent-violet)] hover:bg-[var(--accent-violet-hover)] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {loading
                  ? t(lang, 'جارٍ التحقق...', 'Signing in...')
                  : t(lang, 'المتابعة باستخدام Google', 'Continue with Google')}
                <DirArrow className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleLocalSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  {t(lang, 'اسم النشاط التجاري', 'Business Name')}
                </label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {t(lang, 'اسم المالك', 'Owner Name')}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={t(lang, 'مثال: محمد أحمد', 'e.g. Mohamed Ahmed')}
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {t(lang, 'العملة', 'Currency')}
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
                  >
                    <option value="ج.م">ج.م (EGP)</option>
                    <option value="ر.س">ر.س (SAR)</option>
                    <option value="د.إ">د.إ (AED)</option>
                    <option value="$">$ (USD)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {t(lang, 'رقم الهاتف', 'Phone')}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01000000000"
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {t(lang, 'البريد الإلكتروني (اختياري)', 'Email (optional)')}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@store.com"
                    className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[var(--accent-violet)] hover:bg-[var(--accent-violet-hover)] text-white text-sm font-semibold transition-colors"
              >
                {t(lang, 'إنشاء مساحة عمل محلية والدخول', 'Launch Local Workspace')}
                <DirArrow className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2">
          <span>CASHIER PRO · {t(lang, 'نظام كاشير تجاري متكامل', 'Commercial POS Suite')}</span>
          <span>{t(lang, 'الوضع المحلي يحفظ البيانات على الجهاز عبر IndexedDB', 'Local mode persists via IndexedDB')}</span>
        </div>
      </div>
    </div>
  );
};
