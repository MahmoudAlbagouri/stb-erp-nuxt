// utils/talent.ts — تسميات إدارة المواهب (التقييم، التدريب، التوظيف)
import type {
  CandidateSource,
  CandidateStage,
  CourseCancelReason,
  CourseMode,
  CourseStatus,
  CycleStatus,
  EmploymentType,
  EnrollmentOutcome,
  OpeningCloseReason,
  OpeningStatus,
  Rating,
  RejectReason,
  ReviewStatus,
} from "../types/talent";
import { formatDate } from "./format";

export const CYCLE_STATUS_LABELS: Record<CycleStatus, string> = {
  draft: "مسودة",
  open: "مفتوحة للتقييم",
  closed: "مغلقة",
};

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  pending: "لم يُسلَّم",
  submitted: "سُلّم",
  acknowledged: "اطّلع عليه الموظف",
};

export const RATING_LABELS: Record<Rating, string> = {
  outstanding: "ممتاز",
  very_good: "جيد جداً",
  good: "جيد",
  fair: "مقبول",
  poor: "ضعيف",
};

/** درجات المعيار (1–5) بأسمائها: المقيّم يختار الوصف لا الرقم المجرد */
export const SCORE_OPTIONS: { value: number; label: string }[] = [
  { value: 5, label: "ممتاز" },
  { value: 4, label: "جيد جداً" },
  { value: 3, label: "جيد" },
  { value: 2, label: "مقبول" },
  { value: 1, label: "ضعيف" },
];

export const COURSE_MODE_LABELS: Record<CourseMode, string> = {
  internal: "داخلية",
  external: "خارجية",
  online: "عن بُعد",
};

export const COURSE_STATUS_LABELS: Record<CourseStatus, string> = {
  planned: "مخططة",
  completed: "تمّت",
  cancelled: "ملغاة",
};

export const COURSE_CANCEL_LABELS: Record<CourseCancelReason, string> = {
  low_enrollment: "قلة المسجلين",
  provider: "اعتذار الجهة المدرّبة",
  budget: "الميزانية",
  rescheduled: "أُجّلت لموعد آخر",
  other: "سبب آخر",
};

export const ENROLLMENT_OUTCOME_LABELS: Record<EnrollmentOutcome, string> = {
  enrolled: "مسجّل",
  completed: "أتمّها",
  failed: "لم يجتزها",
  no_show: "تغيّب",
  withdrawn: "انسحب",
};

export const OPENING_STATUS_LABELS: Record<OpeningStatus, string> = {
  draft: "مسودة",
  open: "مفتوحة",
  on_hold: "معلّقة",
  closed: "مغلقة",
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "دوام كامل",
  part_time: "دوام جزئي",
  contract: "عقد مؤقت",
  internship: "تدريب",
};

export const OPENING_CLOSE_LABELS: Record<OpeningCloseReason, string> = {
  filled: "شُغلت",
  cancelled: "أُلغيت",
  budget: "الميزانية",
  other: "سبب آخر",
};

export const CANDIDATE_STAGE_LABELS: Record<CandidateStage, string> = {
  applied: "تقدّم",
  screening: "فرز",
  interview: "مقابلة",
  offer: "عرض وظيفي",
  hired: "عُيّن",
  rejected: "مرفوض",
  withdrawn: "انسحب",
};

/** مراحل المسار الجاري بالترتيب (الرفض والانسحاب نهايات جانبية) */
export const PIPELINE_STAGES: CandidateStage[] = [
  "applied",
  "screening",
  "interview",
  "offer",
  "hired",
];

export const CANDIDATE_SOURCE_LABELS: Record<CandidateSource, string> = {
  referral: "ترشيح من موظف",
  website: "موقع الشركة",
  linkedin: "لينكدإن",
  job_board: "موقع توظيف",
  agency: "مكتب توظيف",
  walk_in: "حضر بنفسه",
  other: "مصدر آخر",
};

export const REJECT_REASON_LABELS: Record<RejectReason, string> = {
  qualifications: "المؤهلات غير مناسبة",
  experience: "الخبرة غير كافية",
  salary_expectation: "الراتب المتوقع أعلى من المتاح",
  failed_interview: "لم يجتز المقابلة",
  culture_fit: "لا يناسب بيئة العمل",
  no_show: "لم يحضر",
  position_filled: "شُغلت الوظيفة",
  other: "سبب آخر",
};

/** شارة الحالة بمعدّلات الشارات العامة */
export const talentBadge = (
  status:
    | CycleStatus
    | ReviewStatus
    | CourseStatus
    | OpeningStatus
    | CandidateStage
    | EnrollmentOutcome,
): string => {
  switch (status) {
    case "open":
    case "submitted":
    case "completed":
    case "hired":
      return "badge--active";
    case "acknowledged":
      return "badge--system";
    case "pending":
    case "planned":
    case "enrolled":
    case "on_hold":
    case "interview":
    case "offer":
    case "screening":
      return "badge--pending";
    case "draft":
    case "applied":
      return "badge--trial";
    case "cancelled":
    case "rejected":
    case "failed":
    case "no_show":
      return "badge--terminated";
    default:
      return "badge--inactive";
  }
};

/** يوم "YYYY-MM-DD" بعرض التاريخ المعتاد */
export const dayText = (day: string | null | undefined): string =>
  day ? formatDate(`${day.slice(0, 10)}T00:00:00`) : "—";
