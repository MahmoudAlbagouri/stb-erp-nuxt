import type { TenantStatus } from "@/types";

/** أسماء حالات الشركة (حالة آخر اشتراك). الترتيب هنا هو ترتيب خيارات الفلتر */
export const TENANT_STATUS_LABELS: Record<TenantStatus, string> = {
  active: "نشطة",
  trial: "تجريبية",
  expired: "منتهية",
  suspended: "موقوفة",
  pending: "بانتظار التفعيل",
  cancelled: "ملغاة",
  none: "بلا اشتراك",
};

export type TenantStatusTone =
  | "success"
  | "accent"
  | "warning"
  | "danger"
  | "muted";

export const TENANT_STATUS_TONES: Record<TenantStatus, TenantStatusTone> = {
  active: "success",
  trial: "accent",
  expired: "danger",
  suspended: "danger",
  pending: "warning",
  cancelled: "muted",
  none: "muted",
};

/** اسم الحالة لأي قيمة (قيمة غير متوقعة من سيرفر أحدث تظهر كما هي) */
export const tenantStatusLabel = (status: string | null | undefined) =>
  TENANT_STATUS_LABELS[(status ?? "none") as TenantStatus] ?? status ?? "";

export const tenantStatusTone = (
  status: string | null | undefined,
): TenantStatusTone =>
  TENANT_STATUS_TONES[(status ?? "none") as TenantStatus] ?? "muted";
