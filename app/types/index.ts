// ============================================
// STB ERP - Type Definitions (Updated for Payment Method & IBAN)
// ============================================

import type { TaxView } from "../utils/tax";
import type { TaxCategory, TaxOpening } from "./labor";

/**
 * حالة الشركة في لوحة مالك المنصة = حالة آخر اشتراك لها كما يحسبها السيرفر
 * (التجريبي/النشط الذي فات تاريخه يصل «expired»، والشركة بلا اشتراك «none»).
 */
export type TenantStatus =
  | "active"
  | "trial"
  | "expired"
  | "suspended"
  | "pending"
  | "cancelled"
  | "none";

/**
 * ملف مرفوع كما يعيده الخادم (هوية، مرفق عقد، شهادة). الرابط موقَّع ومؤقت
 * (ساعة)، فلا يُحفظ: يُرسل للخادم المعرّف id فقط.
 */
export interface FileRef {
  id: string;
  name: string;
  mimeType: string;
  size: number | null;
  url: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  statusCode: number;
  data: T;
}

export interface Tenant {
  id: string;
  companyName: string;
  logo_url: string | null;
  domain: string | null;
  phone: string | null;
  address: string | null;
  /** رمز الدولة ISO (SA, EG…) */
  country: string | null;
  /** عملة الشركة ISO 4217 — تُشتق من الدولة */
  currency: string;
  /** حالة آخر اشتراك (تصل في قائمة مالك المنصة فقط) */
  status?: TenantStatus;
  /** اسم خطة آخر اشتراك */
  planName?: string | null;
  /** تاريخ انتهاء آخر اشتراك (فارغ = بلا نهاية) */
  subscriptionEndsAt?: string | null;
  language: string;
  timezone: string;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

/** معاينة تصفير حساب شركة (مالك المنصة): ما سيُحذف وما يبقى */
export interface TenantResetPreview {
  tenantId: string;
  companyName: string;
  /** المستخدم الباقي: أول مدير للشركة (حساب التسجيل) */
  owner: { id: string; username: string; email: string };
  subscription: { status: string; endDate: string | null } | null;
  totalRows: number;
  highlights: { table: string; label: string; rows: number }[];
  otherRows: number;
  tables: { table: string; rows: number }[];
  files: { count: number; bytes: number };
  nextEmployeeCode: string;
}

export interface TenantResetResult extends TenantResetPreview {
  archive: string;
  filesMoved: boolean;
}

export interface Permission {
  id: string;
  name: string;
  displayNameAr?: string | null;
  scope: "system" | "tenant";
  tenantId: string | null;
}

export interface Role {
  id: string;
  name: string;
  scope: "system" | "tenant";
  tenantId: string | null;
  /** نطاق رؤية الموظفين: all = كل الموظفين، team = فريقه فقط */
  dataScope?: "all" | "team";
  permissions?: Permission[];
}

export interface User {
  id: string;
  username: string;
  email: string;
  status: "active" | "inactive" | "suspended";
  isSuperAdmin: boolean;
  isSystemAdmin: boolean;
  isEmailVerified: boolean;
  tenantId: string;
  roleId: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  role?: Role | null;
  tenant?: Tenant;
  /** الفروع المقيَّد بها. فارغة = كل الفروع */
  branches?: { id: string; name: string }[];
}

// ✅ تعريف واجهة المؤهل التعليمي
export interface Education {
  id?: string; // معرف المؤهل (للتحديث والحذف)
  degree: string; // درجة الشهادة
  certificateNumber?: string; // رقم الشهادة
  issuingAuthority?: string; // ✅ جهة الإصدار / المصدر (جديد)
  expiryDate?: string | null; // تاريخ الانتهاء
  /** معرّف ملف الشهادة (يُرسل)، والملف نفسه (يُستقبل) */
  attachmentFileId?: string | null;
  attachment?: FileRef | null;
}

// ✅ بيانات من قام بالصرف (مشتركة بين المسير / التسويات / المكافآت / السلف)
export interface DisbursedByUser {
  id: string;
  username: string;
  email?: string;
}

/** حقول الصرف الاستثنائي المباشر (Off-Cycle Disbursement) */
export interface Disbursable {
  isDisbursed?: boolean;
  disbursedAt?: string;
  disbursedBy?: DisbursedByUser;
  /** المسير الذي صُرف معه (isDisbursed للصرف المباشر وحده) */
  paidPayroll?: { id: string; month: number; year: number } | null;
}

/** أُلغي بعد اعتماده (الرفض قبل الاعتماد لا يضعه) */
export interface Cancellable {
  cancelledAt?: string | null;
}

/** قرض أو سلفة: من أين سُلّم المبلغ، وإلى أين أعاده الموظف إن أُلغي */
export interface HandedOver extends Disbursable, Cancellable {
  payoutPaymentMethod?: "cash" | "bank_transfer" | null;
  refundMethod?: "cash" | "bank_transfer" | null;
  approvedAt?: string | null;
}

// ✅ تعريفات الجداول المرتبطة بالموظف
export type AdvanceStatus = "pending" | "approved" | "rejected" | "paid";

export interface Advance extends HandedOver {
  id: string;
  amount: number;
  /** ما خُصم من رواتبه حتى الآن (حد الخصم قد يقسّمها) */
  repaidAmount?: number;
  repaymentMethod?: "payroll" | "direct";
  carriedTo?: string | null;
  /** أقساط أُجّلت */
  deferrals?: { month: string }[];
  reason?: string | null;
  status: AdvanceStatus;
  repaymentDate: string;
  createdAt: string;
  employeeId: string;
  employee?: Employee;
}

export type LoanStatus = "pending" | "approved" | "rejected" | "completed";

export interface Loan extends HandedOver {
  id: string;
  totalAmount: number;
  installmentsCount: number;
  paidInstallments?: number;
  monthlyInstallment: number;
  /** ما خُصم فعلاً */
  paidAmount?: number;
  repaymentMethod?: "payroll" | "direct";
  /** أقساط أُجّلت */
  deferrals?: { month: string }[];
  /** نهاية خدمته المستحقة يوم الطلب */
  eosAtRequest?: number | null;
  exceedsEos?: boolean;
  /** تنبيه بعد التسجيل: القسط فوق المتاح للخصم شهرياً (لا يمنع) */
  notice?: string | null;
  startDate: string;
  reason?: string | null;
  status: LoanStatus;
  createdAt: string;
  employeeId: string;
  employee?: Employee;
}

export enum BonusStatus {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
  PAID = "paid",
}

export interface Bonus extends Disbursable, Cancellable {
  payoutMethod?: "payroll" | "direct";
  payoutPaymentMethod?: "cash" | "bank_transfer" | null;
  id: string;
  amount: number;
  payoutDate: string;
  /** من القائمة الثابتة؛ null = غير مصنّفة */
  type?: string | null;
  /** التسجيل الجماعي الذي أنشأها */
  batchId?: string | null;
  notes?: string | null;
  status?: BonusStatus;
  createdAt: string;
  employeeId: string;
  employee?: Employee;
}

export enum DeductionStatus {
  PENDING = "pending",
  ACTIVE = "active",
  COMPLETED = "completed",
  CANCELLED = "cancelled",
}

/** حد الجزاءات في قانون دولة الشركة (للتنبيه)، وما على الموظف في الشهر */
export interface DeductionLimits {
  month: string;
  current: number;
  penalty: { amount: number; text: string; law: string } | null;
}

export interface Deduction extends Disbursable, Cancellable {
  payoutMethod?: "payroll" | "direct";
  payoutPaymentMethod?: "cash" | "bank_transfer" | null;
  id: string;
  name: string;
  totalAmount: number;
  monthlyAmount: number;
  paidInstallments: number;
  /** ما خُصم فعلاً: منه المتبقي */
  paidAmount: number;
  installmentsCount: number;
  startDate: string;
  /** من القائمة الثابتة؛ null = غير مصنّف */
  type?: string | null;
  /** التسجيل الجماعي الذي أنشأه */
  batchId?: string | null;
  /** أقساط أُجّلت */
  deferrals?: { month: string }[];
  notes?: string | null;
  status?: DeductionStatus;
  createdAt: string;
  employeeId: string;
  employee?: Employee;
}

/** صنف الإجازة: الأنواع الثابتة وأصناف أنواع الشركة */
export type LeaveKind =
  | "annual"
  | "casual"
  | "unpaid"
  | "sick"
  | "maternity"
  | "paternity"
  | "marriage"
  | "bereavement"
  | "hajj"
  | "study"
  | "other";
/** مفتاح صنف الطلب (للنسخ القديمة: annual / unpaid / other) */
export type LeaveType = LeaveKind;
export type LeaveStatus = "pending" | "approved" | "rejected";
export type LeaveHalf = "first" | "second";

export interface LeaveRequest {
  id: string;
  type: LeaveType;
  /** نوع الشركة الذي طُلب به (اسمه للعرض) */
  leaveTypeId?: string | null;
  leaveType?: Pick<CompanyLeaveType, "id" | "code" | "name" | "kind"> | null;
  /** أيامه المعدودة (نصف اليوم 0.5، والساعات كسر يومها) */
  days?: number | string;
  halfDay?: LeaveHalf | null;
  fromTime?: string | null;
  toTime?: string | null;
  minutes?: number | null;
  startDate: string;
  endDate: string;
  status: LeaveStatus;
  reason?: string | null;
  attachments?: FileRef[];
  substituteEmployeeId?: string | null;
  substitute?: Employee | null;
  substituteMode?: "none" | "same" | "custom" | null;
  createdAt: string;
  employeeId: string;
  employee?: Employee;
}

export interface Settlement extends Disbursable {
  /** حالة صرفها في ملف الموظف (سيرفر أقدم لا يرسلها) */
  payoutStatus?: import("../utils/settlement-status").SettlementPayoutStatus;
  /** شهر المسير الذي ستُصرف معه */
  duePayroll?: { month: number; year: number } | null;
  payoutMethod?: "payroll" | "direct";
  payoutPaymentMethod?: "cash" | "bank_transfer" | null;
  payoutDate?: string | null;
  id: string;
  unusedLeaveDays: number;
  dailyRate?: number;
  totalAmount: number;
  /** كيف سُعِّرت: أيام كل فترة راتب ومبلغها (فارغ في التسويات القديمة) */
  payPeriods?: SettlementPayPeriod[] | null;
  settlementDate: string;
  notes?: string | null;
  createdAt: string;
  employeeId: string;
  employee?: Employee;
}

export interface EndOfService extends Disbursable {
  /** ما حسبه قانون الدولة؛ يختلف عن المصروف إن عدّلته الإدارة */
  calculatedAmount?: number | string | null;
  calculation?: {
    country: string;
    basis: "basic" | "basic_housing" | "total" | null;
    wage: number;
    serviceYears: number;
    /** المدة المصروف عنها (فارغة في السجلات القديمة) */
    serviceFrom?: string;
    serviceUntil?: string;
    period?: { years: number; months: number; days: number };
    months: number;
    factor: number;
    note: string | null;
  } | null;
  /** مبلغ تحدده الإدارة بدل المحسوب (عند الإرسال) */
  amount?: number;
  payoutMethod?: "payroll" | "direct";
  payoutPaymentMethod?: "cash" | "bank_transfer" | null;
  id: string;
  eosAmount: number;
  terminationDate: string;
  reason: string;
  serviceYears: number;
  lastBasicSalary: number;
  payoutDate: string;
  notes?: string | null;
  createdAt: string;
  employeeId: string;
  employee?: Employee;
}

export interface ResignationRequest {
  id: string;
  requestDate: string;
  lastWorkingDay: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  createdAt: string;
  employeeId: string;
}

// ✅ نوع طريقة الدفع
export type PaymentMethod = "CASH" | "BANK";

// ✅ تحديث واجهة Salary
export interface Salary {
  id: string;
  basicSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  otherAllowances: number;
  totalSalary: number;

