import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, ArrowRight } from 'lucide-react';
import { authenticateAdmin, setupAdminAccount } from '../db/attendanceDb';

interface AdminAuthGateProps {
  hasAdminAccount: boolean;
  targetLabel: string;
  onAuthenticated: () => void;
  onAdminCreated: () => void;
  onBackHome: () => void;
}

export function AdminAuthGate({
  hasAdminAccount,
  targetLabel,
  onAuthenticated,
  onAdminCreated,
  onBackHome,
}: AdminAuthGateProps) {
  const [username, setUsername] = useState('المدير');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 4) {
      setError('يجب أن تتكون كلمة المرور من 4 أحرف على الأقل');
      return;
    }
    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين');
      return;
    }

    try {
      setSubmitting(true);
      await setupAdminAccount(username, password);
      onAdminCreated();
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء إنشاء الحساب');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!password) {
      setError('يرجى إدخال كلمة المرور');
      return;
    }

    try {
      setSubmitting(true);
      const result = await authenticateAdmin(password);
      if (!result.valid) {
        setError('كلمة المرور غير صحيحة');
        return;
      }
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر التحقق من كلمة المرور');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8 sm:py-12">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer min-h-[40px]"
      >
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
        <span>العودة إلى الرئيسية</span>
      </button>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mb-5">
          {hasAdminAccount ? (
            <Lock className="w-6 h-6 text-slate-800" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-6 h-6 text-teal-700" aria-hidden="true" />
          )}
        </div>

        {hasAdminAccount ? (
          <>
            <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
              دخول المدير المطلوب
            </h1>
            <p className="text-sm text-slate-600 mb-6">
              قسم <span className="font-semibold text-slate-800">{targetLabel}</span> محمي بكلمة مرور المدير لحماية بيانات الموظفين والسجلات.
            </p>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-login-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  كلمة مرور المدير
                </label>
                <div className="relative">
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="أدخل كلمة المرور"
                    autoFocus
                    className="w-full h-12 pr-4 pl-11 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'جاري التحقق...' : 'فتح قسم الإدارة'}</span>
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
              إعداد حساب المدير لأول مرة
            </h1>
            <p className="text-sm text-slate-600 mb-6">
              أنشئ كلمة مرور خاصة بالمدير لحماية إدارة الموظفين وسجلات الحضور والتقارير على هذا الجهاز.
            </p>

            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-setup-name"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  اسم المسؤول
                </label>
                <input
                  id="admin-setup-name"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="المدير"
                  className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 text-base"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-setup-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  كلمة المرور
                </label>
                <div className="relative">
                  <input
                    id="admin-setup-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="4 أحرف على الأقل"
                    autoFocus
                    className="w-full h-12 pr-4 pl-11 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-setup-confirm"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  تأكيد كلمة المرور
                </label>
                <input
                  id="admin-setup-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="أعد إدخال كلمة المرور"
                  className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 text-base"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'جاري الحفظ...' : 'إنشاء حساب المدير والمتابعة'}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
