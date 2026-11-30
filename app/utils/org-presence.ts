// utils/org-presence.ts — حالة الموظف اليوم كما تُعرض في الهيكل: حاضر، متأخر،
// في إجازة، غائب… بلون ونص (الحالة لا تُقرأ من اللون وحده).
import type { OrgNode } from "../types/hr";
import { formatDate, formatTime } from "./format";

export type PresenceTone = "good" | "warn" | "bad" | "info" | "calm";
/** مجموعات الفلتر في شريط الهيكل */
export type PresenceGroup = "present" | "late" | "leave" | "absent" | "off";

export interface Presence {
  group: PresenceGroup;
  tone: PresenceTone;
  label: string;
}

const dayText = (day: string) => formatDate(`${day.slice(0, 10)}T00:00:00`);

export function presenceOf(node: OrgNode): Presence | null {
  if (node.leave?.current) {
    return {
      group: "leave",
      tone: "info",
      label: `في إجازة حتى ${dayText(node.leave.endDate)}`,
    };
  }
  const a = node.attendance;
  if (!a) return null;
  const late = a.lateMinutes > 0;
  switch (a.status) {
    case "on_leave":
      return {
        group: "leave",
        tone: "info",
        label: a.leaveReason || "في إجازة",
      };
    case "absent":
      return { group: "absent", tone: "bad", label: "لم يحضر" };
    case "off_day":
      return { group: "off", tone: "calm", label: "يوم راحة" };
    case "holiday":
      return { group: "off", tone: "calm", label: "عطلة رسمية" };
    case "not_employed":
      return null;
    default: {
      const at = a.checkIn ? ` ${formatTime(a.checkIn)}` : "";
      return late
        ? {
            group: "late",
            tone: "warn",
            label: `حضر متأخراً ${a.lateMinutes} د`,
          }
        : { group: "present", tone: "good", label: `حاضر${at}` };
    }
  }
}

export const PRESENCE_GROUPS: {
  key: PresenceGroup;
  label: string;
  tone: PresenceTone;
}[] = [
  { key: "present", label: "حاضر", tone: "good" },
  { key: "late", label: "متأخر", tone: "warn" },
  { key: "absent", label: "لم يحضر", tone: "bad" },
  { key: "leave", label: "إجازة", tone: "info" },
  { key: "off", label: "راحة / عطلة", tone: "calm" },
];

/** «3 سنوات و4 أشهر» من تاريخ الالتحاق */
export function tenureText(hireDate: string | null): string {
  if (!hireDate) return "—";
  const start = new Date(`${hireDate}T00:00:00`);
  const now = new Date();
  let months =
    (now.getFullYear() - start.getFullYear()) * 12 +
    now.getMonth() -
    start.getMonth();
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 1) {
    const days = Math.max(
      0,
      Math.floor((now.getTime() - start.getTime()) / 86_400_000),
    );
    return days === 0 ? "اليوم" : `${days} يوم`;
  }
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];
  if (years) {
    parts.push(
      years === 1 ? "سنة" : years === 2 ? "سنتان" : `${years} سنوات`,
    );
  }
  if (rest) {
    parts.push(rest === 1 ? "شهر" : rest === 2 ? "شهران" : `${rest} أشهر`);
  }
  return parts.join(" و");
}
