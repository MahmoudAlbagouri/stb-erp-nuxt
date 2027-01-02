<!--
  مستحقاتي: الراتب والمديونية، ومكافآتي بتواريخها، وتسويات إجازتي بحالاتها، وسلفي وقروضي (السارية
  والمرفوضة). الصف يفتح تفاصيل طلبه.
-->
<template>
  <div class="money">
    <section id="salary" class="card">
      <h3 class="card__title"><Wallet :size="18" /> الراتب والمديونية</h3>
      <template v-if="salary">
        <div class="money__total">
          <span>إجمالي الراتب</span>
          <strong>{{ formatCurrency(salary.total) }}</strong>
        </div>
        <dl class="money__rows">
          <div>
            <dt>الأساسي</dt>
            <dd>{{ formatCurrency(salary.basic) }}</dd>
          </div>
          <div>
            <dt>البدلات</dt>
            <dd>{{ formatCurrency(salary.allowances) }}</dd>
          </div>
        </dl>
      </template>
      <p v-else class="money__empty">لم يُسجَّل راتبك بعد.</p>
      <dl class="money__rows money__rows--debt">
        <div>
          <dt>إجمالي المديونية</dt>
          <dd :class="store.totalDebt ? 'is-debt' : 'is-clear'">
            {{ store.totalDebt ? formatCurrency(store.totalDebt) : "لا مديونية" }}
          </dd>
        </div>
        <div v-if="store.totalDebt && salary">
          <dt>نسبة المديونية للراتب</dt>
          <dd :class="store.debtToSalaryRatio > 50 ? 'is-debt' : 'is-clear'">
            {{ store.debtToSalaryRatio }}%
          </dd>
        </div>
      </dl>
    </section>

    <section id="bonuses" class="card">
      <h3 class="card__title">
        <Gift :size="18" /> مكافآتي
        <strong v-if="bonuses.items.length" class="money__sum">
          {{ formatCurrency(bonuses.total) }}
        </strong>
      </h3>
      <ul v-if="bonuses.items.length" class="entries">
        <li v-for="b in shownBonuses" :key="b.id" class="entry">
          <span class="entry__icon entry__icon--good"><Gift :size="16" /></span>
          <div class="entry__text">
            <b>{{ b.notes || "مكافأة" }}</b>
            <small>{{ formatDate(b.payoutDate) }}</small>
          </div>
          <div class="entry__side">
            <strong>{{ formatCurrency(b.amount) }}</strong>
            <span :class="['badge', b.isPaid ? 'badge--active' : 'badge--pending']">
              {{ b.isPaid ? "صُرفت" : "لم تُصرف بعد" }}
            </span>
          </div>
        </li>
      </ul>
      <p v-else class="money__empty">لا مكافآت مسجلة لك بعد.</p>
      <button
        v-if="bonuses.items.length > BONUS_PREVIEW"
        type="button"
        class="btn btn--ghost btn--sm"
        @click="allBonuses = !allBonuses"
      >
        {{ allBonuses ? "عرض الأحدث فقط" : `عرض الكل (${bonuses.items.length})` }}
      </button>
    </section>

    <section v-if="settlements" id="settlements" class="card money__wide">
      <h3 class="card__title">
        <CalendarOff :size="18" /> تسويات الإجازة
        <span v-if="settlementRows.length" class="money__sums">
          <span v-if="settlements.pendingTotal">
            لم يُصرف بعد
            <strong>{{ formatCurrency(settlements.pendingTotal) }}</strong>
          </span>
          <span v-if="settlements.items.length">
            المصروف
            <strong class="is-paid">{{ formatCurrency(settlements.total) }}</strong>
          </span>
        </span>
      </h3>
      <ul v-if="settlementRows.length" class="entries">
        <li v-for="row in settlementRows" :key="row.id" class="entry">
          <span :class="['entry__icon', { 'entry__icon--good': row.paid }]"
            ><CalendarOff :size="16"
          /></span>
          <div class="entry__text">
            <b>بدل {{ formatNumber(row.days) }} يوم إجازة</b>
            <small>حتى {{ formatDate(row.settlementDate) }}</small>
          </div>
          <div class="entry__side">
            <strong>{{ formatCurrency(row.amount) }}</strong>
            <span :class="['badge', row.badge]">{{ row.label }}</span>
            <small>{{ row.when }}</small>
          </div>
        </li>
      </ul>
      <p v-else class="money__empty">لا تسويات إجازة مسجلة لك بعد.</p>
    </section>

    <section id="advances" class="card money__wide">
      <div class="money__bar">
        <h3 class="card__title"><CreditCard :size="18" /> سلفي وقروضي</h3>
        <div class="money__filter" role="group" aria-label="عرض السلف والقروض">
          <button
            type="button"
            :class="{ 'is-active': !rejected }"
            :aria-pressed="!rejected"
            @click="rejected = false"
          >
            السارية والمعلّقة <span>{{ active.length }}</span>
          </button>
          <button
            type="button"
            :class="{ 'is-active': rejected }"
            :aria-pressed="rejected"
            @click="rejected = true"
          >
            المرفوضة <span>{{ declined.length }}</span>
          </button>
        </div>
      </div>
      <ul v-if="shown.length" class="entries">
        <li v-for="row in shown" :key="row.id">
          <button
            type="button"
            class="entry entry--link"
            title="عرض الطلب ومن قرّر فيه"
            @click="requests.open(row.type, row.id)"
          >
            <span :class="['entry__icon', { 'entry__icon--bad': rejected }]">
              <component
                :is="row.type === 'loan' ? Landmark : HandCoins"
                :size="16"
              />
            </span>
            <span class="entry__text">
              <b>{{ row.title }}</b>
              <small>{{ row.details.join(" · ") }}</small>
            </span>
            <span class="entry__side">
              <strong>{{ formatCurrency(row.amount) }}</strong>
              <span :class="['badge', row.status.badge]">{{
                row.status.label
              }}</span>
            </span>
          </button>
        </li>
      </ul>
      <p v-else class="money__empty">
        {{ rejected ? "لا طلبات مرفوضة." : "لا سلف ولا قروض عليك." }}
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { CalendarOff, CreditCard, Gift, HandCoins, Landmark, Wallet } from "lucide-vue-next";
import { useProfileStore } from "@/stores/profile";
import { useRequestsStore } from "@/stores/requests";
import { requestStatus } from "@/utils/requests";
import { SETTLEMENT_STATUS, settlementDueText } from "@/utils/settlement-status";

