// types/custody.ts — عهد الموظفين (مرآة modules/custody في الباك إند)

export type CustodyCategory =
  | "laptop"
  | "phone"
  | "sim"
  | "vehicle"
  | "keys"
  | "access_card"
  | "tools"
  | "equipment"
  | "uniform"
  | "documents"
  | "other";
export type CustodyStatus = "issued" | "returned" | "lost";
export type IssueCondition = "new" | "good" | "fair" | "poor";
export type ReturnCondition = "good" | "fair" | "damaged";
export type CustodyLossReason =
  | "lost"
  | "stolen"
  | "destroyed"
  | "not_returned"
  | "other";

export interface Custody {
  id: string;
  employeeId: string;
  employee: { id: string; fullName: string; employeeCode: string } | null;
  category: CustodyCategory;
  name: string;
  serialNumber: string | null;
  quantity: number;
  /** القيمة الإجمالية يوم التسليم */
  value: number | null;
  issuedOn: string;
  issueCondition: IssueCondition;
  issueNote: string | null;
  expectedReturnOn: string | null;
  acknowledgedAt: string | null;
  status: CustodyStatus;
  closedOn: string | null;
  returnCondition: ReturnCondition | null;
  lossReason: CustodyLossReason | null;
  closeNote: string | null;
  chargeAmount: number | null;
  deductionId: string | null;
  /** تجاوزت موعد إرجاعها المخطط وما زالت في عهدته */
  overdue: boolean;
  createdAt: string;
}

export interface IssueCustodyPayload {
  employeeId: string;
  category: CustodyCategory;
  name: string;
  serialNumber?: string | null;
  quantity?: number;
  value?: number | null;
  issuedOn?: string;
  issueCondition?: IssueCondition;
  issueNote?: string | null;
  expectedReturnOn?: string | null;
}

export type UpdateCustodyPayload = Partial<Omit<IssueCustodyPayload, "employeeId">>;

interface CloseCustodyBase {
  /** يحمّله القيمة: خصم معلّق ينتظر اعتماد الخصومات */
  chargeAmount?: number;
  chargeInstallments?: number;
  note?: string | null;
  closedOn?: string;
}
export interface ReturnCustodyPayload extends CloseCustodyBase {
  condition: ReturnCondition;
}
export interface LoseCustodyPayload extends CloseCustodyBase {
  reason: CustodyLossReason;
}

export interface CustodyQuery {
  employeeId?: string;
  status?: CustodyStatus | "";
  category?: CustodyCategory | "";
  search?: string;
  overdue?: boolean;
}
