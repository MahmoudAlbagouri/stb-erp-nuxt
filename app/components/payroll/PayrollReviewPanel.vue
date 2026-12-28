<!--
  مراجعة المسير قبل صرفه: ما يُحل أولاً، ومن تغيّر صافيه عن الشهر السابق
  وأسبابه، ومن خارج المسير، والمعلّق الذي لن يدخله. للعلم: لا يمنع الصرف.
-->
<template>
  <section class="card review" aria-label="مراجعة قبل الصرف">
    <div class="review__head">
      <div>
        <h3>مراجعة قبل الصرف</h3>
        <p v-if="review?.previous">
          مقارنة بمسير
          {{ monthYearLabel(review.previous.month, review.previous.year) }}
        </p>
        <p v-else-if="review">لا مسير سابق للمقارنة</p>
      </div>
      <div v-if="review?.previous" class="review__delta">
        <strong :class="deltaClass(netDelta)">{{ signed(netDelta) }}</strong>
        <small>فرق الصافي</small>
      </div>
    </div>

    <div v-if="loading" class="review__state">
      <div class="spinner" />
    </div>
    <div v-else-if="!review" class="review__state">
      <span>تعذر تحميل المراجعة</span>
      <button class="btn btn--ghost btn--sm" @click="load">
        إعادة المحاولة
      </button>
    </div>

    <template v-else>
      <p v-if="allClear" class="review__clear">
        <CircleCheck :size="18" />
        لا ملاحظات: لم يتغيّر صافي أحد ولا بيانات ناقصة.
      </p>

      <div v-if="review.issues.length" class="review__block">
        <h4>يحتاج نظرك ({{ review.issues.length }})</h4>
        <ul>
          <li
            v-for="(issue, index) in shown('issues', review.issues)"
            :key="`${issue.kind}-${issue.employeeId}-${index}`"
          >
            <TriangleAlert
              v-if="issue.severity !== 'info'"
              :size="15"
              :class="`is-${issue.severity}`"
            />
            <Info v-else :size="15" class="is-info" />
            <NuxtLink :to="`/dashboard/employees/${issue.employeeId}`">{{
              issue.name
            }}</NuxtLink>
            <span>{{ issue.detail }}</span>
          </li>
        </ul>
        <button
          v-if="review.issues.length > PREVIEW"
          class="btn btn--ghost btn--sm"
          @click="open.issues = !open.issues"
        >
          {{ open.issues ? "عرض أقل" : "عرض الكل" }}
        </button>
      </div>

      <div v-if="review.changes.length" class="review__block">
        <h4>تغيّر صافيهم ({{ review.changes.length }})</h4>
        <ul>
          <li
            v-for="change in shown('changes', review.changes)"
            :key="change.employeeId"
            class="review__change"
          >
            <span class="review__who">
              <strong>{{ change.name }}</strong>
              <small>{{ describe(change) }}</small>
            </span>
            <span class="review__amounts">
              <strong :class="deltaClass(change.difference)">{{
                signed(change.difference)
              }}</strong>
              <small v-if="change.net !== null"
                >الصافي {{ formatCurrency(change.net) }}</small
              >
            </span>
          </li>
        </ul>
        <button
          v-if="review.changes.length > PREVIEW"
          class="btn btn--ghost btn--sm"
          @click="open.changes = !open.changes"
        >
          {{ open.changes ? "عرض أقل" : "عرض الكل" }}
        </button>
      </div>

      <div v-if="review.outside.length" class="review__block">
        <h4>خارج مسيرات هذا الشهر ({{ review.outside.length }})</h4>
        <p class="review__names">
          <NuxtLink
            v-for="person in shown('outside', review.outside)"
            :key="person.employeeId"
            :to="`/dashboard/employees/${person.employeeId}`"
            >{{ person.name }}</NuxtLink
          >
          <button
            v-if="review.outside.length > PREVIEW"
            class="btn btn--ghost btn--sm"
            @click="open.outside = !open.outside"
          >
            {{ open.outside ? "عرض أقل" : "عرض الكل" }}
          </button>
        </p>
      </div>

      <p v-if="pendingText" class="review__pending">
        <Info :size="15" />
        {{ pendingText }} تنتظر قراراً، وما يُعتمد بعد الصرف لا يدخل هذا المسير.
      </p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { CircleCheck, Info, TriangleAlert } from "lucide-vue-next";
