// utils/print-docs.ts — مستندات المكتب المطبوعة: كل دالة تحوّل مستنداً من
// السيرفر إلى PrintDoc (types/print.ts) يطبعه PrintMenu بأي مقاس ويصدّره صورة
// أو PDF. النتائج فقط (لا معادلات على ورق العميل)، والمبالغ كما حسبها السيرفر.
import type { PrintColumn, PrintDoc, PrintField, PrintSection } from "@/types/print";
import type {
  PurchaseInvoice,
  PurchaseOrder,
  PurchaseReturn,
  SupplierPayment,
  SupplierStatement,
} from "@/types/purchasing";
import type {
  CustomerPayment,
  CustomerStatement,
  SalesOrder,
  SalesReturn,
} from "@/types/sales";
import type { PaymentAllocationView } from "@/types/settlements";
import { PAYMENT_METHOD_LABELS, STATEMENT_ENTRY_LABELS } from "./purchasing";
import { CUSTOMER_STATEMENT_LABELS, SALES_PAYMENT_METHOD_LABELS } from "./sales";
import { PAYMENT_CANCEL_REASON_LABELS } from "./settlements";
import { formatDate, formatNumber } from "./format";

/** يحذف الحقول الفارغة (حقل بلا قيمة لا يُطبع) */
const fields = (items: (PrintField | false | null | undefined)[]): PrintField[] =>
  items.filter(
    (item): item is PrintField =>
      !!item && item.value !== null && item.value !== undefined && item.value !== "",
  );

const sections = (
  items: (PrintSection | false | null | undefined)[],
): PrintSection[] => items.filter((item): item is PrintSection => !!item);

/** كمية بوحدتها كما كُتبت في المستند: «12 كرتونة» */
const quantityText = (quantity: number, unit?: string | null) =>
  `${formatNumber(quantity)}${unit ? ` ${unit}` : ""}`;

/** فترة كشف أو تقرير: «من 2026/01/01 إلى 2026/03/31» */
export const periodText = (from?: string | null, to?: string | null): string =>
  from && to
    ? `من ${formatDate(from)} إلى ${formatDate(to)}`
    : from
      ? `من ${formatDate(from)}`
      : to
        ? `حتى ${formatDate(to)}`
        : "كل الفترات";

const STATUS_STAMP: Record<string, string> = {
  draft: "مسودة — لم تُعتمد بعد",
  cancelled: "ملغى",
};

// ─── أسطر المستندات ──────────────────────────────────────────────────────────

const lineColumns = (opts: { discount: boolean; tax: boolean }): PrintColumn[] => [
  { key: "index", label: "#", type: "number", thermal: "hidden", width: "5%" },
  { key: "name", label: "الصنف", thermal: "primary" },
  { key: "sku", label: "الكود", type: "code", thermal: "hidden" },
  { key: "quantity", label: "الكمية" },
  { key: "price", label: "السعر", type: "money" },
  ...(opts.discount
    ? [{ key: "discount", label: "الخصم", type: "money", thermal: "hidden" } as PrintColumn]
    : []),
  ...(opts.tax
    ? [{ key: "tax", label: "الضريبة", type: "money", thermal: "hidden" } as PrintColumn]
    : []),
  { key: "total", label: "الإجمالي", type: "money" },
];

// ─── المشتريات ───────────────────────────────────────────────────────────────

