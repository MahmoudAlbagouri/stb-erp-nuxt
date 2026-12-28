// كشف التسوية: تسمياته ومستند طباعته. النتائج فقط: أيام ومبالغ بلا معادلات.
import type { SettlementStatement, SettlementStatementYear } from "@/types";
import type { PrintDoc, PrintSection } from "@/types/print";
import { LEAVE_ALLOWANCE_REASON_LABEL } from "./leave-allowance";
import { SALARY_CHANGE_REASON_LABEL } from "./salary-changes";

const ORDINALS = [
  "الأولى",
  "الثانية",
  "الثالثة",
  "الرابعة",
  "الخامسة",
  "السادسة",
  "السابعة",
  "الثامنة",
  "التاسعة",
  "العاشرة",
];
export const serviceYearLabel = (year: number): string =>
  `السنة ${ORDINALS[year - 1] ?? String(year)}`;

/** سطر بلا سنة: محجوز لإجازات قبل المدة، أو فرق الدورة، أو تسوية قديمة بفتراتها */
export const statementYearLabel = (
  year: SettlementStatementYear,
  view: SettlementStatement,
): string => {
  if (year.year !== null) return serviceYearLabel(year.year);
  if (!year.lines.length) return "حسب الراتب";
  return year.to < view.statement.from
    ? "محجوز من تسوية سابقة"
    : "فرق الدورة الحالية";
};

/** ما تغيّر في السنة: قيمة واحدة، أو القديمة ثم الجديدة */
const distinct = (values: number[]): number[] =>
  values.filter((value, i) => value !== values[i - 1]);
export const yearSalaries = (year: SettlementStatementYear) =>
  distinct(year.lines.map((line) => line.monthlySalary));
export const yearAllowances = (year: SettlementStatementYear) =>
  distinct(year.lines.map((line) => line.allowance));

export const statementDoc = (view: SettlementStatement): PrintDoc => {
  const { employee, statement, settlement, bonuses } = view;
  const detailed = statement.years.some((year) => year.lines.length);
  const sections: PrintSection[] = [
    {
      kind: "table",
      title: "المستحق عن كل سنة",
      columns: [
        { key: "year", label: "السنة", thermal: "primary" },
        { key: "from", label: "من", type: "date" },
        { key: "to", label: "إلى", type: "date" },
        ...(detailed
          ? [
              { key: "allowance", label: "بدل الإجازة", type: "text" as const },
              { key: "salary", label: "الراتب", type: "text" as const },
              { key: "used", label: "إجازات أخذها", type: "number" as const },
            ]
          : []),
        { key: "days", label: "أيام مستحقة", type: "number" },
        { key: "amount", label: "المبلغ", type: "money" },
      ],
      rows: statement.years.map((year) => ({
        year: statementYearLabel(year, view),
        from: year.from,
        to: year.to,
        allowance:
          yearAllowances(year)
            .map((days) => `${days} يوم`)
            .join(" ثم ") || "—",
        salary:
          yearSalaries(year)
            .map((salary) => formatCurrency(salary))
            .join(" ثم ") || "—",
        used: year.usedDays,
        days: year.days,
        amount: year.amount,
      })),
      totals: {
        year: "الإجمالي",
        days: statement.totalDays,
        amount: statement.totalAmount,
      },
    },
    {
      kind: "table",
      title: "تغيّر الراتب",
      columns: [
        { key: "from", label: "من تاريخ", type: "date", thermal: "primary" },
        { key: "total", label: "الراتب", type: "money" },
        { key: "reason", label: "السبب" },
      ],
      rows: statement.salaryChanges.map((change) => ({
        from: change.from,
        total: change.total,
        reason: SALARY_CHANGE_REASON_LABEL[change.reason],
      })),
    },
    {
      kind: "table",
      title: "تغيّر بدل الإجازة",
      columns: [
        { key: "from", label: "من تاريخ", type: "date", thermal: "primary" },
        { key: "days", label: "أيام في السنة", type: "number" },
        { key: "reason", label: "السبب" },
      ],
      rows: statement.allowanceChanges.map((change) => ({
        from: change.from,
        days: change.days,
        reason: LEAVE_ALLOWANCE_REASON_LABEL[change.reason],
      })),
    },
  ];
  if (bonuses?.length) {
    sections.push({
      kind: "table",
      title: "مكافآت مدة العمل (للعلم، لا تدخل في المبلغ)",
      columns: [
        { key: "date", label: "التاريخ", type: "date", thermal: "primary" },
        { key: "amount", label: "المبلغ", type: "money" },
        { key: "notes", label: "ملاحظات" },
      ],
      rows: bonuses.map((bonus) => ({
        date: bonus.date,
        amount: bonus.amount,
        notes: bonus.notes ?? "—",
      })),
    });
  }
  sections.push({
    kind: "signatures",
    labels: ["الموظف", "الموارد البشرية", "المدير"],
  });
  return {
    kind: "settlement-statement",
    title: "كشف تسوية بدل الإجازة",
    subtitle: employee.fullName,
    stamp: settlement ? null : "كشف مبدئي — لم تُؤكَّد التسوية",
    meta: [
      { label: "الموظف", value: employee.fullName },
      { label: "الكود", value: employee.employeeCode, type: "code" },
      { label: "المسمى الوظيفي", value: employee.jobTitle },
      { label: "القسم", value: employee.departmentName },
      { label: "بداية العمل", value: employee.contractStart, type: "date" },
      { label: "تاريخ التسوية", value: view.settlementDate, type: "date" },
    ],
    sections,
    filename: `كشف تسوية ${employee.fullName} ${view.settlementDate}`,
  };
};
