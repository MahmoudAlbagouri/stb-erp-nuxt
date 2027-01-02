<!--
  نسخة الطباعة لفاتورة البيع (A4 أو ورق حراري 80مم أو 58مم) مع رمز QR لهيئة
  الزكاة والضريبة. مخفية على الشاشة وتظهر وحدها عند الطباعة (انظر ‎.print-area
  في ‎_documents.scss). الاستخدام: ref ثم ‎print("a4" | "thermal" | "58mm"…)‎،
  أو ‎exportAs(paper, "image" | "pdf")‎ لملف من نفس القالب (PrintMenu بـ handler).
-->
<template>
  <Teleport to="body">
    <div
      v-if="invoice"
      ref="root"
      class="print-area invoice-print"
      :class="`invoice-print--${size}`"
      dir="rtl"
    >
      <header class="invoice-print__header">
        <img v-if="logoSrc" :src="logoSrc" alt="" class="invoice-print__logo" />
        <h1>{{ settings?.sellerName || "فاتورة" }}</h1>
        <p v-if="branchLine">{{ branchLine }}</p>
        <p v-if="address">{{ address }}</p>
        <p v-if="phone" dir="ltr">{{ phone }}</p>
        <p v-if="taxInvoice && settings?.taxNumber">
          الرقم الضريبي: <span dir="ltr">{{ settings.taxNumber }}</span>
        </p>
        <p v-if="settings?.commercialRegister">
          السجل التجاري:
          <span dir="ltr">{{ settings.commercialRegister }}</span>
        </p>
        <h2>{{ title }}</h2>
        <p v-if="invoice.test" class="invoice-print__test">
          إيصال تجريبي لاختبار الطابعة — ليس فاتورة
        </p>
        <p v-if="provisional" class="invoice-print__test">
          الفاتورة الضريبية تُسلَّم بعد اعتماد هيئة الزكاة والضريبة والجمارك
        </p>
        <p v-if="invoice.quote" class="invoice-print__test">
          ليس فاتورة ولا إثبات بيع
        </p>
      </header>

      <section class="invoice-print__meta">
        <div v-if="invoice.number || !invoice.delivery?.orderNumber">
          <span>{{
            invoice.quote
              ? "رقم العرض"
              : invoice.credit
                ? "رقم الإشعار"
                : "رقم الفاتورة"
          }}</span>
          <strong dir="ltr">{{ invoice.number }}</strong>
        </div>
        <div v-if="invoice.delivery?.orderNumber">
          <span>رقم الأوردر</span>
          <strong dir="ltr">{{ invoice.delivery.orderNumber }}</strong>
        </div>
        <div>
          <span>التاريخ</span>
          <strong dir="ltr">
            {{ formatDateTime(invoice.issuedAt || invoice.invoiceDate) }}
          </strong>
        </div>
        <div v-if="invoice.credit">
          <span>عن الفاتورة</span>
          <strong dir="ltr">{{ invoice.credit.reference }}</strong>
        </div>
        <div v-if="invoice.quote">
          <span>صالح حتى</span>
          <strong dir="ltr">{{ formatDate(invoice.quote.validUntil) }}</strong>
        </div>
        <div v-if="invoice.tableName">
          <span>الطاولة</span>
          <strong>{{ invoice.tableName }}</strong>
        </div>
        <div>
          <span>العميل</span>
          <strong>{{ customerLabel(invoice.customer) }}</strong>
        </div>
        <div v-if="invoice.customer?.phone">
          <span>جوال العميل</span>
          <strong dir="ltr">{{ invoice.customer.phone }}</strong>
        </div>
        <div v-if="invoice.customer?.taxNumber">
          <span>الرقم الضريبي للعميل</span>
          <strong dir="ltr">{{ invoice.customer.taxNumber }}</strong>
        </div>
        <div v-if="customerAddress">
          <span>عنوان العميل</span>
          <strong>{{ customerAddress }}</strong>
        </div>
      </section>

      <!-- أوردر توصيل: لمن ولأين، ومن يوصّله -->
      <section v-if="invoice.delivery" class="invoice-print__delivery">
        <h3>توصيل</h3>
        <div>
          <span>المستلم</span>
          <strong>{{ invoice.delivery.recipientName }}</strong>
        </div>
        <div>
          <span>الجوال</span>
          <strong dir="ltr">{{ invoice.delivery.phone }}</strong>
        </div>
        <div>
          <span>العنوان</span>
          <strong>
            <template v-if="invoice.delivery.zoneName"
              >{{ invoice.delivery.zoneName }} — </template
            >{{ invoice.delivery.address }}
          </strong>
        </div>
        <div v-if="invoice.delivery.agentName">
          <span>الطيار / الشحن</span>
          <strong>{{ invoice.delivery.agentName }}</strong>
        </div>
        <div v-if="invoice.delivery.note">
          <span>ملاحظة</span>
          <strong>{{ invoice.delivery.note }}</strong>
        </div>
      </section>

      <table class="invoice-print__lines">
        <thead>
          <tr>
            <th>الصنف</th>
            <th>الكمية</th>
            <th>السعر</th>
            <th>الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="line in invoice.lines" :key="line.id">
            <td>
              {{ line.productName }}
              <small v-if="line.modifiers?.length">
                + {{ line.modifiers.map((m) => m.name).join("، ") }}</small
              >
              <small v-if="line.serials?.length" class="invoice-print__serials">
                {{ line.serials.join(" · ") }}</small
              >
              <small v-if="line.discount > 0">
                (خصم {{ formatMoney(line.discount) }})
              </small>
            </td>
            <td>
              <span dir="ltr">{{ formatNumber(line.quantity) }}</span>
              {{ line.unitName }}
            </td>
            <td dir="ltr">{{ formatMoney(line.unitPrice) }}</td>
            <td dir="ltr">{{ formatMoney(line.total) }}</td>
          </tr>
        </tbody>
      </table>

      <section class="invoice-print__count">
        <span
          >عدد الأصناف:
          <strong dir="ltr">{{ formatNumber(itemsCount) }}</strong></span
        >
        <span>
          إجمالي الكميات:
          <strong dir="ltr">{{ formatNumber(totalQuantity) }}</strong>
        </span>
      </section>

      <section class="invoice-print__totals">
        <!-- منشأة غير مسجّلة في الضريبة: لا سطر ضريبة أصلاً -->
        <template v-if="taxInvoice">
          <div>
            <span>الإجمالي قبل الضريبة</span>
            <span dir="ltr">{{ formatMoney(invoice.subtotal) }}</span>
          </div>
          <div>
            <span>ضريبة القيمة المضافة</span>
            <span dir="ltr">{{ formatMoney(invoice.taxTotal) }}</span>
          </div>
        </template>
        <div class="is-grand">
          <span>
            {{ taxInvoice ? "الإجمالي شامل الضريبة" : "الإجمالي" }}
            ({{ currencyLabel() }})
          </span>
          <span dir="ltr">{{ formatMoney(invoice.total) }}</span>
        </div>
        <div v-if="invoice.delivery" class="is-collect">
          <span>
            {{
              invoice.delivery.collect > 0
                ? "المطلوب تحصيله من العميل"
                : "مدفوع — لا يُحصَّل شيء"
            }}
          </span>
          <span v-if="invoice.delivery.collect > 0" dir="ltr">
            {{ formatMoney(invoice.delivery.collect) }}
          </span>
        </div>
        <!-- إيصال الكاشير لعميل يُعرف رصيده: الإجمالي + السابق − التنزيل = المستحق -->
        <template v-if="account">
          <div>
            <span>{{
              account.previous < 0 ? "رصيد سابق له (يُخصم)" : "الرصيد السابق"
            }}</span>
            <span dir="ltr">{{ formatMoney(Math.abs(account.previous)) }}</span>
          </div>
          <div v-if="account.paid > 0">
            <span>تنزيل</span>
            <span dir="ltr">{{ formatMoney(account.paid) }}</span>
          </div>
          <div class="is-due">
            <span>{{
              account.balance < 0 ? "رصيد العميل لدينا" : "إجمالي المستحق"
            }}</span>
            <span dir="ltr">{{ formatMoney(Math.abs(account.balance)) }}</span>
          </div>
        </template>
        <template v-else-if="!invoice.quote">
          <div v-if="!invoice.delivery && invoice.paidAmount > 0">
            <span>المدفوع</span>
            <span dir="ltr">{{ formatMoney(invoice.paidAmount) }}</span>
          </div>
          <div v-if="invoice.remaining > 0">
            <span>المتبقي</span>
            <span dir="ltr">{{ formatMoney(invoice.remaining) }}</span>
          </div>
          <!-- ما على العميل كله الآن — فاتورة لوحة التحكم (رصيده لحظتها غير معروف) -->
          <div v-if="customerBalance > 0" class="is-balance">
            <span>إجمالي الآجل على العميل</span>
            <span dir="ltr">{{ formatMoney(customerBalance) }}</span>
          </div>
        </template>
      </section>

      <footer class="invoice-print__footer">
        <img
          v-if="qrImage"
          :src="qrImage"
          alt="رمز QR للفاتورة"
          :class="{ 'is-dense': isDenseQr(invoice.qrCode) }"
        />
        <p v-if="invoice.quote?.note">{{ invoice.quote.note }}</p>
        <p v-if="settings?.invoiceFooter">{{ settings.invoiceFooter }}</p>
      </footer>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { isDenseQr, qrDataUrl } from "@/utils/qr";
