const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function formatDisplayDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-');
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

export function formatArabicFullDate(date: Date): string {
  const weekday = ARABIC_WEEKDAYS[date.getDay()];
  const day = date.getDate();
  const month = ARABIC_MONTHS[date.getMonth()];
  const year = date.getFullYear();
  return `${weekday}، ${day} ${month} ${year}`;
}

export function formatTimeHHmm(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatTimeHHmmss(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function formatDurationArabic(minutes: number | null): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) {
    return '—';
  }
  const safeMinutes = Math.max(0, Math.round(minutes));
  if (safeMinutes === 0) {
    return 'أقل من دقيقة';
  }

  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;

  const formatHours = (h: number): string => {
    if (h === 1) return 'ساعة واحدة';
    if (h === 2) return 'ساعتان';
    if (h >= 3 && h <= 10) return `${h} ساعات`;
    return `${h} ساعة`;
  };

  const formatMinutes = (m: number): string => {
    if (m === 1) return 'دقيقة واحدة';
    if (m === 2) return 'دقيقتان';
    if (m >= 3 && m <= 10) return `${m} دقائق`;
    return `${m} دقيقة`;
  };

  if (hours > 0 && mins > 0) {
    return `${formatHours(hours)} و${formatMinutes(mins)}`;
  }
  if (hours > 0) {
    return formatHours(hours);
  }
  return formatMinutes(mins);
}

export function getWeekRange(referenceDateKey: string): {
  startKey: string;
  endKey: string;
} {
  const ref = parseDateKey(referenceDateKey);
  // Week starts on Saturday (6) -> Sunday (0) ... Friday (5)
  const day = ref.getDay();
  const diffToSaturday = (day + 1) % 7;
  const start = new Date(ref);
  start.setDate(ref.getDate() - diffToSaturday);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return {
    startKey: getLocalDateKey(start),
    endKey: getLocalDateKey(end),
  };
}

export function getMonthRange(yearMonth: string): {
  startKey: string;
  endKey: string;
  label: string;
} {
  const [yStr, mStr] = yearMonth.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = Number(mStr) || new Date().getMonth() + 1;
  const start = new Date(year, month - 1, 1, 12, 0, 0);
  const end = new Date(year, month, 0, 12, 0, 0);
  return {
    startKey: getLocalDateKey(start),
    endKey: getLocalDateKey(end),
    label: `${ARABIC_MONTHS[month - 1]} ${year}`,
  };
}

export function enumerateDateKeys(startKey: string, endKey: string): string[] {
  const result: string[] = [];
  const current = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  while (current <= end) {
    result.push(getLocalDateKey(current));
    current.setDate(current.getDate() + 1);
  }
  return result;
}
