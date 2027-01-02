<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>الملف الشخصي</h1>
        <p>
          {{
            employee
              ? "بياناتك ومستحقاتك وإجازاتك وحضورك في مكان واحد"
              : "بيانات حسابك"
          }}
        </p>
      </div>
      <div class="page-header__actions profile-actions">
        <!-- وضع الدعم: الحساب الذي يعمل به ليس حسابه (السيرفر يرفض أيضاً) -->
        <button
          v-if="!auth.supportTenant"
          class="btn btn--outline"
          @click="passwordOpen = true"
        >
          <KeyRound :size="16" />
          <span>تغيير كلمة المرور</span>
        </button>
        <button
          class="btn btn--ghost"
          :disabled="store.loading"
          @click="refreshData"
        >
          <span v-if="store.loading" class="spinner spinner--sm" />
          <RefreshCw v-else :size="16" />
          <span>تحديث</span>
        </button>
      </div>
    </div>

    <ChangePasswordModal v-model="passwordOpen" />

    <div v-if="store.loading && !store.data" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!store.data" class="empty-state">
      <p>{{ loadError || "تعذر تحميل ملفك." }}</p>
      <button class="btn btn--primary btn--sm" @click="load">
        إعادة المحاولة
      </button>
    </div>

    <template v-else>
      <ProfileIdentity />

      <!-- حساب بلا ملف موظف (المالك غالباً): لا بطاقات فارغة -->
      <p v-if="!employee" class="profile-note">
        <Info :size="16" />
        حسابك غير مربوط بملف موظف، فلا راتب ولا إجازات ولا حضور تُعرض هنا.
      </p>

      <template v-else>
        <!-- أهم أرقامي: كل بطاقة تفتح قسمها -->
        <div class="glance">
          <button
            v-for="stat in stats"
            :key="stat.key"
            type="button"
            class="glance__item"
            :data-tone="stat.tone"
            @click="setTab(stat.tab)"
          >
            <span class="glance__icon"
              ><component :is="stat.icon" :size="18"
            /></span>
            <span class="glance__text">
              <small>{{ stat.label }}</small>
              <strong>{{ stat.value }}</strong>
              <small v-if="stat.hint" class="glance__hint">{{
                stat.hint
              }}</small>
            </span>
          </button>
        </div>

        <div class="doc-tabs" role="tablist" aria-label="أقسام ملفي">
          <button
            v-for="item in tabs"
            :key="item.key"
            type="button"
            role="tab"
            class="doc-tab"
            :class="{ 'is-active': tab === item.key }"
            :aria-selected="tab === item.key"
            @click="setTab(item.key)"
          >
            {{ item.label }}
          </button>
        </div>

        <!-- v-show: البطاقات تُحمّل مرة، والقادم من إشعار يجد قسمه -->
        <div v-show="tab === 'work'" class="profile-stack">
          <section id="contract" class="card">
            <h3 class="card__title"><FileSignature :size="18" /> عقدي</h3>
            <template v-if="contract">
              <div class="contract__state">
                <span :class="['badge', contractState.badge]">{{
                  contractState.label
                }}</span>
                <span v-if="contractState.state === 'active'" class="text-muted">
                  باقٍ {{ daysText(contractState.daysLeft) }}
                </span>
              </div>
              <div
                v-if="contractState.daysLeft !== null"
                class="contract__bar"
                :data-tone="contractTone"
              >
                <span :style="{ width: `${contractProgress}%` }" />
              </div>
              <div class="contract__dates">
                <span>
                  البداية
                  <b>{{ formatDate(contract.startDate) }}</b>
                </span>
                <span>
                  النهاية
                  <b>{{
                    contract.endDate ? formatDate(contract.endDate) : "مفتوح"
                  }}</b>
                </span>
              </div>
            </template>
            <p v-else class="text-muted">لم يُسجَّل عقدك بعد.</p>
          </section>

          <TeamReviewsCard v-if="hasFeature(F.TALENT_MODULE)" />
          <template v-if="hasFeature(F.EMPLOYEES_MODULE)">
            <MyLettersCard />
            <MyCustodyCard />
          </template>
          <template v-if="hasFeature(F.TALENT_MODULE)">
            <MyReviewsCard />
            <MyTrainingCard />
          </template>
          <DelegationsCard />
        </div>

        <ProfileMoney v-show="tab === 'money'" />
        <EmployeeStatement v-if="tab === 'statement'" />
        <ProfileLeaves v-show="tab === 'time-off'" />

        <div
          v-if="hasFeature(F.ATTENDANCE_MODULE)"
          v-show="tab === 'attendance'"
          class="profile-stack"
        >
          <section id="attendance" class="card">
            <h3 class="card__title"><Clock :size="18" /> حضوري</h3>
            <EmployeeAttendance self />
          </section>
          <section id="attendance-requests" class="card">
            <h3 class="card__title">
              <ClipboardCheck :size="18" /> طلبات حضوري
            </h3>
            <MyAttendanceRequests />
          </section>
        </div>
      </template>

      <!-- شعار الشركة: لمدير الشركة — يُطبع على الفواتير والتقارير -->
      <section v-if="canEditLogo" id="company-logo" class="card company-logo">
        <h3 class="card__title"><Building2 :size="18" /> شعار الشركة</h3>
        <CompanyLogoPicker
          :model-value="company.branding?.logo ?? null"
          :disabled="savingLogo"
          hint="يظهر على الفواتير (A4 والإيصال الحراري) وتقارير الوردية وتقارير PDF. PNG أو JPG، ويُفضّل خلفية بيضاء أو شفافة."
          @update:model-value="saveLogo"
        />
        <p v-if="auth.logoFailed && !company.branding?.logo" class="form-error">
          تعذر رفع الشعار عند إنشاء الحساب — اختره مرة أخرى من هنا.
        </p>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ middleware: "auth" });

