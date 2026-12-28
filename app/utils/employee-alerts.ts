// utils/employee-alerts.ts — ما يحتاج انتباهاً في مواعيد الموظف: فات (أحمر) أو
// قارب (أصفر). نفس مهل صفحة «محتاج متابعة» (hr-followup.service.ts في الباك).
import type { Employee } from "@/types";
import { dayOf, daysBetween } from "./contracts";
import { daysAfterText } from "./duration";
import { companyToday } from "./timezone";

export type AlertTone = "warning" | "danger";
export type EmployeeAlertKind =
  | "residency"
  | "contract"
  | "probation"
  | "certificate"
  | "leaving";

export interface EmployeeAlert {
  kind: EmployeeAlertKind;
  tone: AlertTone;
  text: string;
}

export const RESIDENCY_ALERT_DAYS = 60;
export const CONTRACT_ALERT_DAYS = 60;
export const CERTIFICATE_ALERT_DAYS = 60;
export const PROBATION_ALERT_DAYS = 30;

/** أصفر داخل المهلة، أحمر بعد اليوم نفسه، وnull بعيد أو بلا تاريخ */
export const dueTone = (
  date: string | null | undefined,
  within: number,
  today: string = companyToday(),
): AlertTone | null => {
  const day = dayOf(date);
  if (!day) return null;
  const left = daysBetween(today, day);
  if (left < 0) return "danger";
  return left <= within ? "warning" : null;
};

/** «انتهت منذ 3 أيام» / «تنتهي اليوم» / «تنتهي خلال 12 يوماً» */
const dueText = (
  subject: string,
  date: string,
  today: string,
  [ended, ends]: readonly [string, string],
) => {
  const left = daysBetween(today, dayOf(date)!);
  if (left < -365) return `${subject} ${ended} منذ أكثر من سنة`;
  if (left < 0) return `${subject} ${ended} منذ ${daysAfterText(-left)}`;
  return left === 0
    ? `${subject} ${ends} اليوم`
    : `${subject} ${ends} خلال ${daysAfterText(left)}`;
};

const SHE = ["انتهت", "تنتهي"] as const;
const HE = ["انتهى", "ينتهي"] as const;

/** الأحمر أولاً. من انتهت خدمته لا تنبيه عليه: مواعيده لم تعد تعني أحداً */
export const employeeAlerts = (
  emp: Employee,
  residencyLabel: string,
  today: string = companyToday(),
): EmployeeAlert[] => {
  if (emp.status === "terminated") return [];
  const alerts: EmployeeAlert[] = [];
  const add = (
    kind: EmployeeAlertKind,
    subject: string,
    date: string | null | undefined,
    within: number,
    verb: readonly [string, string],
  ) => {
    const tone = dueTone(date, within, today);
    if (tone)
      alerts.push({ kind, tone, text: dueText(subject, date!, today, verb) });
  };

  add("residency", residencyLabel, emp.iqamaExpiryDate, RESIDENCY_ALERT_DAYS, SHE);
  add("contract", "العقد", emp.contract?.endDate, CONTRACT_ALERT_DAYS, HE);
  // تجربة مضت أمر طبيعي لا تأخير
  const probation = emp.contract?.probationEndDate;
  if (dueTone(probation, PROBATION_ALERT_DAYS, today) === "warning")
    add("probation", "التجربة", probation, PROBATION_ALERT_DAYS, SHE);
  for (const edu of emp.educations ?? [])
    add(
      "certificate",
      `شهادة ${edu.degree}`,
      edu.expiryDate,
      CERTIFICATE_ALERT_DAYS,
      SHE,
    );
  const last = dayOf(emp.terminationDate);
  if (last && last >= today)
    alerts.push({
      kind: "leaving",
      tone: "warning",
      text: dueText("خدمته", last, today, SHE),
    });

  return alerts.sort(
    (a, b) => Number(b.tone === "danger") - Number(a.tone === "danger"),
  );
};