  /** خاضع للتأمينات (تُخصم حصته من الأساسي والسكن) */
  insuranceEnrolled?: boolean;
  insuranceEmployeeRate?: number | null;
  insuranceEmployerRate?: number | null;
  /** نظامه في تأمينات دولته (قديم/جديد)؛ فارغ = الافتراضي */
  insuranceCohort?: string | null;
  /** أجر الاشتراك المسجّل إن اختلف عن راتبه */
  insuranceWage?: number | null;
  /** معاملته الضريبية، وما يدفعه في تأمين خاص، وما مضى من سنته قبل النظام */
  taxCategory?: TaxCategory;
  taxPrivateInsurance?: number | null;
  taxOpening?: TaxOpening | null;

  // ✅ الحقول الجديدة
  paymentMethod: PaymentMethod;
  iban?: string | null;
  /** رمز توجيه بنك الموظف أو وكيله (الإمارات، 9 أرقام) لملف حماية الأجور */
  bankRoutingCode?: string | null;

  createdAt: string;
  updatedAt?: string;
  employeeId: string;
  employee?: Employee;
}

export interface Department {
  id: string;
  name: string;
  tenantId: string;
  createdAt: string;
  employeesCount?: number;
  /** رئيس القسم */
  managerId?: string | null;
  color?: string | null;
}

export interface Shift {
  id: string;
  alias?: string;
  startTime?: string;
  endTime?: string;
}

export type NationalityType = "saudi" | "non_saudi" | "outside_sponsorship";

// ✅ تحديث واجهة Employee
// --- إنهاء الخدمة ---
export type TerminationReason =
  | "resignation"
  | "termination"
  | "contract_end"
  | "probation"
  | "retirement"
  | "absence"
  | "death"
  | "other";

export const TERMINATION_REASON_LABELS: Record<TerminationReason, string> = {
  resignation: "استقالة",
  termination: "فسخ العقد",
  contract_end: "انتهاء العقد",
  probation: "إنهاء خلال التجربة",
  retirement: "تقاعد",
  absence: "انقطاع عن العمل",
  death: "وفاة",
  other: "أخرى",
};

export interface TerminationView {
  employeeId: string;
  status: Employee["status"];
  lastWorkingDay: string | null;
  reason: TerminationReason | null;
  reasonLabel: string | null;
  note: string | null;
  keepAccount: boolean;
  /** سُجّل ولم يُنفَّذ بعد */
  scheduled: boolean;
  appliedAt: string | null;
  decidedAt: string | null;
  decidedByName: string | null;
}

export type OffboardingItemKey =
  | "final_payroll"
  | "eos"
  | "leave_settlement"
  | "debts"
  | "custody"
  | "pending_requests"
  | "account"
  | "devices";

export interface OffboardingChecklist {
  termination: TerminationView;
  items: {
    key: OffboardingItemKey;
    label: string;
    done: boolean;
    detail: string | null;
  }[];
  cleared: boolean;
}

export interface TerminateEmployeePayload {
  lastWorkingDay: string;
  reason: TerminationReason;
  note?: string;
  /** يبقى حسابه في النظام فعّالاً (افتراضياً يُوقف) */
  keepAccount?: boolean;
}

/**
 * موظف في قائمة اختيار (GET /employees/options): تصل لمن يملك إجراءً يختار فيه
 * موظفاً ولو بلا «عرض الموظفين»، فلا جوال فيها ولا هوية.
 */
export interface EmployeeOption {
  id: string;
  fullName: string;
  employeeCode: string;
  jobTitle: string | null;
  status: "active" | "inactive" | "terminated";
  branchId: string | null;
  departmentId: string | null;
  departmentName: string | null;
  shiftId: string | null;
  createdAt: string;
  /** لنموذج العقد والراتب فقط */
  nationalityType?: NationalityType;
  /** لنهاية الخدمة وتسوية الإجازات فقط */
  contractEndDate?: string | null;
  /** للمسير النهائي فقط */
  terminationDate?: string | null;
}

export interface Employee {
  id: string;
  fullName: string;
  employeeCode: string;
  /** رقمه على جهاز البصمة إن اختلف عن كوده (فارغ = كوده) */
  attendancePin?: string | null;
  /** يبصم من تطبيق الجوال داخل نطاق فرعه */
  mobilePunchEnabled?: boolean;
  /** الجوال المربوط به؛ يُربط بأول بصمة */
  mobileDeviceName?: string | null;
  mobileDeviceBoundAt?: string | null;

