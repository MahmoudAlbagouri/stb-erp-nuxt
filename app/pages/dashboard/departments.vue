<!--
  pages/dashboard/departments.vue — الأقسام في مكان واحد: الاسم واللون ورئيس كل
  قسم وهل يستطيع أن يعتمد، ومن بلا مدير مباشر، والتوزيع التلقائي.
-->
<template>
  <div class="page-container depts">
    <div class="page-header">
      <div class="page-header__title">
        <h1>الأقسام</h1>
        <p>رئيس كل قسم، ومن يصله طلب موظفيه، وجاهزيته للاعتماد</p>
      </div>
      <div class="page-header__actions">
        <HrViewSwitch v-model="view" />
        <button
          v-if="can(P.DEPARTMENT_CREATE)"
          class="btn btn--primary"
          @click="openForm()"
        >
          <Plus :size="18" /> قسم جديد
        </button>
      </div>
    </div>

    <div v-if="!overview" class="empty-state">
      <span v-if="!loadError" class="spinner spinner--lg" />
      <p v-else>{{ loadError }}</p>
    </div>

    <template v-else>
      <!-- حالة خيار الشركة: من يعتمد طلبات القسم -->
      <section
        class="card depts__policy"
        :class="{ 'is-on': overview.departmentHeadApproves }"
      >
        <div>
          <strong>
            اعتماد رئيس القسم:
            {{ overview.departmentHeadApproves ? "مفعّل" : "غير مفعّل" }}
          </strong>
          <p v-if="overview.departmentHeadApproves">
            كل رئيس قسم يعرض طلبات موظفي قسمه ويعتمدها — قسمه فقط — ويصله طلب من
            لا مدير مباشر له. يراها في «مركز الطلبات» وفي تطبيق الموظف (تبويب
            الإدارة).
          </p>
          <p v-else>
            رؤساء الأقسام هنا للهيكل فقط: لا يعتمدون إلا طلبات من هم مديرهم
            المباشر. فعّل الخيار ليعتمد كل رئيس طلبات قسمه.
          </p>
        </div>
        <NuxtLink
          v-if="can(P.HR_SETTINGS_MANAGE)"
          to="/dashboard/hr-settings"
          class="btn btn--outline btn--sm"
        >
          {{ overview.departmentHeadApproves ? "الإعدادات" : "تفعيل الخيار" }}
        </NuxtLink>
      </section>

      <div v-if="overview.departments.length" class="depts__summary">
        <span class="badge badge--active">
          {{ summary.ready }} برئيس يعتمد
        </span>
        <span v-if="summary.blocked" class="badge badge--pending">
          {{ summary.blocked }} رئيسه لا يستطيع الاعتماد
        </span>
        <span v-if="summary.missing" class="badge badge--inactive">
          {{ summary.missing }} بلا رئيس
        </span>
        <span
          v-if="overview.departmentHeadApproves && summary.unrouted"
          class="doc-hint"
        >
          {{ summary.unrouted }} موظف بلا مدير مباشر في هذه الأقسام: طلباتهم
          تذهب لأصحاب صلاحية الاعتماد
        </span>
      </div>

      <div v-if="!overview.departments.length" class="empty-state card">
        <p>لا أقسام بعد. أضف قسماً، أو أضفه من نموذج الموظف.</p>
      </div>

      <div v-else class="card doc-table-card" :class="{ 'is-cards': view === 'cards' }">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>القسم</th>
                <th>رئيس القسم</th>
                <th>الحالة</th>
                <th>الموظفون</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(d, i) in overview.departments" :key="d.id">
                <td>
                  <span class="depts__name">
                    <i :style="{ background: colorOf(d, i) }" />
                    {{ d.name }}
                  </span>
                </td>
                <td>
                  <select
                    v-if="canManageHeads"
                    class="form-select depts__head"
                    :aria-label="`رئيس ${d.name}`"
                    :value="d.head?.employeeId ?? ''"
                    :disabled="savingId === d.id"
                    @change="
                      changeHead(
                        d,
                        ($event.target as HTMLSelectElement).value || null,
                      )
                    "
                  >
                    <option value="">بلا رئيس</option>
                    <option
                      v-if="d.head && !candidateIds.has(d.head.employeeId)"
                      :value="d.head.employeeId"
                    >
                      {{ d.head.fullName }}
                    </option>
                    <optgroup
                      v-if="membersOf(d.id).length"
                      label="من موظفي القسم"
                    >
                      <option
                        v-for="c in membersOf(d.id)"
                        :key="c.id"
                        :value="c.id"
                      >
                        {{ c.fullName }}{{ c.jobTitle ? ` — ${c.jobTitle}` : "" }}
                      </option>
                    </optgroup>
                    <optgroup label="باقي الموظفين">
                      <option
                        v-for="c in othersOf(d.id)"
                        :key="c.id"
                        :value="c.id"
                      >
                        {{ c.fullName }}{{ c.jobTitle ? ` — ${c.jobTitle}` : "" }}
                      </option>
                    </optgroup>
                  </select>
                  <div v-else class="doc-cell">
                    <span class="doc-cell__main">
                      {{ d.head?.fullName ?? "—" }}
                    </span>
                    <span v-if="d.head?.jobTitle" class="doc-cell__sub">
                      {{ d.head.jobTitle }}
                    </span>
                  </div>
                </td>
                <td>
                  <span
                    v-if="!d.head"
                    class="badge badge--inactive"
                    title="طلبات من بلا مدير مباشر في هذا القسم تذهب لأصحاب صلاحية الاعتماد"
                  >
                    بلا رئيس
                  </span>
                  <span v-else-if="d.head.canDecide" class="badge badge--active">
                    يستطيع الاعتماد
                  </span>
                  <div v-else class="doc-cell">
                    <span class="badge badge--pending">
                      {{ HEAD_ISSUE_LABEL[d.head.issue!] }}
                    </span>
                    <NuxtLink
                      :to="`/dashboard/employees/${d.head.employeeId}`"
                      class="doc-cell__sub depts__fix"
                    >
                      {{ HEAD_ISSUE_FIX[d.head.issue!] }}
                    </NuxtLink>
                  </div>
                </td>
                <td>
                  <div class="doc-cell">
                    <span class="doc-cell__main">{{ d.employeesCount }}</span>
                    <span
                      v-if="d.withoutManagerCount"
                      class="doc-cell__sub"
                      title="طلباتهم لرئيس القسم إن فُعّل الخيار، وإلا لأصحاب صلاحية الاعتماد"
                    >
                      {{ d.withoutManagerCount }} بلا مدير مباشر
                    </span>
                  </div>
                </td>
                <td>
                  <div class="doc-actions">
                    <AuditButton
                      entity="department"
                      :entity-id="d.id"
                      :name="d.name"
                      icon-only
                    />
                    <button
                      v-if="can(P.DEPARTMENT_UPDATE)"
                      class="btn btn--sm btn--ghost"
                      @click="openForm(d, i)"
                    >
                      <Pencil :size="14" /> تعديل
                    </button>
                    <button
                      v-if="can(P.DEPARTMENT_DELETE)"
                      class="btn btn--sm btn--danger btn--icon"
                      :disabled="d.linkedCount > 0"
                      :title="
                        d.linkedCount
                          ? `فيه ${d.linkedCount} موظف: انقلهم لقسم آخر أولاً`
                          : 'حذف'
                      "
                      @click="deleteTarget = d"
                    >
                      <Trash2 :size="14" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <details class="card depts__guide">
        <summary>كيف يصل طلب الموظف لمن يعتمده؟</summary>
        <ol>
          <li>
            <strong>المدير المباشر</strong> (من الهيكل التنظيمي) هو أول من يعتمد
            دائماً، ثم من فوقه في الدورة المتتابعة.
          </li>
          <li>
            <strong>رئيس القسم</strong> — إن فُعّل الخيار في إعدادات الموارد
            البشرية: يعتمد طلبات قسمه، ويصله طلب من لا مدير مباشر له.
          </li>
          <li>
            <strong>صاحب صلاحية الاعتماد</strong> في دوره (مثل «اعتماد
            الإجازات»): يعتمد طلبات <em>كل الشركة</em> (أو فروعه إن كان مقيّداً
            بفروع) لا قسماً واحداً، ويبقى له الاعتماد النهائي.
          </li>
        </ol>
        <p class="doc-hint">
          رئيس القسم يحتاج حساب دخول نشطاً ليرى الطلبات ويقرر فيها، ولا يحتاج
          صلاحية اعتماد في دوره. وطلبه هو نفسه يذهب لمديره المباشر أو لأصحاب
          الصلاحية.
        </p>
      </details>

      <DepartmentAutoAssign v-if="canManageHeads" @done="refresh" />
    </template>

    <!-- ══ نموذج القسم ══ -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="form.open" class="modal-overlay" @click.self="closeForm">
          <div class="modal doc-modal doc-modal--sm">
            <div class="modal__header">
              <h3>{{ form.id ? "تعديل قسم" : "قسم جديد" }}</h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="closeForm"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="doc-form" @submit.prevent="submit">
              <div class="form-group">
                <label>اسم القسم *</label>
                <input
                  v-model.trim="form.name"
                  class="form-input"
                  required
                  maxlength="100"
                  placeholder="مثال: المبيعات"
                />
              </div>
              <div class="form-group">
                <label>لونه في الهيكل التنظيمي</label>
                <div class="depts__color">
                  <input
                    v-model="form.color"
                    type="color"
                    :disabled="form.autoColor"
                    aria-label="اللون"
                  />
                  <label class="checkbox-label">
                    <input v-model="form.autoColor" type="checkbox" />
                    <span>تلقائي</span>
                  </label>
                </div>
              </div>
              <small v-if="!form.id" class="doc-hint">
                بعد الإضافة اختر رئيس القسم من الجدول، وانسب إليه موظفيه من نموذج
                الموظف.
              </small>
              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="closeForm">
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :class="{ 'btn--loading': form.saving }"
                  :disabled="form.saving"
                >
                  {{ form.id ? "حفظ" : "إضافة القسم" }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <ConfirmDialog
      :model-value="!!deleteTarget"
      title="حذف القسم"
      :message="`هل تريد حذف القسم '${deleteTarget?.name}'؟`"
      confirm-text="حذف"
      :loading="deleting"
      @update:model-value="(open: boolean) => !open && (deleteTarget = null)"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { computed, onMounted, reactive, ref } from "vue";
import { Pencil, Plus, Trash2, X } from "lucide-vue-next";
import DepartmentAutoAssign from "@/components/departments/DepartmentAutoAssign.vue";
import { useDepartmentsStore } from "@/stores/departments";
import { useOrgChartStore } from "@/stores/orgChart";
import { useEmployeesStore } from "@/stores/employees";
import { useAccess } from "@/composables/useAccess";
import { useTheme } from "@/composables/useTheme";
import { useToast } from "@/composables/useToast";
import { chartPalette } from "@/utils/charts";
import {
  HEAD_ISSUE_FIX,
  HEAD_ISSUE_LABEL,
  headsSummary,
} from "@/utils/departments";
import type { DepartmentOverview } from "@/types/hr";

definePageMeta({ middleware: "auth" });

const view = useViewMode("departments");

const store = useDepartmentsStore();
const toast = useToast();
const { can, hasFeature, teamScoped, P, F } = useAccess();
const { theme } = useTheme();

const overview = computed(() => store.overview);
const loadError = ref("");
const summary = computed(() =>
  overview.value
    ? headsSummary(overview.value)
    : { total: 0, ready: 0, blocked: 0, missing: 0, unrouted: 0 },
);

const refresh = async () => {
  try {
    await store.fetchOverview();
  } catch (e) {
    loadError.value = getErrorMessage(e, "تعذر تحميل الأقسام");
  }
};

// ─── الألوان: نفس ألوان الهيكل التنظيمي (بالترتيب الأبجدي) ───
const palette = computed(() => chartPalette(theme.value));
const colorOf = (d: DepartmentOverview, index: number) =>
  d.color ?? palette.value.series[index % palette.value.series.length]!;

// ─── رئيس القسم: من يُرشَّح ومن يحق له التعيين ───
interface Candidate {
  id: string;
  fullName: string;
  jobTitle: string | null;
  departmentId: string | null;
}

// رؤساء الأقسام والتوزيع التلقائي على مستوى الشركة: لا لنطاق «فريقه فقط»
const canManageHeads = computed(
  () =>
    !teamScoped.value &&
    can(P.ORG_CHART_MANAGE) &&
    hasFeature(F.EMPLOYEES_MODULE) &&
    (can(P.ORG_CHART_VIEW) || can(P.EMPLOYEE_VIEW)),
);
const candidates = ref<Candidate[]>([]);
const candidateIds = computed(() => new Set(candidates.value.map((c) => c.id)));
const membersOf = (departmentId: string) =>
  candidates.value.filter((c) => c.departmentId === departmentId);
const othersOf = (departmentId: string) =>
  candidates.value.filter((c) => c.departmentId !== departmentId);

const loadCandidates = async () => {
  if (!canManageHeads.value) return;
  let list: Candidate[];
  if (can(P.ORG_CHART_VIEW)) {
    const org = useOrgChartStore();
    await org.fetch();
    list = org.nodes
      .filter((n) => n.status === "active")
      .map((n) => ({
        id: n.id,
        fullName: n.fullName,
        jobTitle: n.jobTitle,
        departmentId: n.departmentId,
      }));
  } else {
    const employees = useEmployeesStore();
    await employees.fetchAll();
    list = employees.employees
      .filter((e) => e.status === "active")
      .map((e) => ({
        id: e.id,
        fullName: e.fullName,
        jobTitle: e.jobTitle ?? null,
        departmentId: e.departmentId ?? null,
      }));
  }
  candidates.value = list.sort((a, b) =>
    a.fullName.localeCompare(b.fullName, "ar"),
  );
};

const savingId = ref<string | null>(null);
const changeHead = async (d: DepartmentOverview, managerId: string | null) => {
  savingId.value = d.id;
  try {
    await store.setHead(d.id, managerId);
    await refresh();
    const head = store.overview?.departments.find((x) => x.id === d.id)?.head;
    if (head && !head.canDecide) {
      toast.warning(
        `عُيّن ${head.fullName} رئيساً، لكنه ${HEAD_ISSUE_LABEL[head.issue!]}: لن يستطيع الاعتماد`,
      );
    } else {
      toast.success(managerId ? "عُيّن رئيس القسم" : "أُزيل رئيس القسم");
    }
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ رئيس القسم"));
    await refresh();
  } finally {
    savingId.value = null;
  }
};

// ─── إضافة وتعديل ───
const form = reactive({
  open: false,
  saving: false,
  id: null as string | null,
  name: "",
  color: "#4f46e5",
  autoColor: true,
});

const openForm = (d?: DepartmentOverview, index = 0) => {
  Object.assign(form, {
    open: true,
    saving: false,
    id: d?.id ?? null,
    name: d?.name ?? "",
    color: d ? colorOf(d, index) : "#4f46e5",
    autoColor: !d?.color,
  });
};
const closeForm = () => {
  if (!form.saving) form.open = false;
};

const submit = async () => {
  form.saving = true;
  try {
    const payload = {
      name: form.name,
      color: form.autoColor ? null : form.color,
    };
    if (form.id) await store.update(form.id, payload);
    else await store.create(payload);
    toast.success(form.id ? "حُفظ القسم" : "أُضيف القسم");
    form.open = false;
    await refresh();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ القسم"));
  } finally {
    form.saving = false;
  }
};

// ─── الحذف ───
const deleteTarget = ref<DepartmentOverview | null>(null);
const deleting = ref(false);
const doDelete = async () => {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await store.remove(deleteTarget.value.id);
    toast.success("حُذف القسم");
    deleteTarget.value = null;
    await refresh();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حذف القسم"));
  } finally {
    deleting.value = false;
  }
};