export const purchaseInvoiceDoc = (invoice: PurchaseInvoice): PrintDoc => {
  const lines = invoice.lines ?? [];
  const hasTax = invoice.taxTotal > 0;
  const posted = invoice.status === "posted";
  return {
    kind: "purchase-invoice",
    title: "فاتورة شراء",
    number: invoice.number,
    stamp: STATUS_STAMP[invoice.status] ?? null,
    meta: fields([
      { label: "التاريخ", value: invoice.invoiceDate, type: "date" },
      { label: "تاريخ الاستحقاق", value: invoice.dueDate, type: "date" },
      { label: "المورد", value: invoice.supplier?.name },
      {
        label: "الرقم الضريبي للمورد",
        value: invoice.supplier?.taxNumber,
        type: "code",
      },
      { label: "رقم فاتورة المورد", value: invoice.supplierReference, type: "code" },
      { label: "المخزن", value: invoice.warehouse?.name },
    ]),
    sections: sections([
      {
        kind: "table",
        columns: lineColumns({
          discount: lines.some((l) => l.discount > 0),
          tax: hasTax,
        }),
        rows: lines.map((line, index) => ({
          index: index + 1,
          name: line.product?.name,
          sku: line.product?.sku,
          quantity: quantityText(line.quantity, line.unit?.name),
          price: line.unitPrice,
          discount: line.discount || null,
          tax: line.taxAmount,
          total: line.total,
        })),
      },
      {
        kind: "summary",
        items: fields([
          hasTax && { label: "قبل الضريبة", value: invoice.subtotal },
          hasTax && { label: "الضريبة", value: invoice.taxTotal },
          { label: "الإجمالي", value: invoice.total, strong: true },
          posted &&
            invoice.returnedAmount > 0 && {
              label: "مرتجع",
              value: invoice.returnedAmount,
            },
          posted && { label: "مدفوع", value: invoice.paidAmount },
          posted && {
            label: "المتبقي للمورد",
            value: invoice.remaining,
            strong: true,
          },
        ]),
      },
      !!invoice.note && { kind: "text", text: `ملاحظة: ${invoice.note}` },
      { kind: "signatures", labels: ["أمين المخزن", "المحاسب", "المعتمد"] },
    ]),
  };
};

/** أمر شراء يُرسل للمورد: الكميات المطلوبة وأسعارها وموعد الوصول */
export const purchaseOrderDoc = (order: PurchaseOrder): PrintDoc => {
  const lines = order.lines ?? [];
  const hasTax = order.taxTotal > 0;
  return {
    kind: "purchase-order",
    title: "أمر شراء",
    number: order.number,
    stamp: STATUS_STAMP[order.status] ?? null,
    meta: fields([
      { label: "تاريخ الأمر", value: order.orderDate, type: "date" },
      { label: "موعد الوصول المطلوب", value: order.expectedDate, type: "date" },
      { label: "المورد", value: order.supplier?.name },
      { label: "جوال المورد", value: order.supplier?.phone, type: "code" },
      { label: "التسليم في مخزن", value: order.warehouse?.name },
    ]),
    sections: sections([
      {
        kind: "table",
        columns: lineColumns({
          discount: lines.some((l) => l.discount > 0),
          tax: hasTax,
        }),
        rows: lines.map((line, index) => ({
          index: index + 1,
          name: line.product?.name,
          sku: line.product?.sku,
          quantity: quantityText(line.quantity, line.unit?.name),
          price: line.unitPrice,
          discount: line.discount || null,
          tax: line.taxAmount,
          total: line.total,
        })),
      },
      {
        kind: "summary",
        items: fields([
          hasTax && { label: "قبل الضريبة", value: order.subtotal },
          hasTax && { label: "الضريبة", value: order.taxTotal },
          { label: "إجمالي الأمر", value: order.total, strong: true },
        ]),
      },
      !!order.note && { kind: "text", text: `ملاحظة: ${order.note}` },
      { kind: "signatures", labels: ["مسؤول المشتريات", "المعتمد", "المورد"] },
    ]),
  };
};

export const purchaseReturnDoc = (ret: PurchaseReturn): PrintDoc => {
  const lines = ret.lines ?? [];
  const hasTax = ret.taxTotal > 0;
  return {
    kind: "purchase-return",
    title: "مرتجع شراء",
    number: ret.number,
    stamp: STATUS_STAMP[ret.status] ?? null,
    meta: fields([
      { label: "التاريخ", value: ret.returnDate, type: "date" },
      { label: "فاتورة الشراء", value: ret.invoice?.number, type: "code" },
      { label: "المورد", value: ret.supplier?.name },
      { label: "المخزن", value: ret.warehouse?.name },
      { label: "السبب", value: ret.reason },
    ]),
    sections: sections([
      {
        kind: "table",
        columns: [
          { key: "index", label: "#", type: "number", thermal: "hidden", width: "5%" },
          { key: "name", label: "الصنف", thermal: "primary" },
          { key: "quantity", label: "الكمية" },
          ...(hasTax
            ? [{ key: "tax", label: "الضريبة", type: "money", thermal: "hidden" } as PrintColumn]
            : []),
          { key: "total", label: "الإجمالي", type: "money" },
        ],
        rows: lines.map((line, index) => ({
          index: index + 1,
          name: line.product?.name,
          quantity: quantityText(line.quantity, line.unit?.name),
          tax: line.taxAmount,
          total: line.total,
        })),
      },
      {
        kind: "summary",
        items: fields([
          hasTax && { label: "قبل الضريبة", value: ret.subtotal },
          hasTax && { label: "الضريبة", value: ret.taxTotal },
          { label: "إجمالي المرتجع", value: ret.total, strong: true },
        ]),
      },
      { kind: "signatures", labels: ["أمين المخزن", "مندوب المورد"] },
    ]),
  };
};