  // حقول الجنسية والجواز/الإقامة
  nationalityType: NationalityType;
  iqamaExpiryDate?: string | null;

  nationalId?: string | null;
  nationalIdCardFileId?: string | null;
  nationalIdCard?: FileRef | null;
  /** الرقم الشخصي في وزارة الموارد البشرية (الإمارات) لملف حماية الأجور */
  laborPersonId?: string | null;
  photoFileId?: string | null;
  photo?: FileRef | null;
  /** المدير المباشر في الهيكل */
  managerId?: string | null;
  manager?: { id: string; fullName: string; jobTitle?: string | null } | null;
  /** بعد كم يوم من التحاقه يقدّم طلبات (فارغ = المدة العامة) */
  requestEligibilityDays?: number | null;
  phone: string | null;
  jobTitle?: string | null;
  // ✅ القسم علاقة (كائن) وليس نصاً حراً
  departmentId?: string | null;
  department?: Department | null;
  /** الفرع الذي يعمل فيه */
  branchId?: string | null;
  branch?: { id: string; name: string } | null;

  status: "active" | "inactive" | "terminated";
  /** آخر يوم عمل (إنهاء الخدمة منفّذاً أو مجدولاً) */
  terminationDate?: string | null;
  terminationReason?: TerminationReason | null;
  tenantId: string;
  shiftId?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;

  // العلاقات الأساسية
  user?: User | null;
  contract?: Contract | null;
  educations?: Education[];
  shift?: Shift | null;

  // ✅ العلاقات الجديدة
  advances?: Advance[];
  loans?: Loan[];
  bonuses?: Bonus[];
  deductions?: Deduction[];
  leaveRequests?: LeaveRequest[];
  settlements?: Settlement[];
  endOfServices?: EndOfService[];
  resignationRequests?: ResignationRequest[];
  salaries?: Salary[];
}

// --- Auth ---
export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  companyName: string;
  /** رمز الدولة ISO: منه تُحدَّد العملة ومفتاح الهاتف */
  country: string;
  phone?: string;
  address?: string;
  username: string;
  email: string;
  password: string;
}

/** استجابة login / register / accept-disclaimer */
/**
 * رد الدخول/التسجيل/الإقرار. الويب يستلم توكن التجديد في كوكي HttpOnly
 * (utils/session) فلا يأتي refreshToken في الجسم.
 */
export interface AuthTokens {
  userId?: string;
  message?: string;
  accessToken: string;
  refreshToken?: string;
}

/** تغيير كلمة المرور من الملف الشخصي (POST /auth/change-password) */
export interface ChangePasswordPayload {
  currentPassword: string;
  /** 8 أحرف على الأقل، ولا تساوي الحالية */
  newPassword: string;
}

export interface ChangePasswordResult {
  message: string;
  /** الأجهزة الأخرى التي خرجت (هذا الجهاز يبقى داخلاً) */
  signedOutSessions: number;
}

/**
 * لقطة الوصول (GET /auth/me): هوية المستخدم وصلاحياته وفروعه وقيود خطته كما
 * يراها السيرفر الآن. مصدر الإظهار والإخفاء في الواجهة (stores/access)؛
 * السيرفر يبقى الحاكم في كل طلب. تتجدد حين تتغير ترويسة X-Access-Version.
 */
export interface AccessSnapshot {
  version: string;
  user: {
    id: string;
    tenantId: string | null;
    employeeId: string | null;
    isSuperAdmin: boolean;
    isSystemAdmin: boolean;
    isDisclaimerAccepted: boolean;
    role: { id: string; name: string } | null;
  };
  /** وضع الدعم: الشركة التي يعمل مالك النظام داخلها */
  support: { tenantId: string; companyName: string } | null;
  locale: {
    country: string;
    currency: string;
    timezone: string;
    /** غائب من سيرفر أقدم */
    tax?: TaxView;
  } | null;
  /** أسماء الصلاحيات: صلاحيات الدور + ما فُوِّض له اليوم */
  permissions: string[];
  /** الفروع المقيَّد بها (فارغة = كل الفروع) */
  branchIds: string[];
  /**
   * نطاق رؤية الموظفين من الدور: team = فريقه فقط (من تحته بكل المستويات
   * ونفسه). غائبة في لقطة محفوظة من نسخة أقدم = all.
   */
  dataScope?: "all" | "team";
  plan: {
    unrestricted: boolean;
    status: string;
    features: string[];
    quotas: Record<string, QuotaUsage>;
  };
}

