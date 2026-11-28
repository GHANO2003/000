import {
  AdminAccount,
  AttendanceRecord,
  Employee,
  VerificationMethod,
} from '../types/attendance';
import {
  generateSaltHex,
  hashPassword,
  verifyPassword,
} from '../services/cryptoService';
import { formatTimeHHmm, getLocalDateKey } from '../utils/dateTime';

const DB_NAME = 'employee_attendance_local_db';
const DB_VERSION = 1;

const STORE_EMPLOYEES = 'employees';
const STORE_ATTENDANCE = 'attendance';
const STORE_AUTH = 'auth';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_EMPLOYEES)) {
        const empStore = db.createObjectStore(STORE_EMPLOYEES, { keyPath: 'id' });
        empStore.createIndex('code', 'code', { unique: true });
        empStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_ATTENDANCE)) {
        const attStore = db.createObjectStore(STORE_ATTENDANCE, {
          keyPath: 'id',
        });
        attStore.createIndex('date', 'date', { unique: false });
        attStore.createIndex('employeeId', 'employeeId', { unique: false });
        attStore.createIndex('employee_date', ['employeeId', 'date'], {
          unique: true,
        });
      }

      if (!db.objectStoreNames.contains(STORE_AUTH)) {
        db.createObjectStore(STORE_AUTH, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('تعذر فتح قاعدة البيانات المحلية'));
  });
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('خطأ في معاملة قاعدة البيانات'));
    tx.onabort = () => reject(tx.error ?? new Error('تم إلغاء معاملة قاعدة البيانات'));
  });
}

// ---------- Employees ----------

export async function getAllEmployees(): Promise<Employee[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EMPLOYEES, 'readonly');
  const store = tx.objectStore(STORE_EMPLOYEES);
  const items = await reqToPromise(store.getAll());
  db.close();
  return (items as Employee[]).sort((a, b) => a.createdAt - b.createdAt);
}

export async function generateNextEmployeeCode(): Promise<string> {
  const [employees, attendance] = await Promise.all([
    getAllEmployees(),
    getAllAttendance(),
  ]);

  // Keep track of all currently used and historically assigned codes so codes are permanent and never reused
  const usedCodes = new Set<string>();
  for (const emp of employees) {
    usedCodes.add(emp.code.trim());
  }
  for (const rec of attendance) {
    if (rec.employeeCode) {
      usedCodes.add(rec.employeeCode.trim());
    }
  }

  // Primary pool: 10..99 (strictly 2 digits, easy to enter)
  for (let n = 10; n <= 99; n++) {
    const code = String(n);
    if (!usedCodes.has(code)) {
      return code;
    }
  }

  // Secondary 2-digit pool: 01..09, 00
  for (let n = 1; n <= 9; n++) {
    const code = String(n).padStart(2, '0');
    if (!usedCodes.has(code)) {
      return code;
    }
  }
  if (!usedCodes.has('00')) {
    return '00';
  }

  // Overflow fallback if more than 100 distinct employees are ever created
  let fallback = 100;
  while (usedCodes.has(String(fallback))) {
    fallback += 1;
  }
  return String(fallback);
}

export async function addEmployee(
  firstName: string,
  lastName: string,
): Promise<Employee> {
  const cleanFirst = firstName.trim();
  const cleanLast = lastName.trim();
  if (!cleanFirst || !cleanLast) {
    throw new Error('يرجى إدخال اسم ولقب الموظف بالكامل');
  }

  const code = await generateNextEmployeeCode();
  const now = Date.now();
  const employee: Employee = {
    id: createId('emp'),
    firstName: cleanFirst,
    lastName: cleanLast,
    fullName: `${cleanFirst} ${cleanLast}`,
    code,
    createdAt: now,
    updatedAt: now,
  };

  const db = await openDatabase();
  const tx = db.transaction(STORE_EMPLOYEES, 'readwrite');
  tx.objectStore(STORE_EMPLOYEES).add(employee);
  await txDone(tx);
  db.close();
  return employee;
}

