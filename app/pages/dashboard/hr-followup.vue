<!--
  محتاج متابعة: ما على مسؤول الموارد البشرية أن يتحرك فيه الآن بأسماء أصحابه،
  والضغط على الاسم يفتح المكان الذي يُحل فيه. كل قسم بصلاحيته وخطة الشركة.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>محتاج متابعة</h1>
        <p>ما ينتهي قريباً، وما ينقص، وما اعتُمد ولم يُصرف</p>
      </div>
      <div class="page-header__actions">
        <HrViewSwitch v-model="view" />
        <button class="btn btn--outline" :disabled="loading" @click="load">
          <span v-if="loading" class="spinner spinner--sm" />
          <RefreshCw v-else :size="16" /> تحديث
        </button>
      </div>
    </div>

    <div v-if="loading && !data" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="!data" class="card">
      <div class="empty-state">
        <div class="empty-state__title">تعذر تحميل المتابعة</div>
        <button class="btn btn--outline mt-4" @click="load">
          إعادة المحاولة
        </button>
      </div>
    </div>

    <template v-else>
      <NuxtLink
        v-if="data.payroll"
        to="/dashboard/payroll"
        class="followup-payroll"
      >
        <Calculator :size="18" />
        <span>{{
          data.payroll.state === "missing"
            ? `مسير ${monthYearLabel(data.payroll.month, data.payroll.year)} لم يُعدّ بعد`
            : `مسير ${monthYearLabel(data.payroll.month, data.payroll.year)} جاهز ولم يُصرف`
        }}</span>
        <ChevronLeft :size="16" />
      </NuxtLink>

      <div v-if="!data.groups.length && !data.payroll" class="card">
        <div class="empty-state">
          <CircleCheck :size="40" class="empty-icon" />
          <div class="empty-state__title">لا شيء ينتظرك</div>
          <div class="empty-state__text">
            لا مواعيد قريبة ولا بيانات ناقصة ولا مستحقات متأخرة
          </div>
        </div>
      </div>

      <section
        v-for="section in sections"
        :key="section.title"
        class="followup-section"
      >
        <h2 class="followup-section__title">{{ section.title }}</h2>
        <div v-if="view === 'table'" class="card table-card">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>ما يحتاج متابعة</th>
                  <th>الموعد أو المبلغ</th>
                  <th>التفاصيل</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="group in section.groups" :key="group.kind">
                  <tr
                    v-for="item in group.items"
                    :key="`${group.kind}:${item.id}`"
                    class="row-link"
                    :data-tone="toneOf(item)"
                    @click="navigateTo(GROUPS[group.kind].to(item))"
                  >
                    <td>
                      <NuxtLink :to="GROUPS[group.kind].to(item)" @click.stop
                        ><strong>{{ item.name }}</strong></NuxtLink
                      >
                      <small class="cell-sub">{{ item.code }}</small>
                    </td>
                    <td>{{ GROUPS[group.kind].label }}</td>
                    <td class="nowrap">
                      <template v-if="item.amount !== null">{{
                        formatCurrency(item.amount)
                      }}</template>
                      <template v-else-if="item.dueDate">
                        {{ formatDate(item.dueDate) }}
                        <small
                          v-if="item.daysLeft !== null"
                          class="cell-sub"
                          :class="{
                            'text-danger': item.daysLeft < 0,
                            'text-warning': item.daysLeft >= 0,
                          }"
                          >{{ dueText(item.daysLeft) }}</small
                        >
                      </template>
                      <template v-else>—</template>
                    </td>
                    <td>{{ item.missing?.join("، ") || "—" }}</td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </div>
        <div v-else class="followup-grid">
          <div
            v-for="group in section.groups"
            :key="group.kind"
            class="card followup-card"
          >
            <div class="followup-card__head">
              <h3>{{ GROUPS[group.kind].label }}</h3>
              <span class="followup-count">{{ group.total }}</span>
            </div>
            <ul class="followup-list">
              <li v-for="item in visibleItems(group)" :key="item.id">
                <NuxtLink
                  :to="GROUPS[group.kind].to(item)"
                  class="followup-item"
                >
                  <span class="followup-item__who">
                    <strong>{{ item.name }}</strong>
                    <small>{{ item.missing?.join("، ") || item.code }}</small>
                  </span>
                  <span
                    v-if="item.amount !== null"
                    class="followup-item__side"
                    >{{ formatCurrency(item.amount) }}</span
                  >
                  <span
                    v-else-if="item.daysLeft !== null"
                    class="followup-item__side"
                    :class="dueClass(item.daysLeft)"
                    :title="formatDate(item.dueDate!)"
                    >{{ dueText(item.daysLeft) }}</span
                  >
                  <ChevronLeft :size="14" class="followup-item__go" />
                </NuxtLink>
              </li>
            </ul>
            <button
              v-if="group.items.length > PREVIEW"
              type="button"
              class="btn btn--ghost btn--sm"
              @click="expanded[group.kind] = !expanded[group.kind]"
            >
              {{
                expanded[group.kind]
                  ? "عرض أقل"
                  : `عرض الباقي (${group.items.length - PREVIEW})`
              }}
            </button>
            <p
              v-if="expanded[group.kind] && group.total > group.items.length"
              class="followup-more"
            >
              المعروض أول {{ group.items.length }} من {{ group.total }}
            </p>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  Calculator,
  ChevronLeft,
  CircleCheck,
  RefreshCw,
} from "lucide-vue-next";
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { daysAfterText } from "@/utils/duration";
import type { FollowupItem, FollowupKind, HrFollowup } from "@/types/dashboard";

