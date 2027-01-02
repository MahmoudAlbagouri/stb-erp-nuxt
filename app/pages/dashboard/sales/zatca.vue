<!--
  pages/dashboard/sales/zatca.vue — الربط مع هيئة الزكاة والضريبة والجمارك
  (المرحلة الثانية): الجاهزية، ربط الشركة، أجهزة الكاشير، والمستندات وحالتها.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>الربط مع هيئة الزكاة</h1>
        <p>المرحلة الثانية من الفوترة الإلكترونية: كل فاتورة تصل الهيئة وحدها</p>
      </div>
      <div v-if="overview?.server" class="page-header__actions">
        <button type="button" class="btn btn--ghost" @click="openConnect">
          <RefreshCw :size="16" /> تجديد الربط
        </button>
      </div>
    </div>

    <div v-if="!overview" class="empty-state">
      <template v-if="failed">
        <div class="empty-state__title">تعذر تحميل بيانات الربط</div>
        <button type="button" class="btn btn--primary" @click="load">
          إعادة المحاولة
        </button>
      </template>
      <div v-else class="spinner spinner--lg" />
    </div>

    <template v-else>
      <!-- ══ الحالة ══ -->
      <div class="card zatca-state">
        <component
          :is="state.icon"
          :size="28"
          :class="`zatca-state__icon zatca-state__icon--${state.tone}`"
        />
        <div class="zatca-state__text">
          <strong>{{ state.title }}</strong>
          <span>{{ state.text }}</span>
        </div>
        <button
          v-if="!overview.server"
          type="button"
          class="btn btn--primary"
          :disabled="!overview.ready || overview.open === false"
          @click="openConnect"
        >
          ربط المنشأة
        </button>
      </div>

      <!-- ══ بيانات ناقصة ══ -->
      <div v-if="overview.missing.length" class="card zatca-card">
        <h2 class="doc-section__title">استكمل هذه البيانات أولاً</h2>
        <ul class="zatca-list">
          <li v-for="item in overview.missing" :key="item">{{ item }}</li>
        </ul>
        <NuxtLink
          to="/dashboard/sales/settings"
          class="btn btn--sm btn--primary zatca-card__action"
        >
          إعدادات الفوترة
        </NuxtLink>
      </div>

      <div v-if="overview.incompleteTaxRates.length" class="card zatca-card">
        <h2 class="doc-section__title">ضرائب بلا سبب إعفاء</h2>
        <p class="doc-hint">
          فاتورة صنف معفى أو بنسبة صفر لا تُقبل بلا سبب:
          {{ overview.incompleteTaxRates.map((t) => t.name).join("، ") }}
        </p>
        <NuxtLink
          to="/dashboard/products/settings"
          class="btn btn--sm btn--primary zatca-card__action"
        >
          إعدادات الأصناف ← الضرائب
        </NuxtLink>
      </div>

      <div v-if="overview.incompleteCustomers.length" class="card zatca-card">
        <h2 class="doc-section__title">
          منشآت ينقصها عنوان أو رقم صحيح ({{
            formatNumber(overview.incompleteCustomers.length)
          }})
        </h2>
        <p class="doc-hint">
          فاتورة المنشأة تحمل عنوانها الوطني، وبدونه لا تعتمدها الهيئة.
        </p>
        <div class="zatca-chips">
          <button
            v-for="c in overview.incompleteCustomers.slice(0, CUSTOMERS_SHOWN)"
            :key="c.id"
            type="button"
            class="btn btn--sm btn--ghost"
            @click="openCustomer(c.id)"
          >
            {{ c.name }}
          </button>
        </div>
        <p
          v-if="overview.incompleteCustomers.length > CUSTOMERS_SHOWN"
          class="doc-hint"
        >
          وغيرهم — تظهر الأسماء التالية كلما استكملت ما قبلها.
        </p>
      </div>

      <!-- ══ الأجهزة ══ -->
      <div
        v-if="overview.server && overview.devices.length"
        class="card zatca-card"
      >
        <h2 class="doc-section__title">أجهزة الكاشير</h2>
        <p class="doc-hint">
          كل جهاز يُربط مرة من شاشته: إعدادات الشاشة ← هيئة الزكاة والضريبة،
          برمز تفعيل خاص به. بعدها يعمل بلا إنترنت كالمعتاد.
        </p>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>الجهاز</th>
                <th>الحالة</th>
                <th>الشهادة حتى</th>
                <th>آخر اتصال</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in overview.devices" :key="d.id">
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ d.name }}</span>
                    <code class="doc-code">{{ d.code }}</code>
                  </div>
                </td>
                <td>
                  <span
                    :class="[
                      'badge',
                      d.unitId ? 'doc-status--done' : 'doc-status--progress',
                    ]"
                  >
                    {{ d.unitId ? "مربوط" : "ينتظر الربط" }}
                  </span>
                </td>
                <td class="doc-num">
                  {{ d.expiresAt ? formatDate(d.expiresAt) : "—" }}
                </td>
                <td class="doc-num">
                  {{ d.lastSeenAt ? formatDateTime(d.lastSeenAt) : "—" }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- ══ المستندات ══ -->
      <template v-if="overview.server || list.total.value || filters.status">
        <div class="doc-tabs">
          <button
            v-for="tab in TABS"
            :key="tab.value"
            class="doc-tab"
            :class="{ 'is-active': filters.status === tab.value }"
            @click="setStatus(tab.value)"
          >
            {{ tab.label }}
            <template v-if="tab.value && overview.documents[tab.value]">
              ({{ formatNumber(overview.documents[tab.value]!) }})
            </template>
          </button>
        </div>

        <div class="card doc-filters">
          <div class="search-bar">
            <Search :size="16" class="search-bar__icon" />
            <input
              v-model="filters.search"
              class="form-input"
              placeholder="بحث برقم الفاتورة أو الإشعار..."
              @input="onSearch"
            />
          </div>
        </div>

        <div v-if="!list.ready.value" class="empty-state">
          <div class="spinner spinner--lg" />
        </div>
        <div v-else-if="!list.rows.value.length" class="card">
          <div class="empty-state">
            <FileCheck2 :size="44" class="empty-state__icon" />
            <div class="empty-state__title">لا توجد مستندات هنا</div>
            <div class="empty-state__text">
              كل فاتورة أو مرتجع يصدر بعد الربط يظهر هنا بحالته
            </div>
          </div>
        </div>
        <template v-else>
          <div class="card doc-table-card">
            <div class="table-responsive">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>المستند</th>
                    <th>العميل</th>
                    <th>التاريخ</th>
                    <th>الإجمالي</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="d in list.rows.value" :key="d.id">
                    <td>
                      <div class="doc-cell">
                        <code class="doc-code">{{ d.number }}</code>
                        <span class="doc-cell__sub">
                          {{ kindLabel(d) }} · {{ d.unitName }}
                        </span>
                      </div>
                    </td>
                    <td>{{ d.customerName ?? "عميل نقدي" }}</td>
                    <td class="doc-num">{{ formatDateTime(d.issuedAt) }}</td>
                    <td>
                      <span class="doc-money doc-money--strong">
                        {{ formatCurrency(d.total) }}
                      </span>
                    </td>
                    <td>
                      <div class="doc-cell">
                        <span>
                          <span
                            :class="[
                              'badge',
                              `doc-status--${ZATCA_STATUS[d.status].tone}`,
                            ]"
                          >
                            {{ ZATCA_STATUS[d.status].label }}
                          </span>
                        </span>
                        <span
                          v-for="(m, i) in d.messages.slice(0, 3)"
                          :key="i"
                          class="doc-cell__sub zatca-message"
                        >
                          {{ m.message }}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="doc-actions">
                        <button
                          v-if="
                            ['pending', 'blocked', 'rejected'].includes(
                              d.status,
                            )
                          "
                          v-can="'issue_sales'"
                          type="button"
                          class="btn btn--sm btn--primary"
                          :class="{ 'btn--loading': working === d.id }"
                          :disabled="!!working"
                          @click="retry(d)"
                        >
                          {{
                            d.status === "rejected"
                              ? "إعادة الإصدار"
                              : "إرسال الآن"
                          }}
                        </button>
                        <button
                          v-if="d.status !== 'blocked'"
                          type="button"
                          class="btn btn--sm btn--ghost"
                          title="ملف الفاتورة الإلكترونية"
                          @click="download(d)"
                        >
                          <Download :size="14" /> XML
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <DocPager
            :total="list.total.value"
            :page="list.page.value"
            :total-pages="list.totalPages.value"
            label="مستند"
            @change="list.load"
          />
        </template>
      </template>
    </template>

    <!-- ══ الربط ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showConnect && overview"
          class="modal-overlay"
          @click.self="closeConnect"
        >
          <div class="modal doc-modal doc-modal--sm">
            <div class="modal__header">
              <h3>
                <Landmark :size="20" class="doc-modal__icon" />
                {{ overview.server ? "تجديد الربط" : "ربط المنشأة" }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="closeConnect"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="submitConnect">
              <ol class="zatca-list">
                <li>
                  يفتح صاحب المنشأة
                  <a
                    href="https://fatoora.zatca.gov.sa"
                    target="_blank"
                    rel="noopener"
                    >بوابة فاتورة</a
                  >
                  ويدخل بحسابه في الهيئة.
                </li>
                <li>
                  يختار «تسجيل جهاز جديد» ويكتب عدد الأجهزة: واحد للمنشأة وواحد
                  لكل كاشير.
                </li>
                <li>
                  يضغط «توليد رمز التفعيل»، ويكتب الرمز الأول هنا خلال ساعة.
                </li>
              </ol>
              <p class="doc-hint">
                كلمة مرور بوابة الهيئة لا نطلبها أبداً — الرمز وحده يكفي.
              </p>

              <div v-if="overview.environments.length > 1" class="form-group">
                <label for="zatca-environment">نوع الربط</label>
                <select
                  id="zatca-environment"
                  v-model="connectForm.environment"
                  class="form-select"
                >
                  <option
                    v-for="e in overview.environments"
                    :key="e"
                    :value="e"
                  >
                    {{ ZATCA_ENVIRONMENT_LABELS[e] }}
                  </option>
                </select>
                <small
                  v-if="connectForm.environment !== 'production'"
                  class="doc-hint"
                >
                  للتجربة فقط: الفواتير لا تُحتسب لدى الهيئة. الرمز يُولَّد من
                  بوابة المحاكاة.
                </small>
              </div>

              <div class="form-group">
                <label for="zatca-connect-otp">رمز التفعيل (6 أرقام)</label>
                <input
                  id="zatca-connect-otp"
                  v-model.trim="connectForm.otp"
                  class="form-input"
                  dir="ltr"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="6"
                  placeholder="000000"
                />
              </div>
              <p v-if="connectError" class="form-error" role="alert">
                {{ connectError }}
              </p>
              <p v-if="overview.server" class="doc-hint">
                بعد تغيير نوع الربط أو الرقم الضريبي يحتاج كل جهاز كاشير رمزاً
                جديداً أيضاً.
              </p>

              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  :disabled="connecting"
                  @click="closeConnect"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': connecting }"
                  :disabled="connecting || !/^\d{6}$/.test(connectForm.otp)"
                >
                  ربط الآن
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ استكمال عميل ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="customer"
          class="modal-overlay"
          @click.self="customer = null"
        >
          <div class="modal doc-modal">
            <div class="modal__header">
              <h3>{{ customer.name }}</h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="customer = null"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="saveCustomer">
              <div class="form-group">
                <label>الرقم الضريبي</label>
                <input
                  v-model.trim="customerForm.taxNumber"
                  class="form-input"
                  dir="ltr"
                  inputmode="numeric"
                  pattern="3\d{13}3"
                  title="15 رقماً يبدأ وينتهي بـ 3"
                  maxlength="15"
                  placeholder="15 رقماً يبدأ وينتهي بـ 3"
                />
              </div>
              <NationalAddressFields v-model="customerForm.address" />
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="customer = null"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': savingCustomer }"
                  :disabled="savingCustomer"
                >
                  حفظ
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  AlertTriangle,
  CircleCheck,
  Download,
  FileCheck2,
  Info,
  Landmark,
  RefreshCw,
  Search,
  X,
} from "lucide-vue-next";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import { useSalesStore } from "@/stores/sales";
import { useZatcaStore } from "@/stores/zatca";
import type { Customer, ZatcaStatus } from "@/types/sales";
import type {
  ZatcaDocumentRow,
  ZatcaEnvironmentKey,
  ZatcaOverview,
} from "@/types/zatca";
import { saveBlob } from "@/utils/download";
import {
  addressForm,
  addressPayload,
  emptyAddress,
  ZATCA_ENVIRONMENT_LABELS,
  ZATCA_STATUS,
} from "@/utils/zatca";

