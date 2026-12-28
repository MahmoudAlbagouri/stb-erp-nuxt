<!--
  الموظفون: جدول أو بطاقات (يتذكر الجهاز الاختيار)، والبحث والفلاتر فورية على
  القائمة المحمّلة وتبقى في الرابط. الحذف من ملف الموظف لا من هنا.
-->
<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>الموظفون</h1>
        <p>بيانات الموظفين وعقودهم ومستنداتهم</p>
      </div>
      <div class="page-header__actions">
        <button
          v-for="type in EXPORTS"
          :key="type.key"
          v-can="'export_employees'"
          v-feature="'reports_export'"
          class="btn btn--outline"
          :disabled="!!exporting"
          :title="
            list.isFiltered
              ? `تصدير المعروض (${list.total})`
              : 'تصدير كل الموظفين'
          "
          @click="handleExport(type.key)"
        >
          <span v-if="exporting === type.key" class="spinner spinner--sm" />
          <component :is="type.icon" v-else :size="18" />
          <span>{{ type.label }}</span>
        </button>
        <button
          v-can="'onboard_employee'"
          v-quota="'max_employees'"
          class="btn btn--primary"
          @click="showOnboarding = true"
        >
          <UserPlus :size="18" />
          <span>إضافة موظف</span>
        </button>
      </div>
    </div>

    <!-- الأعداد من كل الموظفين، والضغط يفلتر -->
    <div class="doc-tabs" role="tablist" aria-label="حالة الموظف">
      <button
        v-for="tab in statusTabs"
        :key="tab.value"
        type="button"
        role="tab"
        class="doc-tab"
        :class="{ 'is-active': list.filters.status === tab.value }"
        :aria-selected="list.filters.status === tab.value"
        @click="list.filters.status = tab.value"
      >
        {{ tab.label }} <small>{{ tab.count }}</small>
      </button>
    </div>

    <HrListToolbar
      :list="list"
      placeholder="الاسم، الكود، الهوية، الجوال أو المسمى..."
    >
      <select
        v-model="list.filters.department"
        class="form-select"
        aria-label="القسم"
      >
        <option value="">كل الأقسام</option>
        <option
          v-for="dept in departmentsStore.departments"
          :key="dept.id"
          :value="dept.id"
        >
          {{ dept.name }}
        </option>
      </select>
      <button
        type="button"
        class="btn btn--ghost"
        :aria-expanded="showMore"
        @click="showMore = !showMore"
      >
        <SlidersHorizontal :size="16" /> فلاتر أكثر
        <span v-if="moreCount">({{ moreCount }})</span>
      </button>
      <template #actions>
        <div class="view-switch" role="group" aria-label="طريقة العرض">
          <button
            v-for="option in VIEWS"
            :key="option.key"
            type="button"
            class="btn btn--icon btn--ghost"
            :class="{ 'is-active': view === option.key }"
            :aria-pressed="view === option.key"
            :title="option.label"
            @click="setView(option.key)"
          >
            <component :is="option.icon" :size="16" />
          </button>
        </div>
      </template>
    </HrListToolbar>

    <div v-if="showMore" class="more-filters">
      <select
        v-if="branchesStore.hasMany"
        v-model="list.filters.branch"
        class="form-select"
        aria-label="الفرع"
      >
        <option value="">كل الفروع</option>
        <option
          v-for="branch in branchesStore.options"
          :key="branch.id"
          :value="branch.id"
        >
          {{ branch.name }}
        </option>
      </select>
      <select
        v-model="list.filters.nationality"
        class="form-select"
        aria-label="الجنسية"
      >
        <option value="">كل الجنسيات</option>
        <option v-for="o in nationalityOptions" :key="o.value" :value="o.value">
          {{ o.label }}
        </option>
      </select>
      <select
        v-model="list.filters.shift"
        class="form-select"
        aria-label="وقت الدوام"
      >
        <option value="">كل أوقات الدوام</option>
        <option
          v-for="shift in shiftsStore.shifts"
          :key="shift.id"
          :value="shift.id"
        >
          {{ shift.name }}
        </option>
      </select>
      <select
        v-model="list.filters.contract"
        class="form-select"
        aria-label="العقد"
      >
        <option value="">العقد: الكل</option>
        <option value="yes">له عقد</option>
        <option value="no">بلا عقد</option>
      </select>
      <select
        v-model="list.filters.account"
        class="form-select"
        aria-label="حساب الدخول"
      >
        <option value="">حساب الدخول: الكل</option>
        <option value="yes">له حساب</option>
        <option value="no">بلا حساب</option>
      </select>
      <select
        v-model="list.filters.residency"
        class="form-select"
        :aria-label="residencyLabel"
      >
        <option value="">{{ residencyLabel }}: الكل</option>
        <option value="soon">تنتهي خلال 60 يوماً</option>
      </select>
    </div>

    <div v-if="store.loading && !store.employees.length" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>

    <div v-else-if="store.error && !store.employees.length" class="card">
      <div class="empty-state">
        <div class="empty-state__title">تعذر تحميل الموظفين</div>
        <div class="empty-state__text">{{ store.error }}</div>
        <button class="btn btn--outline mt-4" @click="store.fetchAll()">
          إعادة المحاولة
        </button>
      </div>
    </div>

    <div v-else-if="!store.employees.length" class="card">
      <div class="empty-state">
        <Users :size="40" class="empty-icon" />
        <div class="empty-state__title">لا يوجد موظفون بعد</div>
        <div class="empty-state__text">ابدأ بإضافة أول موظف في شركتك</div>
        <button
          v-can="'onboard_employee'"
          v-quota="'max_employees'"
          class="btn btn--primary mt-4"
          @click="showOnboarding = true"
        >
          <UserPlus :size="16" /> إضافة موظف
        </button>
      </div>
    </div>

    <HrNoResults v-else-if="!list.total" :list="list" />

    <!-- ═ جدول ═ -->
    <div v-else-if="view === 'table'" class="card table-card">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الموظف</th>
              <th>الوظيفة</th>
              <th v-if="branchesStore.hasMany">الفرع</th>
              <th>الجوال</th>
              <th>العقد</th>
              <th>الحالة</th>
              <th class="actions-col"><span class="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="emp in list.rows"
              :key="emp.id"
              class="emp-row"
              @click="openDetail(emp)"
            >
              <td>
                <div class="emp-who">
                  <EmployeeAvatar :name="emp.fullName" :photo="emp.photo" />
                  <div>
                    <NuxtLink
                      :to="`/dashboard/employees/${emp.id}`"
                      class="emp-who__name"
                      @click.stop
                      >{{ emp.fullName }}</NuxtLink
                    >
                    <small>{{ emp.employeeCode }}</small>
                  </div>
                </div>
              </td>
              <td>
                {{ emp.jobTitle || "—" }}
                <small v-if="emp.department" class="cell-sub">{{
                  emp.department.name
                }}</small>
              </td>
              <td v-if="branchesStore.hasMany">{{ emp.branch?.name ?? "—" }}</td>
              <td>
                <span dir="ltr">{{ emp.phone || "—" }}</span>
              </td>
              <td>
                {{ contractText(emp) }}
                <small v-if="residencyNote(emp)" class="cell-sub text-warning">{{
                  residencyNote(emp)
                }}</small>
              </td>
              <td>
                <span :class="`badge badge--${emp.status}`">{{
                  STATUS_LABEL[emp.status] ?? emp.status
                }}</span>
              </td>
              <td class="actions-col" @click.stop>
                <button
                  v-can="'update_employee'"
                  class="btn btn--ghost btn--sm"
                  @click="openEdit(emp)"
                >
                  <Pencil :size="14" /> تعديل
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ═ بطاقات ═ -->
    <div v-else class="emp-grid">
      <article
        v-for="emp in list.rows"
        :key="emp.id"
        class="card emp-card"
        @click="openDetail(emp)"
      >
        <div class="emp-who">
          <EmployeeAvatar :name="emp.fullName" :photo="emp.photo" />
          <div>
            <NuxtLink
              :to="`/dashboard/employees/${emp.id}`"
              class="emp-who__name"
              @click.stop
              >{{ emp.fullName }}</NuxtLink
            >
            <small>{{ emp.employeeCode }}</small>
          </div>
          <span :class="`badge badge--${emp.status}`">{{
            STATUS_LABEL[emp.status] ?? emp.status
          }}</span>
        </div>
        <p>
          {{
            [
              emp.jobTitle,
              emp.department?.name,
              branchesStore.hasMany ? emp.branch?.name : "",
            ]
              .filter(Boolean)
              .join(" · ") || "بلا مسمى وظيفي"
          }}
        </p>
        <p v-if="emp.phone">
          <span dir="ltr">{{ emp.phone }}</span>
        </p>
        <p v-if="residencyNote(emp)" class="text-warning">
          {{ residencyNote(emp) }}
        </p>
        <div class="emp-card__foot" @click.stop>
          <span>{{ contractText(emp) }}</span>
          <button
            v-can="'update_employee'"
            class="btn btn--ghost btn--sm"
            @click="openEdit(emp)"
          >
            <Pencil :size="14" /> تعديل
          </button>
        </div>
      </article>
    </div>

    <DocPager
      v-if="list.total"
      :total="list.total"
      :page="list.page"
      :total-pages="list.totalPages"
      label="موظف"
      @change="list.page = $event"
    />

    <OnboardingModal v-model="showOnboarding" @created="onEmployeeCreated" />
    <EmployeeEditModal v-model="showEdit" :employee="editing" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Pencil,
  Rows3,
  SlidersHorizontal,
  UserPlus,
  Users,
} from "lucide-vue-next";
import DocPager from "@/components/global/DocPager.vue";
import EmployeeAvatar from "@/components/global/EmployeeAvatar.vue";
import EmployeeEditModal from "@/components/employees/EmployeeEditModal.vue";
import OnboardingModal from "@/components/employees/OnboardingModal.vue";
import HrListToolbar from "@/components/hr/HrListToolbar.vue";
import HrNoResults from "@/components/hr/HrNoResults.vue";
import { useBranchesStore } from "@/stores/branches";
import { useDepartmentsStore } from "@/stores/departments";
import { useEmployeesStore } from "@/stores/employees";
import { useShiftsStore } from "@/stores/shifts";
import { useToast } from "@/composables/useToast";
import { contractStatus, daysBetween } from "@/utils/contracts";
import type { Employee, OnboardingResult } from "@/types";

