// utils/zatca.ts — تسميات الربط مع هيئة الزكاة، والعنوان الوطني
import type { NationalAddress, ZatcaStatus } from "@/types/sales";
import type { ZatcaEnvironmentKey } from "@/types/zatca";

export const ZATCA_STATUS: Record<
  ZatcaStatus,
  { label: string; tone: "draft" | "progress" | "done" | "cancelled" | "info" }
> = {
  pending: { label: "بانتظار الهيئة", tone: "progress" },
  blocked: { label: "ينقصها بيان", tone: "cancelled" },
  accepted: { label: "مقبولة", tone: "done" },
  warning: { label: "مقبولة بملاحظة", tone: "done" },
  rejected: { label: "مرفوضة", tone: "cancelled" },
};

export const ZATCA_ENVIRONMENT_LABELS: Record<ZatcaEnvironmentKey, string> = {
  production: "الربط الفعلي",
  simulation: "المحاكاة (تجربة)",
  sandbox: "بيئة المطورين",
};

/** هويات منشأة غير مسجّلة في الضريبة (قائمة الهيئة) */
export const BUYER_ID_LABELS: Record<string, string> = {
  CRN: "السجل التجاري",
  "700": "الرقم الموحد (700)",
  MOM: "رخصة وزارة البلديات",
  MLS: "رخصة وزارة الموارد البشرية",
  SAG: "رخصة وزارة الاستثمار",
  TIN: "الرقم المميز",
  NAT: "هوية وطنية (فرد)",
  IQA: "إقامة (فرد)",
  GCC: "هوية خليجية (فرد)",
  PAS: "جواز سفر (فرد)",
  OTH: "أخرى",
};

export const emptyAddress = (): Required<NationalAddress> => ({
  street: "",
  buildingNumber: "",
  district: "",
  city: "",
  postalCode: "",
});

/** من السيرفر للنموذج: كل الحقول نصوص */
export const addressForm = (
  address?: NationalAddress | null,
): Required<NationalAddress> => ({
  street: address?.street ?? "",
  buildingNumber: address?.buildingNumber ?? "",
  district: address?.district ?? "",
  city: address?.city ?? "",
  postalCode: address?.postalCode ?? "",
});

/** من النموذج للسيرفر: الفارغ كله null */
export const addressPayload = (
  form: NationalAddress,
): NationalAddress | null => {
  const entries = Object.entries(form).map(
    ([key, value]) => [key, value?.trim() || null] as const,
  );
  return entries.some(([, value]) => value) ? Object.fromEntries(entries) : null;
};