definePageMeta({ middleware: "auth" });

const CUSTOMERS_SHOWN = 20;
const SEARCH_DELAY_MS = 350;
const TABS: { value: ZatcaStatus | ""; label: string }[] = [
  { value: "", label: "الكل" },
  { value: "rejected", label: "مرفوضة" },
  { value: "blocked", label: "ينقصها بيان" },
  { value: "pending", label: "بانتظار الهيئة" },
  { value: "warning", label: "مقبولة بملاحظة" },
  { value: "accepted", label: "مقبولة" },
];

const store = useZatcaStore();
const sales = useSalesStore();
const toast = useToast();

const overview = ref<ZatcaOverview | null>(null);
const failed = ref(false);

const filters = reactive({ status: "" as ZatcaStatus | "", search: "" });
const list = usePagedList<ZatcaDocumentRow>(
  (page) => store.fetchDocuments({ ...filters, page }),
  "تعذر تحميل المستندات",
);

const load = async () => {
  failed.value = false;
  try {
    overview.value = await store.fetchOverview();
  } catch (e) {
    failed.value = true;
    toast.error(getErrorMessage(e, "تعذر تحميل بيانات الربط"));
  }
};
const refresh = () => Promise.all([load(), list.load()]);
onMounted(() => Promise.all([load(), list.load(1)]));