definePageMeta({ middleware: "auth" });

const PREVIEW = 6;
const view = useViewMode("hr-followup", "cards");

const api = useApi();
const toast = useToast();
const { residencyLabel } = useLabor();

const data = ref<HrFollowup | null>(null);
const loading = ref(false);
const expanded = reactive<Partial<Record<FollowupKind, boolean>>>({});

const profile = (item: FollowupItem) => `/dashboard/employees/${item.employeeId}`;
/** القائمة مفلترة على الموظف */
const listOf = (page: string, extra = "") => (item: FollowupItem) =>
  `/dashboard/${page}?q=${encodeURIComponent(item.code)}${extra}`;

const GROUPS: Record<
  FollowupKind,
  { label: string; to: (item: FollowupItem) => string }
> = {
  // اسمها من قانون الدولة وقد يصل بعد أول رسم
  residency: {
    get label() {
      return `${residencyLabel.value}: انتهت أو قاربت`;
    },
    to: profile,
  },
  contract: { label: "عقود منتهية أو قاربت", to: listOf("contracts") },
  probation: { label: "فترات تجربة تنتهي", to: listOf("contracts") },
  no_contract: {
    label: "موظفون بلا عقد",
    to: (item) => `/dashboard/contracts?new=${item.employeeId}`,
  },
  no_salary: {
    label: "موظفون بلا راتب مسجَّل",
    to: (item) => `/dashboard/salaries?new=${item.employeeId}`,
  },
  no_bank_account: {
    label: "تحويل بنكي بلا رقم حساب",
    to: listOf("salaries"),
  },
  incomplete_file: { label: "ملفات ناقصة", to: profile },
  unpaid_advance: {
    label: "سلف معتمدة لم تُسلَّم",
    to: listOf("advances", "&payout=no"),
  },
  undelivered_loan: {
    label: "قروض معتمدة لم تُسلَّم",
    to: listOf("loans", "&payout=no"),
  },
  loan_collection: {
    label: "أقساط قروض تُحصَّل مباشرة",
    to: listOf("loans", "&method=direct&status=approved"),
  },
  advance_collection: {
    label: "سلف تُحصَّل مباشرة",
    to: listOf("advances", "&method=direct&status=approved"),
  },
  unpaid_bonus: {
    label: "مكافآت حلّ موعد صرفها",
    to: listOf("bonuses", "&paid=no"),
  },
  unpaid_settlement: {
    label: "تسويات إجازات لم تُصرف",
    to: listOf("settlements", "&paid=no"),
  },
  unpaid_eos: {
    label: "نهاية خدمة لم تُصرف",
    to: listOf("eos", "&paid=no"),
  },
};