export async function updateEmployee(
  id: string,
  firstName: string,
  lastName: string,
): Promise<Employee> {
  const cleanFirst = firstName.trim();
  const cleanLast = lastName.trim();
  if (!cleanFirst || !cleanLast) {
    throw new Error('يرجى إدخال اسم ولقب الموظف بالكامل');
  }

  const db = await openDatabase();
  const tx = db.transaction([STORE_EMPLOYEES, STORE_ATTENDANCE], 'readwrite');
  const empStore = tx.objectStore(STORE_EMPLOYEES);
  const existing = (await reqToPromise(empStore.get(id))) as Employee | undefined;
  if (!existing) {
    db.close();
    throw new Error('الموظف غير موجود');
  }

  // Keep employee code strictly immutable on edit
  const updated: Employee = {
    ...existing,
    code: existing.code,
    firstName: cleanFirst,
    lastName: cleanLast,
    fullName: `${cleanFirst} ${cleanLast}`,
    updatedAt: Date.now(),
  };

  empStore.put(updated);

  // Sync employee name on existing attendance records
  const attStore = tx.objectStore(STORE_ATTENDANCE);
  const index = attStore.index('employeeId');
  const records = (await reqToPromise(index.getAll(id))) as AttendanceRecord[];
  for (const rec of records) {
    attStore.put({ ...rec, employeeName: updated.fullName });
  }

  await txDone(tx);
  db.close();
  return updated;
}

export async function deleteEmployee(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EMPLOYEES, 'readwrite');
  tx.objectStore(STORE_EMPLOYEES).delete(id);
  await txDone(tx);
  db.close();
}

// ---------- Attendance ----------

export async function getAllAttendance(): Promise<AttendanceRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_ATTENDANCE, 'readonly');
  const items = await reqToPromise(tx.objectStore(STORE_ATTENDANCE).getAll());
  db.close();
  return (items as AttendanceRecord[]).sort(
    (a, b) => b.checkInTimestamp - a.checkInTimestamp,
  );
}

export async function getAttendanceByDate(
  dateKey: string,
): Promise<AttendanceRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_ATTENDANCE, 'readonly');
  const index = tx.objectStore(STORE_ATTENDANCE).index('date');
  const items = await reqToPromise(index.getAll(dateKey));
  db.close();
  return (items as AttendanceRecord[]).sort(
    (a, b) => b.checkInTimestamp - a.checkInTimestamp,
  );
}

export async function recordCheckIn(
  employee: Employee,
  verificationMethod: VerificationMethod = 'list',
): Promise<AttendanceRecord> {
  const now = new Date();
  const dateKey = getLocalDateKey(now);
  const timeStr = formatTimeHHmm(now);
  const nowTs = now.getTime();

  const db = await openDatabase();
  const tx = db.transaction(STORE_ATTENDANCE, 'readwrite');
  const store = tx.objectStore(STORE_ATTENDANCE);
  const compositeIndex = store.index('employee_date');
  const existing = (await reqToPromise(
    compositeIndex.get([employee.id, dateKey]),
  )) as AttendanceRecord | undefined;

  if (existing) {
    db.close();
    throw new Error(
      `الموظف ${employee.fullName} مسجل حضوره بالفعل اليوم الساعة ${existing.checkInTime}`,
    );
  }

  const record: AttendanceRecord = {
    id: createId('att'),
    employeeId: employee.id,
    employeeName: employee.fullName,
    employeeCode: employee.code,
    date: dateKey,
    checkInTime: timeStr,
    checkInTimestamp: nowTs,
    checkOutTime: null,
    checkOutTimestamp: null,
    durationMinutes: null,
    verificationMethod,
  };

  store.add(record);
  await txDone(tx);
  db.close();
  return record;
}

