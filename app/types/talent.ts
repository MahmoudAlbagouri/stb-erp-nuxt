// types/talent.ts — إدارة المواهب (مرآة modules/talent في الباك إند):
// تقييم الأداء، التدريب، التوظيف

interface EmployeeRef {
  id: string;
  fullName: string;
  employeeCode?: string;
  branchId?: string | null;
  jobTitle?: string | null;
}

// ═══════════════════════════ تقييم الأداء ═══════════════════════════

export type CycleStatus = "draft" | "open" | "closed";
export type ReviewStatus = "pending" | "submitted" | "acknowledged";
export type Rating = "outstanding" | "very_good" | "good" | "fair" | "poor";

export interface ReviewCriterion {
  key: string;
  name: string;
  /** الوزن من 100 */
  weight: number;
}

export interface ReviewCycle {
  id: string;
  name: string;
  periodStart: string;
  periodEnd: string;
  dueOn: string | null;
  status: CycleStatus;
  criteria: ReviewCriterion[];
  openedAt: string | null;
  closedAt: string | null;
  counts: { total: number; pending: number; submitted: number; acknowledged: number };
}

export interface CycleInput {
  name: string;
  periodStart: string;
  periodEnd: string;
  dueOn?: string | null;
  criteria: { name: string; weight: number }[];
}

export interface CriterionScore {
  key: string;
  score: number;
  comment: string | null;
}

export interface PerformanceReview {
  id: string;
  cycleId: string;
  cycle?: ReviewCycle;
  employeeId: string;
  employee: EmployeeRef | null;
  reviewerEmployeeId: string | null;
  reviewer: { id: string; fullName: string } | null;
  status: ReviewStatus;
  scores: CriterionScore[];
  overallScore: number | null;
  rating: Rating | null;
  strengths: string | null;
  improvements: string | null;
  employeeComment: string | null;
  submittedAt: string | null;
  acknowledgedAt: string | null;
}

export interface SaveReviewPayload {
  scores?: { key: string; score: number; comment?: string | null }[];
  strengths?: string | null;
  improvements?: string | null;
}

// ═══════════════════════════ التدريب ═══════════════════════════

export type CourseMode = "internal" | "external" | "online";
export type CourseStatus = "planned" | "completed" | "cancelled";
export type CourseCancelReason =
  | "low_enrollment"
  | "provider"
  | "budget"
  | "rescheduled"
  | "other";
export type EnrollmentOutcome =
  | "enrolled"
  | "completed"
  | "failed"
  | "no_show"
  | "withdrawn";

export interface TrainingCourse {
  id: string;
  title: string;
  provider: string | null;
  mode: CourseMode;
  startsOn: string;
  endsOn: string;
  hours: number | null;
  cost: number | null;
  location: string | null;
  status: CourseStatus;
  cancelReason: CourseCancelReason | null;
  notes: string | null;
  completedAt: string | null;
  enrolled: number;
  completed: number;
}

export interface CourseInput {
  title: string;
  provider?: string | null;
  mode?: CourseMode;
  startsOn: string;
  endsOn: string;
  hours?: number | null;
  cost?: number | null;
  location?: string | null;
  notes?: string | null;
}

export interface TrainingEnrollment {
  id: string;
  courseId: string;
  course?: TrainingCourse;
  employeeId: string;
  employee: EmployeeRef | null;
  outcome: EnrollmentOutcome;
  attendedHours: number | null;
  score: number | null;
  note: string | null;
  recordedAt: string | null;
}

export interface EnrollmentResultPayload {
  outcome: EnrollmentOutcome;
  attendedHours?: number | null;
  score?: number | null;
  note?: string | null;
}

// ═══════════════════════════ التوظيف ═══════════════════════════

export type OpeningStatus = "draft" | "open" | "on_hold" | "closed";
export type EmploymentType = "full_time" | "part_time" | "contract" | "internship";
export type OpeningCloseReason = "filled" | "cancelled" | "budget" | "other";
export type CandidateStage =
  | "applied"
  | "screening"
  | "interview"
  | "offer"
  | "hired"
  | "rejected"
  | "withdrawn";
export type CandidateSource =
  | "referral"
  | "website"
  | "linkedin"
  | "job_board"
  | "agency"
  | "walk_in"
  | "other";
export type RejectReason =
  | "qualifications"
  | "experience"
  | "salary_expectation"
  | "failed_interview"
  | "culture_fit"
  | "no_show"
  | "position_filled"
  | "other";

export interface JobOpening {
  id: string;
  title: string;
  departmentId: string | null;
  department: { id: string; name: string } | null;
  branchId: string | null;
  branch: { id: string; name: string } | null;
  headcount: number;
  employmentType: EmploymentType;
  status: OpeningStatus;
  description: string | null;
  targetDate: string | null;
  openedAt: string | null;
  closedAt: string | null;
  closeReason: OpeningCloseReason | null;
  /** عدد المرشحين في كل مرحلة */
  stages: Partial<Record<CandidateStage, number>>;
  hired: number;
}

export interface OpeningInput {
  title: string;
  departmentId?: string | null;
  branchId?: string | null;
  headcount?: number;
  employmentType?: EmploymentType;
  description?: string | null;
  targetDate?: string | null;
}

export interface StageEvent {
  stage: CandidateStage;
  at: string;
  byId: string | null;
  reason?: RejectReason | null;
  note?: string | null;
}

export interface JobCandidate {
  id: string;
  openingId: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  source: CandidateSource;
  stage: CandidateStage;
  stageChangedAt: string;
  history: StageEvent[];
  rejectReason: RejectReason | null;
  expectedSalary: number | null;
  rating: number | null;
  notes: string | null;
  hiredEmployeeId: string | null;
}

export interface CandidateInput {
  fullName: string;
  phone?: string | null;
  email?: string | null;
  source?: CandidateSource;
  expectedSalary?: number | null;
  rating?: number | null;
  notes?: string | null;
}

export interface MoveCandidatePayload {
  stage: CandidateStage;
  reason?: RejectReason;
  note?: string | null;
  employeeId?: string;
}