/** أين ذهب مبلغ السند: كل فاتورة غطّاها (أو الرصيد الافتتاحي) */
const allocationSection = (
  allocations: PaymentAllocationView[] | undefined,
  unallocated: number | undefined,
  invoiceLabel: string,
): PrintSection | null => {
  if (!allocations?.length && !(unallocated && unallocated > 0)) return null;
  return {
    kind: "table",
    title: "توزيع المبلغ",
    columns: [
      { key: "target", label: "البيان", thermal: "primary" },
      { key: "amount", label: "المبلغ", type: "money" },
    ],
    rows: [
      ...(allocations ?? []).map((a) => ({
        target: a.invoiceId
          ? `${invoiceLabel} ${a.invoice?.number ?? ""}`
          : "الرصيد الافتتاحي",
        amount: a.amount,
      })),
      ...(unallocated && unallocated > 0
        ? [{ target: "رصيد على الحساب", amount: unallocated }]
        : []),
    ],
  };
};

const cancelledText = (payment: {
  status: string;
  cancelReason?: keyof typeof PAYMENT_CANCEL_REASON_LABELS | null;
  replacedBy?: { number: string } | null;
}): PrintSection | null =>
  payment.status === "cancelled"
    ? {
        kind: "text",
        tone: "warning",
        text: [
          "سند ملغى — لا أثر له",
          payment.cancelReason
            ? `السبب: ${PAYMENT_CANCEL_REASON_LABELS[payment.cancelReason]}`
            : "",
          payment.replacedBy ? `حلّ محله السند ${payment.replacedBy.number}` : "",
        ]
          .filter(Boolean)
          .join(" — "),
      }
    : null;

export const supplierPaymentDoc = (payment: SupplierPayment): PrintDoc => ({
  kind: "supplier-payment",
  title: "سند صرف لمورد",
  number: payment.number,
  meta: fields([
    { label: "التاريخ", value: payment.paymentDate, type: "date" },
    { label: "صُرف إلى", value: payment.supplier?.name },
    { label: "طريقة الدفع", value: PAYMENT_METHOD_LABELS[payment.method] },
    { label: "المرجع", value: payment.reference, type: "code" },
    { label: "عن فاتورة", value: payment.invoice?.number, type: "code" },
  ]),
  sections: sections([
    cancelledText(payment),
    {
      kind: "summary",
      items: [{ label: "المبلغ", value: payment.amount, strong: true }],
    },
    allocationSection(payment.allocations, payment.unallocated, "فاتورة شراء"),
    !!payment.note && { kind: "text", text: `ملاحظة: ${payment.note}` },
    { kind: "signatures", labels: ["الصارف", "المستلم"] },
  ]),
});

