<!--
  PrintDocument — يرسم أي مستند (types/print.ts) بمقاس ورقه: A4 بترويسة عريضة
  وجداول كاملة، أو بكرة حرارية 80مم / 58مم بترويسة في المنتصف كإيصال الكاشير،
  والجدول العريض فيها بطاقات (سطر لكل صنف وتحته قيمه). لا يُستخدم مباشرة:
  يرسمه PrintHost عند الطباعة أو التصدير (usePrinter).

  كل ابن مباشر للجذر «كتلة» تقسمها utils/doc-export على صفحات PDF، والجداول
  (‎[data-split]‎) تنقسم بأسطرها — فلا تغلّف الكتل بعنصر إضافي.
-->
<template>
  <div class="pdoc" :class="`pdoc--${paper}`" dir="rtl">
    <header class="pdoc__header">
      <div class="pdoc__identity">
        <img v-if="logo" :src="logo" alt="" class="pdoc__logo" />
        <div>
          <h1>{{ sellerName }}</h1>
          <p v-if="branchLine">{{ branchLine }}</p>
          <p v-if="address">{{ address }}</p>
          <p v-if="phone" dir="ltr">{{ phone }}</p>
          <p v-if="taxNumber">
            الرقم الضريبي: <span dir="ltr">{{ taxNumber }}</span>
          </p>
          <p v-if="commercialRegister">
            السجل التجاري: <span dir="ltr">{{ commercialRegister }}</span>
          </p>
        </div>
      </div>
      <div class="pdoc__title">
        <h2>{{ doc.title }}</h2>
        <p v-if="doc.number" class="pdoc__number" dir="ltr">
          {{ doc.number }}
        </p>
        <p v-if="doc.subtitle" class="pdoc__subtitle">{{ doc.subtitle }}</p>
      </div>
    </header>

    <p v-if="doc.stamp" class="pdoc__stamp">{{ doc.stamp }}</p>

    <section v-if="doc.meta?.length" class="pdoc__meta">
      <div v-for="(field, index) in doc.meta" :key="`m-${index}`">
        <span>{{ field.label }}</span>
        <strong :dir="isLtr(field.type) ? 'ltr' : undefined">
          {{ show(field.value, field.type) }}
        </strong>
      </div>
    </section>

    <template v-for="(section, index) in doc.sections" :key="`s-${index}`">
      <!-- جدول -->
      <section
        v-if="section.kind === 'table'"
        class="pdoc__block"
        data-split
      >
        <h3 v-if="section.title">{{ section.title }}</h3>
        <table v-if="!stacked(section)" class="pdoc__table">
          <thead>
            <tr>
              <th
                v-for="col in visibleColumns(section)"
                :key="col.key"
                :class="{ 'is-num': isNum(col.type) }"
                :style="paper === 'a4' && col.width ? { width: col.width } : undefined"
              >
                {{ col.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, r) in section.rows" :key="`r-${r}`">
              <td
                v-for="col in visibleColumns(section)"
                :key="col.key"
                :class="{ 'is-num': isNum(col.type), 'is-code': col.type === 'code' }"
                :dir="isLtr(col.type) ? 'ltr' : undefined"
              >
                {{ show(row[col.key], col.type) }}
              </td>
            </tr>
            <tr v-if="!section.rows.length">
              <td
                :colspan="visibleColumns(section).length"
                class="pdoc__empty"
              >
                {{ section.empty || "لا توجد بيانات" }}
              </td>
            </tr>
          </tbody>
          <tfoot v-if="section.totals">
            <tr>
              <td
                v-for="(col, c) in visibleColumns(section)"
                :key="col.key"
                :class="{ 'is-num': isNum(col.type) }"
                :dir="isLtr(col.type) ? 'ltr' : undefined"
              >
                {{
                  section.totals[col.key] != null
                    ? show(section.totals[col.key], col.type)
                    : c === 0
                      ? "الإجمالي"
                      : ""
                }}
              </td>
            </tr>
          </tfoot>
        </table>

        <!-- حراري ضيق: كل سطر بطاقة (العنوان ثم «اسم: قيمة») -->
        <table v-else class="pdoc__table pdoc__table--cards">
          <tbody>
            <tr v-for="(row, r) in section.rows" :key="`c-${r}`">
              <td>
                <div class="pdoc__card-title">
                  {{ cardTitle(section, row) }}
                </div>
                <div class="pdoc__card-cells">
                  <template v-for="col in cardColumns(section)" :key="col.key">
                    <span v-if="inCard(row[col.key], col.type)">
                      <em>{{ col.label }}</em>
                      <b :dir="isLtr(col.type) ? 'ltr' : undefined">
                        {{ show(row[col.key], col.type) }}
                      </b>
                    </span>
                  </template>
                </div>
              </td>
            </tr>
            <tr v-if="!section.rows.length">
              <td class="pdoc__empty">{{ section.empty || "لا توجد بيانات" }}</td>
            </tr>
          </tbody>
          <tfoot v-if="section.totals">
            <tr>
              <td>
                <div class="pdoc__card-title">الإجمالي</div>
                <div class="pdoc__card-cells">
                  <template v-for="col in visibleColumns(section)" :key="col.key">
                    <span v-if="inCard(section.totals[col.key], col.type)">
                      <em>{{ col.label }}</em>
                      <b :dir="isLtr(col.type) ? 'ltr' : undefined">
                        {{ show(section.totals[col.key], col.type) }}
                      </b>
                    </span>
                  </template>
                </div>
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      <!-- حقول -->
      <section v-else-if="section.kind === 'fields'" class="pdoc__block">
        <h3 v-if="section.title">{{ section.title }}</h3>
        <div class="pdoc__fields">
          <div
            v-for="(field, f) in section.items"
            :key="`f-${f}`"
            :class="{ 'is-strong': field.strong }"
          >
            <span>{{ field.label }}</span>
            <strong :dir="isLtr(field.type) ? 'ltr' : undefined">
              {{ show(field.value, field.type) }}
            </strong>
          </div>
        </div>
      </section>

      <!-- الإجماليات -->
      <section v-else-if="section.kind === 'summary'" class="pdoc__summary">
        <div
          v-for="(field, f) in section.items"
          :key="`t-${f}`"
          :class="{ 'is-strong': field.strong }"
        >
          <span>{{ field.label }}</span>
          <span :dir="isLtr(field.type ?? 'money') ? 'ltr' : undefined">
            {{ show(field.value, field.type ?? "money") }}
          </span>
        </div>
      </section>

      <p
        v-else-if="section.kind === 'text'"
        class="pdoc__text"
        :class="{ 'is-warning': section.tone === 'warning' }"
      >
        {{ section.text }}
      </p>

      <div v-else-if="section.kind === 'signatures'" class="pdoc__signatures">
        <span v-for="label in section.labels" :key="label">{{ label }}</span>
      </div>
    </template>

    <footer class="pdoc__footer">
      <img v-if="qrImage" :src="qrImage" alt="رمز QR" class="pdoc__qr" :class="{ 'is-dense': isDenseQr(doc.qr) }" />
      <p v-if="doc.footer">{{ doc.footer }}</p>
      <p class="pdoc__printed">
        طُبع في <span dir="ltr">{{ printedAt }}</span>
      </p>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { isDenseQr, qrDataUrl } from "@/utils/qr";
import { useCompanyStore } from "@/stores/company";
import type {
  PrintColumn,
  PrintDoc,
  PrintPaper,
  PrintTableSection,
  PrintValue,
  PrintValueType,
} from "@/types/print";
import {
  formatPrintValue,
  isEmptyPrintValue,
  isNumericPrintType,
} from "@/utils/print-format";

const props = defineProps<{ doc: PrintDoc; paper: PrintPaper }>();

const company = useCompanyStore();
const branding = computed(() => company.branding);
const seller = computed(() => branding.value?.seller ?? null);

const logo = computed(() => branding.value?.logo ?? null);
const sellerName = computed(
  () => seller.value?.name || branding.value?.companyName || "",
);
// عنوان الفرع وهاتفه بدل عنوان الشركة؛ ما لم يُدخل للفرع يبقى للشركة
const branchLine = computed(() =>
  props.doc.branch && !props.doc.branch.isMain ? props.doc.branch.name : "",
);
const address = computed(
  () => props.doc.branch?.address || seller.value?.address || "",
);
const phone = computed(
  () => props.doc.branch?.phone || seller.value?.phone || "",
);
const taxNumber = computed(() =>
  seller.value?.vatRegistered !== false ? seller.value?.taxNumber : null,
);
const commercialRegister = computed(
  () => seller.value?.commercialRegister ?? null,
);
const printedAt = formatDateTime(new Date());

// ─── القيم ───────────────────────────────────────────────────────────────────

const isNum = isNumericPrintType;
const isLtr = (type?: PrintValueType) =>
  !!type && type !== "text";

const isEmpty = isEmptyPrintValue;
const show = formatPrintValue;

// ─── الجداول على الورق الحراري ───────────────────────────────────────────────

/** أكثر عدد أعمدة يسعه سطر واحد على كل بكرة؛ الأكثر يتحول بطاقات */
const MAX_THERMAL_COLUMNS: Record<PrintPaper, number> = {
  a4: Infinity,
  "80mm": 4,
  "58mm": 3,
};

const visibleColumns = (section: PrintTableSection): PrintColumn[] =>
  props.paper === "a4"
    ? section.columns
    : section.columns.filter((col) => col.thermal !== "hidden");

const stacked = (section: PrintTableSection) =>
  visibleColumns(section).length > MAX_THERMAL_COLUMNS[props.paper];

const primaryColumns = (section: PrintTableSection): PrintColumn[] => {
  const columns = visibleColumns(section);
  const primary = columns.filter((col) => col.thermal === "primary");
  return primary.length ? primary : columns.slice(0, 1);
};

const cardTitle = (
  section: PrintTableSection,
  row: Record<string, PrintValue>,
) =>
  primaryColumns(section)
    .filter((col) => !isEmpty(row[col.key]))
    .map((col) => show(row[col.key], col.type))
    .join(" — ");

/** البطاقة الحرارية لا تطبع الفارغ ولا الأصفار (A4 يطبع كل شيء) */
const inCard = (value: PrintValue, type?: PrintValueType) =>
  !isEmpty(value) && !(isNum(type) && Number(value) === 0);

const cardColumns = (section: PrintTableSection) => {
  const primary = new Set(primaryColumns(section).map((col) => col.key));
  return visibleColumns(section).filter((col) => !primary.has(col.key));
};

// ─── رمز QR ──────────────────────────────────────────────────────────────────

const qrImage = ref("");
watch(
  () => props.doc.qr,
  async (code) => {
    qrImage.value = code
      ? await qrDataUrl(code)
      : "";
  },
  { immediate: true },
);
</script>

<style lang="scss">
// غير scoped عمداً: صفحات PDF نسخ من الجذر خارج شجرة المكوّن (doc-export)،
// وألوانه ثابتة (حبر أسود على ورق أبيض) مهما كان وضع الواجهة.
.pdoc {
  box-sizing: border-box;
  color: #000;
  background: #fff;
  font-family: "IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif;
  font-size: 10.5pt;
  line-height: 1.5;

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  h1,
  h2,
  h3,
  strong,
  b {
    color: #000;
  }
  h1,
  h2,
  h3,
  p {
    margin: 0;
  }

  .pdoc__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12pt;
    padding-bottom: 8pt;
    margin-bottom: 8pt;
    border-bottom: 2px solid #000;
  }

  .pdoc__identity {
    display: flex;
    align-items: center;
    gap: 10pt;

    h1 {
      font-size: 15pt;
      font-weight: 700;
    }
    p {
      font-size: 9pt;
    }
  }

  .pdoc__logo {
    display: block;
    max-width: 30mm;
    max-height: 20mm;
    object-fit: contain;
  }

  .pdoc__title {
    text-align: left;

    h2 {
      font-size: 16pt;
      font-weight: 700;
    }
  }

  .pdoc__number {
    font-family: "IBM Plex Mono", Consolas, monospace;
    font-size: 11pt;
    font-weight: 600;
  }

  .pdoc__subtitle {
    font-size: 9.5pt;
  }

  .pdoc__stamp {
    padding: 4pt 8pt;
    margin-bottom: 8pt;
    font-weight: 700;
    text-align: center;
    border: 2px solid #000;
  }

  .pdoc__meta,
  .pdoc__fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 3pt 16pt;
    margin-bottom: 8pt;

    > div {
      display: flex;
      justify-content: space-between;
      gap: 8pt;
      padding: 2pt 0;
      border-bottom: 1px dotted #999;
    }
    span {
      color: #333;
    }
    .is-strong {
      font-size: 11.5pt;
    }
  }

  .pdoc__block {
    margin-bottom: 8pt;

    h3 {
      margin-bottom: 4pt;
      font-size: 11pt;
      font-weight: 700;
    }
  }

  .pdoc__table {
    width: 100%;
    border-collapse: collapse;

    th,
    td {
      padding: 3pt 5pt;
      text-align: right;
      vertical-align: top;
      border: 1px solid #777;
    }
    thead th {
      font-weight: 700;
      background: #eee;
    }
    tfoot td {
      font-weight: 700;
      background: #f3f3f3;
    }
    .is-num {
      text-align: left;
      white-space: nowrap;
    }
    .is-code {
      font-family: "IBM Plex Mono", Consolas, monospace;
      white-space: nowrap;
    }
    tr {
      break-inside: avoid;
    }
  }

  .pdoc__empty {
    color: #555;
    text-align: center !important;
  }

  .pdoc__summary {
    width: 55%;
    margin: 0 auto 8pt 0;

    > div {
      display: flex;
      justify-content: space-between;
      gap: 8pt;
      padding: 2pt 0;
      border-bottom: 1px dotted #999;
    }
    .is-strong {
      padding: 4pt 0;
      font-size: 12.5pt;
      font-weight: 700;
      border-top: 2px solid #000;
      border-bottom: 2px solid #000;
    }
  }

  .pdoc__text {
    margin-bottom: 8pt;
    white-space: pre-line;

    &.is-warning {
      padding: 4pt 8pt;
      font-weight: 700;
      border: 1.5px solid #000;
    }
  }

  .pdoc__signatures {
    display: flex;
    justify-content: space-between;
    gap: 24pt;
    margin: 28pt 0 8pt;

    span {
      flex: 1;
      padding-top: 4pt;
      text-align: center;
      border-top: 1px solid #000;
    }
  }

  .pdoc__footer {
    padding-top: 6pt;
    margin-top: 6pt;
    text-align: center;
    border-top: 1px dashed #000;

    p {
      white-space: pre-line;
    }
  }

  .pdoc__qr {
    display: block;
    width: 32mm;
    height: 32mm;
    margin: 0 auto 4pt;
  }

  .pdoc__printed {
    font-size: 8pt;
    color: #444;
  }

  // ─── البكرة الحرارية: ترويسة في المنتصف، خط أصغر، بلا حدود ثقيلة ──────────
  &--80mm,
  &--58mm {
    font-size: 9pt;
    line-height: 1.45;

    .pdoc__header {
      flex-direction: column;
      align-items: center;
      gap: 3pt;
      text-align: center;
      border-bottom: 1px dashed #000;
    }
    .pdoc__identity {
      flex-direction: column;
      gap: 3pt;

      h1 {
        font-size: 12pt;
      }
      p {
        font-size: 8.5pt;
      }
    }
    .pdoc__logo {
      max-width: 40mm;
      max-height: 18mm;
    }
    .pdoc__title {
      text-align: center;

      h2 {
        font-size: 11.5pt;
      }
    }
    .pdoc__meta,
    .pdoc__fields {
      grid-template-columns: 1fr;
      gap: 0;
    }
    .pdoc__table {
      th,
      td {
        padding: 2pt 1pt;
        border: 0;
        border-bottom: 1px dashed #999;
      }
      thead th {
        background: none;
        border-bottom: 1px solid #000;
      }
      tfoot td {
        background: none;
        border-top: 1px solid #000;
      }
    }
    .pdoc__table--cards td {
      padding: 3pt 0;
    }
    .pdoc__card-title {
      font-weight: 700;
    }
    .pdoc__card-cells {
      display: flex;
      flex-wrap: wrap;
      gap: 0 8pt;
      font-size: 8.5pt;

      // القيمة dir=ltr فهامشها المنطقي يقع في الجهة الخطأ: فجوة flex لا تتأثر بالاتجاه
      span {
        display: inline-flex;
        align-items: baseline;
        gap: 3pt;
      }
      em {
        font-style: normal;
        color: #333;

        &::after {
          content: ":";
        }
      }
    }
    .pdoc__summary {
      width: 100%;
    }
    .pdoc__signatures {
      gap: 12pt;
      margin-top: 22pt;
    }
    .pdoc__qr {
      width: 30mm;
      height: 30mm;

      &.is-dense {
        width: 46mm;
        height: 46mm;
      }
    }
  }

  &--58mm {
    font-size: 8pt;

    .pdoc__identity h1 {
      font-size: 11pt;
    }
    .pdoc__title h2 {
      font-size: 10.5pt;
    }
    .pdoc__card-cells {
      font-size: 7.5pt;
    }
    .pdoc__qr {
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
