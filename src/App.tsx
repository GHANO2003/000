import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  Home,
  LogIn,
  LogOut,
  Users,
} from 'lucide-react';
import { AppPage, AttendanceRecord, Employee } from './types/attendance';
import {
  getAdminAccount,
  getAllAttendance,
  getAllEmployees,
} from './db/attendanceDb';
import { getLocalDateKey } from './utils/dateTime';
import { TopBar } from './components/TopBar';
import { HomeScreen } from './components/HomeScreen';
import { AttendanceActionView } from './components/AttendanceActionView';
import { EmployeesView } from './components/EmployeesView';
import { DashboardView } from './components/DashboardView';
import { AttendanceLogsView } from './components/AttendanceLogsView';
import { AdminAuthGate } from './components/AdminAuthGate';

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>('home');
  const [now, setNow] = useState<Date>(() => new Date());

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [allAttendance, setAllAttendance] = useState<AttendanceRecord[]>([]);
  const [hasAdminAccount, setHasAdminAccount] = useState<boolean>(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] =
    useState<boolean>(false);
  const [pendingProtectedPage, setPendingProtectedPage] =
    useState<AppPage | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string>('');

  // Real-time device clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [emps, att, admin] = await Promise.all([
        getAllEmployees(),
        getAllAttendance(),
        getAdminAccount(),
      ]);
      setEmployees(emps);
      setAllAttendance(att);
      setHasAdminAccount(Boolean(admin));
      setDbError('');
    } catch (err) {
      setDbError(
        err instanceof Error
          ? err.message
          : 'تعذر قراءة البيانات من قاعدة البيانات المحلية',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const todayKey = getLocalDateKey(now);
  const todayRecords = useMemo(
    () => allAttendance.filter((r) => r.date === todayKey),
    [allAttendance, todayKey],
  );

  const presentTodayCount = todayRecords.length;
  const notCheckedOutCount = useMemo(
    () => todayRecords.filter((r) => r.checkOutTime === null).length,
    [todayRecords],
  );

  const handleNavigate = (page: AppPage) => {
    setPendingProtectedPage(null);
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdminLogin = () => {
    setPendingProtectedPage('employees');
    setCurrentPage('employees');
  };

  const handleLockAdmin = () => {
    setIsAdminAuthenticated(false);
    if (currentPage === 'employees' || currentPage === 'logs') {
      setCurrentPage('home');
    }
  };

  const isProtectedPage =
    currentPage === 'employees' || currentPage === 'logs';
  const showAuthGate = isProtectedPage && !isAdminAuthenticated;

  const protectedLabel =
    currentPage === 'employees' ? 'إدارة الموظفين' : 'سجل الحضور والتقارير';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-20 lg:pb-8">
      <TopBar
        currentPage={currentPage}
        onNavigate={handleNavigate}
        isAdminAuthenticated={isAdminAuthenticated}
        onLockAdmin={handleLockAdmin}
        onOpenAdminLogin={handleOpenAdminLogin}
      />

      <main className="flex-1 px-4 sm:px-6">
        {loading ? (
          <div className="max-w-5xl mx-auto py-12 space-y-6">
            <div className="h-36 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
              <div className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            </div>
          </div>
        ) : dbError ? (
          <div className="max-w-xl mx-auto py-12">
            <div
              role="alert"
              className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-3"
            >
              <h2 className="font-bold text-base">
                تعذر الوصول إلى قاعدة البيانات المحلية
              </h2>
              <p className="text-sm">{dbError}</p>
              <button
                type="button"
                onClick={refreshData}
                className="px-4 py-2 rounded-xl bg-rose-700 text-white text-sm font-medium cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          </div>
        ) : showAuthGate ? (
          <AdminAuthGate
            hasAdminAccount={hasAdminAccount}
            targetLabel={protectedLabel}
            onAdminCreated={() => setHasAdminAccount(true)}
            onAuthenticated={() => {
              setIsAdminAuthenticated(true);
              if (pendingProtectedPage) {
                setCurrentPage(pendingProtectedPage);
                setPendingProtectedPage(null);
              }
            }}
            onBackHome={() => handleNavigate('home')}
          />
        ) : currentPage === 'home' ? (
          <HomeScreen
            now={now}
            totalEmployees={employees.length}
            presentTodayCount={presentTodayCount}
            notCheckedOutCount={notCheckedOutCount}
            isAdminAuthenticated={isAdminAuthenticated}
            onNavigate={handleNavigate}
          />
        ) : currentPage === 'checkin' || currentPage === 'checkout' ? (
          <AttendanceActionView
            mode={currentPage}
            now={now}
            employees={employees}
            todayRecords={todayRecords}
            onCompleted={refreshData}
            onBackHome={() => handleNavigate('home')}
            onGoToEmployees={() => handleNavigate('employees')}
          />
        ) : currentPage === 'employees' ? (
          <EmployeesView employees={employees} onChanged={refreshData} />
        ) : currentPage === 'logs' ? (
          <AttendanceLogsView
            now={now}
            employees={employees}
            allAttendance={allAttendance}
          />
        ) : (
          <DashboardView
            now={now}
            employees={employees}
            allAttendance={allAttendance}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Compact Thumb Navigation) */}
      <nav
        aria-label="التنقل السريع للهاتف"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-5 items-center h-14">
          {(
            [
              { page: 'home', label: 'الرئيسية', Icon: Home },
              { page: 'checkin', label: 'دخول', Icon: LogIn },
              { page: 'checkout', label: 'خروج', Icon: LogOut },
              { page: 'employees', label: 'الموظفون', Icon: Users },
              { page: 'dashboard', label: 'الإدارة', Icon: BarChart3 },
            ] as const
          ).map(({ page, label, Icon }) => {
            const active =
              currentPage === page ||
              (page === 'dashboard' && currentPage === 'logs');
            return (
              <button
                key={page}
                type="button"
                onClick={() => handleNavigate(page)}
                className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer transition-colors ${
                  active ? 'text-teal-700 font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] leading-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
