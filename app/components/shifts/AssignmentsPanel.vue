<!--
  تعيين الدوام: وردية أو دورة تناوب لموظف أو أكثر من تاريخ سريان. ما قبل
  التاريخ يبقى على دوامه السابق في التقارير والمسيرات. وسجل دوام كل موظف: ما
  يسري اليوم، وما خُطِّط (يُحذف قبل بدئه)، وما مضى (يُصحَّح بتعيين جديد).
-->
<template>
  <div class="assign">
    <section v-can="'assign_shifts'" class="card section">
      <h3><CalendarClock :size="18" /> تعيين دوام</h3>
      <form class="assign-form" @submit.prevent="submit">
        <div class="grid-3">
          <div class="form-group">
            <label>الدوام *</label>
            <select v-model="target" class="form-select" required>
              <option value="" disabled>اختر</option>
              <optgroup label="الورديات">
                <option v-for="s in store.shifts" :key="s.id" :value="`s:${s.id}`">
                  {{ s.name }}
                </option>
              </optgroup>
              <optgroup v-if="store.rotations.length" label="التناوب">
                <option
                  v-for="r in store.rotations"
                  :key="r.id"
                  :value="`r:${r.id}`"
                >
                  {{ r.name }}
                </option>
              </optgroup>
              <option value="none">بلا دوام (لا يُقاس بالبصمة)</option>
            </select>
          </div>
          <div class="form-group">
            <label>يسري من *</label>
            <StbDateInput
              v-model="effectiveFrom"
              type="date"
              class="form-input"
              required
            />
          </div>
          <div class="form-group">
            <label>ملاحظة</label>
            <input
              v-model="note"
              class="form-input"
              maxlength="300"
              placeholder="مثال: نقل للوردية الليلية"
            />
          </div>
        </div>

        <div class="pick">
          <div class="pick__filters">
            <input
              v-model="search"
              class="form-input"
              placeholder="ابحث باسم الموظف أو كوده"
            />
            <select v-if="branches.hasMany" v-model="branchId" class="form-select">
              <option value="">كل الفروع</option>
              <option v-for="b in branches.options" :key="b.id" :value="b.id">
                {{ b.name }}
              </option>
            </select>
            <label class="checkbox-label">
              <input
                type="checkbox"
                :checked="allShown"
                :disabled="!shown.length"
                @change="toggleAll"
              />
              تحديد الظاهرين
            </label>
          </div>
          <div class="pick__list">
            <label v-for="e in shown" :key="e.id" class="checkbox-label pick__row">
              <input v-model="selected" type="checkbox" :value="e.id" />
              <span>{{ e.fullName }}</span>
              <small class="text-muted">{{ e.employeeCode }}</small>
              <small class="text-muted pick__shift">
                {{ shiftNameOf(e.shiftId) }}
              </small>
            </label>
            <p v-if="!shown.length" class="hint">لا موظفين مطابقين</p>
          </div>
        </div>

        <div class="assign-form__foot">
          <span class="hint">{{ selected.length }} موظف محدد</span>
          <button
            class="btn btn--primary"
            :disabled="saving || !selected.length || !target"
          >
            <span v-if="saving" class="spinner spinner--sm" />
            <span v-else>تعيين</span>
          </button>
        </div>
        <small class="hint">
          تاريخ مضى يغيّر حساب الأيام من بعده: لا يُقبل في فترة مقفلة ولا في شهر
          صُرف راتبه.
        </small>
      </form>
    </section>

    <section class="card section">
      <h3><History :size="18" /> سجل دوام موظف</h3>
      <select v-model="historyOf" class="form-select history-pick">
        <option value="">اختر موظفاً</option>
        <option v-for="e in employees" :key="e.id" :value="e.id">
          {{ e.fullName }} — {{ e.employeeCode }}
        </option>
      </select>
      <div v-if="historyLoading" class="empty-state">
        <div class="spinner" />
      </div>
      <table v-else-if="history.length" class="data-table">
        <thead>
          <tr>
            <th>يسري من</th>
            <th>الدوام</th>
            <th>ملاحظة</th>
            <th>بواسطة</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in history" :key="row.id">
            <td dir="ltr">
              {{ row.effectiveFrom === BASELINE ? "—" : row.effectiveFrom }}
            </td>
            <td>
              {{ row.shiftName ?? row.rotationName ?? "بلا دوام" }}
              <span v-if="row.rotationId" class="badge badge--system">تناوب</span>
              <span v-if="row.current" class="badge badge--active">الساري</span>
              <span v-if="row.planned" class="badge badge--pending">مخطَّط</span>
            </td>
            <td>{{ row.note ?? "" }}</td>
            <td>{{ row.createdByName ?? "" }}</td>
            <td>
              <button
                v-if="row.planned && can(P.SHIFT_ASSIGN)"
                class="btn btn--sm btn--ghost"
                aria-label="حذف"
                @click="removeRow(row)"
              >
                <Trash2 :size="14" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-else-if="historyOf" class="hint">
        لم يُعيَّن له دوام من هنا — ورديته من ملفه.
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { CalendarClock, History, Trash2 } from "lucide-vue-next";
import { useShiftsStore } from "@/stores/shifts";
import { useEmployeesStore } from "@/stores/employees";
import { useBranchesStore } from "@/stores/branches";
import { useToast } from "@/composables/useToast";
import type { ShiftAssignment } from "@/types";