const state = computed(() => {
  const o = overview.value!;
  if (!o.server && o.applicable && o.open === false) {
    return {
      tone: "info",
      icon: Info,
      title: "الربط متوقف مؤقتاً",
      text: "لا يُقبل ربط منشآت جديدة الآن — تواصل مع الدعم.",
    };
  }
  if (!o.server) {
    return o.applicable
      ? {
          tone: "info",
          icon: Info,
          title: "المنشأة غير مربوطة بعد",
          text: o.ready
            ? "البيانات مكتملة — اربطها برمز تفعيل من بوابة فاتورة."
            : "استكمل البيانات التالية ثم اربطها.",
        }
      : {
          tone: "info",
          icon: Info,
          title: "الربط للمنشآت السعودية المسجّلة في ضريبة القيمة المضافة",
          text: "لا ينطبق على إعدادات المنشأة الحالية.",
        };
  }
  if (o.taxNumberChanged) {
    return {
      tone: "warning",
      icon: AlertTriangle,
      title: "الرقم الضريبي تغيّر بعد الربط",
      text: "الشهادة الحالية للرقم السابق — جدّد الربط برمز تفعيل جديد.",
    };
  }
  const attention = (o.documents.rejected ?? 0) + (o.documents.blocked ?? 0);
  if (attention || o.overdue) {
    return {
      tone: "warning",
      icon: AlertTriangle,
      title: attention
        ? `${formatNumber(attention)} مستند يحتاج مراجعة`
        : `${formatNumber(o.overdue)} فاتورة تجاوزت مهلة الإبلاغ`,
      text: attention
        ? "السبب مكتوب أمام كل مستند: صحّح البيان ثم أعد إرساله."
        : "تُرسل تلقائياً فور عودة الاتصال بالهيئة.",
    };
  }
  return {
    tone: "success",
    icon: CircleCheck,
    title:
      o.server.environment === "production"
        ? "المنشأة مربوطة"
        : `مربوطة للتجربة — ${ZATCA_ENVIRONMENT_LABELS[o.server.environment]}`,
    text: `الشهادة سارية حتى ${o.server.expiresAt ? formatDate(o.server.expiresAt) : "—"}`,
  };
});

