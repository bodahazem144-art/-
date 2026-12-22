import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { t } from '../utils/i18n';

export const NotificationsView: React.FC = () => {
  const { data, lang, markNotificationRead, markAllNotificationsRead } = useStore();
  const unread = data.notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold flex items-center gap-2">
          <Bell className="w-4 h-4 text-[var(--accent-gold)]" />
          <span>{t(lang, 'التنبيهات والإشعارات', 'Notifications')} ({unread})</span>
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs hover:bg-[var(--bg-elevated)]"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            {t(lang, 'تحديد الكل كمقروء', 'Mark all read')}
          </button>
        )}
      </div>

      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] divide-y divide-[var(--border-hairline)]">
        {data.notifications.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            {t(lang, 'لا توجد إشعارات', 'No notifications')}
          </div>
        ) : (
          data.notifications.map((n) => (
            <div key={n.id} className={`p-4 flex items-start justify-between gap-3 ${n.read ? 'opacity-65' : ''}`}>
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-medium">{n.title}</div>
                <div className="text-xs text-[var(--text-secondary)]">{n.message}</div>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {new Date(n.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                </div>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id)}
                  className="text-xs text-[var(--accent-violet)] hover:underline whitespace-nowrap shrink-0"
                >
                  {t(lang, 'قراءة', 'Mark read')}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
