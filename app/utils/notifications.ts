// utils/notifications.ts — عرض الإشعارات: الأيقونات، الألوان، الأوقات، قراءة البث
import type { Component } from "vue";
import {
  AlarmClock,
  Banknote,
  Bell,
  BookX,
  Building2,
  RotateCcw,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CircleMinus,
  ClipboardCheck,
  Coins,
  Crown,
  FileCheck,
  FileSignature,
  FileText,
  Fingerprint,
  Gift,
  GraduationCap,
  HandCoins,
  IdCard,
  Info,
  Landmark,
  LogOut,
  Megaphone,
  Network,
  PackageCheck,
  PackageX,
  Receipt,
  Scale,
  Sparkles,
  Star,
  Truck,
  UserCheck,
  UserCog,
  UserPlus,
  Wallet,
  WifiOff,
  ShieldAlert,
} from "lucide-vue-next";
import type {
  NotificationDetail,
  NotificationSeverity,
} from "../types/notifications";
import { formatCurrency, formatDate, formatDateTime } from "./format";

/** أسماء الأيقونات في سجل الأنواع (الباك إند) ← مكوّناتها */
const ICONS: Record<string, Component> = {
  megaphone: Megaphone,
  "calendar-plus": CalendarPlus,
  "calendar-check": CalendarCheck,
  "hand-coins": HandCoins,
  landmark: Landmark,
  "log-out": LogOut,
  "file-check": FileCheck,
  "file-text": FileText,
  "id-card": IdCard,
  "user-check": UserCheck,
  "user-plus": UserPlus,
  sparkles: Sparkles,
  wallet: Wallet,
  gift: Gift,
  "circle-minus": CircleMinus,
  banknote: Banknote,
  scale: Scale,
  fingerprint: Fingerprint,
  "wifi-off": WifiOff,
  "shield-alert": ShieldAlert,
  "package-x": PackageX,
  truck: Truck,
  receipt: Receipt,
  "calendar-clock": CalendarClock,
  coins: Coins,
  "book-x": BookX,
  crown: Crown,
  "building-2": Building2,
  "rotate-ccw": RotateCcw,
  info: Info,
  "alarm-clock": AlarmClock,
  "clipboard-check": ClipboardCheck,
  network: Network,
  "package-check": PackageCheck,
  "file-signature": FileSignature,
  star: Star,
  "graduation-cap": GraduationCap,
  "user-cog": UserCog,
};

export const notificationIcon = (name?: string | null): Component =>
  (name && ICONS[name]) || Bell;

const REQUEST_ENTITIES = new Set([
  "leave",
  "advance",
  "loan",
  "resignation",
  "bonus",
  "deduction",
]);

/**
 * وجهة الإشعار: سجله نفسه. الأولوية لرابطه إن كان يحدد السجل، وإشعار أقدم رابطه
 * صفحة عامة تُشتق وجهته من كيانه. بلا وجهة (رسالة إدارة): null فتُفتح تفاصيله.
 */
export const notificationTarget = (item: {
  type: string;
  link: string | null;
  entityType?: string | null;
  entityId?: string | null;
}): string | null => {
  if (item.type === "manager_message") return null;
  const { link, entityType, entityId } = item;
  if (link?.includes("?") || (link && entityId && link.includes(entityId))) {
    return link;
  }
  if (entityId && entityType) {
    if (REQUEST_ENTITIES.has(entityType)) {
      return `/dashboard/requests?open=${entityType}:${entityId}`;
    }
    switch (entityType) {
      case "employee":
        return `/dashboard/employees/${entityId}`;
      case "stock_transfer":
        return `/dashboard/inventory/transfers?open=${entityId}`;
      case "pos_shift":
        return `/dashboard/pos/shifts?open=${entityId}`;
      case "biometric_device":
        return `/dashboard/attendance?tab=devices&open=${entityId}`;
    }
  }
  return link;
};

export const SEVERITY_LABEL: Record<NotificationSeverity, string> = {
  info: "معلومة",
  success: "تم",
  warning: "تنبيه",
  danger: "عاجل",
};

/** خطورة رسائل الإدارة كما يختارها المرسل */
export const MESSAGE_SEVERITY_LABEL = {
  info: "عادية",
  warning: "مهمة",
  danger: "عاجلة",
} as const;

/** «الآن» / «منذ 5 د» / «منذ 3 س» / «منذ يومين» / تاريخ لما هو أقدم من أسبوع */
export const timeAgo = (iso: string): string => {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "الآن";
  if (minutes < 60) return `منذ ${minutes} د`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `منذ ${hours} س`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "أمس";
  if (days === 2) return "منذ يومين";
  if (days < 7) return `منذ ${days} أيام`;
  return formatDate(iso);
};

/** قيمة سطر في التفاصيل بصيغتها: تاريخ، وقت بتوقيت الشركة، مبلغ بعملتها */
export const detailValue = (detail: NotificationDetail): string => {
  if (detail.value === null || detail.value === "") return "—";
  switch (detail.format) {
    case "date":
      return formatDate(`${String(detail.value).slice(0, 10)}T00:00:00`);
    case "datetime":
      return formatDateTime(detail.value);
    case "money":
      return formatCurrency(detail.value);
    default:
      return String(detail.value);
  }
};

/**
 * الأيام المتبقية حتى موعد (data.dueDate في تنبيهات الانتهاء) محسوبة الآن،
 * لا كما كُتبت وقت الإشعار: «باقي 12 يوماً» / «اليوم» / «انتهى منذ 3 أيام».
 */
export const dueText = (data: Record<string, unknown>): string | null => {
  const due = typeof data.dueDate === "string" ? data.dueDate : null;
  if (!due) return null;
  const today = new Date();
  const start = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const days = Math.round(
    (Date.parse(`${due}T00:00:00Z`) - start) / 86_400_000,
  );
  if (days === 0) return "ينتهي اليوم";
  if (days === 1) return "ينتهي غداً";
  if (days > 1) return `باقي ${days} ${days <= 10 ? "أيام" : "يوماً"}`;
  const ago = -days;
  return `انتهى منذ ${ago} ${ago === 1 ? "يوم" : ago <= 10 ? "أيام" : "يوماً"}`;
};

/**
 * يقرأ بثاً (text/event-stream) ويستدعي onEvent لكل حدث مكتمل حتى ينتهي
 * الاتصال أو يُلغى. التعليقات (": ping") تُتجاهل.
 */
export const readEventStream = async (
  res: Response,
  onEvent: (event: string, data: string) => void,
): Promise<void> => {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let end = buffer.indexOf("\n\n");
    while (end >= 0) {
      const frame = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      let event = "message";
      const data: string[] = [];
      for (const line of frame.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
      }
      if (data.length) onEvent(event, data.join("\n"));
      end = buffer.indexOf("\n\n");
    }
  }
};