import { computed, nextTick, onMounted, ref, watch, type Component } from "vue";
import {
  Building2,
  CalendarDays,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileSignature,
  Info,
  KeyRound,
  RefreshCw,
  Wallet,
} from "lucide-vue-next";
import EmployeeAttendance from "@/components/attendance/EmployeeAttendance.vue";
import MyAttendanceRequests from "@/components/attendance/MyAttendanceRequests.vue";
import DelegationsCard from "@/components/requests/DelegationsCard.vue";
import MyCustodyCard from "@/components/custody/MyCustodyCard.vue";
import MyLettersCard from "@/components/letters/MyLettersCard.vue";
import TeamReviewsCard from "@/components/talent/TeamReviewsCard.vue";
import MyReviewsCard from "@/components/talent/MyReviewsCard.vue";
import MyTrainingCard from "@/components/talent/MyTrainingCard.vue";
import ChangePasswordModal from "@/components/profile/ChangePasswordModal.vue";
import ProfileIdentity from "@/components/profile/ProfileIdentity.vue";
import EmployeeStatement from "@/components/hr/EmployeeStatement.vue";
import ProfileMoney from "@/components/profile/ProfileMoney.vue";
import ProfileLeaves from "@/components/profile/ProfileLeaves.vue";
import { useAccess } from "@/composables/useAccess";
import { useRequestsStore } from "@/stores/requests";
import { useProfileStore } from "@/stores/profile";
import { useAuthStore } from "@/stores/auth";
import { useCompanyStore } from "@/stores/company";
import { useToast } from "../../composables/useToast";
import { contractStatus, dayOf, daysBetween } from "@/utils/contracts";
import { daysText } from "@/utils/leaves";

const store = useProfileStore();
const auth = useAuthStore();
const company = useCompanyStore();
const requests = useRequestsStore();
const { hasFeature, F } = useAccess();
const route = useRoute();
const router = useRouter();
const toast = useToast();

const employee = computed(() => store.data?.personal.employee ?? null);

// ─── شعار الشركة ──────────────────────────────────────────────────────────────
/** مدير الشركة وحده يغيّر شعارها (السيرفر يفرض نفس القاعدة) */
const canEditLogo = computed(() => auth.isSuperAdmin && !!auth.tenantId);
const savingLogo = ref(false);

/** يُحفظ فور اختياره (أو إزالته) */
const saveLogo = async (logo: string | null) => {
  savingLogo.value = true;
  try {
    if (logo) await company.setLogo(logo);
    else await company.removeLogo();
    auth.logoFailed = false;
    toast.success(logo ? "تم حفظ شعار الشركة" : "تمت إزالة الشعار");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ الشعار"));
  } finally {
    savingLogo.value = false;
  }
};

