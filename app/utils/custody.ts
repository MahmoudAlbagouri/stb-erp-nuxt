// utils/custody.ts — أسماء قوائم العهد الثابتة (مرآة custody.constants.ts)
import type {
  CustodyCategory,
  CustodyLossReason,
  CustodyStatus,
  IssueCondition,
  ReturnCondition,
} from "@/types/custody";

export const CUSTODY_CATEGORY_LABELS: Record<CustodyCategory, string> = {
  laptop: "حاسب محمول",
  phone: "جوال",
  sim: "شريحة اتصال",
  vehicle: "سيارة",
  keys: "مفاتيح",
  access_card: "بطاقة دخول",
  tools: "أدوات عمل",
  equipment: "معدات وأجهزة",
  uniform: "زي العمل",
  documents: "مستندات أصلية",
  other: "أخرى",
};

export const CUSTODY_STATUS_LABELS: Record<CustodyStatus, string> = {
  issued: "في عهدته",
  returned: "أُعيدت",
  lost: "مفقودة",
};

export const ISSUE_CONDITION_LABELS: Record<IssueCondition, string> = {
  new: "جديدة",
  good: "سليمة",
  fair: "مستعملة",
  poor: "بها عيوب",
};

export const RETURN_CONDITION_LABELS: Record<ReturnCondition, string> = {
  good: "سليمة",
  fair: "مستعملة",
  damaged: "تالفة",
};

export const CUSTODY_LOSS_LABELS: Record<CustodyLossReason, string> = {
  lost: "ضاعت",
  stolen: "سُرقت",
  destroyed: "تلفت تماماً",
  not_returned: "لم يُعدها",
  other: "سبب آخر",
};

/** سطر الإغلاق: «أُعيدت تالفة» أو «مفقودة: سُرقت» */
export const custodyClosedText = (c: {
  status: CustodyStatus;
  returnCondition: ReturnCondition | null;
  lossReason: CustodyLossReason | null;
}): string => {
  if (c.status === "returned") {
    return c.returnCondition
      ? `أُعيدت ${RETURN_CONDITION_LABELS[c.returnCondition]}`
      : "أُعيدت";
  }
  if (c.status === "lost") {
    return c.lossReason ? `مفقودة: ${CUSTODY_LOSS_LABELS[c.lossReason]}` : "مفقودة";
  }
  return CUSTODY_STATUS_LABELS.issued;
};