import { useAuthStore } from "@/stores/auth";
import { useCompanyStore } from "@/stores/company";
import type { PrintPaper } from "@/types/print";
import type {
  PrintBranch,
  PrintableInvoice,
  SalesSettings,
} from "@/types/sales";
import { renderImage, renderPdf, withStage } from "@/utils/doc-export";

/** thermal = بكرة 80مم، thermal58 = بكرة 58مم */
type PrintSize = "a4" | "thermal" | "thermal58";

const auth = useAuthStore();
const props = defineProps<{
  invoice: PrintableInvoice | null;
  settings: SalesSettings | null;
  /** فرع البيع؛ إن غاب يؤخذ من مخزن الفاتورة */
  branch?: PrintBranch | null;
  /**
   * شعار الشركة (Data URL). غائب = من هوية الشركة في لوحة التحكم؛ شاشة
   * الكاشير تمرّر نسختها المحفوظة (تطبع بلا إنترنت)
   */
  logo?: string | null;
}>();

const company = useCompanyStore();
const logoSrc = computed(() =>
  props.logo !== undefined ? props.logo : (company.branding?.logo ?? null),
);

/** عدد أسطر الفاتورة، ومجموع كمياتها (بوحدات البيع كما كُتبت) */
const itemsCount = computed(() => props.invoice?.lines?.length ?? 0);
const totalQuantity = computed(() =>
  (props.invoice?.lines ?? []).reduce(
    (sum, line) =>
      Math.round((sum + (Number(line.quantity) || 0)) * 10000) / 10000,
    0,
  ),
);
const customerBalance = computed(
  () => Number(props.invoice?.customer?.balance) || 0,
);

