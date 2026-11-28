import { Employee, VerificationMethod } from '../types/attendance';

/**
 * Extensible verification provider architecture.
 * Future biometric (WebAuthn/hardware scanner) or QR Code readers
 * can implement this interface and register without rewriting attendance logic.
 */
export interface IdentityVerificationProvider {
  readonly method: VerificationMethod;
  readonly labelAr: string;
  isSupported(): boolean;
  findEmployee(
    input: string,
    employees: Employee[],
  ): Promise<Employee | null>;
}

export const codeVerificationProvider: IdentityVerificationProvider = {
  method: 'code',
  labelAr: 'كود الموظف',
  isSupported: () => true,
  async findEmployee(codeInput: string, employees: Employee[]) {
    const normalized = codeInput.trim().toLowerCase();
    if (!normalized) return null;
    return (
      employees.find((emp) => emp.code.trim().toLowerCase() === normalized) ??
      null
    );
  },
};

export const listVerificationProvider: IdentityVerificationProvider = {
  method: 'list',
  labelAr: 'اختيار من القائمة',
  isSupported: () => true,
  async findEmployee(employeeId: string, employees: Employee[]) {
    return employees.find((emp) => emp.id === employeeId) ?? null;
  },
};

export const futureExtensionHooks = {
  qr: {
    method: 'qr' as VerificationMethod,
    labelAr: 'رمز QR (جاهز للتفعيل مستقبلاً)',
    isSupported: () => false,
  },
  biometric: {
    method: 'biometric' as VerificationMethod,
    labelAr: 'البصمة الحيوية (جاهز للتفعيل مستقبلاً)',
    isSupported: () => false,
  },
};
