<template>
  <SideDrawer
    :model-value="modelValue"
    title="كشف تسوية بدل الإجازة"
    :icon="ScrollText"
    width="720px"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #head>
      <PrintMenu
        v-if="view"
        kind="settlement-statement"
        :doc="() => statementDoc(view!)"
        compact
      />
    </template>

    <div v-if="loading" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="error" class="empty-state">
      <div class="empty-state__text">{{ error }}</div>
      <button type="button" class="btn btn--outline" @click="load">
        إعادة المحاولة
      </button>
    </div>
    <div v-else-if="view" class="statement">
      <header class="statement__head">
        <div>
          <strong class="statement__name">{{ view.employee.fullName }}</strong>
          <span class="statement__meta">{{ employeeMeta }}</span>
        </div>
        <span
          class="badge"
          :class="view.settlement ? 'badge--active' : 'badge--pending'"
        >
          {{
            !view.settlement
              ? "كشف مبدئي"
              : view.settlement.settlementType === SettlementType.FULL
                ? "تسوية كاملة"
                : "تسوية جزئية"
          }}
        </span>
      </header>

      <div class="statement__total">
        <div>
          <span>إجمالي المستحق</span>
          <strong>{{ formatCurrency(view.statement.totalAmount) }}</strong>
        </div>
        <div>
          <span>عن</span>
          <strong>{{ formatNumber(view.statement.totalDays) }} يوم</strong>
        </div>
        <div>
          <span>حتى</span>
          <strong>{{ formatDate(view.statement.until) }}</strong>
        </div>
      </div>

      <section>
        <h4><CalendarRange :size="16" /> المستحق عن كل سنة</h4>
        <ol class="years">
          <li v-for="year in view.statement.years" :key="`${year.year}-${year.from}`">
            <div class="years__when">
              <strong>{{ statementYearLabel(year, view) }}</strong>
              <small
                >{{ formatDate(year.from) }} – {{ formatDate(year.to) }}</small
              >
            </div>
            <dl v-if="year.lines.length" class="years__facts">
              <div>
                <dt>الراتب</dt>
                <dd>
                  <template
                    v-for="(salary, i) in yearSalaries(year)"
                    :key="salary"
                    ><span v-if="i" class="then">ثم</span
                    >{{ formatCurrency(salary) }}</template
                  >
                </dd>
              </div>
              <div>
                <dt>بدل الإجازة</dt>
                <dd>
                  <template v-for="(days, i) in yearAllowances(year)" :key="days"
                    ><span v-if="i" class="then">ثم</span>{{ days }} يوم</template
                  >
                </dd>
              </div>
              <div v-if="year.usedDays">
                <dt>إجازات أخذها</dt>
                <dd>{{ formatNumber(year.usedDays) }} يوم</dd>
              </div>
              <div v-if="year.settledDays">
                <dt>صُرف من قبل</dt>
                <dd>{{ formatNumber(year.settledDays) }} يوم</dd>
              </div>
            </dl>
            <p v-else-if="year.usedDays || year.settledDays" class="years__done">
              أخذ أيامها كلها
            </p>
            <div class="years__due">
              <strong>{{ formatCurrency(year.amount) }}</strong>
              <small>{{ formatNumber(year.days) }} يوم</small>
            </div>
          </li>
        </ol>
        <p v-if="!view.statement.years.length" class="statement__empty">
          {{
            view.statement.totalDays
              ? "أُكِّدت هذه التسوية قبل بدء حفظ تفصيل السنوات."
              : "لا أيام مستحقة حتى هذا التاريخ."
          }}
        </p>
      </section>

      <div class="statement__changes">
        <section>
          <h4><TrendingUp :size="16" /> تغيّر الراتب</h4>
          <ul class="facts">
            <li v-for="change in view.statement.salaryChanges" :key="change.from">
              <span
                >{{ formatDate(change.from) }}
                <small>{{ SALARY_CHANGE_REASON_LABEL[change.reason] }}</small>
              </span>
              <strong>{{ formatCurrency(change.total) }}</strong>
            </li>
          </ul>
        </section>
        <section>
          <h4><CalendarHeart :size="16" /> تغيّر بدل الإجازة</h4>
          <ul class="facts">
            <li
              v-for="change in view.statement.allowanceChanges"
              :key="change.from"
            >
              <span
                >{{ formatDate(change.from) }}
                <small>{{ LEAVE_ALLOWANCE_REASON_LABEL[change.reason] }}</small>
              </span>
              <strong>{{ change.days }} يوم</strong>
            </li>
          </ul>
        </section>
      </div>

      <section v-if="view.bonuses">
        <h4>
          <Gift :size="16" /> مكافآت مدة العمل
          <small>للعلم، لا تدخل في المبلغ</small>
        </h4>
        <ul v-if="view.bonuses.length" class="facts">
          <li v-for="bonus in view.bonuses" :key="bonus.id">
            <span
              >{{ formatDate(bonus.date) }}
              <small v-if="bonus.notes">{{ bonus.notes }}</small>
            </span>
            <strong>{{ formatCurrency(bonus.amount) }}</strong>
          </li>
        </ul>
        <p v-else class="statement__empty">لا مكافآت مسجّلة.</p>
      </section>
    </div>
  </SideDrawer>
</template>