/**
 * حساب العميل تحت الإجمالي (إيصال الكاشير — يعرف رصيده لحظة البيع): إجمالي الفاتورة
 * + السابق − ما دفعه منها (التنزيل) = ما عليه الآن. لا يُطبع لعميل لا رصيد له ولا آجل
 */
const account = computed(() => {
  const previous = props.invoice?.customer?.previousBalance;
  if (previous == null || props.invoice?.quote) return null;
  const total = Number(props.invoice?.total) || 0;
  const credit = Number(props.invoice?.remaining) || 0;
  if (previous === 0 && credit <= 0) return null;
  return {
    previous,
    // من الإجمالي والباقي لا من paidAmount: فيبقى الصندوق متّسقاً حسابياً
    paid: Math.round((total - credit) * 1000) / 1000,
    balance: Math.round((previous + credit) * 1000) / 1000,
  };
});

/**
 * فاتورة ضريبية؟ منشأة مسجّلة في الضريبة، أو فاتورة صدرت بضريبة أو برمز QR
 * (أُصدرت قبل أن تُلغى الشركة تسجيلها: تُعاد طباعتها كما صدرت)
 */
const taxInvoice = computed(
  () =>
    props.settings?.vatRegistered !== false ||
    (props.invoice?.taxTotal ?? 0) > 0 ||
    !!props.invoice?.qrCode,
);
/**
 * فاتورة منشأة لم تعتمدها الهيئة بعد (من الكاشير، أو صادرة من المكتب وتنتظر
 * ردّها): لا تُسلَّم كفاتورة ضريبية
 */
const provisional = computed(
  () =>
    !!props.invoice?.provisional ||
    (props.invoice?.invoiceType === "standard" &&
      ["pending", "blocked", "rejected"].includes(
        props.invoice?.zatcaStatus ?? "",
      )),
);
/** الفاتورة الضريبية تحمل عنوان المشتري */
const customerAddress = computed(() => {
  const address = props.invoice?.customer?.nationalAddress;
  if (!address || props.invoice?.invoiceType !== "standard") return "";
  return [
    address.buildingNumber,
    address.street,
    address.district,
    address.city,
    address.postalCode,
  ]
    .filter(Boolean)
    .join("، ");
});
const title = computed(() =>
  props.invoice?.quote
    ? "عرض سعر"
    : provisional.value
      ? "إيصال مؤقت"
      : props.invoice?.credit
        ? "إشعار دائن"
        : // مسودة أوردر توصيل (لم يخرج بعد): ليست فاتورة
      props.invoice && !props.invoice.number && props.invoice.delivery
      ? "أمر توصيل — ليس فاتورة"
      : taxInvoice.value && props.invoice
        ? auth.tax.invoiceTitles[props.invoice.invoiceType]
        : "فاتورة مبيعات",
);