const kindLabel = (d: ZatcaDocumentRow) =>
  d.sourceType === "return"
    ? "إشعار دائن"
    : d.standard
      ? "فاتورة ضريبية"
      : "فاتورة مبسطة";

// ─── القائمة ──────────────────────────────────────────────────────────────────
const setStatus = (status: ZatcaStatus | "") => {
  filters.status = status;
  void list.load(1);
};
let searchTimer: ReturnType<typeof setTimeout> | undefined;
const onSearch = () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => void list.load(1), SEARCH_DELAY_MS);
};

const working = ref("");
const retry = async (d: ZatcaDocumentRow) => {
  working.value = d.id;
  try {
    const result = await store.retry(d.id);
    if (result.status === "accepted" || result.status === "warning") {
      toast.success(`قبلت الهيئة ${d.number}`);
    } else {
      toast.warning(
        result.messages[0]?.message ??
          `${d.number}: ${ZATCA_STATUS[result.status].label}`,
      );
    }
    await refresh();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر إرسال المستند"));
  } finally {
    working.value = "";
  }
};

const download = async (d: ZatcaDocumentRow) => {
  try {
    const { filename, xml } = await store.fetchXml(d.id);
    saveBlob(new Blob([xml], { type: "application/xml" }), filename);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تنزيل الملف"));
  }
};

