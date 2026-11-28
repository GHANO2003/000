import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Search,
  X,
} from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  Employee,
  ReportRow,
} from '../types/attendance';
import { StatusLabel, getStatusArabicText } from './StatusBadge';
import { PrintableReport } from './PrintableReport';
import {
  exportAttendanceToExcel,
  exportReportElementToPdf,
} from '../services/reportExporter';
import {
  exportLocalBackup,
  updateAdminPassword,
} from '../db/attendanceDb';
import {
  enumerateDateKeys,
  formatDisplayDate,
  formatDurationArabic,
  formatTimeHHmm,
  getLocalDateKey,
  getMonthRange,
  getWeekRange,
} from '../utils/dateTime';

interface AttendanceLogsViewProps {
  now: Date;
  employees: Employee[];
  allAttendance: AttendanceRecord[];
}

type PeriodMode = 'daily' | 'weekly' | 'monthly';

export function AttendanceLogsView({
  now,
  employees,
  allAttendance,
}: AttendanceLogsViewProps) {
  const todayKey = getLocalDateKey(now);
  const currentMonth = todayKey.slice(0, 7);

  const [periodMode, setPeriodMode] = useState<PeriodMode>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>(
    'all',
  );
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState('');

  // Change Password Modal
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const reportRef = useRef<HTMLDivElement | null>(null);

  const periodRange = useMemo(() => {
    if (periodMode === 'daily') {
      return {
        startKey: selectedDate,
        endKey: selectedDate,
        label: `يوم ${formatDisplayDate(selectedDate)}`,
      };
    }
    if (periodMode === 'weekly') {
      const week = getWeekRange(selectedDate);
      return {
        startKey: week.startKey,
        endKey: week.endKey,
        label: `الأسبوع من ${formatDisplayDate(week.startKey)} إلى ${formatDisplayDate(week.endKey)}`,
      };
    }
    const month = getMonthRange(selectedMonth);
    return {
      startKey: month.startKey,
      endKey: month.endKey,
      label: `شهر ${month.label}`,
    };
  }, [periodMode, selectedDate, selectedMonth]);

  // Index attendance by employeeId + date
  const attendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of allAttendance) {
      map.set(`${rec.employeeId}__${rec.date}`, rec);
    }
    return map;
  }, [allAttendance]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (emp) =>
        emp.fullName.toLowerCase().includes(q) ||
        emp.code.toLowerCase().includes(q),
    );
  }, [employees, searchQuery]);

  // Dates within period up to today (do not mark future days as absent)
  const eligiblePeriodDays = useMemo(() => {
    const cappedEnd =
      periodRange.endKey > todayKey ? todayKey : periodRange.endKey;
    if (periodRange.startKey > cappedEnd) {
      return [];
    }
    return enumerateDateKeys(periodRange.startKey, cappedEnd);
  }, [periodRange.startKey, periodRange.endKey, todayKey]);

  // Build rows & per-employee stats
  const { reportRows, employeeStats } = useMemo(() => {
    const rows: ReportRow[] = [];
    const stats: {
      employee: Employee;
      presentDays: number;
      absentDays: number;
      totalMinutes: number;
    }[] = [];

    // Sort days descending (most recent first)
    const daysDesc = [...eligiblePeriodDays].sort((a, b) =>
      b.localeCompare(a),
    );

    for (const emp of filteredEmployees) {
      const empCreatedKey = getLocalDateKey(new Date(emp.createdAt));
      let presentDays = 0;
      let absentDays = 0;
      let totalMinutes = 0;

      for (const dayKey of daysDesc) {
        const rec = attendanceMap.get(`${emp.id}__${dayKey}`);
        // Only evaluate days from when employee existed OR if an explicit record exists
        if (!rec && dayKey < empCreatedKey) {
          continue;
        }

        let status: AttendanceStatus = 'absent';
        if (rec) {
          status = rec.checkOutTime ? 'present' : 'not_checked_out';
          presentDays += 1;
          if (rec.durationMinutes !== null) {
            totalMinutes += rec.durationMinutes;
          }
        } else {
          absentDays += 1;
        }

        if (statusFilter === 'all' || statusFilter === status) {
          rows.push({
            employeeId: emp.id,
            employeeName: emp.fullName,
            employeeCode: emp.code,
            date: dayKey,
            formattedDate: formatDisplayDate(dayKey),
            checkInTime: rec?.checkInTime ?? '—',
            checkOutTime: rec?.checkOutTime ?? '—',
            durationText: rec
              ? formatDurationArabic(rec.durationMinutes)
              : '—',
            statusLabel: getStatusArabicText(status),
            status,
          });
        }
      }

      stats.push({
        employee: emp,
        presentDays,
        absentDays,
        totalMinutes,
      });
    }

    // Also include any historical records for deleted employees within period
    const activeIds = new Set(employees.map((e) => e.id));
    const q = searchQuery.trim().toLowerCase();
    for (const rec of allAttendance) {
      if (activeIds.has(rec.employeeId)) continue;
      if (rec.date < periodRange.startKey || rec.date > periodRange.endKey) {
        continue;
      }
      if (
        q &&
        !rec.employeeName.toLowerCase().includes(q) &&
        !rec.employeeCode.toLowerCase().includes(q)
      ) {
        continue;
      }
      const status: AttendanceStatus = rec.checkOutTime
        ? 'present'
        : 'not_checked_out';
      if (statusFilter === 'all' || statusFilter === status) {
        rows.push({
          employeeId: rec.employeeId,
          employeeName: `${rec.employeeName} (محذوف)`,
          employeeCode: rec.employeeCode,
          date: rec.date,
          formattedDate: formatDisplayDate(rec.date),
          checkInTime: rec.checkInTime,
          checkOutTime: rec.checkOutTime ?? '—',
          durationText: formatDurationArabic(rec.durationMinutes),
          statusLabel: getStatusArabicText(status),
          status,
        });
      }
    }

    rows.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return a.employeeName.localeCompare(b.employeeName, 'ar');
    });

    return { reportRows: rows, employeeStats: stats };
  }, [
    eligiblePeriodDays,
    filteredEmployees,
    attendanceMap,
    statusFilter,
    employees,
    allAttendance,
    periodRange.startKey,
    periodRange.endKey,
    searchQuery,
  ]);

  const summaryCounts = useMemo(() => {
    let presentCount = 0;
    let notCheckedOutCount = 0;
    let absentCount = 0;
    for (const row of reportRows) {
      if (row.status === 'present') presentCount += 1;
      else if (row.status === 'not_checked_out') notCheckedOutCount += 1;
      else absentCount += 1;
    }
    return { presentCount, notCheckedOutCount, absentCount };
  }, [reportRows]);

  const handleExportExcel = () => {
    setExportError('');
    if (reportRows.length === 0) {
      setExportError('لا توجد سجلات لتصديرها في الفترة المحددة');
      return;
    }
    exportAttendanceToExcel(
      reportRows,
      `تقرير-الحضور-${periodRange.startKey}`,
    );
  };

  const handleExportPdf = async () => {
    setExportError('');
    if (reportRows.length === 0) {
      setExportError('لا توجد سجلات لتصديرها في الفترة المحددة');
      return;
    }
    if (!reportRef.current) return;

    try {
      setExportingPdf(true);
      await exportReportElementToPdf(
        reportRef.current,
        `تقرير-الحضور-${periodRange.startKey}`,
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'تعذر تصدير ملف PDF',
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleBackupDownload = async () => {
    const backup = await exportLocalBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');

    if (newPwd.length < 4) {
      setPwdError('يجب أن تتكون كلمة المرور الجديدة من 4 أحرف على الأقل');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('كلمتا المرور غير متطابقتين');
      return;
    }

    try {
      setSavingPwd(true);
      await updateAdminPassword(currentPwd, newPwd);
      setPwdSuccess('تم تحديث كلمة مرور المدير بنجاح');
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } catch (err) {
      setPwdError(
        err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور',
      );
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-4 sm:py-8 space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            سجل الحضور والتقارير
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            استعراض السجلات اليومية والأسبوعية والشهرية وحساب أيام الحضور والغياب والتصدير
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors cursor-pointer min-h-[44px]"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>تصدير Excel</span>
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer min-h-[44px]"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>{exportingPdf ? 'جاري التجهيز...' : 'تصدير PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handleBackupDownload}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors cursor-pointer min-h-[44px]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>نسخ احتياطي</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPwdError('');
              setPwdSuccess('');
              setIsPasswordModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors cursor-pointer min-h-[44px]"
          >
            <KeyRound className="w-4 h-4" aria-hidden="true" />
            <span>كلمة المرور</span>
          </button>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700"
        >
          {exportError}
        </div>
      )}

      {/* Filters Toolbar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Period Mode Selector */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            {(
              [
                { id: 'daily', label: 'يوم محدد' },
                { id: 'weekly', label: 'سجل أسبوعي' },
                { id: 'monthly', label: 'سجل شهري' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setPeriodMode(mode.id)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer min-h-[40px] ${
                  periodMode === mode.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* Date / Month Picker */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Calendar className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <span>{periodRange.label}</span>
            </div>

            {periodMode === 'monthly' ? (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="اختر الشهر"
                className="h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            ) : (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="اختر التاريخ"
                className="h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="البحث باسم الموظف أو الكود..."
              className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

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
      </section>

      {/* Per-Employee Attendance & Absence Days Summary */}
      {employeeStats.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">
              ملخص أيام الحضور والغياب ({periodRange.label})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 sm:px-5">اسم الموظف</th>
                  <th className="py-3 px-4 sm:px-5">الكود</th>
                  <th className="py-3 px-4 sm:px-5">أيام الحضور</th>
                  <th className="py-3 px-4 sm:px-5">أيام الغياب</th>
                  <th className="py-3 px-4 sm:px-5">إجمالي ساعات العمل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {employeeStats.map((stat) => (
                  <tr key={stat.employee.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 sm:px-5 font-semibold text-slate-900">
                      {stat.employee.fullName}
                    </td>
                    <td className="py-3 px-4 sm:px-5 font-mono text-slate-600 tabular-nums">
                      {stat.employee.code}
                    </td>
                    <td className="py-3 px-4 sm:px-5 font-semibold text-emerald-700 tabular-nums">
                      {stat.presentDays}
                    </td>
                    <td className="py-3 px-4 sm:px-5 font-semibold text-rose-700 tabular-nums">
                      {stat.absentDays}
                    </td>
                    <td className="py-3 px-4 sm:px-5 text-slate-700">
                      {stat.totalMinutes > 0
                        ? formatDurationArabic(stat.totalMinutes)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Detailed Attendance Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            جدول السجل التفصيلي
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
            <span>
              حاضر: <strong className="text-emerald-700">{summaryCounts.presentCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              لم يسجل الخروج:{' '}
              <strong className="text-amber-700">
                {summaryCounts.notCheckedOutCount}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              غائب: <strong className="text-rose-700">{summaryCounts.absentCount}</strong>
            </span>
          </div>
        </div>

        {reportRows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            لا توجد سجلات حضور في الفترة أو التصفية المحددة.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4 sm:px-5">اسم الموظف</th>
                  <th className="py-3.5 px-4 sm:px-5">التاريخ</th>
                  <th className="py-3.5 px-4 sm:px-5">وقت الدخول</th>
                  <th className="py-3.5 px-4 sm:px-5">وقت الخروج</th>
                  <th className="py-3.5 px-4 sm:px-5">مدة العمل</th>
                  <th className="py-3.5 px-4 sm:px-5">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {reportRows.map((row, idx) => (
                  <tr
                    key={`${row.employeeId}_${row.date}_${idx}`}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3.5 px-4 sm:px-5 font-semibold text-slate-900">
                      {row.employeeName}
                    </td>
                    <td className="py-3.5 px-4 sm:px-5 text-slate-700 tabular-nums">
                      {row.formattedDate}
                    </td>
                    <td className="py-3.5 px-4 sm:px-5 font-mono text-slate-800 tabular-nums">
                      {row.checkInTime}
                    </td>
                    <td className="py-3.5 px-4 sm:px-5 font-mono text-slate-800 tabular-nums">
                      {row.checkOutTime}
                    </td>
                    <td className="py-3.5 px-4 sm:px-5 text-slate-700">
                      {row.durationText}
                    </td>
                    <td className="py-3.5 px-4 sm:px-5">
                      <StatusLabel status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Offscreen Print Layout for PDF Export */}
      <PrintableReport
        reportRef={reportRef}
        title="تقرير حضور وانصراف الموظفين"
        periodLabel={periodRange.label}
        generatedAtLabel={`${formatDisplayDate(todayKey)} ${formatTimeHHmm(now)}`}
        rows={reportRows}
        summary={summaryCounts}
      />

      {/* Change Password Modal */}
      {isPasswordModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwd-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-lg">
            <div className="flex items-center justify-between mb-5">
              <h2
                id="pwd-modal-title"
                className="font-display text-lg font-bold text-slate-900"
              >
                تغيير كلمة مرور المدير
              </h2>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                aria-label="إغلاق"
                className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label
                  htmlFor="current-pwd"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  كلمة المرور الحالية
                </label>
                <input
                  id="current-pwd"
                  type="password"
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="new-pwd"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  كلمة المرور الجديدة
                </label>
                <input
                  id="new-pwd"
                  type="password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  placeholder="4 أحرف على الأقل"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-new-pwd"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  تأكيد كلمة المرور الجديدة
                </label>
                <input
                  id="confirm-new-pwd"
                  type="password"
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              {pwdError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700"
                >
                  {pwdError}
                </div>
              )}

              {pwdSuccess && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700"
                >
                  {pwdSuccess}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer min-h-[44px]"
                >
                  إغلاق
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer min-h-[44px]"
                >
                  {savingPwd ? 'جاري التحديث...' : 'حفظ كلمة المرور'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
