// pos/store/zatca.ts — المرحلة الثانية من الفوترة الإلكترونية على الشاشة
//
// الشاشة وحدة إصدار لدى هيئة الزكاة: مفتاحها يُولَّد هنا ولا يغادرها، وبه توقّع
// الفاتورة المبسطة ومرتجعها قبل طباعتهما — بلا إنترنت. السيرفر يبلّغ الهيئة بعد
// الرفع. فاتورة المنشأة (B2B) لا توقّعها الشاشة: يعتمدها السيرفر من الهيئة،
// والمطبوع قبل الاعتماد إيصال مؤقت.
//
// كل مستند يحمل عدّاداً وبصمة سابقه (سلسلة)، ويُحفظ مع الفاتورة في معاملة واحدة.
// تعذّر التوقيع لا يوقف بيعاً: الفاتورة تُرفع بلا توقيع فيوقّعها السيرفر.
import { computed } from "vue";
import { newUuid } from "@/pos/calc";
import { posDb } from "@/pos/db";
import type {
  LocalSale,
  PosCustomer,
  PosZatcaState,
  SalePayment,
  SaleLine,
  SignedDocument,
  ZatcaSaleState,
  ZatcaSigner,
} from "@/pos/types";
import type { SalesPaymentMethod } from "@/types/sales";
import { currencyDecimals } from "@/utils/format";
import {
  buildCsr,
  complianceSamples,
  fromBase64,
  newPrivateKey,
  publicKeyDer,
  readCertificate,
  settleTax,
  signDocument,
  TAX_EXEMPTIONS,
  toBase64,
  type Signer,
  type ZatcaLine,
} from "@/zatca/core";
import { openKey, sealKey, type SealedKey } from "@/zatca/key-store";
import type { PosConnection } from "./connection";
import type { PosState } from "./state";

/** UNTDID 4461 — نفس رموز السيرفر */
const PAYMENT_CODES: Partial<Record<SalesPaymentMethod, string>> = {
  cash: "10",
  card: "48",
  bank_transfer: "42",
};
const CLEARANCE_POLL_MS = 1_500;

interface StoredSigner {
  unitId: string;
  certificate: string;
  key: SealedKey;
}

interface DocumentInput {
  kind: "invoice" | "credit";
  number: string;
  issuedAt: string;
  lines: (Pick<
    SaleLine,
    "productName" | "quantity" | "taxRate" | "subtotal" | "taxAmount" | "total"
  > & {
    discount?: number;
    taxCategory?: string;
    exemptionCode?: string | null;
  })[];
  pricesIncludeTax: boolean;
  method?: SalesPaymentMethod;
  reference?: string;
  reason?: string | null;
}