const store = useProfileStore();
const requests = useRequestsStore();

const salary = computed(() => store.data?.financial?.salary ?? null);
const bonuses = computed(() => store.bonuses);

/** سيرفر أقدم لا يرسلها: القسم لا يظهر */
const settlements = computed(() => store.data?.financial?.settlements ?? null);
type Settlements = NonNullable<typeof settlements.value>;
const settlementPaidText = (row: Settlements["items"][number]) => {
  if (row.payroll) {
    return `مع مسير ${monthYearLabel(row.payroll.month, row.payroll.year)}`;
  }
  const how = row.paymentMethod === "bank_transfer" ? "تحويل بنكي" : "نقداً";
  return row.paidOn ? `${how} ${formatDate(row.paidOn)}` : how;
};
/** ما ينتظر الصرف أولاً، ثم المصروف */
const settlementRows = computed(() => [
  ...(settlements.value?.pending ?? []).map((row) => ({
    ...row,
    ...SETTLEMENT_STATUS[row.status],
    paid: false,
    when: settlementDueText(row),
  })),
  ...(settlements.value?.items ?? []).map((row) => ({
    ...row,
    ...SETTLEMENT_STATUS.paid,
    paid: true,
    when: settlementPaidText(row),
  })),
]);

const BONUS_PREVIEW = 6;
const allBonuses = ref(false);
const shownBonuses = computed(() =>
  allBonuses.value
    ? bonuses.value.items
    : bonuses.value.items.slice(0, BONUS_PREVIEW),
);

interface Row {
  id: string;
  type: "advance" | "loan";
  title: string;
  amount: number;
  details: string[];
  status: { label: string; badge: string };
}
/** اعتُمد ولم يستلمه بعد: ليس ديناً عليه */
const undelivered = (row: { status: string; delivered?: boolean }) =>
  row.status === "approved" && row.delivered === false
    ? ["لم تستلم المبلغ بعد"]
    : [];
const rejected = ref(false);

