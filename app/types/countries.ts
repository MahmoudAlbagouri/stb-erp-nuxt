// types/countries.ts — إعدادات الدول في لوحة مالك النظام
import type { TaxNumberRule } from "../utils/tax";

export interface VatRateEntry {
  /** أول يوم تسري فيه */
  from: string;
  rate: number;
}

export interface CountryEditable {
  taxNumber: TaxNumberRule;
  vatRates: VatRateEntry[];
  invoiceTitles: { standard: string; simplified: string };
  /** 0 الأحد … 6 السبت */
  weeklyOffDays: number[];
}

export interface CountrySettings {
  code: string;
  nameAr: string;
  currency: string;
  currencyNameAr: string;
  timezone: string;
  isOpen: boolean;
  eInvoicingOpen: boolean;
  /** النسبة السارية اليوم */
  vatRate: number;
  current: CountryEditable;
  defaults: CountryEditable;
  /** ما عدّله المالك عن الأصل */
  customized: (keyof CountryEditable)[];
  /** ما يدعمه النظام في الدولة (للعرض فقط) */
  support: {
    eInvoicing: "zatca" | null;
    insurance: "ready" | "needs_review" | "none";
    incomeTax: "ready" | "none" | "not_supported";
    leaveTemplates: boolean;
  };
  tenants: number;
  updatedAt: string | null;
}

/** null = العودة للأصل، والغائب لا يتغير */
export type CountryUpdate = {
  isOpen?: boolean;
  eInvoicingOpen?: boolean;
} & { [K in keyof CountryEditable]?: CountryEditable[K] | null };

/** شركات ما زالت على نسبة ضريبة سابقة */
export interface StaleVat {
  fromRate: number;
  toRate: number;
  companies: { id: string; companyName: string; products: number }[];
}

/** ما يمنع نقل شركة لدولة أخرى، وما يحتاج مراجعة بعده */
export interface CountryChangePreview {
  from: { code: string; nameAr: string; currency: string };
  to: { code: string; nameAr: string; currency: string };
  blockers: { label: string; count: number }[];
  review: { label: string; count: number }[];
}
