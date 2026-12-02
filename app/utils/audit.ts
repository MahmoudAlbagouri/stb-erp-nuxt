// utils/audit.ts — عرض سجل التدقيق
import type { Component } from "vue";
import {
  Ban,
  CircleCheck,
  FileDown,
  LogIn,
  Pencil,
  Plus,
  Trash2,
  Zap,
} from "lucide-vue-next";
import type { AuditAction } from "../types/hr";
import { formatDate, formatDateTime } from "./format";

export const AUDIT_ACTION: Record<
  AuditAction,
  { label: string; icon: Component; tone: "good" | "warn" | "bad" | "calm" }
> = {
  create: { label: "إضافة", icon: Plus, tone: "good" },
  update: { label: "تعديل", icon: Pencil, tone: "calm" },
  delete: { label: "حذف", icon: Trash2, tone: "bad" },
  approve: { label: "اعتماد", icon: CircleCheck, tone: "good" },
  reject: { label: "رفض", icon: Ban, tone: "bad" },
  export: { label: "تصدير", icon: FileDown, tone: "warn" },
  login: { label: "دخول", icon: LogIn, tone: "calm" },
  other: { label: "تنفيذ", icon: Zap, tone: "calm" },
};

export const ACTOR_KIND: Record<string, string> = {
  user: "",
  support: "وضع الدعم",
  pos: "شاشة كاشير",
  driver: "شاشة طيار",
  system: "النظام",
};

/** قيم القوائم الشائعة: تُعرض بالعربي لا بمفتاحها */
const VALUE_LABEL: Record<string, string> = {
  pending: "معلّق",
  approved: "معتمد",
  rejected: "مرفوض",
  active: "نشط",
  inactive: "غير نشط",
  terminated: "منتهي الخدمة",
  completed: "مكتمل",
  paid: "مسدَّد",
  cancelled: "ملغي",
  draft: "مسودة",
  issued: "صادرة",
  posted: "معتمدة",
  annual: "سنوية",
  unpaid: "بدون راتب",
  other: "أخرى",
  payroll: "مع المسير",
  direct: "مباشرة",
  none: "بلا صلاحيات",
  same: "نفس الصلاحيات",
  custom: "صلاحيات محددة",
  saudi: "مواطن",
  non_saudi: "وافد",
  law: "نسب القانون",
  main: "جهة عمله الأصلية",
  disabled: "ذو إعاقة أو يرعاه",
  secondary: "جهة عمل غير أصلية",
  exempt: "معفى من الضريبة",
  CASH: "نقدي",
  BANK: "بنكي",
  cash: "نقداً",
  bank_transfer: "تحويل بنكي",
  done: "تم",
  skipped: "تُجووز",
  manager: "المدير المباشر",
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

/** قيمة حقل قبل/بعد كما يقرؤها المستخدم */
export const auditValueText = (value: string | null): string => {
  if (value === null || value === "") return "فارغ";
  if (VALUE_LABEL[value]) return VALUE_LABEL[value];
  if (ISO_DAY.test(value)) return formatDate(`${value}T00:00:00`);
  if (ISO_TIME.test(value)) return formatDateTime(value);
  // معرّف سجل: لا يعني القارئ، ويكفيه أنه تغيّر
  if (UUID.test(value)) return `#${value.slice(0, 6)}`;
  return value;
};
