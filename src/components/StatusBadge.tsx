import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { AttendanceStatus } from '../types/attendance';

interface StatusLabelProps {
  status: AttendanceStatus;
}

export function getStatusArabicText(status: AttendanceStatus): string {
  switch (status) {
    case 'present':
      return 'حاضر';
    case 'not_checked_out':
      return 'لم يسجل الخروج';
    case 'absent':
      return 'غائب';
  }
}

export function StatusLabel({ status }: StatusLabelProps) {
  if (status === 'present') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
        <span>حاضر</span>
      </span>
    );
  }

  if (status === 'not_checked_out') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-700 whitespace-nowrap">
        <Clock className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
        <span>لم يسجل الخروج</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-rose-700 whitespace-nowrap">
      <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
      <span>غائب</span>
    </span>
  );
}