definePageMeta({ middleware: "auth" });

const RESIDENCY_ALERT_DAYS = 60;
const EXPORTS = [
  { key: "excel", label: "Excel", icon: FileSpreadsheet },
  { key: "pdf", label: "PDF", icon: FileText },
] as const;
const VIEWS = [
  { key: "table", label: "جدول", icon: Rows3 },
  { key: "cards", label: "بطاقات", icon: LayoutGrid },
] as const;
const STATUS_LABEL: Record<string, string> = {
  active: "نشط",
  inactive: "غير نشط",
  terminated: "منتهي الخدمة",
};

const store = useEmployeesStore();
const departmentsStore = useDepartmentsStore();
const branchesStore = useBranchesStore();
const shiftsStore = useShiftsStore();
const toast = useToast();
const { nationalityOptions, residencyLabel } = useLabor();

/** الأيام الباقية على الإقامة (سالبة = انتهت)، وnull بلا تاريخ */
const residencyDays = (emp: Employee) =>
  emp.iqamaExpiryDate
    ? daysBetween(companyToday(), emp.iqamaExpiryDate.slice(0, 10))
    : null;
const yesNo = (has: boolean, value: string) => has === (value === "yes");

const list = useListView(() => store.employees, {
  search: (emp) => {
    const fields = employeeSearch(emp);
    return { ...fields, exact: [...fields.exact, emp.nationalId] };
  },
  filters: {
    status: (emp, value) => emp.status === value,
    department: (emp, value) => emp.department?.id === value,
    branch: (emp, value) => emp.branchId === value,
    nationality: (emp, value) => emp.nationalityType === value,
    shift: (emp, value) => emp.shiftId === value,
    contract: (emp, value) => yesNo(!!emp.contract, value),
    account: (emp, value) => yesNo(!!emp.user, value),
    residency: (emp) => {
      const days = residencyDays(emp);
      return days !== null && days >= 0 && days <= RESIDENCY_ALERT_DAYS;
    },
  },
});