const SECTIONS: { title: string; kinds: FollowupKind[] }[] = [
  { title: "مواعيد قريبة", kinds: ["residency", "contract", "probation"] },
  {
    title: "معتمد ولم يُصرف",
    kinds: [
      "unpaid_advance",
      "undelivered_loan",
      "unpaid_bonus",
      "unpaid_settlement",
      "unpaid_eos",
    ],
  },
  {
    title: "مبالغ على الموظفين حلّ موعدها",
    kinds: ["loan_collection", "advance_collection"],
  },
  {
    title: "بيانات ناقصة",
    kinds: ["no_contract", "no_salary", "no_bank_account", "incomplete_file"],
  },
];

const sections = computed(() =>
  SECTIONS.map((section) => ({
    title: section.title,
    groups: section.kinds.flatMap(
      (kind) => data.value?.groups.filter((group) => group.kind === kind) ?? [],
    ),
  })).filter((section) => section.groups.length),
);

const visibleItems = (group: HrFollowup["groups"][number]) =>
  expanded[group.kind] ? group.items : group.items.slice(0, PREVIEW);

const dueText = (days: number) => {
  if (days < 0) return `مضى ${daysAfterText(-days)}`;
  return days === 0 ? "اليوم" : `باقي ${daysAfterText(days)}`;
};
/** لون الصف للمواعيد فقط: المبالغ ليست متأخرة ولا قريبة */
const toneOf = (item: FollowupItem) => {
  if (item.amount !== null || item.daysLeft === null) return undefined;
  return item.daysLeft < 0 ? "danger" : "warning";
};
const dueClass = (days: number) =>
  days < 0 ? "is-late" : days <= 14 ? "is-soon" : "";

const load = async () => {
  loading.value = true;
  try {
    data.value = (await api.get<HrFollowup>("/dashboard/hr-followup")).data;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تحميل المتابعة"));
  } finally {
    loading.value = false;
  }
};
onMounted(load);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
}

.followup-payroll {
  display: flex;
  align-items: center;
  gap: $space-3;
  padding: $space-3 $space-4;
  margin-bottom: $space-5;
  border: 1px solid rgba($stb-warning, 0.35);
  border-radius: $radius-md;
  background: rgba($stb-warning, 0.08);
  color: $stb-text-primary;
  font-weight: 500;

  svg:first-child {
    color: $stb-warning;
  }

  svg:last-child {
    margin-inline-start: auto;
    color: $stb-text-muted;
  }
}

.followup-section {
  margin-bottom: $space-6;

  &__title {
    margin-bottom: $space-3;
    font-size: $font-size-base;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}

.followup-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
  align-items: start;
  gap: $space-4;
}

.followup-card {
  padding: $space-4;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: $space-2;

    h3 {
      font-size: $font-size-sm;
      font-weight: 600;
    }
  }
}

.followup-count {
  font-size: $font-size-sm;
  font-weight: 600;
  color: $stb-text-muted;
}

.followup-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.followup-item {
  display: flex;
  align-items: center;
  gap: $space-3;
  padding: $space-2 0;
  border-top: 1px solid $stb-border;
  color: inherit;

  &:hover strong {
    color: $stb-accent;
  }

  &__who {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;

    strong {
      font-size: $font-size-sm;
      font-weight: 500;
      color: $stb-text-primary;
    }

    small {
      font-size: $font-size-xs;
      color: $stb-text-muted;
    }
  }

  &__side {
    font-size: $font-size-xs;
    color: $stb-text-secondary;
    white-space: nowrap;

    &.is-late {
      color: $stb-danger;
    }

    &.is-soon {
      color: $stb-warning;
    }
  }

  &__go {
    flex-shrink: 0;
    color: $stb-text-muted;
  }
}

.followup-more {
  margin-top: $space-2;
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
</style>