import {
  type PayrollChange,
  type PayrollReview,
  usePayrollStore,
} from "@/stores/payroll";

const props = defineProps<{ payrollId: string }>();
const emit = defineEmits<{ loaded: [review: PayrollReview] }>();

const PREVIEW = 5;
type Block = "issues" | "changes" | "outside";

const store = usePayrollStore();
const review = ref<PayrollReview | null>(null);
const loading = ref(true);
const open = reactive<Record<Block, boolean>>({
  issues: false,
  changes: false,
  outside: false,
});

const shown = <T,>(block: Block, rows: T[]) =>
  open[block] ? rows : rows.slice(0, PREVIEW);

const netDelta = computed(() =>
  review.value?.previous
    ? review.value.net - review.value.previous.net
    : 0,
);
const signed = (value: number) =>
  Math.abs(value) < 0.005
    ? "بلا تغيير"
    : `${value > 0 ? "زاد" : "نقص"} ${formatCurrency(Math.abs(value))}`;
const deltaClass = (value: number) =>
  Math.abs(value) < 0.005 ? "" : value > 0 ? "is-up" : "is-down";

const describe = (change: PayrollChange) => {
  if (change.kind === "new") return "لم يكن في المسير السابق";
  if (change.kind === "left") return "كان في المسير السابق وليس في هذا";
  return change.reasons
    .map((reason) => `${reason.label}: ${signed(reason.amount)}`)
    .join("، ");
};

const pendingText = computed(() => {
  const pending = review.value?.pending;
  if (!pending) return "";
  return [
    pending.leaves && `طلبات إجازة (${pending.leaves})`,
    pending.bonuses && `مكافآت (${pending.bonuses})`,
    pending.deductions && `خصومات (${pending.deductions})`,
  ]
    .filter(Boolean)
    .join("، ");
});

const allClear = computed(
  () =>
    !!review.value &&
    !review.value.issues.length &&
    !review.value.changes.length &&
    !review.value.outside.length &&
    !pendingText.value,
);

const load = async () => {
  loading.value = true;
  try {
    review.value = await store.review(props.payrollId);
    emit("loaded", review.value);
  } catch {
    review.value = null;
  } finally {
    loading.value = false;
  }
};
onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.review {
  padding: $space-4 $space-5;
  margin-bottom: $space-5;

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: $space-4;

    h3 {
      font-size: $font-size-base;
      font-weight: 600;
    }

    p {
      font-size: $font-size-xs;
      color: $stb-text-muted;
    }
  }

  &__delta,
  &__amounts {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    white-space: nowrap;

    small {
      font-size: $font-size-xs;
      color: $stb-text-muted;
    }
  }

  &__state {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: $space-3;
    padding: $space-4;
    color: $stb-text-muted;
  }

  &__clear,
  &__pending {
    display: flex;
    align-items: center;
    gap: $space-2;
    margin-top: $space-3;
    font-size: $font-size-sm;
    color: $stb-text-secondary;
  }

  &__clear svg {
    color: $stb-success;
  }

  &__block {
    margin-top: $space-4;

    h4 {
      margin-bottom: $space-1;
      font-size: $font-size-sm;
      font-weight: 600;
      color: $stb-text-secondary;
    }

    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: $space-2;
      padding: $space-2 0;
      border-top: 1px solid $stb-border;
      font-size: $font-size-sm;
      color: $stb-text-secondary;
    }

    a {
      font-weight: 500;
      color: $stb-text-primary;

      &:hover {
        color: $stb-accent;
      }
    }
  }

  &__change {
    justify-content: space-between;
  }

  &__who {
    display: flex;
    flex: 1 1 12rem;
    flex-direction: column;
    min-width: 0;

    strong {
      font-weight: 500;
      color: $stb-text-primary;
    }

    small {
      font-size: $font-size-xs;
      color: $stb-text-muted;
    }
  }

  &__names {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: $space-1 $space-4;
    font-size: $font-size-sm;
  }
}

.is-danger,
.is-down {
  color: $stb-danger;
}
.is-warning {
  color: $stb-warning;
}
.is-info {
  color: $stb-text-muted;
}
.is-up {
  color: $stb-success;
}
</style>
