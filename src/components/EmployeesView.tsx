import React, { useMemo, useState } from 'react';
import {
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Employee } from '../types/attendance';
import {
  addEmployee,
  deleteEmployee,
  generateNextEmployeeCode,
  updateEmployee,
} from '../db/attendanceDb';
import { formatDisplayDate, getLocalDateKey } from '../utils/dateTime';

interface EmployeesViewProps {
  employees: Employee[];
  onChanged: () => Promise<void>;
}

export function EmployeesView({ employees, onChanged }: EmployeesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (emp) =>
        emp.fullName.toLowerCase().includes(q) ||
        emp.code.toLowerCase().includes(q),
    );
  }, [employees, searchQuery]);

  const openAddModal = async () => {
    setEditingEmployee(null);
    setFirstName('');
    setLastName('');
    setFormError('');
    const nextCode = await generateNextEmployeeCode();
    setPreviewCode(nextCode);
    setIsFormOpen(true);
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp);
    setFirstName(emp.firstName);
    setLastName(emp.lastName);
    setPreviewCode(emp.code);
    setFormError('');
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingEmployee(null);
    setFormError('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!firstName.trim() || !lastName.trim()) {
      setFormError('يرجى إدخال الاسم واللقب');
      return;
    }

    try {
      setSaving(true);
      if (editingEmployee) {
        await updateEmployee(editingEmployee.id, firstName, lastName);
      } else {
        await addEmployee(firstName, lastName);
      }
      await onChanged();
      closeFormModal();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'تعذر حفظ بيانات الموظف',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await deleteEmployee(deleteTarget.id);
      await onChanged();
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-4 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            إدارة الموظفين
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            إضافة الموظفين بالاسم واللقب مع توليد كود تلقائي فريد لكل موظف
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors cursor-pointer min-h-[44px] shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>إضافة موظف جديد</span>
        </button>
      </div>

      {/* Search & Count Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
            className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
          />
        </div>

        <div className="text-sm text-slate-600 shrink-0 tabular-nums">
          العدد المعروض:{' '}
          <strong className="text-slate-900">{filteredEmployees.length}</strong>{' '}
          من أصل <strong className="text-slate-900">{employees.length}</strong>
        </div>
      </div>

      {/* Employees Table / Empty State */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {employees.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-slate-900">
              قائمة الموظفين فارغة
            </h2>
            <p className="text-sm text-slate-600 mt-1 mb-6">
              أضف أول موظف الآن ليحصل على كود خاص ويمكنه تسجيل الحضور والانصراف.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer min-h-[44px]"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>إضافة موظف</span>
            </button>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500">
            لا يوجد موظف مطابق لكلمة البحث
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4 sm:px-6">الكود</th>
                  <th className="py-3.5 px-4 sm:px-6">الاسم</th>
                  <th className="py-3.5 px-4 sm:px-6">اللقب</th>
                  <th className="py-3.5 px-4 sm:px-6 hidden sm:table-cell">
                    تاريخ الإضافة
                  </th>
                  <th className="py-3.5 px-4 sm:px-6 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3.5 px-4 sm:px-6 font-mono font-semibold text-teal-800 tabular-nums">
                      {emp.code}
                    </td>
                    <td className="py-3.5 px-4 sm:px-6 font-semibold text-slate-900">
                      {emp.firstName}
                    </td>
                    <td className="py-3.5 px-4 sm:px-6 font-medium text-slate-800">
                      {emp.lastName}
                    </td>
                    <td className="py-3.5 px-4 sm:px-6 text-slate-500 tabular-nums hidden sm:table-cell">
                      {formatDisplayDate(getLocalDateKey(new Date(emp.createdAt)))}
                    </td>
                    <td className="py-2.5 px-4 sm:px-6">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(emp)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer min-h-[40px]"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(emp)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer min-h-[40px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="employee-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 shadow-lg">
            <div className="flex items-center justify-between mb-5">
              <h2
                id="employee-modal-title"
                className="font-display text-xl font-bold text-slate-900"
              >
                {editingEmployee ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}
              </h2>
              <button
                type="button"
                onClick={closeFormModal}
                aria-label="إغلاق"
                className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-sm text-slate-600">
                  {editingEmployee
                    ? 'الرمز الخاص بالموظف (ثابت لا يتغير)'
                    : 'الرمز التلقائي الخاص بالموظف (ثابت)'}
                </span>
                <span
                  dir="ltr"
                  className="font-mono text-base font-bold text-teal-800 tabular-nums"
                >
                  {previewCode}
                </span>
              </div>

              <div>
                <label
                  htmlFor="emp-first-name"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  الاسم
                </label>
                <input
                  id="emp-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="مثال: أحمد"
                  autoFocus
                  className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="emp-last-name"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  اللقب
                </label>
                <input
                  id="emp-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="مثال: محمد"
                  className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeFormModal}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer min-h-[44px]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer min-h-[44px]"
                >
                  {saving
                    ? 'جاري الحفظ...'
                    : editingEmployee
                      ? 'حفظ التعديلات'
                      : 'إضافة الموظف'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 shadow-lg space-y-4">
            <h2
              id="delete-modal-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              تأكيد حذف الموظف
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              هل أنت متأكد من حذف الموظف{' '}
              <strong className="text-slate-900">{deleteTarget.fullName}</strong>{' '}
              (كود <span className="font-mono">{deleteTarget.code}</span>)؟ لن
              يتمكن من تسجيل الدخول بعد الحذف، مع بقاء السجلات السابقة محفوظة.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer min-h-[44px]"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer min-h-[44px]"
              >
                {deleting ? 'جاري الحذف...' : 'حذف الموظف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