export const supplierStatementDoc = (statement: SupplierStatement): PrintDoc => ({
  kind: "supplier-statement",
  title: "كشف حساب مورد",
  subtitle: periodText(statement.from, statement.to),
  filename: `كشف_حساب_${statement.supplier.name}`,
  meta: fields([
    { label: "المورد", value: statement.supplier.name },
    { label: "الكود", value: statement.supplier.code, type: "code" },
    { label: "الجوال", value: statement.supplier.phone, type: "code" },
    { label: "الرقم الضريبي", value: statement.supplier.taxNumber, type: "code" },
  ]),
  sections: [
    {
      kind: "table",
      columns: [
        { key: "date", label: "التاريخ", type: "date" },
        { key: "type", label: "البيان", thermal: "primary" },
        { key: "number", label: "الرقم", type: "code", thermal: "primary" },
        { key: "credit", label: "له", type: "money" },
        { key: "debit", label: "منه", type: "money" },
        { key: "balance", label: "الرصيد", type: "money" },
      ],
      rows: [
        {
          date: statement.from,
          type: "رصيد افتتاحي",
          number: null,
          credit: null,
          debit: null,
          balance: statement.openingBalance,
        },
        ...statement.entries.map((entry) => ({
          date: entry.date,
          type: STATEMENT_ENTRY_LABELS[entry.type],
          number: entry.number,
          credit: entry.credit || null,
          debit: entry.debit || null,
          balance: entry.balance,
        })),
      ],
      totals: {
        credit: statement.totalCredit,
        debit: statement.totalDebit,
      },
    },
    {
      kind: "summary",
      items: [
        {
          label:
            statement.closingBalance < 0
              ? "الرصيد الختامي (مدين لنا)"
              : "الرصيد الختامي (مستحق للمورد)",
          value: Math.abs(statement.closingBalance),
          strong: true,
        },
      ],
    },
  ],
});

// ─── المبيعات ────────────────────────────────────────────────────────────────

/** أمر بيع (تأكيد طلب العميل): الكميات والأسعار وموعد التسليم */
export const salesOrderDoc = (order: SalesOrder): PrintDoc => {
  const lines = order.lines ?? [];
  const hasTax = order.taxTotal > 0;
  return {
    kind: "sales-order",
    title: "أمر بيع",
    number: order.number,
    stamp: STATUS_STAMP[order.status] ?? null,
    meta: fields([
      { label: "تاريخ الأمر", value: order.orderDate, type: "date" },
      { label: "موعد التسليم", value: order.expectedDate, type: "date" },
      { label: "العميل", value: order.customer?.name },
      {
        label: "الرقم الضريبي للعميل",
        value: order.customer?.taxNumber,
        type: "code",
      },
      { label: "رقم طلب العميل", value: order.customerReference, type: "code" },
      { label: "من مخزن", value: order.warehouse?.name },
    ]),
    sections: sections([
      {
        kind: "table",
        columns: lineColumns({
          discount: lines.some((l) => l.discount > 0),
          tax: hasTax,
        }),
        rows: lines.map((line, index) => ({
          index: index + 1,
          name: line.productName,
          sku: line.sku,
          quantity: quantityText(line.quantity, line.unitName),
          price: line.unitPrice,
          discount: line.discount || null,
          tax: line.taxAmount,
          total: line.total,
        })),
      },
      {
        kind: "summary",
        items: fields([
          hasTax && { label: "قبل الضريبة", value: order.subtotal },
          hasTax && { label: "الضريبة", value: order.taxTotal },
          { label: "إجمالي الأمر", value: order.total, strong: true },
        ]),
      },
      !!order.note && { kind: "text", text: `ملاحظة: ${order.note}` },
      { kind: "signatures", labels: ["المبيعات", "المعتمد", "العميل"] },
    ]),
  };
};

export const salesReturnDoc = (ret: SalesReturn): PrintDoc => {
  const lines = ret.lines ?? [];
  const hasTax = ret.taxTotal > 0;
  return {
    kind: "sales-return",
    title: hasTax ? "إشعار دائن (مرتجع بيع)" : "مرتجع بيع",
    number: ret.number,
    // إشعار منشأة لم تعتمده هيئة الزكاة بعد: لا يُسلَّم كإشعار ضريبي
    stamp:
      STATUS_STAMP[ret.status] ??
      (ret.zatcaStatus &&
      !ret.qrCode &&
      ["pending", "blocked", "rejected"].includes(ret.zatcaStatus)
        ? "بانتظار اعتماد هيئة الزكاة"
        : null),
    qr: ret.qrCode ?? null,
    meta: fields([
      { label: "التاريخ", value: ret.returnDate, type: "date" },
      { label: "الفاتورة الأصلية", value: ret.invoice?.number, type: "code" },
      { label: "العميل", value: ret.customer?.name ?? "عميل نقدي" },
      { label: "الرقم الضريبي للعميل", value: ret.customer?.taxNumber, type: "code" },
      { label: "السبب", value: ret.reason },
    ]),
    sections: sections([
      {
        kind: "table",
        columns: [
          { key: "index", label: "#", type: "number", thermal: "hidden", width: "5%" },
          { key: "name", label: "الصنف", thermal: "primary" },
          { key: "quantity", label: "الكمية" },
          ...(hasTax
            ? [{ key: "tax", label: "الضريبة", type: "money", thermal: "hidden" } as PrintColumn]
            : []),
          { key: "total", label: "الإجمالي", type: "money" },
        ],
        rows: lines.map((line, index) => ({
          index: index + 1,
          name: line.productName,
          quantity: quantityText(line.quantity, line.unitName),
          tax: line.taxAmount,
          total: line.total,
        })),
      },
      {
        kind: "summary",
        items: fields([
          hasTax && { label: "قبل الضريبة", value: ret.subtotal },
          hasTax && { label: "الضريبة", value: ret.taxTotal },
          { label: "إجمالي المرتجع", value: ret.total, strong: true },
          ret.refundedAmount > 0 && {
            label: "رُدّ للعميل",
            value: ret.refundedAmount,
          },
        ]),
      },
    ]),
  };
};

