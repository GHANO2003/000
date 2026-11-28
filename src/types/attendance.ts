export type VerificationMethod = 'code' | 'list' | 'qr' | 'biometric';

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  code: string;
  createdAt: number;
  updatedAt: number;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  date: string; // YYYY-MM-DD local device date
  checkInTime: string; // HH:mm
  checkInTimestamp: number;
  checkOutTime: string | null; // HH:mm
  checkOutTimestamp: number | null;
  durationMinutes: number | null;
  verificationMethod: VerificationMethod;
}

export interface AdminAccount {
  id: 'admin';
  username: string;
  passwordHash: string;
  salt: string;
  iterations: number;
  createdAt: number;
  updatedAt: number;
}

export type AttendanceStatus = 'present' | 'not_checked_out' | 'absent';

export interface DailyEmployeeStatus {
  employee: Employee;
  record: AttendanceRecord | null;
  status: AttendanceStatus;
}

export interface ReportRow {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  date: string; // YYYY-MM-DD
  formattedDate: string; // DD/MM/YYYY
  checkInTime: string;
  checkOutTime: string;
  durationText: string;
  statusLabel: string;
  status: AttendanceStatus;
}

export type AppPage =
  | 'home'
  | 'checkin'
  | 'checkout'
  | 'employees'
  | 'logs'
  | 'dashboard';
