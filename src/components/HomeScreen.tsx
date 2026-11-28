import {
  BarChart3,
  ClipboardList,
  Lock,
  LogIn,
  LogOut,
  Users,
} from 'lucide-react';
import { AppPage } from '../types/attendance';
import { formatArabicFullDate, formatTimeHHmmss } from '../utils/dateTime';

interface HomeScreenProps {
  now: Date;
  totalEmployees: number;
  presentTodayCount: number;
  notCheckedOutCount: number;
  isAdminAuthenticated: boolean;
  onNavigate: (page: AppPage) => void;
}

export function HomeScreen({
  now,
  totalEmployees,
  presentTodayCount,
  notCheckedOutCount,
  isAdminAuthenticated,
  onNavigate,
}: HomeScreenProps) {
  const timeString = formatTimeHHmmss(now);
  const dateString = formatArabicFullDate(now);

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-8 space-y-8">
      {/* Hero Header & Live Device Clock */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
              نظام حضور الموظفين
            </h1>
            <p className="text-sm sm:text-base text-slate-600">
              تسجيل سريع ومباشر للحضور والانصراف مع حفظ كامل للبيانات محليًا على الجهاز
            </p>
          </div>

          <div className="md:text-left shrink-0 border-t md:border-t-0 md:border-r border-slate-200 pt-4 md:pt-0 md:pr-8">
            <div
              dir="ltr"
              className="font-mono text-3xl sm:text-4xl font-semibold text-slate-900 tabular-nums tracking-tight"
            >
              {timeString}
            </div>
            <div className="text-sm font-medium text-slate-600 mt-1">
              {dateString}
            </div>
          </div>
        </div>

        {/* Clean Unboxed Live Summary Strip */}
        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
          <span>
            إجمالي الموظفين:{' '}
            <strong className="text-slate-900 tabular-nums">
              {totalEmployees}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            الحاضرون اليوم:{' '}
            <strong className="text-emerald-700 tabular-nums">
              {presentTodayCount}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            لم يسجلوا الخروج:{' '}
            <strong className="text-amber-700 tabular-nums">
              {notCheckedOutCount}
            </strong>
          </span>
        </div>
      </section>

      {/* Primary Employee Attendance Actions */}
      <section aria-label="إجراءات الحضور والانصراف" className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => onNavigate('checkin')}
          className="group relative flex items-center justify-between gap-4 p-6 sm:p-8 rounded-2xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.99] text-white transition-all shadow-xs cursor-pointer min-h-[112px] text-right"
        >
          <div className="space-y-1.5">
            <span className="block font-display text-xl sm:text-2xl font-bold">
              تسجيل الدخول
            </span>
            <span className="block text-sm text-emerald-100">
              تسجيل وقت الحضور التلقائي للموظف
            </span>
          </div>
          <div className="w-14 h-14 rounded-xl bg-white/15 flex items-center justify-center shrink-0 group-hover:bg-white/20 transition-colors">
            <LogIn className="w-7 h-7 text-white" aria-hidden="true" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('checkout')}
          className="group relative flex items-center justify-between gap-4 p-6 sm:p-8 rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white transition-all shadow-xs cursor-pointer min-h-[112px] text-right"
        >
          <div className="space-y-1.5">
            <span className="block font-display text-xl sm:text-2xl font-bold">
              تسجيل الخروج
            </span>
            <span className="block text-sm text-slate-300">
              تسجيل الانصراف وحساب مدة العمل اليومية
            </span>
          </div>
          <div className="w-14 h-14 rounded-xl bg-white/10 flex items-center justify-center shrink-0 group-hover:bg-white/15 transition-colors">
            <LogOut className="w-7 h-7 text-amber-400" aria-hidden="true" />
          </div>
        </button>
      </section>

      {/* Management & Reporting Sections */}
      <section aria-label="الإدارة والسجلات" className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => onNavigate('employees')}
          className="group flex flex-col justify-between p-6 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 hover:shadow-sm transition-all text-right cursor-pointer min-h-[132px]"
        >
          <div className="flex items-center justify-between w-full mb-4">
            <div className="w-11 h-11 rounded-xl bg-slate-100 group-hover:bg-teal-50 flex items-center justify-center transition-colors">
              <Users
                className="w-5 h-5 text-slate-700 group-hover:text-teal-700 transition-colors"
                aria-hidden="true"
              />
            </div>
            {!isAdminAuthenticated && (
              <Lock className="w-4 h-4 text-slate-400" aria-label="محمي بكلمة مرور" />
            )}
          </div>
          <div>
            <span className="block font-display text-lg font-bold text-slate-900">
              الموظفون
            </span>
            <span className="block text-sm text-slate-600 mt-1">
              إضافة وتعديل وحذف الموظفين والأكواد
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('logs')}
          className="group flex flex-col justify-between p-6 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 hover:shadow-sm transition-all text-right cursor-pointer min-h-[132px]"
        >
          <div className="flex items-center justify-between w-full mb-4">
            <div className="w-11 h-11 rounded-xl bg-slate-100 group-hover:bg-teal-50 flex items-center justify-center transition-colors">
              <ClipboardList
                className="w-5 h-5 text-slate-700 group-hover:text-teal-700 transition-colors"
                aria-hidden="true"
              />
            </div>
            {!isAdminAuthenticated && (
              <Lock className="w-4 h-4 text-slate-400" aria-label="محمي بكلمة مرور" />
            )}
          </div>
          <div>
            <span className="block font-display text-lg font-bold text-slate-900">
              سجل الحضور
            </span>
            <span className="block text-sm text-slate-600 mt-1">
              السجل اليومي والأسبوعي والشهري والتصدير
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="group flex flex-col justify-between p-6 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 hover:shadow-sm transition-all text-right cursor-pointer min-h-[132px]"
        >
          <div className="flex items-center justify-between w-full mb-4">
            <div className="w-11 h-11 rounded-xl bg-slate-100 group-hover:bg-teal-50 flex items-center justify-center transition-colors">
              <BarChart3
                className="w-5 h-5 text-slate-700 group-hover:text-teal-700 transition-colors"
                aria-hidden="true"
              />
            </div>
          </div>
          <div>
            <span className="block font-display text-lg font-bold text-slate-900">
              لوحة الإدارة
            </span>
            <span className="block text-sm text-slate-600 mt-1">
              حالة الحضور اليومية وإحصائيات اليوم
            </span>
          </div>
        </button>
      </section>
    </div>
  );
}
