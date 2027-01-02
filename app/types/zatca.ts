// types/zatca.ts — الربط مع هيئة الزكاة والضريبة والجمارك (المرحلة الثانية)
import type { NationalAddress, ZatcaStatus } from "./sales";

export type ZatcaEnvironmentKey = "production" | "simulation" | "sandbox";

export interface ZatcaDeviceRow {
  id: string;
  name: string;
  code: string;
  lastSeenAt: string | null;
  /** null = الجهاز لم يُربط: يوقّع السيرفر فواتيره بعد رفعها */
  unitId: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
  documents: number;
}

export interface ZatcaOverview {
  /** منشأة سعودية مسجّلة في الضريبة */
  applicable: boolean;
  /** false = الربط الجديد موقوف من المنصة (غائب من سيرفر أقدم = مفتوح) */
  open?: boolean;
  ready: boolean;
  missing: string[];
  environments: ZatcaEnvironmentKey[];
  server: {
    id: string;
    name: string;
    environment: ZatcaEnvironmentKey;
    taxNumber: string;
    activatedAt: string | null;
    expiresAt: string | null;
  } | null;
  taxNumberChanged: boolean;
  devices: ZatcaDeviceRow[];
  documents: Partial<Record<ZatcaStatus, number>>;
  /** مبسطة تجاوزت 24 ساعة ولم تصل الهيئة */
  overdue: number;
  incompleteCustomers: { id: string; code: string; name: string }[];
  incompleteTaxRates: { id: string; name: string }[];
}

export interface ZatcaDocumentRow {
  id: string;
  sourceType: "invoice" | "return";
  sourceId: string;
  number: string;
  standard: boolean;
  status: ZatcaStatus;
  messages: { type: "error" | "warning" | "info"; code: string; message: string }[];
  attempts: number;
  issuedAt: string;
  decidedAt: string | null;
  nextAttemptAt: string | null;
  unitName: string;
  total: number;
  customerName: string | null;
}

export type { NationalAddress };