// --- Forms & Payloads ---
export interface CreateUserPayload {
  username: string;
  email: string;
  password: string;
  roleId?: string;
  /** فارغة = كل الفروع */
  branchIds?: string[];
}

export interface UpdateUserPayload {
  username?: string;
  email?: string;
  status?: "active" | "inactive" | "suspended";
  roleId?: string;
  branchIds?: string[];
}

export interface CreateRolePayload {
  name: string;
  scope?: "system" | "tenant";
  permissionIds: string[];
  dataScope?: "all" | "team";
}

export interface UpdateRolePayload {
  name?: string;
  permissionIds?: string[];
  dataScope?: "all" | "team";
}

export interface CreatePermissionPayload {
  name: string;
  scope?: "system" | "tenant";
}

// ✅ تحديث بايلودات الموظفين
export interface CreateEmployeePayload {
  fullName: string;
  employeeCode?: string;
  nationalityType: "saudi" | "non_saudi" | "outside_sponsorship";
  iqamaExpiryDate?: string | null;
  nationalId?: string;
  nationalIdCardFileId?: string | null;
  laborPersonId?: string | null;
  phone?: string;
  jobTitle?: string;
  departmentId?: string;
  branchId?: string;
  shiftId?: string;
  /** رقمه على جهاز البصمة إن اختلف عن كوده */
  attendancePin?: string | null;
  status?: "active" | "inactive" | "terminated";
  userId?: string;

  // ✅ إضافة المؤهلات عند الإنشاء
  educations?: Education[];
}

/** غياب الحقل = لا تغيير، وnull = مسحه */
export interface UpdateEmployeePayload {
  fullName?: string;
  employeeCode?: string;
  nationalityType?: "saudi" | "non_saudi" | "outside_sponsorship";
  iqamaExpiryDate?: string | null;
  nationalId?: string | null;
  nationalIdCardFileId?: string | null;
  laborPersonId?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  departmentId?: string | null;
  branchId?: string;
  shiftId?: string | null;
  /** رقمه على جهاز البصمة؛ null = يعرفه الجهاز بكوده */
  attendancePin?: string | null;
  mobilePunchEnabled?: boolean;
  status?: "active" | "inactive" | "terminated";
  userId?: string | null;
  /** المدير المباشر في الهيكل؛ null = بلا مدير */
  managerId?: string | null;
  photoFileId?: string | null;
  /** مهلة تخصّه قبل تقديم الطلبات؛ null = مهلة الشركة */
  requestEligibilityDays?: number | null;

  // ✅ إضافة المؤهلات عند التحديث
  educations?: Education[];
}

// --- Leaves ---
export interface LeaveBalance {
  id: string;
  employeeId: string;
  year: number;
  totalAllowance: number;
  consumedDays: number;
  carriedOverDays?: number;
  accrualStartDate?: string;
  tenantId: string;
}

export interface CreateLeavePayload {
  startDate: string;
  endDate: string;
  /** نوع الشركة (GET /leaves/types) */
  leaveTypeId?: string;
  /** المفتاح القديم: يكفي هو أو leaveTypeId */
  type?: LeaveType;
  halfDay?: LeaveHalf;
  fromTime?: string;
  toTime?: string;
  reason?: string;
  attachmentFileIds?: string[];
  substitute?: import("./hr").SubstitutePayload | null;
}

export interface SetBalancePayload {
  employeeId: string;
  year: number;
  amount: number;
}

/** ملخص إجازات الموظف (GET /leaves/summary/:employeeId) */
export interface EmployeeLeaveSummary {
  totalAllowance: number;
  carriedOverDays: number;
  earnedDays: number;
  consumedAnnualDays: number;
  availableDays: number;
  allowedRequestLimit: number;
  /** آخر يوم حُسب له استحقاق: اليوم، أو نهاية العقد إن انتهى */
  accruedUntil: string;
  contractEnded: boolean;
  /** أيام فوق حد الترحيل: لا تُطلب إجازةً، وتُصرف في التسوية الكاملة */
  heldDays: number;
  full: FullLeaveBalance;
  requests: {
    id: string;
    startDate: string;
    endDate: string;
    type: LeaveType;
    typeName?: string;
    status: LeaveStatus;
    days: number;
    halfDay?: LeaveHalf | null;
    minutes?: number | null;
    reason?: string | null;
  }[];
}

/** شريحة أجر: أيامها (null = مفتوحة حتى آخر الإجازة) ونسبة الأجر فيها */
export interface LeavePayTier {
  days: number | null;
  percent: number;
}

/** نوع إجازة من أنواع الشركة (GET /leaves/types) */
export interface CompanyLeaveType {
  id: string;
  code: string;
  name: string;
  kind: LeaveKind;
  /** الأنواع الثابتة: السنوية وبدون راتب وأخرى */
  system: boolean;
  payTiers: LeavePayTier[];
  /** الشرائح تُعدّ في سنة الخدمة كلها أو في كل طلب وحده */
  tierScope: "year" | "request";
  maxDaysPerYear: number | null;
  maxDaysPerRequest: number | null;
  maxTimesPerService: number | null;
  minServiceMonths: number;
  /** أيام تقويمية أو أيام عمل فقط */
  countMode: "calendar" | "working";
  allowHalfDay: boolean;
  allowHours: boolean;
  requiresAttachment: boolean;
  selfService: boolean;
  active: boolean;
  sortOrder: number;
  lawRef: string | null;
}

export type LeaveTypePayload = Partial<
  Omit<CompanyLeaveType, "id" | "system">
>;

/** قالب نوع إجازة بقانون دولة الشركة */
export interface LeaveTypeTemplateView {
  code: string;
  name: string;
  kind: LeaveKind;
  law?: string;
  note?: string;
  /** لم يُراجع على النص الرسمي بعد */
  verified?: boolean;
  added: boolean;
}

/** رصيد نوع إجازة للموظف في سنة خدمته الحالية */
export interface LeaveTypeBalance {
  leaveTypeId: string;
  code: string;
  name: string;
  kind: LeaveKind;
  usedDays: number;
  pendingDays: number;
  /** ما بقي له أن يطلبه؛ null = بلا حد سنوي */
  remainingDays: number | null;
  timesUsed: number;
  maxTimes: number | null;
  /** لم يكمل مدة الخدمة اللازمة: أول يوم يحق له فيه */
  eligibleFrom: string | null;
  maxDaysPerRequest: number | null;
  allowHalfDay: boolean;
  allowHours: boolean;
  requiresAttachment: boolean;
  selfService: boolean;
}

// --- Contracts ---
export type ContractType = "دائم" | "جزئي" | "مرن" | "عن بعد" | "أخرى";
export type TicketType = "بدون" | "ذهاب فقط" | "ذهاب وعودة";
export type ProbationPeriod = "بدون" | "3 شهور" | "6 شهور";