// ─── الربط ────────────────────────────────────────────────────────────────────
const showConnect = ref(false);
const connecting = ref(false);
const connectError = ref("");
const connectForm = reactive({
  environment: "production" as ZatcaEnvironmentKey,
  otp: "",
});

const openConnect = () => {
  connectForm.environment = overview.value?.server?.environment ?? "production";
  connectForm.otp = "";
  connectError.value = "";
  showConnect.value = true;
};
const closeConnect = () => {
  if (!connecting.value) showConnect.value = false;
};
const submitConnect = async () => {
  connecting.value = true;
  connectError.value = "";
  try {
    overview.value = await store.connect(
      connectForm.environment,
      connectForm.otp,
    );
    showConnect.value = false;
    toast.success("تم ربط المنشأة مع هيئة الزكاة والضريبة");
  } catch (e) {
    connectError.value = getErrorMessage(e, "تعذر الربط — حاول مرة أخرى");
  } finally {
    connecting.value = false;
  }
};

// ─── استكمال بيانات عميل ──────────────────────────────────────────────────────
const customer = ref<Pick<Customer, "id" | "name"> | null>(null);
const savingCustomer = ref(false);
const customerForm = reactive({ taxNumber: "", address: emptyAddress() });

const openCustomer = async (id: string) => {
  try {
    const row = await sales.getCustomer(id);
    customerForm.taxNumber = row.taxNumber ?? "";
    customerForm.address = addressForm(row.nationalAddress);
    customer.value = row;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل العميل"));
  }
};
const saveCustomer = async () => {
  if (!customer.value) return;
  savingCustomer.value = true;
  try {
    await sales.updateCustomer(customer.value.id, {
      taxNumber: customerForm.taxNumber || null,
      nationalAddress: addressPayload(customerForm.address),
    });
    toast.success("تم حفظ بيانات العميل");
    customer.value = null;
    await load();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ العميل"));
  } finally {
    savingCustomer.value = false;
  }
};
</script>

<style lang="scss" scoped>
.zatca-state {
  display: flex;
  align-items: center;
  gap: $space-4;
  padding: $space-5;
  margin-bottom: $space-4;

  &__text {
    display: grid;
    gap: 2px;
    flex: 1;
    min-width: 0;

    span {
      color: $stb-text-secondary;
    }
  }

  &__icon {
    flex-shrink: 0;

    &--success {
      color: $stb-success;
    }
    &--warning {
      color: $stb-warning;
    }
    &--info {
      color: $stb-text-muted;
    }
  }

  @media (max-width: 640px) {
    flex-wrap: wrap;

    .btn {
      width: 100%;
    }
  }
}

.zatca-card {
  display: grid;
  gap: $space-3;
  padding: $space-5;
  margin-bottom: $space-4;

  &__action {
    justify-self: start;
  }
}

.zatca-list {
  margin: 0;
  padding-inline-start: $space-5;
  display: grid;
  gap: 6px;
  color: $stb-text-secondary;
}

.zatca-chips {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
}

.zatca-message {
  max-width: 320px;
  white-space: normal;
}
</style>