// عنوان الفرع وهاتفه يُطبعان بدل عنوان الشركة؛ ما لم يُدخَل للفرع يبقى للشركة
const printBranch = computed(
  () => props.branch ?? props.invoice?.warehouse?.branch ?? null,
);
const branchLine = computed(() =>
  printBranch.value && !printBranch.value.isMain ? printBranch.value.name : "",
);
const address = computed(
  () => printBranch.value?.address || props.settings?.address || "",
);
const phone = computed(
  () => printBranch.value?.phone || props.settings?.phone || "",
);

const size = ref<PrintSize>("a4");
const qrImage = ref("");

const renderQr = async () => {
  const code = props.invoice?.qrCode;
  qrImage.value = code
    ? await qrDataUrl(code)
    : "";
};

watch(() => props.invoice?.qrCode, renderQr, { immediate: true });

const PAGE_RULES: Record<PrintSize, string> = {
  a4: "@page { size: A4; margin: 12mm; }",
  // الارتفاع تلقائي: الورق الحراري يُقطع بطول الفاتورة
  thermal: "@page { size: 80mm auto; margin: 3mm; }",
  thermal58: "@page { size: 58mm auto; margin: 2mm; }",
};

/** مقاس الورق الموحّد (PrintMenu) ↔ مقاس هذا القالب */
const SIZE_OF_PAPER: Record<PrintPaper, PrintSize> = {
  a4: "a4",
  "80mm": "thermal",
  "58mm": "thermal58",
};

const root = ref<HTMLElement | null>(null);

/** يجهّز الفاتورة بالمقاس: الشعار ورمز QR قبل الرسم */
const prepare = async (target: PrintSize) => {
  size.value = target;
  // شعار لوحة التحكم: يُجلب مرة في الجلسة (فشله لا يمنع الطباعة)
  if (props.logo === undefined) await company.fetchBranding();
  await renderQr();
  await nextTick();
};

/**
 * يصدّر الفاتورة صورة PNG أو PDF بمقاس الورق — من نفس قالب الطباعة (بلا
 * إنترنت). يرجع الملف ويحفظه أو يشاركه من يستدعيه.
 */
const exportAs = async (
  paper: PrintPaper,
  kind: "image" | "pdf",
): Promise<Blob> => {
  await prepare(SIZE_OF_PAPER[paper]);
  if (!root.value) throw new Error("لا فاتورة للتصدير");
  return withStage(root.value, (node) =>
    kind === "pdf" ? renderPdf(node, paper) : renderImage(node),
  );
};

/** يطبع الفاتورة بالمقاس المطلوب */
const print = async (target: PrintSize | PrintPaper = "a4") => {
  const sizeKey =
    target in SIZE_OF_PAPER
      ? SIZE_OF_PAPER[target as PrintPaper]
      : (target as PrintSize);
  await prepare(sizeKey);

  // مقاس الصفحة يختلف بين المقاسات، فنحقنه لحظة الطباعة ثم نزيله
  const style = document.createElement("style");
  style.textContent = PAGE_RULES[sizeKey];
  document.head.appendChild(style);
  await nextTick();
  // الشعار ورمز QR يُرسمان قبل فتح الطباعة، وإلا قد يخرجان فارغين
  await Promise.all(
    Array.from(
      document.querySelectorAll<HTMLImageElement>(".invoice-print img"),
    ).map((img) => img.decode?.().catch(() => {})),
  );

  window.print();
  style.remove();
};

defineExpose({ print, exportAs });
</script>