<script setup lang="ts">
/**
 * كشف التسوية: كل سنة خدمة بأيامها ومبلغها، والراتب وبدل الإجازة بتاريخ كل تغيير،
 * والمكافآت للعلم. تسوية مؤكدة بمعرّفها (كما حُفظت)، أو موظف وتاريخ قبل التأكيد.
 */
import { computed, ref, watch } from "vue";
import {
  CalendarHeart,
  CalendarRange,
  Gift,
  ScrollText,
  TrendingUp,
} from "lucide-vue-next";
import SideDrawer from "@/components/global/SideDrawer.vue";
import PrintMenu from "@/components/global/PrintMenu.vue";
import { useSettlementsStore } from "@/stores/settlements";
import { getErrorMessage } from "@/utils/errors";
import { SALARY_CHANGE_REASON_LABEL } from "@/utils/salary-changes";
import { LEAVE_ALLOWANCE_REASON_LABEL } from "@/utils/leave-allowance";
import {
  statementDoc,
  statementYearLabel,
  yearAllowances,
  yearSalaries,
} from "@/utils/settlement-statement";
import { SettlementType, type SettlementStatement } from "@/types";

const props = defineProps<{
  modelValue: boolean;
  settlementId?: string | null;
  employeeId?: string | null;
  date?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [open: boolean] }>();

const store = useSettlementsStore();
const view = ref<SettlementStatement | null>(null);
const loading = ref(false);
const error = ref("");

const load = async () => {
  view.value = null;
  error.value = "";
  loading.value = true;
  try {
    if (props.settlementId)
      view.value = await store.fetchStatement(props.settlementId);
    else if (props.employeeId)
      view.value = await store.previewStatement(props.employeeId, props.date);
  } catch (e) {
    error.value = getErrorMessage(e, "تعذر تحميل الكشف");
  } finally {
    loading.value = false;
  }
};
watch(
  () => props.modelValue,
  (open) => open && load(),
);

const employeeMeta = computed(() => {
  const employee = view.value?.employee;
  if (!employee) return "";
  return [
    employee.employeeCode,
    employee.jobTitle,
    employee.departmentName,
    employee.contractStart &&
      `بدأ العمل ${formatDate(employee.contractStart)}`,
  ]
    .filter(Boolean)
    .join(" · ");
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.statement {
  @include flex(column, stretch, flex-start, $space-6);

  &__head {
    @include flex(row, flex-start, space-between, $space-3);
  }

  &__name {
    display: block;
    color: $stb-text-primary;
    font-size: $font-size-lg;
  }

  &__meta {
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }

  &__total {
    display: grid;
    grid-template-columns: 1.4fr 1fr 1fr;
    gap: $space-4;
    padding: $space-4;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface-2;

    span {
      display: block;
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }

    strong {
      color: $stb-text-primary;
      font-variant-numeric: tabular-nums;
    }

    > div:first-child strong {
      color: $stb-accent;
      font-size: $font-size-xl;
    }

    @include respond-to("sm") {
      grid-template-columns: 1fr 1fr;

      > div:first-child {
        grid-column: 1 / -1;
      }
    }
  }

  &__changes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: $space-6;

    @include respond-to("sm") {
      grid-template-columns: 1fr;
    }
  }

  &__empty {
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }

  h4 {
    @include flex(row, center, flex-start, $space-2);
    margin: 0 0 $space-2;
    color: $stb-text-primary;
    font-size: $font-size-sm;
    font-weight: 600;

    svg {
      color: $stb-accent;
    }

    small {
      color: $stb-text-muted;
      font-weight: 400;
    }
  }
}

.years,
.facts {
  margin: 0;
  padding: 0;
  list-style: none;
}

.years li {
  display: grid;
  grid-template-columns: 170px minmax(0, 1fr) auto;
  gap: $space-2 $space-4;
  align-items: start;
  padding: $space-3 0;
  border-bottom: 1px solid $stb-border;

  &:last-child {
    border-bottom: none;
  }

  @include respond-to("sm") {
    grid-template-columns: minmax(0, 1fr) auto;

    .years__facts,
    .years__done {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
}

.years__when,
.years__due {
  strong {
    display: block;
    color: $stb-text-primary;
  }

  small {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}

.years__due {
  text-align: left;
  font-variant-numeric: tabular-nums;
}

.years__done {
  margin: 0;
  color: $stb-text-muted;
  font-size: $font-size-sm;
}

.years__facts {
  @include flex(row, flex-start, flex-start, $space-4);
  flex-wrap: wrap;
  margin: 0;
  font-size: $font-size-sm;

  dt {
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }

  dd {
    margin: 0;
    color: $stb-text-secondary;
    font-variant-numeric: tabular-nums;
  }

  .then {
    margin-inline: 4px;
    color: $stb-text-muted;
  }
}

.facts li {
  @include flex(row, baseline, space-between, $space-3);
  padding: $space-2 0;
  border-bottom: 1px solid $stb-border;
  color: $stb-text-secondary;
  font-size: $font-size-sm;

  &:last-child {
    border-bottom: none;
  }

  small {
    display: block;
    color: $stb-text-muted;
    font-size: $font-size-xs;
    overflow-wrap: anywhere;
  }

  strong {
    flex-shrink: 0;
    color: $stb-text-primary;
    font-variant-numeric: tabular-nums;
  }
}
</style>
