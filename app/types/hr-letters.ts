// types/hr-letters.ts — خطابات الموارد البشرية (مرآة modules/hr-letters)
import type { PrintField, PrintSection } from "@/types/print";

export type LetterType =
  | "salary_certificate"
  | "employment_certificate"
  | "experience_certificate"
  | "warning";
export type WarningReason =
  | "lateness"
  | "absence"
  | "misconduct"
  | "performance"
  | "policy_violation"
  | "safety"
  | "other";
export type WarningLevel = "first" | "second" | "final";
export type LetterCancelReason = "wrong_data" | "duplicate" | "withdrawn" | "other";

/** الخطاب كما يطبعه محرك الطباعة (أقسام PrintDoc) */
export interface LetterContent {
  title: string;
  number: string;
  stamp: string | null;
  meta: PrintField[];
  sections: PrintSection[];
  footer: string | null;
}

export interface HrLetterRow {
  id: string;
  employeeId: string;
  employee: { id: string; fullName: string; employeeCode: string } | null;
  type: LetterType;
  title: string;
  number: string;
  issuedOn: string;
  addressee: string | null;
  warningReason: WarningReason | null;
  warningLevel: WarningLevel | null;
  acknowledgedAt: string | null;
  cancelledAt: string | null;
  cancelReason: LetterCancelReason | null;
  createdAt: string;
}

export interface HrLetter extends HrLetterRow {
  note: string | null;
  cancelNote: string | null;
  content: LetterContent;
}

export interface IssueLetterPayload {
  employeeId: string;
  type: LetterType;
  addressee?: string | null;
  warningReason?: WarningReason;
  warningLevel?: WarningLevel;
  incidentOn?: string;
  details?: string | null;
  note?: string | null;
}