/** سطر «ما قبل جدول الدوام» يُنشأ تلقائياً مع أول تعيين */
const BASELINE = "2000-01-01";

const store = useShiftsStore();
const employeesStore = useEmployeesStore();
const branches = useBranchesStore();
const toast = useToast();
const { can, P } = useAccess();

const target = ref("");
const effectiveFrom = ref(companyToday());
const note = ref("");
const search = ref("");
const branchId = ref("");
const selected = ref<string[]>([]);
const saving = ref(false);

const shiftNameOf = (id?: string | null) =>
  (id && store.shifts.find((s) => s.id === id)?.name) || "";

const employees = computed(() =>
  employeesStore.employees.filter((e) => e.status === "active"),
);
const shown = computed(() => {
  const q = search.value.trim().toLowerCase();
  return employees.value.filter(
    (e) =>
      (!branchId.value || e.branchId === branchId.value) &&
      (!q ||
        e.fullName.toLowerCase().includes(q) ||
        String(e.employeeCode ?? "").toLowerCase().includes(q)),
  );
});
const allShown = computed(
  () =>
    shown.value.length > 0 &&
    shown.value.every((e) => selected.value.includes(e.id)),
);
const toggleAll = () => {
  const ids = shown.value.map((e) => e.id);
  selected.value = allShown.value
    ? selected.value.filter((id) => !ids.includes(id))
    : [...new Set([...selected.value, ...ids])];
};

const submit = async () => {
  saving.value = true;
  try {
    const [kind, id] = target.value.split(":");
    const result = await store.assign({
      employeeIds: selected.value,
      shiftId: kind === "s" ? id : null,
      rotationId: kind === "r" ? id : null,
      effectiveFrom: effectiveFrom.value,
      note: note.value.trim() || undefined,
    });
    toast.success(`عُيّن الدوام لـ ${result.assigned} موظف`);
    selected.value = [];
    note.value = "";
    await employeesStore.fetchAll();
    if (historyOf.value) await loadHistory();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    saving.value = false;
  }
};

// ─── سجل موظف ───
const historyOf = ref("");
const history = ref<ShiftAssignment[]>([]);
const historyLoading = ref(false);
const loadHistory = async () => {
  if (!historyOf.value) {
    history.value = [];
    return;
  }
  historyLoading.value = true;
  try {
    history.value = await store.fetchAssignments(historyOf.value);
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    historyLoading.value = false;
  }
};
watch(historyOf, loadHistory);

const removeRow = async (row: ShiftAssignment) => {
  if (!confirm("حذف هذا التعيين المخطَّط؟")) return;
  try {
    await store.removeAssignment(row.id);
    await loadHistory();
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};

onMounted(async () => {
  await Promise.all([
    employeesStore.employees.length ? null : employeesStore.fetchAll(),
    store.rotations.length ? null : store.fetchRotations().catch(() => null),
    branches.fetchOptions().catch(() => null),
  ]);
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.assign {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.section {
  padding: $space-5;
  h3 {
    @include flex(row, center, flex-start, $space-2);
    margin: 0 0 $space-4;
    font-size: $font-size-base;
  }
}
.assign-form {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  &__foot {
    @include flex(row, center, space-between, $space-3);
  }
}
.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $space-3;
  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}
.pick {
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  &__filters {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
    align-items: center;
    padding: $space-2;
    border-bottom: 1px solid $stb-border;
    .form-input {
      flex: 1;
      min-width: 180px;
    }
  }
  &__list {
    max-height: 280px;
    overflow-y: auto;
    padding: $space-2;
    @include scrollbar;
  }
  &__row {
    display: grid;
    grid-template-columns: auto 1fr auto auto;
    gap: $space-2;
    padding: $space-1 $space-2;
    border-radius: $radius-sm;
    &:hover {
      background: rgba($stb-accent, 0.04);
    }
  }
  &__shift {
    min-width: 80px;
    text-align: left;
  }
}
.hint {
  color: $stb-text-muted;
  font-size: $font-size-sm;
  margin: 0;
}
.history-pick {
  max-width: 360px;
  margin-bottom: $space-3;
}
.badge {
  margin-right: $space-1;
}
</style>
