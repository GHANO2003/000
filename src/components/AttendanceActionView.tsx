import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Hash,
  LogIn,
  LogOut,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { AttendanceRecord, Employee } from '../types/attendance';
import { recordCheckIn, recordCheckOut } from '../db/attendanceDb';
import { codeVerificationProvider } from '../services/authProviders';
import {
  formatArabicFullDate,
  formatDisplayDate,
  formatDurationArabic,
  formatTimeHHmmss,
  getLocalDateKey,
} from '../utils/dateTime';

interface AttendanceActionViewProps {
  mode: 'checkin' | 'checkout';
  now: Date;
  employees: Employee[];
  todayRecords: AttendanceRecord[];
  onCompleted: () => Promise<void>;
  onBackHome: () => void;
  onGoToEmployees: () => void;
}

export function AttendanceActionView({
  mode,
  now,
  employees,
  todayRecords,
  onCompleted,
  onBackHome,
  onGoToEmployees,
}: AttendanceActionViewProps) {
  const [inputMode, setInputMode] = useState<'code' | 'list'>('code');
  const [codeValue, setCodeValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successRecord, setSuccessRecord] = useState<AttendanceRecord | null>(
    null,
  );

  const isCheckIn = mode === 'checkin';
  const todayKey = getLocalDateKey(now);

  const recordByEmployeeId = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of todayRecords) {
      if (rec.date === todayKey) {
        map.set(rec.employeeId, rec);
      }
    }
    return map;
  }, [todayRecords, todayKey]);

  const matchedByCode = useMemo(() => {
    const clean = codeValue.trim().toLowerCase();
    if (!clean) return null;
    return (
      employees.find((emp) => emp.code.trim().toLowerCase() === clean) ?? null
    );
  }, [codeValue, employees]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (emp) =>
        emp.fullName.toLowerCase().includes(q) ||
        emp.code.toLowerCase().includes(q),
    );
  }, [employees, searchQuery]);

  const activeEmployee: Employee | null = useMemo(() => {
    if (inputMode === 'code') {
      return matchedByCode;
    }
    return employees.find((e) => e.id === selectedEmployeeId) ?? null;
  }, [inputMode, matchedByCode, employees, selectedEmployeeId]);

  const activeTodayRecord = activeEmployee
    ? recordByEmployeeId.get(activeEmployee.id) ?? null
    : null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setSuccessRecord(null);

    let targetEmployee: Employee | null = null;
    if (inputMode === 'code') {
      if (!codeValue.trim()) {
        setError('يرجى إدخال كود الموظف');
        return;
      }
      targetEmployee = await codeVerificationProvider.findEmployee(
        codeValue,
        employees,
      );
      if (!targetEmployee) {
        setError('لم يتم العثور على موظف بهذا الكود');
        return;
      }
    } else {
      targetEmployee =
        employees.find((emp) => emp.id === selectedEmployeeId) ?? null;
      if (!targetEmployee) {
        setError('يرجى اختيار اسم الموظف من القائمة');
        return;
      }
    }

    try {
      setSubmitting(true);
      const saved = isCheckIn
        ? await recordCheckIn(targetEmployee, inputMode)
        : await recordCheckOut(targetEmployee);
      setSuccessRecord(saved);
      setCodeValue('');
      setSelectedEmployeeId('');
      await onCompleted();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل العملية',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-4 sm:py-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer min-h-[44px]"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>العودة للرئيسية</span>
        </button>

        <div className="text-left">
          <span
            dir="ltr"
            className="font-mono text-lg sm:text-xl font-semibold text-slate-900 tabular-nums"
          >
            {formatTimeHHmmss(now)}
          </span>
          <span className="block text-xs text-slate-500">
            {formatArabicFullDate(now)}
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-3 mb-6">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
              isCheckIn
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {isCheckIn ? (
              <LogIn className="w-6 h-6" aria-hidden="true" />
            ) : (
              <LogOut className="w-6 h-6" aria-hidden="true" />
            )}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              {isCheckIn ? 'تسجيل الدخول' : 'تسجيل الخروج'}
            </h1>
            <p className="text-sm text-slate-600">
              {isCheckIn
                ? 'أدخل كودك الخاص أو اختر اسمك لتسجيل وقت الحضور تلقائيًا'
                : 'أدخل كودك الخاص أو اختر اسمك لتسجيل الانصراف وحساب مدة العمل'}
            </p>
          </div>
        </div>

        {employees.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50 px-4">
            <Users className="w-10 h-10 text-slate-400 mx-auto mb-3" aria-hidden="true" />
            <p className="text-base font-semibold text-slate-800">
              لا يوجد موظفون مسجلون حتى الآن
            </p>
            <p className="text-sm text-slate-600 mt-1 mb-5">
              يجب على المدير إضافة الموظفين أولاً ليتمكنوا من تسجيل الدخول والخروج.
            </p>
            <button
              type="button"
              onClick={onGoToEmployees}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer min-h-[44px]"
            >
              الانتقال إلى إدارة الموظفين
            </button>
          </div>
        ) : (
          <>
            {/* Method Switcher */}
            <div
              role="tablist"
              aria-label="طريقة تحديد الموظف"
              className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-xl mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={inputMode === 'code'}
                onClick={() => {
                  setInputMode('code');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer min-h-[44px] ${
                  inputMode === 'code'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Hash className="w-4 h-4" aria-hidden="true" />
                <span>إدخال الكود الخاص</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={inputMode === 'list'}
                onClick={() => {
                  setInputMode('list');
                  setError('');
                }}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer min-h-[44px] ${
                  inputMode === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-4 h-4" aria-hidden="true" />
                <span>اختيار الاسم من القائمة</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {inputMode === 'code' ? (
                <div className="space-y-3">
                  <label
                    htmlFor="employee-code-input"
                    className="block text-sm font-medium text-slate-700"
                  >
                    كود الموظف
                  </label>
                  <input
                    id="employee-code-input"
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={codeValue}
                    onChange={(e) => {
                      setCodeValue(e.target.value);
                      setError('');
                      setSuccessRecord(null);
                    }}
                    placeholder="مثال: 10"
                    autoFocus
                    className="w-full h-14 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-2xl text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                  />

                  {codeValue.trim() && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm flex items-center justify-between gap-4">
                      {matchedByCode ? (
                        <>
                          <div>
                            <span className="text-slate-500">الموظف: </span>
                            <strong className="text-slate-900">
                              {matchedByCode.fullName}
                            </strong>
                          </div>
                          <div className="text-xs text-slate-600 tabular-nums">
                            {activeTodayRecord
                              ? activeTodayRecord.checkOutTime
                                ? `تم تسجيل الدخول (${activeTodayRecord.checkInTime}) والخروج (${activeTodayRecord.checkOutTime})`
                                : `مسجل دخول اليوم الساعة ${activeTodayRecord.checkInTime}`
                              : 'لم يسجل دخول اليوم بعد'}
                          </div>
                        </>
                      ) : (
                        <span className="text-slate-500">
                          لا يوجد موظف مطابق لهذا الكود
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث باسم الموظف أو الكود..."
                      className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    />
                  </div>

                  <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {filteredEmployees.length === 0 ? (
                      <div className="p-6 text-center text-sm text-slate-500">
                        لا توجد نتائج مطابقة للبحث
                      </div>
                    ) : (
                      filteredEmployees.map((emp) => {
                        const rec = recordByEmployeeId.get(emp.id);
                        const isSelected = selectedEmployeeId === emp.id;
                        return (
                          <button
                            key={emp.id}
                            type="button"
                            onClick={() => {
                              setSelectedEmployeeId(emp.id);
                              setError('');
                              setSuccessRecord(null);
                            }}
                            className={`w-full px-4 py-3.5 flex items-center justify-between gap-4 text-right transition-colors cursor-pointer min-h-[56px] ${
                              isSelected
                                ? 'bg-teal-50 text-teal-950'
                                : 'bg-white hover:bg-slate-50 text-slate-900'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? 'border-teal-700 bg-teal-700'
                                    : 'border-slate-300'
                                }`}
                              >
                                {isSelected && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                )}
                              </span>
                              <span className="font-semibold truncate">
                                {emp.fullName}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 text-xs shrink-0 tabular-nums">
                              {rec ? (
                                rec.checkOutTime ? (
                                  <span className="text-emerald-700 font-medium">
                                    دخول {rec.checkInTime} · خروج {rec.checkOutTime}
                                  </span>
                                ) : (
                                  <span className="text-amber-700 font-medium">
                                    دخول {rec.checkInTime}
                                  </span>
                                )
                              ) : (
                                <span className="text-slate-400">غير مسجل اليوم</span>
                              )}
                              <span
                                dir="ltr"
                                className="font-mono text-slate-500"
                              >
                                #{emp.code}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-sm text-rose-800"
                >
                  <AlertCircle
                    className="w-5 h-5 text-rose-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              {successRecord && (
                <div
                  role="status"
                  className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2"
                >
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
                    <CheckCircle2
                      className="w-5 h-5 text-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {isCheckIn
                        ? 'تم تسجيل الدخول بنجاح'
                        : 'تم تسجيل الخروج بنجاح'}
                    </span>
                  </div>
                  <p className="text-sm text-emerald-950 font-medium leading-relaxed tabular-nums">
                    {successRecord.employeeName} —{' '}
                    {formatDisplayDate(successRecord.date)} — الدخول{' '}
                    {successRecord.checkInTime}
                    {successRecord.checkOutTime
                      ? ` — الخروج ${successRecord.checkOutTime} — مدة العمل ${formatDurationArabic(successRecord.durationMinutes)}`
                      : ''}
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full h-14 rounded-xl text-white font-bold text-base transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 ${
                  isCheckIn
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {isCheckIn ? (
                  <LogIn className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <LogOut className="w-5 h-5 text-amber-400" aria-hidden="true" />
                )}
                <span>
                  {submitting
                    ? 'جاري التسجيل...'
                    : isCheckIn
                      ? 'تسجيل الدخول'
                      : 'تسجيل الخروج'}
                </span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