export interface Contract {
  id: string;
  employeeId: string;
  contractType: ContractType;
  startDate: string;
  endDate?: string | null;
  annualLeaveDays: number;
  contractDurationYears?: number | null;
  /** مدة العقد بالشهور كما أُدخلت (منها تقترح شاشة التجديد مدته) */
  contractDurationMonths?: number | null;
  ticketType?: TicketType | null;
  probationPeriod?: ProbationPeriod | null;
  probationEndDate?: string | null;
  medicalInsurance?: string | null;
  nationality?: string | null;
  notes?: string | null;
  attachments?: FileRef[];
  tenantId: string;
  createdAt: string;
  updatedAt: string;
  employee?: Employee;
  /** سجل التجديدات، الأحدث أولاً (مع GET /contracts/:id فقط) */
  renewals?: ContractRenewal[];
}

/** تجديد عقد: من أي تاريخ انتهاء إلى أي تاريخ، ومن جدّده ومتى */
export interface ContractRenewal {
  id: string;
  previousEndDate: string;
  newEndDate: string;
  durationMonths: number;
  renewedByName: string | null;
  notes: string | null;
  createdAt: string;
}

export interface RenewContractPayload {
  /** 1 – 120 شهراً، من تاريخ الانتهاء الحالي */
  durationMonths: number;
  notes?: string;
  /** راتب جديد يسري من أول يوم في المدة الجديدة (يحتاج إدارة الرواتب) */
  salary?: {
    basicSalary: number;
    housingAllowance?: number;
    transportAllowance?: number;
    otherAllowances?: number;
  };
  /** أيام الإجازة السنوية من أول يوم في المدة الجديدة */
  annualLeaveDays?: number;
}

export interface CreateContractPayload {
  employeeId: string;
  contractType: ContractType;
  startDate: string;
  endDate?: string;
  annualLeaveDays: number;
  contractDurationYears?: number;
  ticketType?: TicketType;
  probationPeriod?: ProbationPeriod;
  notes?: string;
  attachmentFileIds?: string[];
}

/** تعديل عقد: كل حقوله عدا الموظف (العقد لا ينتقل لموظف آخر) */
export interface UpdateContractPayload {
  contractType?: ContractType;
  startDate?: string;
  endDate?: string;
  annualLeaveDays?: number;
  /** من متى تسري أيام الإجازة الجديدة (الافتراضي اليوم) */
  annualLeaveFrom?: string;
  annualLeaveReason?: LeaveAllowanceUserReason;
  contractDurationMonths?: number;
  ticketType?: TicketType;
  probationPeriod?: ProbationPeriod;
  medicalInsurance?: string;
  nationality?: string;
  notes?: string;
  attachmentFileIds?: string[];
}

// --- Advances & Loans Payloads ---
export interface CreateAdvancePayload {
  amount: number;
  repaymentDate: string;
  reason?: string;
  repaymentMethod?: "payroll" | "direct";
}

export interface CreateLoanPayload {
  totalAmount: number;
  installmentsCount: number;
  startDate: string;
  reason?: string;
  repaymentMethod?: "payroll" | "direct";
}

// --- Salaries Payloads (✅ محدثة لتشمل طريقة الدفع والآيبان) ---
export interface CreateSalaryPayload {
  employeeId: string;
  basicSalary: number;
  housingAllowance?: number;
  transportAllowance?: number;
  otherAllowances?: number;

  // ✅ الحقول الجديدة
  paymentMethod: PaymentMethod;
  iban?: string;
  bankRoutingCode?: string | null;
}

export interface UpdateSalaryPayload {
  basicSalary?: number;
  housingAllowance?: number;
  transportAllowance?: number;
  otherAllowances?: number;

  // ✅ الحقول الجديدة
  paymentMethod?: PaymentMethod;
  iban?: string;
  bankRoutingCode?: string | null;

  /** تغيّر المبالغ: من متى يسري (الافتراضي اليوم؛ بعده = مجدول)، وسببه */
  effectiveDate?: string;
  changeReason?: SalaryChangeReason;
  changeNote?: string;
}

/** سبب تغيير الراتب (قائمة ثابتة؛ opening يسجّله النظام وحده) */
export type SalaryChangeReason =
  | "opening"
  | "initial"
  | "raise"
  | "promotion"
  | "renewal"
  | "allowances"
  | "decrease"
  | "correction"
  | "other";