/** نافذة تغيير كلمة المرور (تُفتح أيضاً بـ ‎?tab=password) */
const passwordOpen = ref(false);

// ─── العقد ────────────────────────────────────────────────────────────────────
/** السيرفر يرسل الكائن دائماً: بلا معرّف = لا عقد */
const contract = computed(() =>
  store.data?.hr?.contract?.id ? store.data.hr.contract : null,
);
const contractState = computed(() => contractStatus(contract.value?.endDate));
const contractTone = computed(() =>
  contractState.value.state === "expired"
    ? "danger"
    : contractState.value.state === "due"
      ? "warning"
      : undefined,
);
const contractProgress = computed(() => {
  const start = dayOf(contract.value?.startDate);
  const end = dayOf(contract.value?.endDate);
  if (!start || !end) return 0;
  const total = daysBetween(start, end);
  if (total <= 0) return 100;
  const passed = daysBetween(start, companyToday());
  return Math.min(100, Math.max(0, Math.round((passed / total) * 100)));
});

// ─── الأقسام ──────────────────────────────────────────────────────────────────
type TabKey = "work" | "money" | "statement" | "time-off" | "attendance";
const tabs = computed(() =>
  [
    { key: "work" as TabKey, label: "عملي" },
    { key: "money" as TabKey, label: "مستحقاتي" },
    { key: "statement" as TabKey, label: "كشف حسابي" },
    { key: "time-off" as TabKey, label: "إجازاتي" },
    { key: "attendance" as TabKey, label: "حضوري" },
  ].filter(
    (t) =>
      (t.key !== "attendance" || hasFeature(F.ATTENDANCE_MODULE)) &&
      (t.key !== "statement" || hasFeature(F.PAYROLL_MODULE)),
  ),
);
const tab = ref<TabKey>("work");
const setTab = (key: TabKey) => {
  tab.value = key;
};
/** قسم الإشعار (‎?tab=) ← تبويبه؛ غير المذكور في «عملي» */
const SECTION_TAB: Record<string, TabKey> = {
  salary: "money",
  bonuses: "money",
  settlements: "money",
  advances: "money",
  leaves: "time-off",
  attendance: "attendance",
  "attendance-requests": "attendance",
};

interface Stat {
  key: string;
  label: string;
  value: string;
  hint?: string;
  icon: Component;
  tab: TabKey;
  tone?: "warning" | "danger";
}
const stats = computed<Stat[]>(() => {
  const data = store.data;
  if (!data) return [];
  const { salary } = data.financial;
  const balance = data.hr.leaveBalance;
  const open = store.pendingAdvancesCount + store.activeLoansCount;
  return [
    {
      key: "salary",
      label: "راتبي",
      value: salary ? formatCurrency(salary.total) : "لم يُسجَّل",
      icon: Wallet,
      tab: "money",
    },
    {
      key: "leaves",
      label: "رصيد إجازاتي",
      value: balance ? daysText(balance.remaining) : "بلا رصيد",
      icon: CalendarDays,
      tab: "time-off",
    },
    {
      key: "debt",
      label: "مديونيتي",
      value: store.totalDebt ? formatCurrency(store.totalDebt) : "لا شيء",
      hint: open ? `سلف وقروض: ${open}` : undefined,
      icon: CreditCard,
      tab: "money",
    },
    {
      key: "contract",
      label: "عقدي",
      value: contract.value ? contractState.value.label : "لم يُسجَّل",
      hint: contract.value?.endDate
        ? `حتى ${formatDate(contract.value.endDate)}`
        : undefined,
      icon: FileSignature,
      tab: "work",
      tone: contract.value ? contractTone.value : undefined,
    },
  ];
});

const refreshData = async () => {
  try {
    await store.refreshProfile();
    toast.success("تم تحديث البيانات بنجاح");
  } catch (e) {
    toast.error(getErrorMessage(e, "فشل تحديث البيانات"));
  }
};