export async function recordCheckOut(
  employee: Employee,
): Promise<AttendanceRecord> {
  const now = new Date();
  const dateKey = getLocalDateKey(now);
  const timeStr = formatTimeHHmm(now);
  const nowTs = now.getTime();

  const db = await openDatabase();
  const tx = db.transaction(STORE_ATTENDANCE, 'readwrite');
  const store = tx.objectStore(STORE_ATTENDANCE);
  const compositeIndex = store.index('employee_date');
  const existing = (await reqToPromise(
    compositeIndex.get([employee.id, dateKey]),
  )) as AttendanceRecord | undefined;

  if (!existing) {
    db.close();
    throw new Error(
      `لا يمكن تسجيل الخروج قبل تسجيل الدخول اليوم للموظف ${employee.fullName}`,
    );
  }

  if (existing.checkOutTimestamp !== null) {
    db.close();
    throw new Error(
      `تم تسجيل خروج ${employee.fullName} مسبقًا اليوم الساعة ${existing.checkOutTime}`,
    );
  }

  const durationMinutes = Math.max(
    0,
    Math.round((nowTs - existing.checkInTimestamp) / 60000),
  );

  const updated: AttendanceRecord = {
    ...existing,
    checkOutTime: timeStr,
    checkOutTimestamp: nowTs,
    durationMinutes,
  };

  store.put(updated);
  await txDone(tx);
  db.close();
  return updated;
}

// ---------- Admin Security ----------

export async function getAdminAccount(): Promise<AdminAccount | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_AUTH, 'readonly');
  const account = (await reqToPromise(
    tx.objectStore(STORE_AUTH).get('admin'),
  )) as AdminAccount | undefined;
  db.close();
  return account ?? null;
}

export async function setupAdminAccount(
  username: string,
  password: string,
): Promise<AdminAccount> {
  const cleanUser = username.trim() || 'المدير';
  if (password.length < 4) {
    throw new Error('يجب أن تتكون كلمة المرور من 4 أحرف على الأقل');
  }

  const existing = await getAdminAccount();
  if (existing) {
    throw new Error('حساب المدير مُعدّ بالفعل');
  }

  const salt = generateSaltHex();
  const iterations = 120000;
  const passwordHash = await hashPassword(password, salt, iterations);
  const now = Date.now();

  const account: AdminAccount = {
    id: 'admin',
    username: cleanUser,
    passwordHash,
    salt,
    iterations,
    createdAt: now,
    updatedAt: now,
  };

  const db = await openDatabase();
  const tx = db.transaction(STORE_AUTH, 'readwrite');
  tx.objectStore(STORE_AUTH).put(account);
  await txDone(tx);
  db.close();
  return account;
}

export async function authenticateAdmin(
  password: string,
): Promise<{ valid: boolean; account: AdminAccount | null }> {
  const account = await getAdminAccount();
  if (!account) {
    return { valid: false, account: null };
  }
  const valid = await verifyPassword(
    password,
    account.passwordHash,
    account.salt,
    account.iterations,
  );
  return { valid, account };
}

export async function updateAdminPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const account = await getAdminAccount();
  if (!account) {
    throw new Error('لا يوجد حساب مدير');
  }
  const isCurrentValid = await verifyPassword(
    currentPassword,
    account.passwordHash,
    account.salt,
    account.iterations,
  );
  if (!isCurrentValid) {
    throw new Error('كلمة المرور الحالية غير صحيحة');
  }
  if (newPassword.length < 4) {
    throw new Error('يجب أن تتكون كلمة المرور الجديدة من 4 أحرف على الأقل');
  }

  const salt = generateSaltHex();
  const iterations = 120000;
  const passwordHash = await hashPassword(newPassword, salt, iterations);

  const updated: AdminAccount = {
    ...account,
    passwordHash,
    salt,
    iterations,
    updatedAt: Date.now(),
  };

  const db = await openDatabase();
  const tx = db.transaction(STORE_AUTH, 'readwrite');
  tx.objectStore(STORE_AUTH).put(updated);
  await txDone(tx);
  db.close();
}

// ---------- Local Backup / Restore ----------

export interface DatabaseBackup {
  version: 1;
  exportedAt: number;
  employees: Employee[];
  attendance: AttendanceRecord[];
}

export async function exportLocalBackup(): Promise<DatabaseBackup> {
  const [employees, attendance] = await Promise.all([
    getAllEmployees(),
    getAllAttendance(),
  ]);
  return {
    version: 1,
    exportedAt: Date.now(),
    employees,
    attendance,
  };
}