onMounted(async () => {
  await refresh();
  loadCandidates().catch((e) =>
    toast.error(getErrorMessage(e, "تعذر تحميل الموظفين")),
  );
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-2;
}

.depts {
  display: flex;
  flex-direction: column;
  gap: $space-4;

  &__policy {
    @include flex(row, center, space-between, $space-4);
    padding: $space-4 $space-5;
    border-inline-start: 3px solid $stb-text-muted;

    &.is-on {
      border-inline-start-color: $stb-success;
    }

    p {
      margin: $space-1 0 0;
      color: $stb-text-secondary;
      font-size: $font-size-sm;
    }
  }

  &__summary {
    @include flex(row, center, flex-start, $space-2);
    flex-wrap: wrap;
  }

  &__name {
    @include flex(row, center, flex-start, $space-2);
    font-weight: 500;

    i {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex-shrink: 0;
    }
  }

  &__head {
    min-width: 220px;
  }

  &__fix {
    max-width: 260px;
    color: $stb-text-muted;
    white-space: normal;

    &:hover {
      color: $stb-accent;
    }
  }

  &__guide {
    padding: $space-4 $space-5;

    summary {
      cursor: pointer;
      font-weight: 600;
    }

    ol {
      margin: $space-3 0;
      padding-inline-start: $space-5;
      font-size: $font-size-sm;
      line-height: 1.9;
    }
  }

  &__color {
    @include flex(row, center, flex-start, $space-3);

    input[type="color"] {
      width: 40px;
      height: 32px;
      padding: 0;
      border: 1px solid $stb-border-light;
      border-radius: $radius-sm;
      background: none;
      cursor: pointer;
    }
  }
}
</style>
