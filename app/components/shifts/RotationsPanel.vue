<!--
  التناوب: دورة أيام تتكرر (صباحي، صباحي، ليلي، راحة…) من يوم بدايتها، تُعيَّن
  للموظفين من تبويب «تعيين الدوام». أيام راحتها من الدورة لا من أيام راحة الشركة.
  دورة تحكم أياماً مضت لا تتغير ولا تُحذف: أنشئ دورة جديدة وعيّنها من تاريخ.
-->
<template>
  <div class="rotations">
    <div class="action-bar">
      <p class="hint">
        لعمال الورديات المتناوبة: الدورة تتكرر من يوم بدايتها، ويوم الراحة فيها
        راحة ولو كان يوم عمل للشركة.
      </p>
      <HrViewSwitch v-model="view" />
      <button
        v-can="'create_shift'"
        class="btn btn--primary"
        :disabled="!store.shifts.length"
        @click="openForm(null)"
      >
        <Plus :size="16" /> دورة جديدة
      </button>
    </div>

    <div v-if="loading" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!store.rotations.length" class="card empty-card">
      <div class="empty-state">
        <Repeat :size="40" class="empty-icon" />
        <div class="empty-state__title">لا دورات تناوب بعد</div>
      </div>
    </div>

    <div v-else-if="view === 'table'" class="card table-card">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>الدورة</th>
              <th>البداية</th>
              <th>الأيام</th>
              <th class="actions-col"><span class="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="rotation in store.rotations" :key="rotation.id">
              <td>
                <strong>{{ rotation.name }}</strong>
                <small class="cell-sub">{{ rotation.cycle.length }} يوماً</small>
              </td>
              <td dir="ltr" class="nowrap">
                {{ String(rotation.anchorDate).slice(0, 10) }}
              </td>
              <td>
                <div class="cycle">
                  <span
                    v-for="(day, i) in rotation.cycle"
                    :key="i"
                    :class="['chip', { 'chip--rest': !day }]"
                  >
                    <b>{{ i + 1 }}</b> {{ day ? shiftName(day) : "راحة" }}
                  </span>
                </div>
              </td>
              <td class="actions-col">
                <div class="row-actions">
                  <button
                    v-can="'update_shift'"
                    class="btn btn--ghost btn--sm"
                    title="تعديل"
                    aria-label="تعديل"
                    @click="openForm(rotation)"
                  >
                    <Pencil :size="14" /> تعديل
                  </button>
                  <button
                    v-can="'update_shift'"
                    class="btn btn--ghost btn--sm"
                    title="حذف"
                    aria-label="حذف"
                    @click="remove(rotation)"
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

    <div v-else class="list">
      <div v-for="rotation in store.rotations" :key="rotation.id" class="card item">
        <div class="item__head">
          <div>
            <h4>{{ rotation.name }}</h4>
            <small class="text-muted">
              {{ rotation.cycle.length }} يوماً تبدأ
              <span dir="ltr">{{ String(rotation.anchorDate).slice(0, 10) }}</span>
            </small>
          </div>
          <div class="item__actions">
            <button
              v-can="'update_shift'"
              class="btn btn--sm btn--ghost"
              @click="openForm(rotation)"
            >
              <Pencil :size="14" /> تعديل
            </button>
            <button
              v-can="'update_shift'"
              class="btn btn--sm btn--ghost"
              aria-label="حذف"
              @click="remove(rotation)"
            >
              <Trash2 :size="14" />
            </button>
          </div>
        </div>
        <div class="cycle">
          <span
            v-for="(day, i) in rotation.cycle"
            :key="i"
            :class="['chip', { 'chip--rest': !day }]"
          >
            <b>{{ i + 1 }}</b> {{ day ? shiftName(day) : "راحة" }}
          </span>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="fade">
        <div v-if="formOpen" class="modal-overlay" @click.self="formOpen = false">
          <div class="modal modal-rotation">
            <div class="modal__header">
              <h3>{{ editing ? "تعديل الدورة" : "دورة تناوب جديدة" }}</h3>
              <button
                class="btn btn--icon btn--ghost"
                aria-label="إغلاق"
                @click="formOpen = false"
              >
                <X :size="20" />
              </button>
            </div>
            <form class="modal-form" @submit.prevent="save">
              <div class="grid-2">
                <div class="form-group">
                  <label>الاسم *</label>
                  <input
                    v-model="form.name"
                    class="form-input"
                    required
                    maxlength="100"
                    placeholder="مثال: يومان صباحاً ويومان ليلاً"
                  />
                </div>
                <div class="form-group">
                  <label>يوم بداية الدورة *</label>
                  <StbDateInput
                    v-model="form.anchorDate"
                    type="date"
                    class="form-input"
                    required
                  />
                </div>
              </div>
              <div class="form-group">
                <label>أيام الدورة بالترتيب</label>
                <div class="days-grid">
                  <div v-for="(_, i) in form.cycle" :key="i" class="day-cell">
                    <span class="day-cell__no">{{ i + 1 }}</span>
                    <select v-model="form.cycle[i]" class="form-select">
                      <option :value="null">راحة</option>
                      <option v-for="s in store.shifts" :key="s.id" :value="s.id">
                        {{ s.name }}
                      </option>
                    </select>
                    <button
                      v-if="form.cycle.length > 2"
                      type="button"
                      class="btn btn--icon btn--ghost"
                      aria-label="حذف اليوم"
                      @click="form.cycle.splice(i, 1)"
                    >
                      <X :size="14" />
                    </button>
                  </div>
                </div>
                <button
                  v-if="form.cycle.length < MAX_DAYS"
                  type="button"
                  class="btn btn--sm btn--ghost add-day"
                  @click="form.cycle.push(form.cycle[form.cycle.length - 1] ?? null)"
                >
                  <Plus :size="14" /> يوم
                </button>
              </div>
              <div class="modal__footer">
                <button type="button" class="btn btn--ghost" @click="formOpen = false">
                  إلغاء
                </button>
                <button class="btn btn--primary" :disabled="saving">
                  <span v-if="saving" class="spinner spinner--sm" />
                  <span v-else>حفظ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import HrViewSwitch from "@/components/hr/HrViewSwitch.vue";