<style lang="scss">
// غير scoped عمداً: العنصر خارج شجرة الصفحة (Teleport) وألوانه ثابتة (حبر
// أسود على ورق أبيض) مهما كان وضع الواجهة.
.invoice-print {
  color: #000;
  background: #fff;
  font-family: "Cairo", sans-serif;
  font-size: 12pt;
  line-height: 1.5;

  // العناوين ترث لون الواجهة (فاتح في الوضع الداكن): نثبّت الأسود للطباعة
  h1,
  h2,
  strong {
    color: #000;
  }

  h1 {
    font-size: 16pt;
    font-weight: 800;
  }
  h2 {
    margin-top: 6pt;
    font-size: 12pt;
    font-weight: 700;
  }
  p {
    margin: 0;
  }

  &__header {
    padding-bottom: 8pt;
    text-align: center;
    border-bottom: 1px dashed #000;
  }

  &__logo {
    display: block;
    max-width: 45mm;
    max-height: 22mm;
    margin: 0 auto 4pt;
    object-fit: contain;
  }

  &__test {
    margin-top: 4pt;
    padding: 2pt;
    font-weight: 800;
    border: 1px dashed #000;
  }

  // عدد الأصناف وإجمالي الكميات
  &__count {
    display: flex;
    justify-content: space-between;
    gap: 8pt;
    padding-top: 6pt;
  }

  &__meta {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2pt 12pt;
    padding: 8pt 0;

    div {
      display: flex;
      justify-content: space-between;
      gap: 8pt;
    }
  }

  // الأرقام التسلسلية تحت اسم الصنف: سطر مستقل، يقرأ من اليسار
  &__serials {
    display: block;
    direction: ltr;
    text-align: left;
    font-family: monospace;
    word-break: break-all;
  }

  &__lines {
    width: 100%;
    border-collapse: collapse;

    th,
    td {
      padding: 4pt 3pt;
      // يمين صريح: خانات الأرقام dir="ltr" فلا يصح معها "start"
      text-align: right;
      border-bottom: 1px solid #999;
    }
    th {
      font-weight: 700;
      border-bottom: 1px solid #000;
    }
    small {
      font-size: 0.8em;
    }
  }

  &__totals {
    width: 55%;
    margin-inline-start: auto;
    padding-top: 8pt;

    div {
      display: flex;
      justify-content: space-between;
      gap: 8pt;
    }
    .is-grand {
      margin: 3pt 0;
      padding: 3pt 0;
      font-weight: 800;
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
    }
    .is-balance {
      margin-top: 3pt;
      padding-top: 3pt;
      font-weight: 800;
      border-top: 1px dashed #000;
    }
    // ما على العميل بعد الفاتورة والتنزيل: آخر سطر وأوضحه
    .is-due {
      margin-top: 3pt;
      padding-top: 3pt;
      font-size: 1.1em;
      font-weight: 800;
      border-top: 1px solid #000;
    }
    // ما يحصّله الطيار: أوضح سطر في الإيصال
    .is-collect {
      margin-top: 4pt;
      padding: 4pt;
      font-size: 1.15em;
      font-weight: 800;
      border: 2px solid #000;
    }
  }

  // بيانات التوصيل
  &__delivery {
    margin: 4pt 0 8pt;
    padding: 6pt;
    border: 1px dashed #000;

    h3 {
      margin: 0 0 4pt;
      font-size: 1.05em;
      color: #000;
    }
    div {
      display: flex;
      justify-content: space-between;
      gap: 8pt;
    }
    strong {
      text-align: left;
    }
  }

  &__footer {
    padding-top: 10pt;
    text-align: center;

    img {
      width: 38mm;
      height: 38mm;
    }
  }

  // ورق حراري 80مم: عمود واحد وخط أصغر. العرض المطبوع 72مم؛ هامش داخلي يمين
  // وشمال فلا يلامس الكلام حافة الورق (الطباعة غالباً بلا هوامش)
  &--thermal,
  &--thermal58 {
    box-sizing: border-box;
    width: 72mm;
    margin: 0 auto;
    padding: 2mm 3mm;
    font-size: 9pt;

    // الرمادي يخرج باهتاً على الورق الحراري: خطوط سوداء
    .invoice-print__lines td {
      border-bottom-color: #000;
    }
    .invoice-print__logo {
      max-width: 40mm;
      max-height: 18mm;
    }

    h1 {
      font-size: 12pt;
    }
    h2 {
      font-size: 10pt;
    }
    .invoice-print__meta {
      grid-template-columns: 1fr;
    }
    .invoice-print__totals {
      width: 100%;
    }
    .invoice-print__footer img {
      width: 32mm;
      height: 32mm;

      // رمز المرحلة الثانية: أكبر ليقرأه الجوال من ورق حراري
      &.is-dense {
        width: 46mm;
        height: 46mm;
      }
    }
  }

  // بكرة 58مم: نفس الإيصال بعرض أضيق وخط أصغر
  &--thermal58 {
    width: 52mm;
    padding: 1mm;
    font-size: 7.5pt;

    h1 {
      font-size: 10.5pt;
    }
    h2 {
      font-size: 9pt;
    }
    .invoice-print__logo {
      max-width: 34mm;
      max-height: 15mm;
    }
    .invoice-print__footer img {
      width: 26mm;
      height: 26mm;

      &.is-dense {
        width: 40mm;
        height: 40mm;
      }
    }
  }
}
</style>