const statusTabs = computed(() => [
  { value: "", label: "الكل", count: store.employees.length },
  ...Object.entries(STATUS_LABEL).map(([value, label]) => ({
    value,
    label,
    count: store.employees.filter((emp) => emp.status === value).length,
  })),
]);

const MORE = [
  "branch",
  "nationality",
  "shift",
  "contract",
  "account",
  "residency",
] as const;
const moreCount = computed(
  () => MORE.filter((key) => !!list.filters[key]).length,
);
const showMore = ref(moreCount.value > 0);

// ─── طريقة العرض: يتذكرها الجهاز ───
const VIEW_KEY = "stb:employees-view";
type View = (typeof VIEWS)[number]["key"];
const view = ref<View>("table");
const setView = (value: View) => {
  view.value = value;
  try {
    localStorage.setItem(VIEW_KEY, value);
  } catch {
    // تخزين المتصفح ممنوع: يبقى الاختيار لهذه الزيارة
  }
};

const contractText = (emp: Employee) => {
  if (!emp.contract) return "بلا عقد";
  return emp.contract.endDate
    ? `${contractStatus(emp.contract.endDate).label} حتى ${formatDate(emp.contract.endDate)}`
    : "عقد مفتوح";
};
const residencyNote = (emp: Employee) => {
  const days = residencyDays(emp);
  if (days === null || days > RESIDENCY_ALERT_DAYS) return "";
  const date = formatDate(emp.iqamaExpiryDate!);
  return days < 0
    ? `${residencyLabel.value} انتهت ${date}`
    : `${residencyLabel.value} تنتهي ${date}`;
};