/** ‎?tab=salary|settlements|leaves|contract|attendance|delegations: القسم المقصود (من إشعار) */
const focusSection = async () => {
  const section = route.query.tab;
  if (section === "password") {
    passwordOpen.value = !auth.supportTenant;
    // مرة واحدة: لا تعود النافذة مع تحميل الملف أو إعادة تحميل الصفحة
    void router.replace({ query: { ...route.query, tab: undefined } });
    return;
  }
  if (typeof section !== "string" || !store.data) return;
  setTab(SECTION_TAB[section] ?? "work");
  await nextTick();
  // «تفويضاتي» تظهر بعد تحميلها
  for (let i = 0; i < 20; i++) {
    const el = document.getElementById(section);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("is-focused");
      setTimeout(() => el.classList.remove("is-focused"), 2500);
      return;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
};
watch(() => [route.query.tab, !!store.data], focusSection);

// الطلب قُرّر أو سُحب من الدرج: الملف يتحدث
watch(
  () => requests.version,
  () => store.refreshProfile().catch(() => undefined),
);

const loadError = ref("");
const load = async () => {
  loadError.value = "";
  try {
    await store.fetchProfile();
  } catch (e) {
    loadError.value = getErrorMessage(e, "تعذر تحميل ملفك");
  }
};

onMounted(() => {
  void focusSection();
  if (!store.isLoaded) void load();
  if (canEditLogo.value) void company.fetchBranding();
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.card.is-focused {
  border-color: $stb-accent;
  box-shadow: 0 0 0 3px $stb-focus-ring;
}

.card__title {
  @include flex(row, center, flex-start, $space-2);

  > svg {
    color: $stb-accent;
    flex-shrink: 0;
  }
}

.profile-actions {
  gap: $space-2;
  flex-wrap: wrap;
}

.profile-note {
  @include flex(row, center, flex-start, $space-2);
  margin: 0 0 $space-4;
  font-size: $font-size-sm;
  color: $stb-text-muted;

  svg {
    flex-shrink: 0;
  }
}

.profile-stack {
  display: grid;
  gap: $space-4;

  > .card {
    margin: 0;
    min-width: 0;
  }
}

.company-logo {
  margin-top: $space-4;

  .card__title {
    margin-bottom: $space-3;
  }
}

.glance {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: $space-3;
  margin-bottom: $space-5;

  &__item {
    @include flex(row, center, flex-start, $space-3);
    padding: $space-4;
    border: 1px solid $stb-border;
    border-radius: $radius-lg;
    background: $stb-surface-2;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
    transition: border-color $transition-fast;

    &:hover {
      border-color: $stb-accent;
    }
    &[data-tone] {
      .glance__icon {
        background: var(--tone-soft);
        color: var(--tone);
      }
      strong {
        color: var(--tone);
      }
    }
  }
  &__icon {
    @include flex(row, center, center);
    flex-shrink: 0;
    width: 38px;
    height: 38px;
    border-radius: $radius-md;
    background: $stb-brand-soft;
    color: $stb-accent;
  }
  &__text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;

    small {
      font-size: $font-size-xs;
      color: $stb-text-muted;
    }
    strong {
      font-size: $font-size-lg;
      font-weight: 600;
      color: $stb-text-primary;
      overflow-wrap: anywhere;
    }
  }

  @include respond-to("lg") {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @include respond-to("sm") {
    gap: $space-2;

    &__item {
      flex-direction: column;
      align-items: flex-start;
      gap: $space-2;
      padding: $space-3;
    }
    &__text strong {
      font-size: $font-size-base;
    }
  }
}

.contract {
  &__state {
    @include flex(row, center, flex-start, $space-3);
    margin-top: $space-3;
    font-size: $font-size-sm;
  }
  &__bar {
    --tone: #{$stb-accent};
    height: 6px;
    margin: $space-3 0;
    border-radius: $radius-full;
    background: $stb-surface-3;
    overflow: hidden;

    &[data-tone="warning"] {
      --tone: #{$stb-warning};
    }
    &[data-tone="danger"] {
      --tone: #{$stb-danger};
    }
    span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: var(--tone);
    }
  }
  &__dates {
    @include flex(row, center, space-between, $space-3);
    margin-top: $space-2;
    font-size: $font-size-sm;
    color: $stb-text-muted;

    b {
      color: $stb-text-primary;
    }
  }
}
</style>