/** فترة في سجل الراتب: تسري من تاريخها حتى التالية */
export interface SalaryChange {
  id: string;
  salaryId: string;
  employeeId: string;
  effectiveFrom: string;
  basicSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  otherAllowances: number;
  totalSalary: number;
  reason: SalaryChangeReason;
  note: string | null;
  /** current: السارية اليوم · past: سابقة · scheduled: لم يحن يومها */
  status: "current" | "past" | "scheduled";
  appliedAt: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface SalaryHistory {
  salaryId: string;
  employeeId: string;
  today: string;
  changes: SalaryChange[];
}

export interface SalaryChangePayload {
  effectiveFrom: string;
  basicSalary: number;
  housingAllowance?: number;
  transportAllowance?: number;
  otherAllowances?: number;
  reason: Exclude<SalaryChangeReason, "opening">;
  note?: string;
}

// --- سجل بدل الإجازة ---
export type LeaveAllowanceReason =
  | "opening"
  | "raise"
  | "law"
  | "renewal"
  | "decrease"
  | "correction"
  | "other";

/** أيام إجازة سنوية تسري من تاريخها حتى التغيير التالي */
export interface LeaveAllowanceChange {
  id: string;
  effectiveFrom: string;
  days: number;
  reason: LeaveAllowanceReason;
  note: string | null;
  status: "current" | "past" | "scheduled";
  createdByName: string | null;
}

export interface LeaveAllowanceHistory {
  employeeId: string;
  contractStart: string;
  today: string;
  /** ما قبله دفعته تسوية كاملة: تغييره لا يغيّر ما دُفع */
  settledUntil: string | null;
  changes: LeaveAllowanceChange[];
}

/** ما يختاره المستخدم من الأسباب (الباقي يسجّله النظام) */
export type LeaveAllowanceUserReason = Exclude<
  LeaveAllowanceReason,
  "opening" | "law"
>;

export interface LeaveAllowancePayload {
  effectiveFrom: string;
  days: number;
  reason: LeaveAllowanceUserReason;
  note?: string;
}

// --- كشف التسوية ---
export interface SettlementStatementLine {
  from: string;
  to: string;
  monthlySalary: number;
  allowance: number;
  days: number;
  amount: number;
}

export interface SettlementStatementYear {
  /** سنة الخدمة، أو null لمحجوز سابق وفرق الدورة والتسويات القديمة */
  year: number | null;
  from: string;
  to: string;
  earnedDays: number;
  usedDays: number;
  settledDays: number;
  days: number;
  amount: number;
  lines: SettlementStatementLine[];
}

export interface SettlementStatement {
  employee: {
    id: string;
    fullName: string;
    employeeCode: string | null;
    jobTitle: string | null;
    departmentName: string | null;
    branchName: string | null;
    /** null: حُذف عقده بعد التسوية */
    contractStart: string | null;
  };
  settlementDate: string;
  /** null = كشف قبل التأكيد */
  settlement: {
    id: string;
    settlementType: SettlementType;
    isDisbursed: boolean;
    disbursedAt: string | null;
    paidPayroll?: { id: string; month: number; year: number } | null;
    notes: string | null;
  } | null;
  /** للعلم، خارج المبلغ. null لمن لا يرى المكافآت */
  bonuses:
    | { id: string; date: string; amount: number; notes: string | null }[]
    | null;
  statement: {
    from: string;
    until: string;
    years: SettlementStatementYear[];
    salaryChanges: {
      from: string;
      total: number;
      reason: SalaryChangeReason;
      note: string | null;
    }[];
    allowanceChanges: {
      from: string;
      days: number;
      reason: LeaveAllowanceReason;
      note: string | null;
    }[];
    totalDays: number;
    totalAmount: number;
  };
}

/** قيمة الرصيد الباقي بالراتب الساري وقت استحقاق كل يوم (مقرّبة، مجموعها المبلغ) */
export interface LeaveBalanceValues {
  /** قيمة الباقي من كل سنة (بترتيب years) */
  yearValues: number[];
  reservedValue: number;
  adjustmentValue: number;
}

/** أيام فترة راتب واحدة في تسوية، بمبلغها */
export interface SettlementPayPeriod {
  from: string;
  to: string;
  monthlySalary: number;
  days: number;
  amount: number;
}

// --- Biometric / Attendance ---
export type DeviceStatus = "online" | "offline" | "disabled";
export type PunchType =
  | "check_in"
  | "check_out"
  | "break_out"
  | "break_in"
  | "overtime_in"
  | "overtime_out"
  | "leave";

/** كيف يوصل الجهاز بصماته: ZKTeco (ADMS)، Hikvision، أو أي جهاز عبر الـ API */
export type DeviceProtocol = "zk_adms" | "hikvision" | "api";

export type DeviceIpLock = "off" | "pinned";

export interface BiometricDevice {
  id: string;
  serialNumber: string;
  alias?: string;
  ipAddress?: string;
  location?: string;
  model?: string;
  protocol: DeviceProtocol;
  /** عناوين IP المسموح الاتصال منها (مفصولة بفواصل)؛ فارغة = أي عنوان */
  allowedIps?: string | null;
  /** ZKTeco بلا قائمة: pinned = عنوانه الموثوق فقط، off = أي عنوان مع تنبيه */
  ipLock?: DeviceIpLock;
  /** عنوان جديد أُوقف اتصاله ينتظر التوثيق */
  blockedIp?: string | null;
  blockedAt?: string | null;
  /** إصدار بروتوكول Push كما أعلنه جهاز ZKTeco */
  pushVersion?: string | null;
  /** آخر تعريف من جهاز ZKTeco؛ فارغ = لم يعرّف نفسه منذ أُضيف */
  handshakeAt?: string | null;
  /** أوامر تنتظر الجهاز (في قائمة الأجهزة) */
  pendingCommands?: number;
  /** مفتاح الإرسال (Hikvision / API): يصل مرة واحدة عند الإنشاء أو التجديد */
  pushKey?: string;
  /** منطقة ساعة الجهاز (IANA)؛ فارغة = منطقة الشركة */
  timezone?: string | null;
  /** الفرع المركَّب فيه الجهاز */
  branchId?: string | null;
  branch?: { id: string; name: string } | null;
  /** الحالة الفعلية محسوبة من آخر اتصال */
  status: DeviceStatus;
  lastSeenAt?: string;
  isActive: boolean;
  createdAt: string;
}

export interface AttendanceLog {
  id: string;
  deviceUserId: string;
  employeeId?: string;
  employee?: Pick<Employee, "id" | "fullName" | "employeeCode">;
  deviceId?: string;
  device?: Pick<BiometricDevice, "id" | "alias" | "serialNumber" | "location">;
  punchTime: string;
  punchType: PunchType;
  verifyMode: string;
  /** بصمة الجوال: بعدها عن الفرع بالمتر */
  distanceMeters?: number | null;
  /** صورة الموظف مع بصمة الجوال (رابط موقَّع) */
  selfie?: { id: string; url: string; name: string } | null;
  /** طلب التصحيح المعتمد الذي أنشأها */
  requestId?: string | null;
  deviceSn?: string;
  isManualEntry: boolean;
  isEdited: boolean;
  editedByName?: string;
  editedAt?: string;
  createdByName?: string;
  originalPunchTime?: string;
  leaveReason?: string;
  workHours?: number | null;
  overtimeHours?: number | null;
  /** دورها في يومها، وبه تُعرض؛ فارغ للإجازة ولرقم غير مربوط */
  dayRole?: PunchRole | null;
  createdAt: string;
}

/** أول بصمة في اليوم حضور، وآخرها انصراف، وما بينهما خلال اليوم */
export type PunchRole = "check_in" | "check_out" | "during_day";

/** حالة أمر جهاز ZKTeco */
export type DeviceCommandStatus =
  | "queued"
  | "sent"
  | "done"
  | "failed"
  | "no_reply"
  | "cancelled";

export interface DeviceCommandView {
  id: string;
  seq: number;
  /** remove = حذف موظف أنهى خدمته من الجهاز */
  kind: "user" | "template" | "check" | "remove" | "other";
  pin: string | null;
  name: string | null;
  status: DeviceCommandStatus;
  returnCode: number | null;
  attempts: number;
  createdAt: string;
  sentAt: string | null;
  executedAt: string | null;
}

export interface CreateDevicePayload {
  serialNumber: string;
  alias?: string;
  location?: string;
  model?: string;
  protocol?: DeviceProtocol;
  allowedIps?: string | null;
  ipLock?: DeviceIpLock;
  /** تُترك فارغة ليتبع الجهاز منطقة الشركة */
  timezone?: string;
  /** يُترك فارغاً للفرع الرئيسي */
  branchId?: string;
}

export type UpdateDevicePayload = Partial<CreateDevicePayload> & {
  status?: DeviceStatus;
};

/** ما يُكتب في الجهاز ليتصل بالسيرفر (GET /attendance/devices/:id/setup) */
export interface DeviceSetup {
  protocol: DeviceProtocol;
  serialNumber: string;
  zk?: {
    serverAddress: string;
    serverPort: number;
    https: boolean;
    path: string;
  };
  hikvision?: { host: string; port: number; https: boolean; urlPath: string };
  api?: { url: string; deviceIdHeader: string; deviceKeyHeader: string };
}

export type AttendanceStatus =
  | "present"
  | "late"
  | "early_leave"
  | "late_and_early_leave"
  | "incomplete"
  | "absent"
  | "on_leave"
  | "on_mission"
  | "off_day"
  | "holiday"
  | "unclassified"
  | "not_employed";

export interface DailySummaryRow {
  employeeId?: string;
  employeeCode: string;
  employeeName?: string;
  shiftName?: string;
  /** موعد اليوم كما سرى: "08:00-16:00" أو بفترتين */
  shiftTimes?: string | null;
  firstPunch: string | null;
  lastPunch: string | null;
  totalMinutes: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  /** خروج أثناء الدوام (وضع الأزواج) */
  gapMinutes?: number;
  /** ما أعفاه إذن أو مأمورية معتمدة */
  excusedMinutes?: number;
  overtimeMinutes: number;
  status: AttendanceStatus;
  leaveReason?: string;
  holidayName?: string;
}

export interface MonthlyReportDay {
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  minutes: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  gapMinutes?: number;
  excusedMinutes?: number;
  overtimeMinutes: number;
  status: AttendanceStatus;
  leaveReason?: string;
  holidayName?: string;
  workHours?: number;
  overtimeHours?: number;
  shiftName?: string | null;
  shiftTimes?: string | null;
}

export interface MonthlyReport {
  employeeId: string;
  month: number;
  year: number;
  shiftName?: string;
  totalDays: number;
  elapsedDays: number;
  notEmployedDays: number;
  offDays: number;
  holidayDays: number;
  workingDays: number;
  presentDays: number;
  leaveDays: number;
  absentDays: number;
  incompleteDays: number;
  missionDays?: number;
  totalMinutes: number;
  totalLateMinutes: number;
  totalEarlyLeaveMinutes: number;
  totalGapMinutes?: number;
  totalExcusedMinutes?: number;
  totalOvertimeMinutes: number;
  totalWorkHours: number;
  totalOvertimeHours: number;
  dailyBreakdown: MonthlyReportDay[];
}

/** سياسة الحضور للشركة (GET/PATCH /attendance/settings) */
export interface AttendanceSettings {
  /** أيام الراحة الأسبوعية (0 = الأحد … 6 = السبت) */
  weeklyOffDays: number[];
  deductAbsence: boolean;
  deductLateness: boolean;
  payOvertime: boolean;
  /** أجر الساعة الإضافية نسبةً من أجر الساعة (150 = مرة ونصف) — الوضع المخصص */
  overtimeRatePercent: number;
  /** law = بقانون دولة الشركة، custom = بالنسب أدناه */
  overtimeMode: "law" | "custom";
  overtimeBasis: "basic" | "total";
  /** null = كساعة يوم العمل */
  overtimeNightPercent: number | null;
  overtimeRestDayPercent: number | null;
  overtimeHolidayPercent: number | null;
  /** نافذة الليل HH:mm (null = نافذة القانون) */
  nightFrom: string | null;
  nightTo: string | null;
  overtimeMinMinutes: number;
  syncBiometrics: boolean;
  /** full = يُحسب التأخير كله إن تجاوز السماح · after_grace = ما بعد السماح فقط */
  graceMode: GraceMode;
  /** تقريب التأخير لأعلى لكتلة (0 = بلا تقريب) */
  lateRounding: RoundingBlock;
  /** تقريب الإضافي لأسفل لكتلة */
  overtimeRounding: RoundingBlock;
  overtimeCount: OvertimeCount;
  punchPairing: PunchPairing;
  incompletePolicy: IncompletePolicy;
  /** شرائح التأخير: من بلغ دقائقها يُخصم جزء اليوم (null = بالدقيقة) */
  lateTiers: LateTier[] | null;
  mobileSelfie: MobileSelfieMode;
}

export type GraceMode = "full" | "after_grace";
export type RoundingBlock = 0 | 5 | 10 | 15 | 30;
/** span = ما زاد على الوردية · after_shift = بعد نهايتها فقط · approved = المعتمد بطلب فقط */
export type OvertimeCount = "span" | "after_shift" | "approved";
/** first_last = من أول بصمة لآخرها · pairs = أزواج دخول وخروج */
export type PunchPairing = "first_last" | "pairs";
/** يوم البصمة الواحدة في المسير */
export type IncompletePolicy = "ignore" | "absent" | "half_day";
export type MobileSelfieMode = "off" | "optional" | "required";
export interface LateTier {
  minutes: number;
  /** جزء اليوم المخصوم (0.25 = ربع يوم) */
  dayFraction: number;
}

// ─── طلبات الحضور ────────────────────────────────────

export type AttendanceRequestType =
  | "correction"
  | "permission"
  | "mission"
  | "overtime";
export type AttendanceRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled";

export interface AttendanceRequest {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  type: AttendanceRequestType;
  typeLabel: string;
  status: AttendanceRequestStatus;
  /** يوم الدوام الذي يخصه الطلب */
  date: string;
  /** آخر يوم في مأمورية بالأيام */
  endDate: string | null;
  punchTime: string | null;
  punchType: "check_in" | "check_out" | null;
  fromTime: string | null;
  toTime: string | null;
  minutes: number | null;
  approvedMinutes: number | null;
  reasonCode: string;
  reasonLabel: string;
  note: string | null;
  decidedAt: string | null;
  decidedByName: string | null;
  decisionNote: string | null;
  createdAt: string;
}

/** أسباب كل نوع (GET /attendance/requests/reasons) */
export type AttendanceRequestReasons = Record<
  AttendanceRequestType,
  Record<string, string>
>;

// ─── كشف الحضور والاستثناءات ─────────────────────────

export interface AttendanceSheetCell {
  date: string;
  status: AttendanceStatus;
  minutes?: number;
  late?: number;
  early?: number;
  gap?: number;
  overtime?: number;
  shift?: string | null;
}

export interface AttendanceSheetTotals {
  present: number;
  absent: number;
  incomplete: number;
  lateDays: number;
  lateMinutes: number;
  earlyMinutes: number;
  gapMinutes: number;
  overtimeMinutes: number;
  workedMinutes: number;
  leave: number;
  mission: number;
  offDays: number;
  holidays: number;
}

export interface AttendanceSheetRow {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  departmentName: string | null;
  branchName: string | null;
  cells: AttendanceSheetCell[];
  totals: AttendanceSheetTotals;
}

export interface AttendanceSheet {
  month: number;
  year: number;
  days: string[];
  rows: AttendanceSheetRow[];
}

export type AttendanceExceptionKind =
  | "absent"
  | "incomplete"
  | "late"
  | "early_leave"
  | "gap"
  | "unclassified";

export interface AttendanceException {
  date: string;
  employeeId: string;
  employeeCode: string;
  fullName: string;
  branchName: string | null;
  kind: AttendanceExceptionKind;
  kindLabel: string;
  minutes: number | null;
  shift: string | null;
  /** له طلب حضور معلّق في اليوم */
  pendingRequest: boolean;
}

// ─── جدول الدوام: التناوب والتعيين والفترات الخاصة ─────

export interface ShiftRotation {
  id: string;
  name: string;
  /** يوم بيوم: معرّف وردية أو null للراحة */
  cycle: (string | null)[];
  anchorDate: string;
}

export interface ShiftAssignment {
  id: string;
  employeeId: string;
  effectiveFrom: string;
  shiftId: string | null;
  shiftName: string | null;
  rotationId: string | null;
  rotationName: string | null;
  note: string | null;
  createdByName: string | null;
  createdAt: string;
  current: boolean;
  planned: boolean;
}

export interface SpecialPeriod {
  id: string;
  kind: "ramadan";
  name: string;
  startDate: string;
  endDate: string;
}

/** قفل الحضور (GET/PUT /attendance/lock) */
export interface AttendanceLock {
  lockedThrough: string | null;
  lockedAt: string | null;
  lockedByName: string | null;
  /** أشهر صُرف مسيرها (YYYY-MM): مقفلة لموظفيها دائماً */
  disbursedMonths: string[];
}

export interface PublicHoliday {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

/** رقم وصلت منه بصمات ولا يقابله موظف */
export interface UnlinkedPin {
  pin: string;
  punches: number;
  firstPunch: string;
  lastPunch: string;
  devices: string[];
}

export type ImportDateOrder = "DMY" | "MDY" | "YMD";

export interface ImportPreview {
  headerRow: number;
  headers: string[];
  rows: string[][];
  totalRows: number;
  guess: {
    pinColumn: number | null;
    dateTimeColumn: number | null;
    dateColumn: number | null;
    timeColumn: number | null;
    typeColumn: number | null;
    dateOrder: ImportDateOrder;
  };
}

export interface ImportMapping {
  pinColumn: number;
  dateTimeColumn?: number;
  dateColumn?: number;
  timeColumn?: number;
  typeColumn?: number;
  headerRow?: number;
  dateOrder?: ImportDateOrder;
  deviceId?: string;
}

export interface ImportResult {
  total: number;
  imported: number;
  duplicates: number;
  unlinked: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

// --- Subscriptions ---
export interface QuotaUsage {
  allowed: boolean;
  limit: number | null;
  used: number;
  remaining: number | null;
}

/** ملخص الاشتراك (GET /subscriptions/me و /subscriptions/tenant/:id) */
export interface SubscriptionSummary {
  isSuperSystem?: boolean;
  plan: {
    id?: string;
    name: string;
    nameAr: string;
    price?: string | number | null;
    billingCycle?: string;
  };
  status: string;
  startDate?: string;
  endDate?: string | null;
  quotas: Record<string, QuotaUsage> | null;
  message?: string;
}

/** نتيجة POST /employees/onboard */
export interface OnboardingResult {
  employee: Employee;
  user?: User;
  role?: Role;
  contract?: Contract;
  salary?: Salary;
}

// --- JWT & Security ---
export interface JwtPermission {
  name: string;
  scope?: "system" | "tenant";
  tenantId?: string | null;
}

export interface JwtRole {
  id: string;
  name: string;
  scope?: "system" | "tenant";
  permissions?: JwtPermission[];
}

/** محتوى الـ JWT كما يوقّعه الباك إند (AuthService.getTokens) */
export interface DecodedToken {
  sub: string;
  tenantId?: string | null;
  isSuperAdmin: boolean;
  isSystemAdmin: boolean;
  employeeId?: string;
  role?: JwtRole | null;
  isDisclaimerAccepted?: boolean;
  /** وضع الدعم: معرّف مالك النظام الذي يعمل داخل الشركة بهذا التوكن */
  supportBy?: string;
  /** إعدادات دولة الشركة (تغيب عن مالك النظام) — انظر utils/countries */
  country?: string;
  currency?: string;
  timezone?: string;
  /** وقت الإصدار والانتهاء بالثواني (يضيفهما توقيع الـ JWT) */
  iat?: number;
  exp?: number;
}

// --- Toast ---
export type ToastType = "success" | "error" | "info" | "warning";

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

// ============================================
// Settlements
// ============================================

export enum SettlementType {
  FULL = "FULL",
  PARTIAL = "PARTIAL",
}

/** سنة خدمة: ما اكتُسب فيها وما خرج منها */
export interface LeaveYear {
  /** رقمها منذ التعيين (1 = أول سنة) */
  year: number;
  from: string;
  to: string;
  serviceDays: number;
  unpaidDays: number;
  allowance: number;
  earnedDays: number;
  usedDays: number;
  settledDays: number;
  remainingDays: number;
}

/** رصيد الموظف كاملاً سنةً سنة (ما يُدفع في التسوية الكاملة)، بلا حد ترحيل */
export interface FullLeaveBalance {
  from: string;
  /** دفعت تسوية كاملة ما قبل هذا اليوم */
  paidUntil: string | null;
  years: LeaveYear[];
  earnedDays: number;
  /** محجوز لإجازات اعتُمدت قبل آخر تسوية */
  reservedDays: number;
  usedDays: number;
  settledDays: number;
  /** أخذه زيادةً في سنة أُغلقت ولم يُرحَّل عليه */
  adjustmentDays: number;
  /** مجموع ما سبق (سالب: أخذ أكثر مما استحق) */
  totalDays: number;
  /** ما يُدفع: المجموع، ولا يقل عن صفر */
  days: number;
}

/** الرصيد المتاح في الحقول مباشرة، ورصيد التسوية الكاملة في `full` */
export interface SettlementPreview {
  employeeId: string;
  /** اليوم الذي حُسب الرصيد حتى نهايته (YYYY-MM-DD) */
  settlementDate: string;
  year: number;
  serviceDays: number;
  availableDays: number;
  /** الراتب الإجمالي الحالي (آخر راتب) */
  monthlySalary: number;
  dailyRate: number;
  /** الكاملة: كل يوم براتب الفترة التي اكتُسب فيها */
  totalAmountIfFull: number;
  /** الرصيد الباقي فترةً فترة من الأقدم: الجزئية تصرف من أوله */
  payPeriods: SettlementPayPeriod[];
  /** من أي يوم وحتى أي يوم حُسب الاستحقاق */
  accrualFrom: string;
  accrualUntil: string;
  /** انتهى العقد قبل يوم التسوية: ما بعده لا يُحسب حتى يُجدَّد */
  contractEnded: boolean;
  annualLeaveDays: number;
  earnedDays: number;
  carriedOverDays: number;
  usedDays: number;
  settledDays: number;
  unpaidDays: number;
  full: FullLeaveBalance & LeaveBalanceValues;
  /** أيام فوق حد الترحيل: تُصرف في التسوية الكاملة وحدها */
  heldDays: number;
  carryOverCap: number;
}

export interface ConfirmSettlementPayload {
  employeeId: string;
  settlementDate: string;
  settlementType: SettlementType;
  daysToSettle?: number;
  notes?: string;
  payoutMethod?: "payroll" | "direct";
  payoutPaymentMethod?: "cash" | "bank_transfer";
  payoutDate?: string;
}

// الإشعارات: types/notifications.ts