const openDetail = (emp: Employee) =>
  navigateTo(`/dashboard/employees/${emp.id}`);

const showEdit = ref(false);
const editing = ref<Employee | null>(null);
const openEdit = (emp: Employee) => {
  editing.value = emp;
  showEdit.value = true;
};

const showOnboarding = ref(false);
const onEmployeeCreated = async (_result: OnboardingResult) => {
  showOnboarding.value = false;
  await store.fetchAll();
};

/** المعروض إن كان مفلتراً، وإلا كل الموظفين */
const exporting = ref<"excel" | "pdf" | null>(null);
const handleExport = async (type: "excel" | "pdf") => {
  exporting.value = type;
  try {
    const { filters } = list;
    const flag = (value: string) => (value ? value === "yes" : undefined);
    if (list.isFiltered) {
      await store.exportFiltered(type, {
        search: list.query.trim() || undefined,
        status: filters.status || undefined,
        departmentId: filters.department || undefined,
        branchId: filters.branch || undefined,
        nationalityType: filters.nationality || undefined,
        shiftId: filters.shift || undefined,
        hasContract: flag(filters.contract),
        hasUser: flag(filters.account),
        iqamaExpiringSoon: filters.residency ? true : undefined,
      });
    } else {
      await store.exportData(type);
    }
    toast.success("تم التصدير");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر التصدير"));
  } finally {
    exporting.value = null;
  }
};

onMounted(() => {
  try {
    if (localStorage.getItem(VIEW_KEY) === "cards") view.value = "cards";
  } catch {
    // تخزين المتصفح ممنوع: الجدول هو الافتراضي
  }
  store.fetchAll();
  departmentsStore.fetchAll();
  branchesStore.fetchOptions();
  shiftsStore.fetchAll();
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
}

.doc-tab small {
  margin-inline-start: $space-1;
  color: $stb-text-muted;
}

.view-switch {
  display: flex;
  gap: 2px;

  .is-active {
    color: $stb-text-primary;
    background: $stb-surface-3;
  }
}

.more-filters {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
  gap: $space-2;
  margin-bottom: $space-4;
}

.emp-row,
.emp-card {
  cursor: pointer;
}

.emp-who {
  display: flex;
  align-items: center;
  gap: $space-3;

  > div {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  small {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }

  &__name {
    font-weight: 500;
    color: $stb-text-primary;

    &:hover {
      color: $stb-accent;
    }
  }
}

.cell-sub {
  display: block;
  font-size: $font-size-xs;
  color: $stb-text-muted;
}

.actions-col {
  width: 1%;
  white-space: nowrap;
}

.emp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
  gap: $space-4;
}

.emp-card {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  padding: $space-4;

  &:hover {
    border-color: $stb-line-strong;
  }

  p {
    margin: 0;
    font-size: $font-size-sm;
    color: $stb-text-secondary;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: auto;
    padding-top: $space-2;
    border-top: 1px solid $stb-border;
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
}

.emp-card p.text-warning,
.text-warning {
  color: $stb-warning;
}
</style>
