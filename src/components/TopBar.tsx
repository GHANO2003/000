import { Lock, Unlock } from 'lucide-react';
import { AppPage } from '../types/attendance';

interface TopBarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  isAdminAuthenticated: boolean;
  onLockAdmin: () => void;
  onOpenAdminLogin: () => void;
}

const NAV_ITEMS: { page: AppPage; label: string; protected?: boolean }[] = [
  { page: 'home', label: 'الرئيسية' },
  { page: 'checkin', label: 'تسجيل الدخول' },
  { page: 'checkout', label: 'تسجيل الخروج' },
  { page: 'employees', label: 'الموظفون', protected: true },
  { page: 'logs', label: 'سجل الحضور', protected: true },
  { page: 'dashboard', label: 'لوحة الإدارة' },
];

export function TopBar({
  currentPage,
  onNavigate,
  isAdminAuthenticated,
  onLockAdmin,
  onOpenAdminLogin,
}: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Title */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-base sm:text-lg font-bold text-slate-900 hover:text-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          نظام حضور الموظفين
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden lg:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = currentPage === item.page;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => onNavigate(item.page)}
                className={`relative py-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'text-teal-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{item.label}</span>
                {item.protected && !isAdminAuthenticated && (
                  <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                )}
                {isActive && (
                  <span className="absolute bottom-0 inset-x-0 h-0.5 bg-teal-700 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Manager Session Control */}
        <div className="flex items-center shrink-0">
          {isAdminAuthenticated ? (
            <button
              type="button"
              onClick={onLockAdmin}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <Unlock className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>قفل الإدارة</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>دخول المدير</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
