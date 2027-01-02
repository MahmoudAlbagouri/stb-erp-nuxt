// بنود قسيمة الموظف في المسير مفصّلة: كل بدل ومكافأة، وكل قرض وسلفة وخصم باسمه.
// النتائج فقط (اسم ومبلغ)، ومسير أقدم من التفصيل يعرض مجموع كل نوع.
import { OVERTIME_KIND_LABELS, type PayrollItem } from "@/stores/payroll";

export interface PayrollLineView {
  label: string;
  amount: number;
  note?: string;
}

const line = (
  label: string,
  amount: string | number | null | undefined,
  note?: string,
): PayrollLineView => ({ label, amount: Number(amount ?? 0), note });

const shown = (lines: PayrollLineView[]) => lines.filter((l) => l.amount !== 0);

const installment = (l: { installment?: number; installments?: number }) =>
  l.installments ? `قسط ${l.installment} من ${l.installments}` : undefined;

/** بنود نوع من تفصيل القسيمة، أو مجموعه لمسير أُعدّ قبل حفظ التفصيل */
const itemised = (
  item: PayrollItem,
  kind: NonNullable<PayrollItem["payLines"]>[number]["kind"],
  label: string,
  total: string | number,
): PayrollLineView[] => {
  const lines = (item.payLines ?? []).filter((l) => l.kind === kind);
  return lines.length
    ? lines.map((l) =>
        line(
          l.label,
          l.amount,
          l.direct
            ? "صُرف مسبقاً"
            : [
                installment(l),
                l.deferred ? `رُحّل ${formatCurrency(l.deferred)}` : undefined,
              ]
                .filter(Boolean)
                .join(" · ") || undefined,
        ),
      )
    : [line(label, total)];
};

export const payrollEarningLines = (item: PayrollItem): PayrollLineView[] =>
  shown([
    line("بدل السكن", item.housingAllowance),
    line("بدل النقل", item.transportAllowance),
    line("بدلات أخرى", item.otherAllowances),
    ...(item.overtimeLines?.length
      ? item.overtimeLines.map((l) =>
          line(OVERTIME_KIND_LABELS[l.kind], l.amount, minutesText(l.minutes)),
        )
      : [
          line(
            "عمل إضافي",
            item.overtimeAmount,
            item.overtimeMinutes ? minutesText(item.overtimeMinutes) : undefined,
          ),
        ]),
    ...itemised(item, "bonus", "مكافآت", item.bonusesAmount),
    ...itemised(item, "settlement", "بدل إجازة", item.settlementsAmount),
    ...itemised(item, "eos", "نهاية خدمة", item.eosAmount),
  ]);

export const payrollDeductionLines = (
  item: PayrollItem,
  names: { insurance: string; tax: string },
): PayrollLineView[] => {
  const debts = item.breakdown ?? [];
  const debtLines = (kind: "loan" | "advance", label: string, total: string) => {
    const own = debts.filter((d) => d.kind === kind);
    return own.length
      ? own.map((d) =>
          line(
            label,
            d.amount,
            [
              installment(d),
              d.remaining ? `باقٍ ${formatCurrency(d.remaining)}` : undefined,
            ]
              .filter(Boolean)
              .join(" · ") || undefined,
          ),
        )
      : [line(label, total)];
  };
  return shown([
    line(names.insurance, item.insuranceDeduction),
    line(names.tax || "ضريبة الدخل", item.incomeTax),
    ...(item.levyLines ?? []).map((l) => line(l.name, l.amount)),
    ...debtLines("loan", "قرض", item.loanDeduction),
    ...debtLines("advance", "سلفة", item.advanceDeduction),
    ...itemised(item, "deduction", "خصومات", item.otherDeductions).map((l) =>
      l.label === "خصومات" ? l : { ...l, label: `خصم: ${l.label}` },
    ),
    line(
      "غياب",
      item.absenceDeduction,
      item.absenceDays ? `${item.absenceDays} يوم` : undefined,
    ),
    line(
      "تأخير",
      item.lateDeduction,
      item.lateMinutes ? minutesText(item.lateMinutes) : undefined,
    ),
    line("إجازة بلا أجر", item.unpaidLeaveDeduction),
  ]);
};