export const createZatca = (state: PosState, connection: PosConnection) => {
  const { zatca, zatcaSigner, sales, outbox, settings, online } = state;
  const { deviceApi, sync } = connection;

  /** الشركة مربوطة: فواتيرها تخضع للمرحلة الثانية */
  const connected = computed(
    () =>
      !!zatca.value?.connected &&
      settings.value?.vatRegistered !== false &&
      currencyDecimals() === 2,
  );
  /** الشاشة توقّع بنفسها */
  const ready = computed(() => connected.value && !!zatcaSigner.value);
  /** الشركة مربوطة والشاشة لا: تحتاج رمز تفعيل */
  const needsDevice = computed(
    () => connected.value && !zatcaSigner.value && !!zatca.value?.seller,
  );

  /** منشأة: فاتورتها ضريبية تعتمدها الهيئة قبل تسليمها */
  const isBusiness = (customer?: PosCustomer | null): boolean =>
    !!customer && (customer.isBusiness ?? !!customer.taxNumber);

  // ─── المفتاح المحفوظ ────────────────────────────────────────────────────────
  const loadSigner = async () => {
    const stored = await posDb.getMeta<StoredSigner>("zatcaSigner");
    if (!stored) return;
    const privateKey = await openKey(stored.key);
    if (!privateKey) return;
    const chain = await posDb.getMeta<{ counter: number; hash: string }>(
      "zatcaChain",
    );
    if (!chain) return;
    zatcaSigner.value = {
      unitId: stored.unitId,
      certificate: stored.certificate,
      privateKey,
      ...chain,
    };
  };

  const signerOf = (signer: ZatcaSigner): Signer => {
    const privateKey = fromBase64(signer.privateKey);
    return {
      privateKey,
      publicKey: publicKeyDer(privateKey),
      certificate: readCertificate(signer.certificate),
    };
  };

  // ─── التوقيع ────────────────────────────────────────────────────────────────
  /**
   * يوقّع مستنداً مبسطاً ويقدّم السلسلة. null = لا توقيع هنا (شاشة غير مربوطة،
   * أو صنف معفى بلا سبب مسجّل): السيرفر يتولاه. `undo` إن فشل حفظ الفاتورة،
   * فلا تبقى فجوة في العدّاد.
   */
  const sign = (input: DocumentInput): SignedDocument | null => {
    const signer = zatcaSigner.value;
    const seller = zatca.value?.seller;
    if (!ready.value || !signer || !seller?.address) return null;

    const lines: ZatcaLine[] = [];
    for (const line of input.lines) {
      const category = line.taxCategory ?? "S";
      const exemption = line.exemptionCode
        ? TAX_EXEMPTIONS[line.exemptionCode]
        : undefined;
      if (category !== "S" && !exemption) return null;
      lines.push({
        name: line.productName,
        quantity: line.quantity,
        discount: line.discount ?? 0,
        taxCategory: category,
        taxRate: line.taxRate,
        exemptionCode: line.exemptionCode ?? null,
        exemptionReason: exemption?.en,
        subtotal: line.subtotal,
        taxAmount: line.taxAmount,
        total: line.total,
      });
    }

    try {
      const counter = signer.counter + 1;
      const signed = signDocument(
        {
          kind: input.kind,
          standard: false,
          uuid: newUuid(),
          number: input.number,
          issuedAt: new Date(input.issuedAt),
          counter,
          previousHash: signer.hash,
          seller,
          buyer: null,
          lines: settleTax(lines, true),
          pricesIncludeTax: input.pricesIncludeTax,
          paymentCode: (input.method && PAYMENT_CODES[input.method]) || "1",
          reference: input.reference ?? null,
          reason:
            input.kind === "credit" ? input.reason || "إرجاع بضاعة" : null,
        },
        signerOf(signer),
      );
      const next = { ...signer, counter, hash: signed.hash };
      zatcaSigner.value = next;
      return {
        qr: signed.qr,
        payload: { unitId: signer.unitId, xml: signed.xml },
        meta: { zatcaChain: { counter, hash: signed.hash } },
        undo: () => {
          if (zatcaSigner.value?.hash === signed.hash) {
            zatcaSigner.value = signer;
          }
        },
      };
    } catch (error) {
      // شهادة تالفة أو بيانات غير متوقعة: البيع لا يتوقف
      console.error("ZATCA signing failed", error);
      return null;
    }
  };

  /** طريقة الدفع الأكبر (الآجل كله بلا طريقة) */
  const mainMethod = (
    payments: SalePayment[],
  ): SalesPaymentMethod | undefined =>
    [...payments].sort((a, b) => b.amount - a.amount)[0]?.method;

  // ─── ربط الشاشة ─────────────────────────────────────────────────────────────
  const save = async (config: PosZatcaState) => {
    zatca.value = config;
    await posDb.setMeta({ zatca: config });
  };

  /**
   * يربط الشاشة برمز تفعيل من بوابة فاتورة (صالح ساعة): مفتاح جديد ← طلب
   * شهادة ← مستندات اختبار ← الشهادة. يحتاج إنترنت، مرة واحدة.
   */
  const activate = async (otp: string): Promise<void> => {
    const api = deviceApi();
    const config = await api.get<PosZatcaState>("/zatca");
    await save(config);
    if (!config.connected || !config.request || !config.seller) {
      throw new Error(
        "اربط الشركة أولاً من لوحة التحكم: المبيعات ← الربط مع هيئة الزكاة",
      );
    }
    const privateKey = newPrivateKey();
    const begun = await api.post<{ unitId: string; certificate: string }>(
      "/zatca/begin",
      {
        otp,
        csr: buildCsr(
          {
            ...config.request,
            environment: config.environment!,
            simplifiedOnly: true,
          },
          privateKey,
        ),
      },
    );
    const samples = complianceSamples(
      config.seller,
      {
        privateKey,
        publicKey: publicKeyDer(privateKey),
        certificate: readCertificate(begun.certificate),
      },
      newUuid,
      true,
    );
    const done = await api.post<PosZatcaState>("/zatca/activate", {
      unitId: begun.unitId,
      samples: samples.map(({ uuid, hash, xml }) => ({ uuid, hash, xml })),
    });
    if (!done.unit) throw new Error("لم تكتمل شهادة الشاشة — أعد المحاولة");

    const chain = {
      counter: done.unit.lastCounter,
      hash: done.unit.lastHash,
    };
    const key = toBase64(privateKey);
    const stored: StoredSigner = {
      unitId: done.unit.id,
      certificate: done.unit.certificate,
      key: await sealKey(key),
    };
    await posDb.setMeta({
      zatca: done,
      zatcaSigner: stored,
      zatcaChain: chain,
    });
    zatca.value = done;
    zatcaSigner.value = {
      unitId: stored.unitId,
      certificate: stored.certificate,
      privateKey: key,
      ...chain,
    };
  };

  // ─── فاتورة المنشأة: انتظار الاعتماد ────────────────────────────────────────
  const isQueued = (sale: LocalSale) =>
    outbox.value.some((entry) => entry.id === `sale-${sale.uuid}`);

  const applyAnswer = async (
    sale: LocalSale,
    answer: { status: string; qrCode: string | null },
  ) => {
    const cleared = ["accepted", "warning"].includes(answer.status);
    const next: ZatcaSaleState = cleared
      ? "cleared"
      : answer.status === "rejected" || answer.status === "blocked"
        ? "attention"
        : "pending";
    if (sale.zatca === next) return;
    sale.zatca = next;
    if (cleared) sale.qrCode = answer.qrCode;
    await posDb.putSale(sale);
  };

  /** يسأل السيرفر عن فاتورة لم تُعتمد بعد. الفشل صامت: يُعاد مع المزامنة */
  const refreshSale = async (sale: LocalSale): Promise<void> => {
    if (isQueued(sale)) return;
    try {
      const { document } = await deviceApi().get<{
        document: { status: string; qrCode: string | null } | null;
      }>(`/zatca/documents/${sale.uuid}`);
      if (document) await applyAnswer(sale, document);
    } catch {
      // بلا اتصال: تُسأل في الدورة التالية
    }
  };

  const awaiting = (sale: LocalSale) =>
    sale.zatca === "pending" || sale.zatca === "attention";

  const refreshPending = async () => {
    for (const sale of sales.value.filter(awaiting).slice(-20)) {
      await refreshSale(sale);
    }
  };
  connection.onSynced(refreshPending);

  /**
   * ينتظر اعتماد فاتورة المنشأة قبل طباعتها، بحد أقصى. بعده يُطبع إيصال مؤقت
   * ويكمل الانتظار في الخلفية. @returns هل اعتُمدت؟
   */
  const awaitClearance = async (
    uuid: string,
    timeoutMs: number,
  ): Promise<boolean> => {
    const find = () => sales.value.find((s) => s.uuid === uuid);
    const until = Date.now() + timeoutMs;
    while (Date.now() < until) {
      const sale = find();
      if (!sale || sale.zatca === "cleared") return true;
      if (sale.zatca === "attention" || !online.value) return false;
      if (isQueued(sale)) void sync();
      else await refreshSale(sale);
      if (find()?.zatca !== "pending") continue;
      await new Promise((resolve) => setTimeout(resolve, CLEARANCE_POLL_MS));
    }
    return find()?.zatca === "cleared";
  };

  return {
    connected,
    ready,
    needsDevice,
    isBusiness,
    loadSigner,
    sign,
    mainMethod,
    activate,
    awaitClearance,
  };
};

export type PosZatca = ReturnType<typeof createZatca>;
