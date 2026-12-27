<!--
  pages/dashboard/delivery/statements.vue — كشوف شركات الشحن.

  ملف Excel/CSV كما ترسله شركة الشحن (كل شركة بأعمدتها): يُرفع، تُختار أعمدته
  (المرجع، الحالة، المحصّل، الرسوم)، ويُطابَق على أوردراتها برقم البوليصة أو
  الأوردر أو الفاتورة. المطابقة لا تغيّر شيئاً؛ التطبيق يسجّل التسليم أو عدمه
  لأوردرات في الطريق ويعتمد رسوم الكشف، ثم تُفتح التسوية بأوردراته جاهزة.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>كشوف شركات الشحن</h1>
        <p>
          ارفع كشف الشركة كما وصلك: يُطابَق على أوردراتها، ويظهر الفرق قبل أي
          تغيير
        </p>
      </div>
      <div class="page-header__actions">
        <button
          v-can="'settle_delivery'"
          class="btn btn--primary"
          @click="openWizard"
        >
          <FileSpreadsheet :size="18" />
          <span>استيراد كشف</span>
        </button>
      </div>
    </div>

    <div class="card doc-filters">
      <select
        v-model="filterAgentId"
        class="form-select"
        @change="list.load(1)"
      >
        <option value="">كل الجهات</option>
        <option v-for="a in store.agents" :key="a.id" :value="a.id">
          {{ a.name }}
        </option>
      </select>
    </div>

    <div v-if="!list.ready.value" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!list.rows.value.length" class="card">
      <div class="empty-state">
        <FileSpreadsheet :size="44" class="empty-state__icon" />
        <div class="empty-state__title">لم يُستورد كشف بعد</div>
        <div class="empty-state__text">
          استورد كشف شركة الشحن لتطابق ما حصّلته على أوردراتك
        </div>
      </div>
    </div>
    <template v-else>
      <div class="card doc-table-card">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>الجهة</th>
                <th>الأسطر</th>
                <th>طُبّق</th>
                <th>المحصّل في الكشف</th>
                <th>المتوقع</th>
                <th>رسوم الكشف</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in list.rows.value" :key="s.id">
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{
                      formatDateTime(s.createdAt)
                    }}</span>
                    <span v-if="s.fileName" class="doc-cell__sub">{{
                      s.fileName
                    }}</span>
                  </div>
                </td>
                <td>{{ s.agent?.name }}</td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-num">{{ formatNumber(s.rowsCount) }}</span>
                    <span v-if="s.unmatchedCount" class="doc-cell__sub text-danger">
                      {{ formatNumber(s.unmatchedCount) }} بلا أوردر
                    </span>
                  </div>
                </td>
                <td>
                  <span class="doc-num">{{ formatNumber(s.appliedCount) }}</span>
                </td>
                <td>
                  <span class="doc-money">{{
                    formatCurrency(s.collectedTotal)
                  }}</span>
                </td>
                <td>
                  <span
                    class="doc-money"
                    :class="{
                      'text-danger': s.collectedTotal < s.expectedCollected,
                    }"
                    >{{ formatCurrency(s.expectedCollected) }}</span
                  >
                </td>
                <td>
                  <span class="doc-money">{{ formatCurrency(s.feesTotal) }}</span>
                </td>
                <td>
                  <button
                    class="btn btn--icon btn--ghost"
                    aria-label="عرض"
                    @click="openDetails(s.id)"
                  >
                    <Eye :size="18" />
                  </button>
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
        label="كشف"
        @change="list.load"
      />
    </template>

    <!-- ══ الاستيراد ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="wizard" class="modal-overlay" @click.self="closeWizard">
          <div class="modal doc-modal invoice-modal stm-modal">
            <div class="modal__header">
              <h3>
                <FileSpreadsheet :size="20" class="doc-modal__icon" />
                استيراد كشف شركة شحن
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="closeWizard"
              >
                <X :size="20" />
              </button>
            </div>

            <ol class="stm-steps">
              <li
                v-for="(label, i) in STEP_LABELS"
                :key="label"
                :class="{ 'is-active': step === i, 'is-done': step > i }"
              >
                {{ label }}
              </li>
            </ol>

            <!-- 1. الجهة والملف -->
            <div v-if="step === 0" class="doc-form">
              <div class="form-group">
                <label>شركة الشحن *</label>
                <select v-model="agentId" class="form-select">
                  <option value="" disabled>اختر...</option>
                  <option v-for="a in carriers" :key="a.id" :value="a.id">
                    {{ a.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>ملف الكشف (xlsx أو csv) *</label>
                <input
                  type="file"
                  class="form-input"
                  accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  @change="onFile"
                />
              </div>
              <div class="doc-note">
                <Info :size="16" />
                <span
                  >الملف كما ترسله الشركة: يكفي أن يكون فيه رقم البوليصة (أو رقم
                  الأوردر). الحالة والمبلغ المحصّل والرسوم اختيارية.</span
                >
              </div>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--primary"
                  :disabled="!agentId || !file || busy"
                  @click="parse"
                >
                  {{ busy ? "جارٍ القراءة…" : "التالي" }}
                </button>
              </div>
            </div>

            <!-- 2. الأعمدة -->
            <div v-else-if="step === 1 && preview" class="doc-form">
              <div class="stm-columns">
                <div v-for="c in COLUMN_FIELDS" :key="c.key" class="form-group">
                  <label>{{ c.label }}{{ c.required ? " *" : "" }}</label>
                  <select v-model="columns[c.key]" class="form-select">
                    <option :value="null">— لا يوجد —</option>
                    <option
                      v-for="(h, i) in preview.headers"
                      :key="i"
                      :value="i"
                    >
                      {{ h }}
                    </option>
                  </select>
                </div>
              </div>
              <div class="table-responsive">
                <table class="data-table stm-sample">
                  <thead>
                    <tr>
                      <th v-for="(h, i) in preview.headers" :key="i">
                        {{ h }}
                        <small v-if="fieldOf(i)" class="badge">{{
                          fieldOf(i)
                        }}</small>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(r, ri) in preview.rows.slice(0, 5)" :key="ri">
                      <td v-for="(cell, ci) in r" :key="ci">{{ cell ?? "" }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p class="text-muted">
                {{ formatNumber(preview.rows.length) }} سطر في الملف
              </p>
              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="step = 0">
                  رجوع
                </button>
                <button
                  type="button"
                  class="btn btn--primary"
                  :disabled="columns.reference === null || busy"
                  @click="reconcile"
                >
                  {{ busy ? "جارٍ المطابقة…" : "طابق على الأوردرات" }}
                </button>
              </div>
            </div>

            <!-- 3. المطابقة -->
            <div v-else-if="step === 2 && plan" class="doc-form">
              <div class="stm-summary">
                <div>
                  <span>طابق أوردراً</span>
                  <strong>{{ formatNumber(plan.summary.matched) }}</strong>
                </div>
                <div :class="{ 'is-warn': plan.summary.unmatched }">
                  <span>بلا أوردر</span>
                  <strong>{{ formatNumber(plan.summary.unmatched) }}</strong>
                </div>
                <div>
                  <span>سيُسجَّل تسليمه</span>
                  <strong>{{ formatNumber(plan.summary.toDeliver) }}</strong>
                </div>
                <div>
                  <span>سيُسجَّل مرتجعاً</span>
                  <strong>{{ formatNumber(plan.summary.toFail) }}</strong>
                </div>
                <div>
                  <span>المحصّل في الكشف</span>
                  <strong>{{ formatCurrency(plan.summary.collectedTotal) }}</strong>
                </div>
                <div
                  :class="{
                    'is-warn':
                      plan.summary.collectedTotal !==
                      plan.summary.expectedCollected,
                  }"
                >
                  <span>المتوقع حسب النظام</span>
                  <strong>{{
                    formatCurrency(plan.summary.expectedCollected)
                  }}</strong>
                </div>
                <div>
                  <span>رسوم الكشف</span>
                  <strong>{{ formatCurrency(plan.summary.feesTotal) }}</strong>
                </div>
                <div :class="{ 'is-warn': plan.summary.issues }">
                  <span>أسطر تحتاج نظرة</span>
                  <strong>{{ formatNumber(plan.summary.issues) }}</strong>
                </div>
              </div>

              <div class="stm-filter">
                <label
                  ><input v-model="onlyIssues" type="checkbox" /> الأسطر التي
                  بها فرق أو بلا أوردر فقط</label
                >
              </div>

              <div class="table-responsive stm-rows">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>المرجع</th>
                      <th>الأوردر</th>
                      <th>الحالة في الكشف</th>
                      <th>المحصّل</th>
                      <th>الرسوم</th>
                      <th>ما سيحدث</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="r in shownRows"
                      :key="r.row"
                      :class="{ 'stm-row--issue': r.issue }"
                    >
                      <td>{{ r.row }}</td>
                      <td><code>{{ r.reference }}</code></td>
                      <td>
                        <div class="doc-cell">
                          <span class="doc-cell__main">{{
                            r.orderNumber ?? "—"
                          }}</span>
                          <span v-if="r.orderStatus" class="doc-cell__sub">{{
                            ORDER_STATUS[r.orderStatus]
                          }}</span>
                        </div>
                      </td>
                      <td>{{ r.statementStatus ? STATEMENT_STATUS[r.statementStatus] : "—" }}</td>
                      <td>
                        <span v-if="r.collected !== null" class="doc-money">{{
                          formatCurrency(r.collected)
                        }}</span>
                      </td>
                      <td>
                        <span v-if="r.fee !== null" class="doc-money">{{
                          formatCurrency(r.fee)
                        }}</span>
                      </td>
                      <td>
                        <div class="doc-cell">
                          <span>
                            <span
                              v-for="a in r.actions"
                              :key="a"
                              class="badge stm-action"
                              >{{ ACTION_LABEL[a] ?? a }}</span
                            >
                          </span>
                          <span v-if="r.issue" class="doc-cell__sub text-danger">{{
                            r.issue
                          }}</span>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div class="stm-apply">
                <label
                  ><input v-model="applyStatuses" type="checkbox" /> سجّل التسليم
                  والمرتجع حسب الكشف</label
                >
                <label
                  ><input v-model="applyFees" type="checkbox" /> اعتمد رسوم
                  الكشف تكلفةً على كل أوردر</label
                >
              </div>
              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="step = 1">
                  رجوع
                </button>
                <button
                  type="button"
                  class="btn btn--primary"
                  :disabled="busy || (!applyStatuses && !applyFees) || !plan.summary.matched"
                  @click="apply"
                >
                  {{ busy ? "جارٍ التطبيق…" : "طبّق الكشف" }}
                </button>
              </div>
            </div>

            <!-- 4. النتيجة -->
            <div v-else-if="step === 3 && result" class="doc-form">
              <div class="doc-note stm-done">
                <CheckCircle2 :size="16" />
                <span
                  >طُبّق الكشف على
                  {{ formatNumber(result.import.appliedCount) }} أوردر وحُفظ
                  بنتائجه.</span
                >
              </div>
              <div v-if="result.pendingReturnOrderIds.length" class="doc-note">
                <Info :size="16" />
                <span>
                  {{ formatNumber(result.pendingReturnOrderIds.length) }} أوردر
                  مرتجع: استلم بضاعته في المخزن من لوحة التوصيل (تبويب "مرتجع لم
                  يُستلم") ليدخل التسوية.
                </span>
              </div>
              <div class="modal__footer">
                <NuxtLink
                  v-if="result.pendingReturnOrderIds.length"
                  to="/dashboard/delivery?tab=pending_return"
                  class="btn btn--ghost"
                >
                  المرتجعات
                </NuxtLink>
                <button
                  v-can="'settle_delivery'"
                  type="button"
                  class="btn btn--primary"
                  :disabled="!result.settleableOrderIds.length"
                  @click="goSettle"
                >
                  <HandCoins :size="16" />
                  تسوية {{ formatNumber(result.settleableOrderIds.length) }}
                  أوردر الآن
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ══ تفاصيل كشف ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="details" class="modal-overlay" @click.self="details = null">
          <div class="modal doc-modal invoice-modal stm-modal">
            <div class="modal__header">
              <h3>
                كشف {{ details.agent?.name }} —
                {{ formatDateTime(details.createdAt) }}
              </h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="details = null"
              >
                <X :size="20" />
              </button>
            </div>
            <div class="table-responsive stm-rows">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>المرجع</th>
                    <th>الأوردر</th>
                    <th>الحالة في الكشف</th>
                    <th>المحصّل</th>
                    <th>الرسوم</th>
                    <th>ما طُبّق</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="r in details.rows ?? []" :key="r.row">
                    <td>{{ r.row }}</td>
                    <td><code>{{ r.reference }}</code></td>
                    <td>{{ r.orderNumber ?? "—" }}</td>
                    <td>{{ r.statementStatus ? STATEMENT_STATUS[r.statementStatus] : "—" }}</td>
                    <td>
                      <span v-if="r.collected !== null">{{
                        formatCurrency(r.collected)
                      }}</span>
                    </td>
                    <td>
                      <span v-if="r.fee !== null">{{ formatCurrency(r.fee) }}</span>
                    </td>
                    <td>
                      <div class="doc-cell">
                        <span>
                          <span
                            v-for="a in r.actions"
                            :key="a"
                            class="badge stm-action"
                            >{{ ACTION_LABEL[a] ?? a }}</span
                          >
                        </span>
                        <span v-if="r.issue" class="doc-cell__sub text-danger">{{
                          r.issue
                        }}</span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  HandCoins,
  Info,
  X,
} from "lucide-vue-next";
import { usePagedList } from "@/composables/usePagedList";
import { useToast } from "@/composables/useToast";
import { useDeliveryStore } from "@/stores/delivery";
import type {
  DeliveryOrderStatus,
  StatementApplyResult,
  StatementColumns,
  StatementImport,
  StatementPreview,
  StatementReconciliation,
  StatementRowInput,
} from "@/types/delivery";

definePageMeta({ middleware: "auth" });

const STEP_LABELS = ["الملف", "الأعمدة", "المطابقة", "النتيجة"];
const COLUMN_FIELDS: {
  key: keyof StatementColumns;
  label: string;
  required?: boolean;
}[] = [
  { key: "reference", label: "رقم البوليصة / الأوردر", required: true },
  { key: "status", label: "الحالة" },
  { key: "collected", label: "المبلغ المحصّل" },
  { key: "fee", label: "رسوم الشركة" },
];
const ORDER_STATUS: Record<DeliveryOrderStatus, string> = {
  new: "جديد",
  assigned: "مُسند",
  out_for_delivery: "في الطريق",
  delivered: "سُلّم",
  failed: "لم يُسلَّم",
  cancelled: "ملغي",
};
const STATEMENT_STATUS = { delivered: "مسلَّم", returned: "مرتجع" };
const ACTION_LABEL: Record<string, string> = {
  deliver: "تسجيل التسليم",
  fail: "تسجيل مرتجع",
  fee: "تحديث الرسوم",
};

const store = useDeliveryStore();
const toast = useToast();
const router = useRouter();

const filterAgentId = ref("");
const list = usePagedList(
  (page) =>
    store.fetchStatements({ agentId: filterAgentId.value || undefined, page }),
  "تعذر تحميل الكشوف",
);

/** شركات الشحن أولاً (الكشف لها غالباً)، والطيارون بعدها */
const carriers = computed(() =>
  [...store.agents].sort((a, b) =>
    a.type === b.type ? 0 : a.type === "carrier" ? -1 : 1,
  ),
);

// ─── الاستيراد ────────────────────────────────────────────────────────────────
const wizard = ref(false);
const step = ref(0);
const busy = ref(false);
const agentId = ref("");
const file = ref<File | null>(null);
const preview = ref<StatementPreview | null>(null);
const columns = reactive<StatementColumns>({
  reference: null,
  status: null,
  collected: null,
  fee: null,
});
const plan = ref<StatementReconciliation | null>(null);
const result = ref<StatementApplyResult | null>(null);
const onlyIssues = ref(false);
const applyStatuses = ref(true);
const applyFees = ref(true);

const openWizard = () => {
  step.value = 0;
  agentId.value = filterAgentId.value;
  file.value = null;
  preview.value = null;
  plan.value = null;
  result.value = null;
  onlyIssues.value = false;
  applyStatuses.value = true;
  applyFees.value = true;
  wizard.value = true;
};

const closeWizard = () => {
  if (busy.value) return;
  wizard.value = false;
  if (result.value) list.load(1);
};

const onFile = (event: Event) => {
  file.value = (event.target as HTMLInputElement).files?.[0] ?? null;
};

const fieldOf = (index: number) =>
  COLUMN_FIELDS.find((c) => columns[c.key] === index)?.label ?? "";

const parse = async () => {
  if (!file.value) return;
  busy.value = true;
  try {
    preview.value = await store.parseStatement(file.value);
    Object.assign(columns, preview.value.suggested);
    step.value = 1;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذرت قراءة الملف"));
  } finally {
    busy.value = false;
  }
};

/** رقم من خلية الكشف (قد تحمل فواصل آلاف أو رمز عملة) */
const amount = (cell: string | number | null | undefined): number | null => {
  if (cell === null || cell === undefined || cell === "") return null;
  if (typeof cell === "number") return cell;
  const western = cell.replace(/[٠-٩]/g, (d) =>
    String("٠١٢٣٤٥٦٧٨٩".indexOf(d)),
  );
  const clean = western.replace(/[^\d.-]/g, "");
  return clean && !isNaN(Number(clean)) ? Number(clean) : null;
};

const rowsPayload = (): StatementRowInput[] => {
  const pick = (r: (string | number | null)[], key: keyof StatementColumns) =>
    columns[key] === null ? null : r[columns[key]!];
  return (preview.value?.rows ?? [])
    .map((r) => {
      const reference = String(pick(r, "reference") ?? "").trim();
      const status = pick(r, "status");
      const collected = amount(pick(r, "collected"));
      const fee = amount(pick(r, "fee"));
      return {
        reference,
        ...(status !== null && status !== "" ? { status: String(status) } : {}),
        ...(collected !== null ? { collected } : {}),
        ...(fee !== null && fee >= 0 ? { fee } : {}),
      };
    })
    .filter((r) => r.reference);
};

const reconcile = async () => {
  busy.value = true;
  try {
    plan.value = await store.reconcileStatement({
      agentId: agentId.value,
      fileName: file.value?.name,
      rows: rowsPayload(),
    });
    step.value = 2;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذرت المطابقة"));
  } finally {
    busy.value = false;
  }
};

const shownRows = computed(() =>
  (plan.value?.rows ?? []).filter(
    (r) => !onlyIssues.value || r.issue || !r.orderId,
  ),
);

const apply = async () => {
  busy.value = true;
  try {
    result.value = await store.applyStatement({
      agentId: agentId.value,
      fileName: file.value?.name,
      rows: rowsPayload(),
      applyStatuses: applyStatuses.value,
      applyFees: applyFees.value,
    });
    step.value = 3;
    list.load(1);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تطبيق الكشف"));
  } finally {
    busy.value = false;
  }
};

/** التسوية بأوردرات الكشف: رسومها والصافي من الكشف نفسه */
const goSettle = () => {
  const r = result.value;
  if (!r) return;
  const ids = new Set(r.settleableOrderIds);
  const rows = r.rows.filter((row) => row.orderId && ids.has(row.orderId));
  const fees = rows.reduce((sum, row) => sum + (row.fee ?? 0), 0);
  const collected = rows.reduce((sum, row) => sum + (row.collected ?? 0), 0);
  const hasFees = rows.some((row) => row.fee !== null);
  const hasCollected = rows.some((row) => row.collected !== null);
  const query: Record<string, string> = {
    agentId: r.agent.id,
    orders: r.settleableOrderIds.join(","),
  };
  if (hasFees) query.fees = String(roundMoney(fees));
  if (hasCollected) {
    query.received = String(roundMoney(collected - (hasFees ? fees : 0)));
  }
  wizard.value = false;
  router.push({ path: "/dashboard/delivery/settlements", query });
};

// ─── تفاصيل كشف ───────────────────────────────────────────────────────────────
const details = ref<StatementImport | null>(null);
const openDetails = async (id: string) => {
  try {
    details.value = await store.getStatement(id);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل الكشف"));
  }
};

onMounted(async () => {
  list.load(1);
  await store.fetchAgents().catch(() => {});
});
</script>

<style scoped lang="scss">
.stm-modal {
  max-width: 1100px;
}

.stm-steps {
  display: flex;
  gap: 8px;
  margin: 0 0 16px;
  padding: 0;
  list-style: none;

  li {
    flex: 1;
    padding: 8px;
    border-bottom: 2px solid var(--stb-border);
    text-align: center;
    color: var(--stb-text-muted);
    font-size: 0.85rem;

    &.is-active {
      border-color: var(--stb-accent);
      color: var(--stb-text-primary);
    }
    &.is-done {
      border-color: var(--stb-success);
    }
  }
}

.stm-columns {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.stm-sample {
  font-size: 0.8rem;

  th small {
    margin-inline-start: 4px;
  }
}

.stm-summary {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-bottom: 12px;

  div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    border: 1px solid var(--stb-border);
    border-radius: 10px;

    span {
      color: var(--stb-text-muted);
      font-size: 0.8rem;
    }

    &.is-warn strong {
      color: var(--stb-danger);
    }
  }
}

.stm-filter,
.stm-apply {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin: 8px 0;

  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
  }
}

.stm-rows {
  max-height: 46vh;
  overflow: auto;
}

.stm-row--issue td {
  background: color-mix(in srgb, var(--stb-danger) 6%, transparent);
}

.stm-action {
  margin-inline-end: 4px;
}

.stm-done {
  background: var(--stb-success-soft);
  border-color: var(--stb-success);

  :deep(svg) {
    color: var(--stb-success);
  }
}

@media (max-width: 900px) {
  .stm-columns,
  .stm-summary {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