const active = computed<Row[]>(() => [
  ...store.recentAdvances.map(
    (a): Row => ({
      id: a.id,
      type: "advance",
      title: "سلفة",
      amount: a.amount,
      details: [
        `طُلبت ${formatDate(a.requestedAt)}`,
        ...(a.repaymentDate ? [`السداد ${formatDate(a.repaymentDate)}`] : []),
        ...undelivered(a),
      ],
      status: requestStatus(a.status),
    }),
  ),
  ...store.recentLoans.map(
    (l): Row => ({
      id: l.id,
      type: "loan",
      title: "قرض",
      amount: l.totalAmount,
      details: [
        `القسط الشهري ${formatCurrency(l.monthlyInstallment)}`,
        ...(l.remainingInstallments === undefined
          ? []
          : [`الأقساط المتبقية ${l.remainingInstallments}`]),
        ...undelivered(l),
      ],
      status: requestStatus(l.status),
    }),
  ),
]);
const declined = computed<Row[]>(() => [
  ...store.rejectedAdvances.map(
    (a): Row => ({
      id: a.id,
      type: "advance",
      title: "سلفة",
      amount: a.amount,
      details: [
        `طُلبت ${formatDate(a.rejectedAt)}`,
        `السداد ${formatDate(a.repaymentDate)}`,
        ...(a.reason ? [a.reason] : []),
      ],
      status: requestStatus("rejected"),
    }),
  ),
  ...store.rejectedLoans.map(
    (l): Row => ({
      id: l.id,
      type: "loan",
      title: "قرض",
      amount: l.totalAmount,
      details: [
        `طُلب ${formatDate(l.rejectedAt)}`,
        `القسط الشهري ${formatCurrency(l.monthlyInstallment)}`,
        `${l.installmentsCount} قسط`,
        ...(l.reason ? [l.reason] : []),
      ],
      status: requestStatus("rejected"),
    }),
  ),
]);
const shown = computed(() => (rejected.value ? declined.value : active.value));
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.money {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $space-4;
  align-items: start;

  &__wide {
    grid-column: 1 / -1;
  }
  &__total {
    @include flex(row, baseline, space-between, $space-3);
    margin-top: $space-4;
    color: $stb-text-secondary;
    font-size: $font-size-sm;

    strong {
      font-size: $font-size-2xl;
      font-weight: 600;
      color: $stb-text-primary;
    }
  }
  &__rows {
    margin: $space-3 0 0;

    > div {
      @include flex(row, center, space-between, $space-3);
      padding: $space-2 0;
      border-top: 1px solid $stb-border;
      font-size: $font-size-sm;
    }
    dt {
      color: $stb-text-muted;
    }
    dd {
      margin: 0;
      font-weight: 600;
      color: $stb-text-primary;
    }
    .is-debt {
      color: $stb-danger;
    }
    .is-clear {
      color: $stb-success;
    }
  }
  &__rows--debt {
    margin-top: 0;
  }
  &__sum {
    margin-inline-start: auto;
    color: $stb-success;
  }
  &__sums {
    @include flex(row, baseline, flex-end, $space-4);
    flex-wrap: wrap;
    margin-inline-start: auto;
    font-size: $font-size-xs;
    font-weight: 400;
    color: $stb-text-muted;

    strong {
      font-size: $font-size-sm;
      color: $stb-text-primary;
    }
    .is-paid {
      color: $stb-success;
    }
  }
  &__empty {
    margin: $space-3 0;
    font-size: $font-size-sm;
    color: $stb-text-muted;
  }
  &__bar {
    @include flex(row, center, space-between, $space-3);
    flex-wrap: wrap;
  }
  &__filter {
    display: flex;
    padding: 2px;
    border: 1px solid $stb-border;
    border-radius: $radius-md;

    button {
      padding: 4px $space-3;
      border: 0;
      border-radius: $radius-sm;
      background: none;
      color: $stb-text-muted;
      font: inherit;
      font-size: $font-size-xs;
      cursor: pointer;

      &.is-active {
        background: $stb-brand-soft;
        color: $stb-accent;
        font-weight: 600;
      }
    }
  }
}

.card__title {
  @include flex(row, center, flex-start, $space-2);

  > svg {
    color: $stb-accent;
    flex-shrink: 0;
  }
}

.entries {
  margin: $space-3 0 0;
  padding: 0;
  list-style: none;

  li + li {
    border-top: 1px solid $stb-border;
  }
}
.entry {
  @include flex(row, center, flex-start, $space-3);
  width: 100%;
  padding: $space-3 0;
  text-align: start;

  &--link {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;

    &:hover b {
      color: $stb-accent;
    }
  }
  &__icon {
    @include flex(row, center, center);
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border-radius: $radius-md;
    background: $stb-brand-soft;
    color: $stb-accent;

    &--good {
      background: $stb-success-soft;
      color: $stb-success;
    }
    &--bad {
      background: $stb-danger-soft;
      color: $stb-danger;
    }
  }
  &__text {
    flex: 1;
    min-width: 0;

    b,
    small {
      display: block;
      overflow-wrap: anywhere;
    }
    b {
      font-size: $font-size-sm;
      font-weight: 600;
      color: $stb-text-primary;
    }
    small {
      margin-top: 2px;
      font-size: $font-size-xs;
      color: $stb-text-muted;
    }
  }
  &__side {
    @include flex(column, flex-end, center, 4px);
    flex-shrink: 0;

    strong {
      font-size: $font-size-sm;
      color: $stb-text-primary;
    }
  }
}

@include respond-to("md") {
  .money {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
