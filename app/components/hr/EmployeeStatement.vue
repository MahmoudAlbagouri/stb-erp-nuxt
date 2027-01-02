<!--
  كشف حساب الموظف: كل حركة بتاريخها (تسليم، خصم من الراتب، دفعة مباشرة، مكافأة،
  خصم، تأجيل) وما بقي عليه بعدها. بلا employeeId: كشف المستخدم نفسه.
-->
<template>
  <section class="card statement">
    <div class="statement__bar">
      <div class="statement__period">
        <label>
          <span>من</span>
          <StbDateInput v-model="from" type="date" class="form-input" />
        </label>
        <label>
          <span>إلى</span>
          <StbDateInput v-model="to" type="date" class="form-input" />
        </label>
        <button
          v-if="from || to"
          type="button"
          class="btn btn--ghost btn--sm"
          @click="from = to = ''"
        >
          كل الفترات
        </button>
      </div>
      <div class="statement__files">
        <button
          v-for="type in FILES"
          :key="type"
          type="button"
          class="btn btn--outline btn--sm"
          :disabled="!!exporting || !data"
          @click="download(type)"
        >
          <span v-if="exporting === type" class="spinner spinner--sm" />
          <Download v-else :size="14" /> {{ type === "pdf" ? "PDF" : "Excel" }}
        </button>
      </div>
    </div>

    <div v-if="loading && !data" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="error" class="empty-state">
      <div class="empty-state__text">{{ error }}</div>
      <button type="button" class="btn btn--outline btn--sm" @click="load">
        إعادة المحاولة
      </button>
    </div>
    <template v-else-if="data">
      <dl class="statement__figures">
        <div>
          <dt>{{ mine ? "الباقي عليّ" : "الباقي عليه" }}</dt>
          <dd>
            <strong>{{ formatCurrency(data.closing) }}</strong>
          </dd>
        </div>
        <div>
          <dt>سُدّد في الفترة</dt>
          <dd>{{ formatCurrency(data.totals.repaid) }}</dd>
        </div>
        <div>
          <dt>{{ mine ? "صُرف لي في الفترة" : "صُرف له في الفترة" }}</dt>
          <dd>{{ formatCurrency(data.totals.paid) }}</dd>
        </div>
      </dl>

      <ul v-if="data.open.length" class="statement__open">
        <li v-for="debt in data.open" :key="debt.id">
          <span>{{ debt.label }} {{ formatCurrency(debt.total) }}</span>
          <strong>باقٍ {{ formatCurrency(debt.remaining) }}</strong>
        </li>
      </ul>

      <div v-if="!data.movements.length" class="empty-state">
        <div class="empty-state__title">لا حركات في هذه الفترة</div>
      </div>
      <div v-else class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>التاريخ</th>
              <th>الحركة</th>
              <th>{{ mine ? "صُرف لي" : "صُرف له" }}</th>
              <th>{{ mine ? "عليّ" : "عليه" }}</th>
              <th>سُدّد</th>
              <th>الباقي</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="data.from">
              <td class="nowrap">{{ formatDate(data.from) }}</td>
              <td>رصيد سابق</td>
              <td />
              <td />
              <td />
              <td class="num">{{ formatCurrency(data.opening) }}</td>
            </tr>
            <tr
              v-for="(row, index) in data.movements"
              :key="index"
              :class="{ 'is-note': row.type === 'deferred' }"
            >
              <td class="nowrap">{{ formatDate(row.date) }}</td>
              <td>
                {{ row.label }}
                <small v-if="row.detail">{{ row.detail }}</small>
              </td>
              <td class="num">{{ amountIn(row, "paid") }}</td>
              <td class="num">{{ amountIn(row, "charge") }}</td>
              <td class="num">{{ amountIn(row, "repay") }}</td>
              <td class="num">{{ formatCurrency(row.balance) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="statement__hint">
        السلف والقروض والخصومات والمكافآت وبدل الإجازات. الراتب الشهري في قسيمته.
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Download } from "lucide-vue-next";
import { useApi } from "@/composables/useApi";
import { useToast } from "@/composables/useToast";
import { toQueryString } from "@/utils/query";
import type {
  EmployeeStatement,
  StatementMovement,
} from "@/types/hr";

const props = defineProps<{ employeeId?: string; employeeCode?: string }>();
const mine = computed(() => !props.employeeId);
/** الموظف يحمّل PDF لنفسه، والإدارة PDF وExcel */
const FILES = props.employeeId
  ? (["pdf", "excel"] as const)
  : (["pdf"] as const);

const api = useApi();
const toast = useToast();
const from = ref("");
const to = ref("");
const data = ref<EmployeeStatement | null>(null);
const loading = ref(false);
const error = ref("");
const exporting = ref<"pdf" | "excel" | null>(null);

const base = computed(
  () => `/employee-statements/${props.employeeId ?? "me"}`,
);
const period = computed(() => toQueryString({ from: from.value, to: to.value }));

const amountIn = (row: StatementMovement, type: StatementMovement["type"]) =>
  row.type === type ? formatCurrency(row.amount) : "";

let latest = 0;
const load = async () => {
  const turn = ++latest;
  loading.value = true;
  error.value = "";
  try {
    const res = await api.get<EmployeeStatement>(`${base.value}${period.value}`);
    if (turn === latest) data.value = res.data;
  } catch (e) {
    if (turn === latest) error.value = getErrorMessage(e, "تعذر تحميل الكشف");
  } finally {
    if (turn === latest) loading.value = false;
  }
};
watch([base, period], load, { immediate: true });

const download = async (type: "pdf" | "excel") => {
  exporting.value = type;
  try {
    await api.download(
      `${base.value}${mine.value ? "/pdf" : `/export/${type}`}${period.value}`,
      `statement_${props.employeeCode ?? todayStamp()}.${reportExtension(type)}`,
    );
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر التصدير"));
  } finally {
    exporting.value = null;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.statement {
  display: flex;
  flex-direction: column;
  gap: $space-4;

  &__bar,
  &__period,
  &__files {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-2;
  }

  &__bar {
    justify-content: space-between;
  }

  &__period label {
    display: flex;
    align-items: center;
    gap: $space-2;
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }

  &__figures {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: $space-3;
    margin: 0;

    dt {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }

    dd {
      margin: 2px 0 0;
      font-variant-numeric: tabular-nums;
    }
  }

  &__open {
    margin: 0;
    padding: 0;
    list-style: none;
    border: 1px solid $stb-border;
    border-radius: $radius-md;

    li {
      display: flex;
      justify-content: space-between;
      gap: $space-3;
      padding: $space-2 $space-3;
      font-size: $font-size-sm;

      & + li {
        border-top: 1px solid $stb-border;
      }
    }

    strong {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }

  &__hint {
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }

  .num {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .is-note td {
    color: $stb-text-muted;
  }

  td small {
    display: block;
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}
</style>
