// pos/store/checkout.ts — إتمام البيع والمرتجع
//
// البيع والمرتجع يُكتبان أولاً على الجهاز مع عمليتهما في طابور الرفع: الإيصال
// يُطبع فوراً سواء وُجد إنترنت أم لا.
import { OfflineError } from "@/pos/api";
import {
  buildZatcaQr,
  newUuid,
  posTaxMode,
  returnShare,
  roundAmount,
  settleAmounts,
  sumAmounts,
} from "@/pos/calc";
import { posDb } from "@/pos/db";
import { isRepriced } from "@/pos/promotions";
import type {
  LocalReturn,
  LocalSale,
  ReturnableInvoice,
  SaleDelivery,
  SalePayment,
} from "@/pos/types";
import type { SalesPaymentMethod } from "@/types/sales";
import { useAuthStore } from "@/stores/auth";
import type { PosCart } from "./cart";
import type { PosConnection } from "./connection";
import { saleLinesOf, uploadLines, type PosQuotes } from "./quotes";
import type { PosShiftModule } from "./shift";
import type { PosZatca } from "./zatca";
import { COUNTER_DIGITS, QUOTE_IN_PROGRESS, type PosState } from "./state";

export const createCheckout = (
  state: PosState,
  connection: PosConnection,
  shiftModule: PosShiftModule,
  cartModule: PosCart,
  quotesModule: PosQuotes,
  zatcaModule: PosZatca,
) => {
  const {
    device,
    settings,
    shift,
    counter,
    customers,
    sales,
    returns,
    outbox,
    online,
    products,
    cart,
    customerId,
    reloadOutbox,
  } = state;
  const { sync, deviceApi, markContact } = connection;
  const { logAudit, shiftCashier, cashierRevoked, canReturn } = shiftModule;
  const { markConverted } = quotesModule;
  const { priced, cartIssues, customerBalance, discountLimit, resetCart } =
    cartModule;

  // ─── إتمام البيع ────────────────────────────────────────────────────────────
  /**
   * يحفظ الفاتورة على الجهاز ويضعها في طابور الرفع، ثم يحاول رفعها. يعيد
   * الفاتورة لطباعة إيصالها فوراً — سواء وُجد إنترنت أم لا.
   *
   * ما قُبض أقل من الإجمالي = الباقي على حساب العميل (بيع آجل، لعميل مسجّل).
   * `approvedBy`: المشرف الذي وافق على ما يتجاوز صلاحية الكاشير (انظر
   * cartIssues) — الشاشة تطلبه قبل الاستدعاء.
   */
  const checkout = async (
    payments: SalePayment[],
    cashReceived: number,
    approvedBy: string | null = null,
    /** بيع "توصيل": المستلم وعنوانه والجهة (التحصيل = دفعة courier) */
    delivery: SaleDelivery | null = null,
  ): Promise<LocalSale> => {
    if (!device.value || !shift.value) throw new Error("افتح وردية أولاً");
    if (cashierRevoked.value) {
      throw new Error("تم إيقاف كاشير هذه الوردية — قفّل الوردية ليفتح غيره");
    }
    if (cart.value.length === 0) throw new Error("السلة فارغة");
    if (state.quoteMode.value) throw new Error(QUOTE_IN_PROGRESS);

    const current = priced.value;
    const issues = cartIssues.value;
    if (issues.blocked.length) throw new Error(issues.blocked[0]);

    const total = current.total;
    const paid = sumAmounts(payments.map((p) => p.amount));
    const creditAmount = sumAmounts([total, -paid]);
    if (creditAmount < 0) throw new Error("المقبوض أكبر من إجمالي الفاتورة");
    if (creditAmount > 0 && !state.features.value.creditSales) {
      throw new Error("البيع الآجل غير مفعّل — المبلغ كله يُدفع الآن");
    }
    if (!delivery && payments.some((p) => p.method === "courier")) {
      throw new Error("التحصيل عبر التوصيل لفاتورة توصيل فقط");
    }

    const customer = customers.value.find((c) => c.id === customerId.value);
    let creditOverLimit = false;
    if (creditAmount > 0) {
      if (!customer) throw new Error("البيع الآجل لعميل مسجّل — اختر العميل");
      const limit = customer.creditLimit ?? null;
      creditOverLimit =
        limit !== null &&
        customerBalance(customer.id) + creditAmount > limit + 1e-9;
    }

    // ما يتجاوز صلاحية الكاشير: بموافقة مشرف، أو يُمنع إن لم يوجد من يوافق
    const overrides = [
      ...issues.belowMin,
      ...issues.reducedNoDiscount,
      ...(issues.discountOverLimit
        ? [`الخصم يتجاوز حدّ الكاشير (${discountLimit.value}%)`]
        : []),
      ...(creditOverLimit
        ? [`تجاوز حد ائتمان العميل "${customer!.name}"`]
        : []),
    ];
    const selfApproved = !!shiftCashier.value?.isSupervisor;
    if (overrides.length && !approvedBy && !selfApproved) {
      throw new Error(overrides[0]);
    }
    const approver = overrides.length
      ? (approvedBy ?? shiftCashier.value?.name ?? null)
      : null;

    // الأرقام التسلسلية مع فاتورة البيع وحدها (عرض السعر لا يقبلها)
    const lines = saleLinesOf(current).map((line, i) => {
      const serials = current.lines[i]?.line.serials;
      return serials?.length ? { ...line, serials } : line;
    });
    const taxTotal = current.taxTotal;
    const fromQuote = state.quoteRef.value;

    const nextCounter = counter.value + 1;
    const issuedAt = new Date().toISOString();
    const cashPaid = sumAmounts(
      payments.filter((p) => p.method === "cash").map((p) => p.amount),
    );

    const number = `${device.value.code}-${String(nextCounter).padStart(COUNTER_DIGITS, "0")}`;
    const pricesIncludeTax = posTaxMode().pricesIncludeTax;

    // شركة مربوطة مع الهيئة: المبسطة توقّعها الشاشة الآن، وفاتورة المنشأة
    // يعتمدها السيرفر من الهيئة فلا رمز لها بعد
    const clearance =
      zatcaModule.connected.value && zatcaModule.isBusiness(customer);
    const signed = clearance
      ? null
      : zatcaModule.sign({
          kind: "invoice",
          number,
          issuedAt,
          lines,
          pricesIncludeTax,
          method: zatcaModule.mainMethod(payments),
        });

    const sale: LocalSale = {
      uuid: newUuid(),
      number,
      issuedAt,
      shiftId: shift.value.id,
      customerId: customer?.id ?? null,
      customerName: customer?.name ?? null,
      customerTaxNumber: customer?.taxNumber ?? null,
      customerPhone: customer?.phone ?? null,
      // ما عليه بعد هذه الفاتورة: آخر ما عرفه السيرفر + ما بيع هنا آجلاً ولم يُرفع
      customerBalance: customer
        ? sumAmounts([customerBalance(customer.id), creditAmount])
        : null,
      pricesIncludeTax,
      lines,
      payments,
      subtotal: current.subtotal,
      taxTotal,
      total,
      cashReceived,
      change: Math.max(sumAmounts([cashReceived, -cashPaid]), 0),
      creditAmount,
      discountTotal: sumAmounts([
        current.promoDiscount,
        current.manualDiscount,
      ]),
      // رمز هيئة الزكاة والضريبة للمنشأة السعودية المسجّلة فقط — كالسيرفر
      qrCode: clearance
        ? null
        : signed
          ? signed.qr
          : useAuthStore().tax.eInvoicing === "zatca" &&
              settings.value?.vatRegistered !== false &&
              settings.value?.taxNumber
            ? buildZatcaQr({
                sellerName: settings.value.sellerName ?? "",
                taxNumber: settings.value.taxNumber,
                issuedAt,
                total,
                taxTotal,
              })
            : null,
      zatca: clearance ? "pending" : signed ? "signed" : null,
      delivery,
      // طلب طاولة: اسمها على الإيصال
      tableName:
        state.order.value.type === "dine_in"
          ? state.order.value.tableName
          : null,
    };

    const save = posDb.saveSale(
      sale,
      {
        id: `sale-${sale.uuid}`,
        type: "sale",
        createdAt: issuedAt,
        payload: {
          uuid: sale.uuid,
          number: sale.number,
          issuedAt,
          shiftId: sale.shiftId,
          customerId: sale.customerId ?? undefined,
          pricesIncludeTax: sale.pricesIncludeTax,
          lines: uploadLines(lines),
          payments,
          zatca: signed?.payload,
          // السيرفر يُبلّغ عن سعر تحت الحد ما لم يصله اسم من وافق عليه
          approvedBy: approver ?? fromQuote?.approvedBy ?? undefined,
          quoteUuid: fromQuote?.uuid,
          // سياق الطلب (المطاعم): النوع والطاولة والضيوف ومتى فُتح — لدوران الطاولات
          ...(state.restaurant.value
            ? {
                order: {
                  orderType: delivery ? "delivery" : state.order.value.type,
                  ...(state.order.value.type === "dine_in" &&
                  state.order.value.tableId
                    ? {
                        tableId: state.order.value.tableId,
                        tableName: state.order.value.tableName ?? undefined,
                        guestCount: state.order.value.guestCount ?? undefined,
                      }
                    : {}),
                  openedAt: state.order.value.openedAt,
                },
              }
            : {}),
          // أسماء الجهة والمنطقة للإيصال وحده
          ...(delivery
            ? {
                delivery: {
                  recipientName: delivery.recipientName,
                  phone: delivery.phone,
                  address: delivery.address,
                  ...(delivery.latitude != null && delivery.longitude != null
                    ? {
                        latitude: delivery.latitude,
                        longitude: delivery.longitude,
                      }
                    : {}),
                  zoneId: delivery.zoneId ?? undefined,
                  deliveryFee: delivery.deliveryFee,
                  agentId: delivery.agentId ?? undefined,
                  dispatchNow: delivery.dispatchNow,
                  note: delivery.note || undefined,
                },
              }
            : {}),
        },
      },
      nextCounter,
      signed?.meta,
    );
    await save.catch((error: unknown) => {
      signed?.undo();
      throw error;
    });

    counter.value = nextCounter;
    sales.value.push(sale);
    resetCart();
    await reloadOutbox();
    if (fromQuote) await markConverted(fromQuote.uuid, sale.number);

    if (current.manualDiscount > 0) {
      await logAudit("discount", {
        amount: current.manualDiscount,
        details: `${sale.number} — ${current.manualPercent.toFixed(1)}%`,
        approvedBy: issues.discountOverLimit ? approver : null,
      });
    }
    // كل تغيير سعر بفاتورته: من غيّر، وكم كان وكم صار، ولماذا، ومن وافق
    for (const p of current.lines.filter((priced) => isRepriced(priced.line))) {
      const { line } = p;
      await logAudit("price_changed", {
        amount: roundAmount(
          (line.unitPrice - line.listPrice!) * (Number(line.quantity) || 0),
        ),
        details: `${sale.number} — ${line.product.name} (${line.unitName}): ${line.listPrice} ← ${line.unitPrice}${line.priceReason ? ` · ${line.priceReason}` : ""}`,
        approvedBy: line.priceApprovedBy ?? null,
      });
    }
    if (issues.belowMin.length) {
      await logAudit("price_below_min", {
        details: `${sale.number} — ${issues.belowMin.join("، ")}`,
        approvedBy: approver,
      });
    }
    if (creditOverLimit) {
      await logAudit("credit_over_limit", {
        amount: creditAmount,
        details: `${sale.number} — ${customer!.name}`,
        approvedBy: approver,
      });
    }

    void sync();
    return sale;
  };

  // ─── المرتجع ────────────────────────────────────────────────────────────────
  /** مرتجعات هذه الشاشة التي لم يؤكد السيرفر استلامها بعد */
  const pendingReturnsOf = (invoiceNumber: string) =>
    returns.value.filter(
      (r) =>
        r.invoiceNumber === invoiceNumber &&
        outbox.value.some((entry) => entry.id === `return-${r.uuid}`),
    );

  /** يطرح من الفاتورة ما أُرجع منها على هذه الشاشة (كمياته وأرقامه) */
  const withReturns = (
    invoice: ReturnableInvoice,
    done: LocalReturn[],
  ): ReturnableInvoice => {
    const returned = new Map<number, number>();
    const back = new Set<string>();
    for (const line of done.flatMap((r) => r.lines)) {
      returned.set(
        line.lineIndex,
        (returned.get(line.lineIndex) ?? 0) + line.quantity,
      );
      for (const serial of line.serials ?? []) {
        back.add(`${line.lineIndex}|${serial}`);
      }
    }
    return {
      ...invoice,
      returnedAmount: sumAmounts([
        invoice.returnedAmount,
        ...done.map((r) => r.total),
      ]),
      paidAmount: sumAmounts([
        invoice.paidAmount,
        ...done.map((r) => -r.refundAmount),
      ]),
      lines: invoice.lines.map((line) => ({
        ...line,
        returnedQuantity:
          line.returnedQuantity + (returned.get(line.lineIndex) ?? 0),
        returnableSerials: (line.returnableSerials ?? []).filter(
          (serial) => !back.has(`${line.lineIndex}|${serial}`),
        ),
      })),
    };
  };

  /**
   * يجلب فاتورة برقمها لاختيار ما يُرجَع منها: من السيرفر (أي فاتورة للشركة)،
   * وبلا إنترنت من نسخة الجهاز (فواتير هذه الشاشة فقط).
   */
  const lookupInvoice = async (
    rawNumber: string,
  ): Promise<ReturnableInvoice> => {
    const number = rawNumber.trim();
    if (!number) throw new Error("أدخل رقم الفاتورة");

    try {
      const remote = await deviceApi().get<Omit<ReturnableInvoice, "local">>(
        `/invoices/${encodeURIComponent(number)}`,
      );
      online.value = true;
      markContact();
      // السيرفر لم يرَ بعد ما ينتظر الرفع من هذه الشاشة
      return withReturns(
        { ...remote, local: false },
        pendingReturnsOf(remote.number),
      );
    } catch (error) {
      const waiting = sales.value.find(
        (sale) => sale.number.toLowerCase() === number.toLowerCase(),
      );
      // فاتورة بيعت هنا ولم تُرفع بعد: السيرفر لا يعرفها، ونسخة الجهاز تكفي
      const notUploaded =
        waiting &&
        outbox.value.some((entry) => entry.id === `sale-${waiting.uuid}`);
      if (!(error instanceof OfflineError) && !notUploaded) throw error;
      if (error instanceof OfflineError) online.value = false;
      if (!waiting) {
        throw new Error(
          "لا يوجد اتصال — بلا إنترنت يمكن إرجاع فواتير هذه الشاشة فقط",
        );
      }
      const tracked = new Set(
        products.value.filter((p) => p.tracksSerials).map((p) => p.id),
      );
      return withReturns(
        {
          number: waiting.number,
          issuedAt: waiting.issuedAt,
          customerName: waiting.customerName,
          total: waiting.total,
          // ما بيع آجلاً لم يُدفع: لا يُردّ منه نقد
          paidAmount: sumAmounts([waiting.total, -(waiting.creditAmount ?? 0)]),
          returnedAmount: 0,
          standard: !!waiting.zatca && waiting.zatca !== "signed",
          lines: waiting.lines.map((line, lineIndex) => ({
            lineIndex,
            productName: line.productName,
            unitName: line.unitName,
            quantity: line.quantity,
            returnedQuantity: 0,
            subtotal: line.subtotal,
            taxAmount: line.taxAmount,
            total: line.total,
            taxRate: line.taxRate,
            taxCategory: line.taxCategory,
            exemptionCode: line.exemptionCode,
            tracksSerials:
              tracked.has(line.productId) || !!line.serials?.length,
            returnableSerials: line.serials ?? [],
          })),
          local: true,
        },
        returns.value.filter((r) => r.invoiceNumber === waiting.number),
      );
    }
  };

  /** قيمة مرتجع وما يُردّ للعميل منه (نفس قاعدة السيرفر: المدفوع الزائد) */
  const refundPreview = (
    invoice: ReturnableInvoice,
    quantities: Record<number, number>,
  ) => {
    const lines = invoice.lines
      .map((line) => ({
        line,
        quantity: Number(quantities[line.lineIndex]) || 0,
      }))
      .filter((item) => item.quantity > 0);
    const total = sumAmounts(
      lines.map((item) => returnShare(item.line, item.quantity).total),
    );
    const net = sumAmounts([invoice.total, -invoice.returnedAmount, -total]);
    return {
      lines,
      total,
      refund: Math.max(sumAmounts([invoice.paidAmount, -net]), 0),
    };
  };

  /**
   * يسجّل المرتجع على الجهاز ويضعه في طابور الرفع. المبلغ يخرج من درج الوردية
   * الحالية، حتى لو كانت الفاتورة من وردية سابقة. `serials`: أرقام القطع التي
   * رجعت لكل سطر (لا يُرفض بها شيء: السيرفر يراجعها).
   */
  const refund = async (
    invoice: ReturnableInvoice,
    quantities: Record<number, number>,
    method: SalesPaymentMethod,
    reason: string,
    serials: Record<number, string[]> = {},
  ): Promise<LocalReturn> => {
    if (!shift.value) throw new Error("افتح وردية أولاً");
    if (!canReturn.value) throw new Error("لا تملك صلاحية عمل مرتجع");
    const preview = refundPreview(invoice, quantities);
    if (preview.lines.length === 0)
      throw new Error("حدّد كمية صنف واحد على الأقل");
    for (const { line, quantity } of preview.lines) {
      if (quantity > line.quantity - line.returnedQuantity + 1e-9) {
        throw new Error(`كمية "${line.productName}" أكبر من المتاح للإرجاع`);
      }
    }


    const issuedAt = new Date().toISOString();
    const connected = zatcaModule.connected.value;
    // مبالغ الإشعار كما يحسبها السيرفر: نصيب الكمية، وضريبتها على المجموع
    const shares = settleAmounts(
      preview.lines.map(({ line, quantity }) => ({
        productName: line.productName,
        quantity,
        taxCategory: line.taxCategory ?? "S",
        taxRate: line.taxRate ?? 0,
        exemptionCode: line.exemptionCode,
        ...returnShare(line, quantity),
      })),
      true,
    );
    // رقم المرتجع النهائي يعطيه السيرفر؛ الإشعار الموقّع هنا يحمل رقم الشاشة
    const number =
      connected && device.value
        ? `${device.value.code}-CN-${issuedAt.slice(2, 19).replace(/\D/g, "")}`
        : null;
    // فاتورة منشأة: إشعارها يعتمده السيرفر. وبلا نسبة ضريبة (سيرفر أقدم) يوقّعه
    const signed =
      number &&
      !invoice.standard &&
      preview.lines.every(({ line }) => line.taxRate !== undefined)
        ? zatcaModule.sign({
            kind: "credit",
            number,
            issuedAt,
            lines: shares,
            pricesIncludeTax: true,
            method,
            reference: invoice.number,
            reason,
          })
        : null;

    const salesReturn: LocalReturn = {
      uuid: newUuid(),
      number: signed ? number : null,
      qrCode: signed?.qr ?? null,
      subtotal: sumAmounts(shares.map((l) => l.subtotal)),
      taxTotal: sumAmounts(shares.map((l) => l.taxAmount)),
      invoiceNumber: invoice.number,
      issuedAt,
      shiftId: shift.value.id,
      lines: preview.lines.map(({ line, quantity }) => {
        const picked = line.tracksSerials ? serials[line.lineIndex] : undefined;
        return {
          lineIndex: line.lineIndex,
          productName: line.productName,
          unitName: line.unitName,
          quantity,
          total: returnShare(line, quantity).total,
          ...(picked?.length ? { serials: [...picked] } : {}),
        };
      }),
      total: preview.total,
      refundMethod: method,
      refundAmount: preview.refund,
      reason: reason || null,
    };

    const save = posDb.saveReturn(
      salesReturn,
      {
      id: `return-${salesReturn.uuid}`,
      type: "return",
      createdAt: issuedAt,
      payload: {
        uuid: salesReturn.uuid,
        invoiceNumber: salesReturn.invoiceNumber,
        issuedAt,
        shiftId: salesReturn.shiftId,
        lines: salesReturn.lines.map(({ lineIndex, quantity, serials }) => ({
          lineIndex,
          quantity,
          ...(serials?.length ? { serials } : {}),
        })),
        refundMethod: method,
        refundAmount: salesReturn.refundAmount,
        reason: reason || undefined,
        zatca: signed?.payload,
      },
    },
      signed?.meta,
    );
    await save.catch((error: unknown) => {
      signed?.undo();
      throw error;
    });
    returns.value.push(salesReturn);
    await reloadOutbox();
    void sync();
    return salesReturn;
  };

  return { checkout, lookupInvoice, refundPreview, refund };
};