export const customerPaymentDoc = (payment: CustomerPayment): PrintDoc => {
  const incoming = payment.direction === "in";
  return {
    kind: "customer-payment",
    title: incoming ? "سند قبض" : "سند صرف (ردّ مبلغ لعميل)",
    number: payment.number,
    meta: fields([
      { label: "التاريخ", value: payment.paymentDate, type: "date" },
      {
        label: incoming ? "استلمنا من" : "صُرف إلى",
        value: payment.customer?.name ?? "عميل نقدي",
      },
      { label: "طريقة الدفع", value: SALES_PAYMENT_METHOD_LABELS[payment.method] },
      { label: "المرجع", value: payment.reference, type: "code" },
      { label: "عن فاتورة", value: payment.invoice?.number, type: "code" },
    ]),
    sections: sections([
      cancelledText(payment),
      {
        kind: "summary",
        items: [{ label: "المبلغ", value: payment.amount, strong: true }],
      },
      incoming &&
        allocationSection(payment.allocations, payment.unallocated, "فاتورة"),
      !!payment.note && { kind: "text", text: `ملاحظة: ${payment.note}` },
      {
        kind: "signatures",
        labels: incoming ? ["المستلم", "العميل"] : ["الصارف", "العميل"],
      },
    ]),
  };
};

export const customerStatementDoc = (statement: CustomerStatement): PrintDoc => ({
  kind: "customer-statement",
  title: "كشف حساب عميل",
  subtitle: periodText(statement.from, statement.to),
  filename: `كشف_حساب_${statement.customer.name}`,
  meta: fields([
    { label: "العميل", value: statement.customer.name },
    { label: "الكود", value: statement.customer.code, type: "code" },
    { label: "الجوال", value: statement.customer.phone, type: "code" },
    { label: "الرقم الضريبي", value: statement.customer.taxNumber, type: "code" },
  ]),
  sections: [
    {
      kind: "table",
      columns: [
        { key: "date", label: "التاريخ", type: "date" },
        { key: "type", label: "البيان", thermal: "primary" },
        { key: "number", label: "الرقم", type: "code", thermal: "primary" },
        { key: "debit", label: "عليه", type: "money" },
        { key: "credit", label: "له", type: "money" },
        { key: "balance", label: "الرصيد", type: "money" },
      ],
      rows: [
        {
          date: statement.from,
          type: "رصيد افتتاحي",
          number: null,
          debit: null,
          credit: null,
          balance: statement.openingBalance,
        },
        ...statement.entries.map((entry) => ({
          date: entry.date,
          type: CUSTOMER_STATEMENT_LABELS[entry.type],
          number: entry.number,
          debit: entry.debit || null,
          credit: entry.credit || null,
          balance: entry.balance,
        })),
      ],
      totals: {
        debit: statement.totalDebit,
        credit: statement.totalCredit,
      },
    },
    {
      kind: "summary",
      items: [
        {
          label:
            statement.closingBalance < 0
              ? "الرصيد الختامي (رصيد للعميل لدينا)"
              : "الرصيد الختامي (مستحق على العميل)",
          value: Math.abs(statement.closingBalance),
          strong: true,
        },
      ],
    },
  ],
});
