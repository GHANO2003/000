import { useMemo, useState } from 'react';
import {
  Clock,
  Search,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  DailyEmployeeStatus,
  Employee,
} from '../types/attendance';
import { StatusLabel } from './StatusBadge';
import {
  formatArabicFullDate,
  formatDisplayDate,
  formatDurationArabic,
  formatTimeHHmmss,
  getLocalDateKey,
} from '../utils/dateTime';

interface DashboardViewProps {
  now: Date;
  employees: Employee[];
  allAttendance: AttendanceRecord[];
}

export function DashboardView({
  now,
  employees,
  allAttendance,
}: DashboardViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>(
    'all',
  );
  const [searchQuery, setSearchQuery] = useState('');

  const todayKey = getLocalDateKey(now);

  const todayRecords = useMemo(
    () => allAttendance.filter((r) => r.date === todayKey),
    [allAttendance, todayKey],
  );

  const dailyStatuses: DailyEmployeeStatus[] = useMemo(() => {
    const recMap = new Map<string, AttendanceRecord>();
    for (const r of todayRecords) {
      recMap.set(r.employeeId, r);
    }

    return employees.map((emp) => {
      const rec = recMap.get(emp.id) ?? null;
      let status: AttendanceStatus = 'absent';
      if (rec) {
        status = rec.checkOutTime ? 'present' : 'not_checked_out';
      }
      return { employee: emp, record: rec, status };
    });
  }, [employees, todayRecords]);

  const metrics = useMemo(() => {
    const total = employees.length;
    const checkedInToday = dailyStatuses.filter(
      (d) => d.status === 'present' || d.status === 'not_checked_out',
    ).length;
    const absentToday = dailyStatuses.filter((d) => d.status === 'absent').length;
    const notCheckedOut = dailyStatuses.filter(
      (d) => d.status === 'not_checked_out',
    ).length;
    return { total, checkedInToday, absentToday, notCheckedOut };
  }, [employees.length, dailyStatuses]);

  const filteredBoard = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dailyStatuses.filter((item) => {
      const matchesStatus =
        statusFilter === 'all' || item.status === statusFilter;
      const matchesSearch =
        !q ||
        item.employee.fullName.toLowerCase().includes(q) ||
        item.employee.code.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [dailyStatuses, statusFilter, searchQuery]);

  const recentOperations = useMemo(() => {
    type OpEvent = {
      id: string;
      employeeName: string;
      employeeCode: string;
      type: 'checkin' | 'checkout';
      time: string;
      date: string;
      timestamp: number;
    };

    const events: OpEvent[] = [];
    for (const rec of allAttendance) {
      events.push({
        id: `${rec.id}_in`,
        employeeName: rec.employeeName,
        employeeCode: rec.employeeCode,
        type: 'checkin',
        time: rec.checkInTime,
        date: rec.date,
        timestamp: rec.checkInTimestamp,
      });
      if (rec.checkOutTimestamp && rec.checkOutTime) {
        events.push({
          id: `${rec.id}_out`,
          employeeName: rec.employeeName,
          employeeCode: rec.employeeCode,
          type: 'checkout',
          time: rec.checkOutTime,
          date: rec.date,
          timestamp: rec.checkOutTimestamp,
        });
      }
    }

    return events.sort((a, b) => b.timestamp - a.timestamp).slice(0, 10);
  }, [allAttendance]);

  return (
    <div className="max-w-7xl mx-auto py-4 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            لوحة الإدارة والحضور اليومي
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            متابعة مباشرة لحالة الموظفين اليوم — {formatArabicFullDate(now)}
          </p>
        </div>
        <div
          dir="ltr"
          className="font-mono text-lg font-semibold text-slate-900 tabular-nums"
        >
          {formatTimeHHmmss(now)}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <section
        aria-label="ملخص اليوم"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm mb-3">
            <span>إجمالي الموظفين</span>
            <Users className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-slate-900 tabular-nums">
            {metrics.total}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm mb-3">
            <span>الحاضرون اليوم</span>
            <UserCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-emerald-700 tabular-nums">
            {metrics.checkedInToday}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm mb-3">
            <span>الغائبون</span>
            <UserMinus className="w-4 h-4 text-rose-600" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-rose-700 tabular-nums">
            {metrics.absentToday}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm mb-3">
            <span>لم يسجلوا الخروج</span>
            <Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <div className="text-3xl font-bold text-amber-700 tabular-nums">
            {metrics.notCheckedOut}
          </div>
        </div>
      </section>

      {/* Main Grid: Daily Attendance Board + Latest Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Daily Attendance Board (2/3 width on desktop) */}
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-slate-900">
                لوحة الحضور اليومية
              </h2>

              <div className="relative w-full sm:w-64">
                <Search
                  className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث باسم الموظف..."
                  className="w-full h-10 pr-9 pl-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            {/* Interactive Status Filter Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'present', label: 'حاضر' },
                  { id: 'not_checked_out', label: 'لم يسجل الخروج' },
                  { id: 'absent', label: 'غائب' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer min-h-[36px] ${
                    statusFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {employees.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              لا يوجد موظفون مسجلون بعد لعرض لوحة الحضور اليومية.
            </div>
          ) : filteredBoard.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              لا توجد سجلات مطابقة للتصفية الحالية.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">الموظف</th>
                    <th className="py-3 px-4">الحالة</th>
                    <th className="py-3 px-4">الدخول</th>
                    <th className="py-3 px-4">الخروج</th>
                    <th className="py-3 px-4 hidden sm:table-cell">مدة العمل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredBoard.map(({ employee, record, status }) => (
                    <tr
                      key={employee.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {employee.fullName}
                        </div>
                        <div className="text-xs font-mono text-slate-400 tabular-nums">
                          #{employee.code}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <StatusLabel status={status} />
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800 tabular-nums">
                        {record?.checkInTime ?? '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800 tabular-nums">
                        {record?.checkOutTime ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-600 hidden sm:table-cell">
                        {record
                          ? formatDurationArabic(record.durationMinutes)
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Latest Attendance Operations (1/3 width on desktop) */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-slate-900">
              آخر عمليات تسجيل الحضور
            </h2>
          </div>

          {recentOperations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              لم يتم تسجيل أي عمليات حضور أو انصراف بعد.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentOperations.map((op) => (
                <li
                  key={op.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">
                      {op.employeeName}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <span
                        className={
                          op.type === 'checkin'
                            ? 'text-emerald-700 font-medium'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {op.type === 'checkin' ? 'تسجيل دخول' : 'تسجيل خروج'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatDisplayDate(op.date)}
                      </span>
                    </div>
                  </div>
                  <div
                    dir="ltr"
                    className="font-mono text-sm font-semibold text-slate-800 tabular-nums shrink-0"
                  >
                    {op.time}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
