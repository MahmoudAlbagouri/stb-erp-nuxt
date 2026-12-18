// pos/store/payments.ts — القبض من عميل والسداد لمورد من درج الوردية
//
// نفس مسار البيع: يُكتب السند على الجهاز مع عملية في الطابور (معاملة واحدة)،
// ثم يُرفع حين يتوفر الاتصال. السيرفر لا يرفضه: الإيصال طُبع والنقد في الدرج.
import { computed } from "vue";
import { newUuid, roundAmount, sumAmounts } from "@/pos/calc";
import { posDb } from "@/pos/db";
import type { DrawerPayment } from "@/pos/types";
import type { PosCart } from "./cart";
import type { PosConnection } from "./connection";
import type { PosShiftModule } from "./shift";
import { COUNTER_DIGITS, type PosState } from "./state";

/** حروف أرقام الجهاز: R لسند القبض، P لسند السداد (يفهمها السيرفر) */
const NUMBER_LETTER = { customer: "R", supplier: "P" } as const;

export const createPayments = (
  state: PosState,
  connection: PosConnection,
  shiftModule: PosShiftModule,
  cartModule: PosCart,
) => {
  const {
    device,
    shift,
    customers,
    suppliers,
    drawerPayments,
    paymentCounters,
    features,
    outbox,
    reloadOutbox,
  } = state;
  const { sync } = connection;

  /** سداد لموردين على هذه الشاشة لم يؤكد السيرفر استلامه بعد */
  const pendingSupplierPaid = computed(() => {
    const queued = new Set(
      outbox.value
        .filter((e) => e.type === "supplier.payment")
        .map((e) => e.id),
    );
    return drawerPayments.value.filter(
      (p) => p.kind === "supplier" && queued.has(`supplier-pay-${p.id}`),
    );
  });

  /** المستحق للمورد = آخر ما عرفه السيرفر − ما سُدّد له هنا ولم يُرفع */
  const supplierBalance = (id: string): number =>
    sumAmounts([
      suppliers.value.find((s) => s.id === id)?.balance ?? 0,
      ...pendingSupplierPaid.value
        .filter((p) => p.partyId === id)
        .map((p) => -p.amount),
    ]);

  /** سندات الوردية الحالية (الأحدث أولاً) */
  const shiftPayments = computed(() =>
    shift.value
      ? drawerPayments.value
          .filter((p) => p.shiftId === shift.value!.id)
          .slice()
          .reverse()
      : [],
  );

  const record = async (
    payment: Omit<DrawerPayment, "id" | "number" | "shiftId" | "occurredAt">,
    payload: (base: DrawerPayment) => Record<string, unknown>,
  ): Promise<DrawerPayment> => {
    if (!device.value || !shift.value) throw new Error("افتح وردية أولاً");
    const counterKey = payment.kind === "customer" ? "receipt" : "supplier";
    const seq = paymentCounters.value[counterKey] + 1;
    const saved: DrawerPayment = {
      ...payment,
      id: newUuid(),
      shiftId: shift.value.id,
      number: `${device.value.code}-${NUMBER_LETTER[payment.kind]}${String(seq).padStart(COUNTER_DIGITS, "0")}`,
      occurredAt: new Date().toISOString(),
    };
    const nextPayments = [...drawerPayments.value, saved];
    const nextCounters = { ...paymentCounters.value, [counterKey]: seq };
    await posDb.enqueue(
      {
        id:
          saved.kind === "customer"
            ? `receipt-${saved.id}`
            : `supplier-pay-${saved.id}`,
        type:
          saved.kind === "customer" ? "customer.payment" : "supplier.payment",
        createdAt: saved.occurredAt,
        payload: payload(saved),
      },
      { drawerPayments: nextPayments, paymentCounters: nextCounters },
    );
    drawerPayments.value = nextPayments;
    paymentCounters.value = nextCounters;
    await reloadOutbox();
    void sync();
    return saved;
  };

  /** قبض من عميل على حسابه: نقداً يدخل الدرج، أو بالشبكة */
  const receiveFromCustomer = async (input: {
    customerId: string;
    amount: number;
    method: "cash" | "card";
    reference?: string;
    note?: string;
  }): Promise<DrawerPayment> => {
    if (!features.value.customerPayments) {
      throw new Error("القبض من العملاء غير مفعّل على هذه الشاشة");
    }
    const customer = customers.value.find((c) => c.id === input.customerId);
    if (!customer) throw new Error("اختر العميل");
    const amount = roundAmount(input.amount);
    if (!(amount > 0)) throw new Error("أدخل المبلغ");
    if (input.method === "card" && !features.value.cardPayments) {
      throw new Error("الدفع بالشبكة غير مفعّل");
    }
    const balanceAfter = sumAmounts([
      cartModule.customerBalance(customer.id),
      -amount,
    ]);
    return record(
      {
        kind: "customer",
        partyId: customer.id,
        partyName: customer.name,
        amount,
        method: input.method,
        reference: input.reference?.trim() || null,
        note: input.note?.trim() || null,
        approvedBy: null,
        balanceAfter,
      },
      (p) => ({
        id: p.id,
        shiftId: p.shiftId,
        customerId: p.partyId,
        amount: p.amount,
        method: p.method,
        number: p.number,
        reference: p.reference ?? undefined,
        note: p.note ?? undefined,
        receivedAt: p.occurredAt,
        cashierName: shift.value?.cashierName || undefined,
      }),
    );
  };

  /** سداد لمورد من الدرج (مندوبه يقبض من الكاشير) — نقدي دائماً */
  const payToSupplier = async (input: {
    supplierId: string;
    amount: number;
    reference?: string;
    note?: string;
    approvedBy?: string | null;
  }): Promise<DrawerPayment> => {
    if (!features.value.supplierPayments) {
      throw new Error("السداد للموردين غير مفعّل على هذه الشاشة");
    }
    const supplier = suppliers.value.find((s) => s.id === input.supplierId);
    if (!supplier) throw new Error("اختر المورد");
    const amount = roundAmount(input.amount);
    if (!(amount > 0)) throw new Error("أدخل المبلغ");
    const inDrawer = shiftModule.shiftSummary.value.expectedCash;
    if (amount > inDrawer + 1e-9) {
      throw new Error(`المبلغ أكبر من المفترض في الدرج (${inDrawer})`);
    }
    return record(
      {
        kind: "supplier",
        partyId: supplier.id,
        partyName: supplier.name,
        amount,
        method: "cash",
        reference: input.reference?.trim() || null,
        note: input.note?.trim() || null,
        approvedBy: input.approvedBy ?? null,
        balanceAfter: sumAmounts([supplierBalance(supplier.id), -amount]),
      },
      (p) => ({
        id: p.id,
        shiftId: p.shiftId,
        supplierId: p.partyId,
        amount: p.amount,
        number: p.number,
        reference: p.reference ?? undefined,
        note: p.note ?? undefined,
        paidAt: p.occurredAt,
        cashierName: shift.value?.cashierName || undefined,
        approvedBy: p.approvedBy ?? undefined,
      }),
    );
  };

  return {
    supplierBalance,
    shiftPayments,
    receiveFromCustomer,
    payToSupplier,
  };
};

export type PosPaymentsModule = ReturnType<typeof createPayments>;