import { useViewMode } from "@/composables/useViewMode";
import { onMounted, reactive, ref } from "vue";
import { Pencil, Plus, Repeat, Trash2, X } from "lucide-vue-next";
import { useShiftsStore } from "@/stores/shifts";
import { useToast } from "@/composables/useToast";
import type { ShiftRotation } from "@/types";

const view = useViewMode("shift-rotations", "cards");

const MAX_DAYS = 62;

const store = useShiftsStore();
const toast = useToast();
const loading = ref(true);
const formOpen = ref(false);
const saving = ref(false);
const editing = ref<ShiftRotation | null>(null);
const form = reactive({
  name: "",
  anchorDate: companyToday(),
  cycle: [] as (string | null)[],
});

const shiftName = (id: string) =>
  store.shifts.find((s) => s.id === id)?.name ?? "وردية محذوفة";

const openForm = (rotation: ShiftRotation | null) => {
  editing.value = rotation;
  const first = store.shifts[0]?.id ?? null;
  Object.assign(form, {
    name: rotation?.name ?? "",
    anchorDate: rotation
      ? String(rotation.anchorDate).slice(0, 10)
      : companyToday(),
    cycle: rotation ? [...rotation.cycle] : [first, first, null],
  });
  formOpen.value = true;
};

const save = async () => {
  if (!form.cycle.some(Boolean)) {
    toast.error("الدورة تحتاج يوم عمل واحداً على الأقل");
    return;
  }
  saving.value = true;
  try {
    const payload = {
      name: form.name.trim(),
      anchorDate: form.anchorDate,
      cycle: form.cycle,
    };
    if (editing.value) await store.updateRotation(editing.value.id, payload);
    else await store.createRotation(payload);
    toast.success("حُفظت الدورة");
    formOpen.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    saving.value = false;
  }
};

const remove = async (rotation: ShiftRotation) => {
  if (!confirm(`حذف دورة "${rotation.name}"؟`)) return;
  try {
    await store.removeRotation(rotation.id);
    toast.success("حُذفت الدورة");
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};

onMounted(async () => {
  try {
    await store.fetchRotations();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    loading.value = false;
  }
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.action-bar {
  @include flex(row, center, space-between, $space-3);
  margin-bottom: $space-4;
}
.hint {
  color: $stb-text-muted;
  font-size: $font-size-sm;
  margin: 0;
}
.list {
  display: flex;
  flex-direction: column;
  gap: $space-3;
}
.item {
  padding: $space-4;
  &__head {
    @include flex(row, flex-start, space-between, $space-3);
    margin-bottom: $space-3;
    h4 {
      margin: 0 0 2px;
    }
  }
  &__actions {
    display: flex;
    gap: $space-1;
  }
}
.cycle {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
}
.chip {
  padding: 2px $space-2;
  border-radius: $radius-md;
  background: rgba($stb-accent, 0.08);
  font-size: $font-size-xs;
  color: $stb-text-primary;
  b {
    color: $stb-text-muted;
    font-weight: 600;
    margin-left: 2px;
  }
  &--rest {
    background: rgba($stb-text-muted, 0.1);
    color: $stb-text-muted;
  }
}
.empty-card .empty-state {
  padding: $space-10 $space-4;
}
.empty-icon {
  color: $stb-text-muted;
  opacity: 0.4;
  margin-bottom: $space-3;
}
.modal-rotation {
  max-width: 640px;
  max-height: 92vh;
  overflow-y: auto;
  @include scrollbar;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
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
.days-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: $space-2;
}
.day-cell {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: $space-1;
  align-items: center;
  &__no {
    font-size: $font-size-xs;
    color: $stb-text-muted;
    min-width: 18px;
  }
}
.add-day {
  align-self: flex-start;
  margin-top: $space-2;
}
</style>
