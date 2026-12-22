import React, { useRef, useState } from 'react';
import { Save, Download, Upload, Printer, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { PaperWidth } from '../types/pos';
import { exportToJson } from '../utils/exportUtils';
import { t } from '../utils/i18n';

export const SettingsView: React.FC = () => {
  const { data, lang, theme, setTheme, setLang, fastMode, setFastMode, updateSettings, restoreBackup, notifyToast } = useStore();
  const s = data.settings;

  const [name, setName] = useState(s.name);
  const [phone, setPhone] = useState(s.phone);
  const [address, setAddress] = useState(s.address);
  const [currency, setCurrency] = useState(s.currency);
  const [taxEnabled, setTaxEnabled] = useState(s.taxEnabled);
  const [taxRate, setTaxRate] = useState(s.taxRate);
  const [taxLabel, setTaxLabel] = useState(s.taxLabel);
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(s.paperWidth);
  const [receiptFooter, setReceiptFooter] = useState(s.receiptFooter);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchAddr, setNewBranchAddr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      currency: currency.trim() || 'ج.م',
      taxEnabled,
      taxRate: Number(taxRate) || 0,
      taxLabel: taxLabel.trim() || 'VAT',
      paperWidth,
      receiptFooter: receiptFooter.trim(),
    });
    notifyToast(t(lang, 'تم حفظ الإعدادات بنجاح', 'Settings saved successfully'));
  };

  const handleAddBranch = () => {
    if (!newBranchName.trim()) return;
    const branch = {
      id: `br-${Date.now()}`,
      name: newBranchName.trim(),
      address: newBranchAddr.trim() || address,
      phone,
      isMain: false,
    };
    updateSettings({ branches: [...s.branches, branch] });
    setNewBranchName('');
    setNewBranchAddr('');
    notifyToast(t(lang, 'تمت إضافة الفرع الجديد', 'Branch added'));
  };

  const handleBackupDownload = () => {
    const now = new Date().toISOString();
    exportToJson(`cashier-pro-backup-${now.slice(0, 10)}.json`, { ...data, exportedAt: now });
    updateSettings({ lastBackupAt: now });
    notifyToast(t(lang, 'تم تصدير النسخة الاحتياطية بنجاح', 'Backup exported'));
  };

  const handleBackupRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = restoreBackup(parsed);
      if (!res.ok) notifyToast(res.error || 'Invalid file', 'error');
      else notifyToast(t(lang, 'تمت استعادة النسخة الاحتياطية والتحقق من سلامتها', 'Backup restored and verified'));
    } catch {
      notifyToast(t(lang, 'تعذر قراءة ملف النسخة الاحتياطية', 'Failed to read backup file'), 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <form onSubmit={handleSave} className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-sm font-semibold">{t(lang, 'هوية النشاط والضرائب والفاتورة', 'Business Profile, Tax & Receipt')}</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'اسم النشاط التجاري', 'Business Name')}</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'رقم الهاتف', 'Phone')}</label>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'العنوان', 'Address')}</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'العملة الافتراضية', 'Default Currency')}</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm">
              <option value="ج.م">ج.م (EGP)</option>
              <option value="ر.س">ر.س (SAR)</option>
              <option value="د.إ">د.إ (AED)</option>
              <option value="د.ك">د.ك (KWD)</option>
              <option value="$">$ (USD)</option>
              <option value="€">€ (EUR)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'مقاس الطابعة الافتراضي', 'Default Receipt Width')}</label>
            <select value={paperWidth} onChange={(e) => setPaperWidth(e.target.value as PaperWidth)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm">
              <option value="58mm">{t(lang, 'حرارية 58mm', 'Thermal 58mm')}</option>
              <option value="80mm">{t(lang, 'حرارية 80mm', 'Thermal 80mm')}</option>
              <option value="A4">A4</option>
            </select>
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs mb-1.5">
              <input type="checkbox" checked={taxEnabled} onChange={(e) => setTaxEnabled(e.target.checked)} />
              {t(lang, 'تفعيل حساب الضريبة تلقائيًا', 'Enable automatic tax calculation')}
            </label>
            <input type="number" step="0.1" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'مسمى الضريبة', 'Tax Label')}</label>
            <input type="text" value={taxLabel} onChange={(e) => setTaxLabel(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-[var(--text-secondary)] mb-1">{t(lang, 'تذييل الفاتورة', 'Receipt Footer')}</label>
            <input type="text" value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm" />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2 border-t border-[var(--border-hairline)] text-xs">
          <button type="button" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)]">
            {t(lang, 'اللغة: العربية (تبديل إلى EN)', 'Language: English (Switch to AR)')}
          </button>
          <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)]">
            {theme === 'dark' ? t(lang, 'المظهر: ليلي', 'Theme: Dark') : t(lang, 'المظهر: نهاري', 'Theme: Light')}
          </button>
          <button type="button" onClick={() => setFastMode(!fastMode)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)]">
            {t(lang, 'وضع الأداء السريع', 'Fast Performance Mode')}: {fastMode ? t(lang, 'مفعل', 'ON') : t(lang, 'معطل', 'OFF')}
          </button>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold hover:bg-[var(--accent-violet-hover)]">
            <Save className="w-4 h-4" />
            {t(lang, 'حفظ الإعدادات', 'Save Settings')}
          </button>
        </div>
      </form>

      {/* Branches */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-semibold">{t(lang, 'إدارة الفروع', 'Branches')}</h2>
        <div className="divide-y divide-[var(--border-hairline)] text-xs">
          {s.branches.map((b) => (
            <div key={b.id} className="py-2 flex justify-between">
              <span className="font-medium">{b.name} {b.isMain && `(${t(lang, 'رئيسي', 'Main')})`}</span>
              <span className="text-[var(--text-secondary)]">{b.address}</span>
            </div>
          ))}
        </div>
        <div className="grid sm:grid-cols-3 gap-2 pt-2">
          <input type="text" placeholder={t(lang, 'اسم الفرع الجديد', 'New branch name')} value={newBranchName} onChange={(e) => setNewBranchName(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          <input type="text" placeholder={t(lang, 'العنوان', 'Address')} value={newBranchAddr} onChange={(e) => setNewBranchAddr(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
          <button type="button" onClick={handleAddBranch} className="flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]">
            <Plus className="w-3.5 h-3.5" /> {t(lang, 'إضافة فرع', 'Add Branch')}
          </button>
        </div>
      </div>

      {/* Hardware Guide */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2 text-xs text-[var(--text-secondary)]">
        <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
          <Printer className="w-4 h-4 text-[var(--accent-gold)]" />
          {t(lang, 'توافق الطابعات والأجهزة الخارجية مع المتصفحات', 'Printer & Hardware Browser Compatibility')}
        </h2>
        <p>
          {t(
            lang,
            'الطابعات الحرارية 58mm و80mm وطابعات A4 تعمل عبر نافذة الطباعة القياسية في Chrome وEdge وFirefox وSafari. قارئات الباركود USB وBluetooth تعمل فورًا في وضع لوحة المفاتيح (HID). فتح درج النقود المباشر بدون طابعة يحتاج جسر طباعة محلي أو طابعة إيصالات تدعم نبضة RJ11.',
            '58mm/80mm thermal and A4 printers work via standard browser print dialogs. USB/Bluetooth barcode scanners work natively in HID keyboard mode. Direct cash drawer kicks require a receipt printer RJ11 trigger or local print bridge.'
          )}
        </p>
      </div>

      {/* Subscription Structure (Manual, transparent) */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2 text-xs">
        <h2 className="text-sm font-semibold">{t(lang, 'الاشتراك وحدود الباقة (تجديد يدوي فقط)', 'Subscription & Plan Limits (Manual Renewal)')}</h2>
        <div className="grid sm:grid-cols-3 gap-2 tabular-nums">
          <div className="p-3 rounded-lg bg-[var(--bg-canvas)]">
            <div className="text-[var(--text-muted)]">{t(lang, 'الباقة الحالية', 'Plan')}</div>
            <div className="font-semibold mt-0.5">{s.subscription.plan} · {s.subscription.status}</div>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-canvas)]">
            <div className="text-[var(--text-muted)]">{t(lang, 'الفترة', 'Period')}</div>
            <div className="font-semibold mt-0.5">{s.subscription.startDate} → {s.subscription.endDate}</div>
          </div>
          <div className="p-3 rounded-lg bg-[var(--bg-canvas)]">
            <div className="text-[var(--text-muted)]">{t(lang, 'الحدود', 'Limits')}</div>
            <div className="font-semibold mt-0.5">{s.subscription.maxUsers} users · {s.subscription.maxProducts} SKUs</div>
          </div>
        </div>
        <p className="text-[var(--text-muted)]">
          {t(lang, 'لا يتم تنفيذ أي خصم مالي تلقائي أو تسجيل دفعات وهمية.', 'No automatic billing or simulated payment charges occur.')}
        </p>
      </div>

      {/* Backup & Restore */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-semibold">{t(lang, 'النسخ الاحتياطي والاستعادة', 'Backup & Restore')}</h2>
        <p className="text-xs text-[var(--text-secondary)] tabular-nums">
          {t(lang, 'آخر نسخة احتياطية ناجحة:', 'Last successful backup:')}{' '}
          <strong>{s.lastBackupAt ? new Date(s.lastBackupAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US') : t(lang, 'لم تُنشأ بعد', 'Not yet created')}</strong>
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleBackupDownload} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-violet)] text-white text-xs font-semibold">
            <Download className="w-3.5 h-3.5" />
            {t(lang, 'تصدير نسخة احتياطية (JSON)', 'Export Backup (JSON)')}
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]">
            <Upload className="w-3.5 h-3.5" />
            {t(lang, 'استعادة نسخة احتياطية', 'Restore Backup')}
          </button>
          <input ref={fileRef} type="file" accept="application/json" onChange={handleBackupRestore} className="hidden" />
        </div>
      </div>
    </div>
  );
};
