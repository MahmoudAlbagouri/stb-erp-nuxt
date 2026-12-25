// قانون عمل دولة الشركة كما يعيده السيرفر (GET /hr-settings/labor) — لا نسخة منه
// في الواجهة: النسب والمسميات مصدرها السيرفر وحده.
import type { NationalityType } from "./index";

export type WageBase = "basic" | "basic_housing" | "total";

export interface InsuranceBranch {
  key: string;
  name: string;
  base: WageBase;
  employee: number;
  employer: number;
  floor: number | null;
  ceiling: number | null;
  service: { from: number | null; to: number | null } | null;
  /** التغيير القادم المعلن (YYYY-MM) */
  next: {
    from: string;
    employee: number;
    employer: number;
    floor: number | null;
    ceiling: number | null;
  } | null;
}

/** نظام داخل الفئة: قديم أو جديد حسب تاريخ أول تسجيل */
export interface InsuranceCohort {
  key: string;
  name: string;
  hint: string | null;
  branches: InsuranceBranch[];
  employee: number;
  employer: number;
}

export interface LaborLaw {
  country: string;
  countryName: string;
  /** شهر النسب المعروضة (YYYY-MM) */
  month: string;
  labels: {
    nationality: Record<NationalityType, string>;
    residency: string;
    nationalId: string;
    nationalIdLength: number | null;
  };
  /** نظام كفالة: تاريخ انتهاء الإقامة إلزامي للوافد */
  sponsorship: boolean;
  bank: { iban: boolean; label: string; length: number | null; hint: string };
  insurance: {
    name: string;
    base: WageBase;
    /** أرقامها مؤكدة من مصدر حديث */
    verified: boolean;
    enabled: boolean;
    mode: "law" | "custom";
    notes: string[];
    citizen: InsuranceCohort[];
    expat: InsuranceCohort[];
    custom: {
      base: WageBase;
      citizen: { employee: number; employer: number };
      expat: { employee: number; employer: number };
    } | null;
  } | null;
  eos: {
    law: string;
    basis: WageBase;
    accrues: boolean;
    appliesTo: "all" | "expat";
    uninsuredOnly: boolean;
    notes: string[];
  } | null;
  /** ضريبة الدخل على الرواتب؛ null = لا يحسبها النظام (انظر salaryTax) */
  incomeTax: {
    name: string;
    law: string;
    enabled: boolean;
    exemption: number;
    disabledExemption: number;
    /** جهة عمل غير أصلية: نسبة واحدة بلا إعفاء */
    secondaryRate: number;
    privateInsurance: { percent: number; max: number };
    tables: TaxTable[];
    levies: { name: string; percent: number }[];
    notes: string[];
  } | null;
  /** في الدولة ضريبة على الرواتب، ولو لم يحسبها النظام بعد */
  salaryTax: boolean;
  /** أقل قرض في دولة الشركة ما لم تحدده (0 = بلا حد) */
  minLoan: number;
  annualLeave: {
    days: number;
    suggested: number;
    steps?: { afterYears: number; days: number }[];
  };
  overtimePercent: number;
  /** الإضافي بالقانون بنوعه: الزيادة % والأساس ونافذة الليل */
  overtime?: {
    hourOn: "basic" | "total";
    premiumOn: "basic" | "total";
    normal: number;
    night?: number;
    restDay?: number;
    holiday?: number;
    nightFrom?: string;
    nightTo?: string;
    law: string | null;
  };
  loanDeduction: { percent: number; of: WageBase; law: string } | null;
  reviewedOn: string;
  reviewDue: boolean;
}

/** جدول شرائح لأصحاب صافٍ سنوي بين حدّين */
export interface TaxTable {
  from: number;
  upTo: number | null;
  slabs: { from: number; upTo: number | null; rate: number }[];
}

export type TaxCategory = "main" | "disabled" | "secondary" | "exempt";

/** ما مضى من السنة الضريبية قبل النظام */
export interface TaxOpening {
  year: number;
  days: number;
  base: number;
  tax: number;
}

/** كيف حُسبت ضريبة الشهر (محفوظة على القسيمة) */
export interface TaxCalculation {
  name: string;
  category: TaxCategory;
  days: number;
  taxable: number;
  insurance: number;
  privateInsurance: number;
  base: number;
  ytdDays: number;
  ytdBase: number;
  annualBase: number;
  exemption: number;
  annualNet: number;
  annualTax: number;
  dueToDate: number;
  withheldBefore: number;
  /** سالبة = رد ما زاد خصمه */
  tax: number;
  carried: number;
}

/** استقطاع قانوني صغير (صندوق الشهداء) */
export interface LevyLine {
  key: string;
  name: string;
  percent: number;
  base: number;
  amount: number;
}

/** راتب قبل حفظه: تأميناته وضريبته وصافيه */
export interface PayPreview {
  insurance: InsuranceShares;
  tax: TaxCalculation | null;
  levies: LevyLine[];
  net: number;
}

export interface TaxFigures {
  taxable: string;
  insurance: string;
  base: string;
  tax: string;
  levies: string;
}

export interface TaxStatementRow extends TaxFigures {
  employeeId: string;
  fullName: string;
  employeeCode: string;
  nationalId: string | null;
  category: TaxCategory;
  days: number;
  months: ({ month: number } & TaxFigures)[];
  openingBase: string;
  openingTax: string;
  due: string;
  /** المستحق ناقص المخصوم: موجب عليه، سالب له */
  difference: string;
}

/** كشف ضريبة الرواتب لسنة */
export interface TaxStatement {
  year: number;
  name: string | null;
  levyName: string | null;
  rows: TaxStatementRow[];
  months: ({ month: number; employees: number } & TaxFigures)[];
  totals: TaxFigures & { due: string; difference: string };
}

export interface InsuranceLine {
  key: string;
  name: string;
  base: number;
  employeeRate: number;
  employerRate: number;
  employee: number;
  employer: number;
}

export interface InsuranceShares {
  base: number;
  employeeRate: number;
  employerRate: number;
  employee: number;
  employer: number;
  lines: InsuranceLine[];
}

/** معاينة نهاية الخدمة: المبلغ وكيف وصل إليه */
export interface EosPreview {
  amount: number;
  law: string | null;
  notes: string[];
  country: string;
  basis: WageBase | null;
  wage: number;
  /** المدة المصروف عنها */
  serviceYears: number;
  /** صُرفت له نهاية خدمة قبلها: خدمته كاملة (بها تُختار الشريحة) */
  totalServiceYears?: number;
  /** من أي يوم وحتى أي يوم حُسبت الخدمة */
  serviceFrom: string;
  serviceUntil: string;
  /** انتهى العقد قبل التاريخ المختار: ما بعده لا يُحسب حتى يُجدَّد */
  contractEnded: boolean;
  countedYears: number;
  /** المدة المصروف عنها تقويمياً */
  period: { years: number; months: number; days: number };
  /** كل شريحة: سنواتها × ما تعطيه عن السنة = أشهر أجر ومبلغها */
  lines: {
    fromYear: number;
    toYear: number | null;
    perYear: [number, number];
    years: number;
    months: number;
    amount: number;
  }[];
  /** المستحق قبل أثر السبب (بعد السقف) */
  gross: number;
  months: number;
  factor: number;
  note: string | null;
}
