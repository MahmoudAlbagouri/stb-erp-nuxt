<template>
  <div class="page-container">
    <div class="page-header">
      <div class="page-header__title">
        <h1>الأدوار</h1>
        <p>إدارة أدوار المستخدمين وصلاحياتهم</p>
      </div>
      <button
        v-can="'create_role'"
        class="btn btn--primary"
        @click="openCreate"
      >
        <span>+</span> إضافة دور
      </button>
    </div>

    <div v-if="store.loading" class="empty-state">
      <div class="spinner spinner--lg" />
    </div>
    <div v-else-if="!store.roles.length" class="card">
      <div class="empty-state">
        <div class="empty-state__icon">🛡</div>
        <div class="empty-state__title">لا توجد أدوار بعد</div>
        <div class="empty-state__text">
          أنشئ دورًا جديدًا وأسند له الصلاحيات المناسبة
        </div>
        <button
          v-can="'create_role'"
          class="btn btn--primary"
          @click="openCreate"
          style="margin-top: 1rem"
        >
          إنشاء دور
        </button>
      </div>
    </div>
    <div v-else class="roles-grid">
      <div v-for="role in store.roles" :key="role.id" class="role-card">
        <div class="role-card__header">
          <div class="role-card__icon">🛡</div>
          <div class="role-card__info">
            <h3>{{ role.name }}</h3>
            <span
              v-if="role.dataScope === 'team'"
              class="scope-badge"
              title="يرى من تحت إدارته بكل المستويات ونفسه فقط"
            >
              {{ DATA_SCOPE_LABELS.team }}
            </span>
            <!-- <span :class="`badge badge--${role.scope}`">{{
              role.scope === "system" ? "نظام" : "مستأجر"
            }}</span> -->
          </div>
        </div>
        <div class="role-card__perms">
          <div class="role-card__perms-title">
            الصلاحيات ({{ role.permissions?.length ?? 0 }})
          </div>
          <div v-if="role.permissions?.length" class="role-card__tags">
            <span
              v-for="p in role.permissions.slice(0, 4)"
              :key="p.id"
              class="perm-tag"
              :title="p.displayNameAr ?? p.name"
            >
              {{ p.displayNameAr || p.name }}
            </span>
            <span
              v-if="(role.permissions?.length ?? 0) > 4"
              class="perm-tag perm-tag--more"
            >
              +{{ (role.permissions?.length ?? 0) - 4 }}
            </span>
          </div>
          <div v-else class="text-muted text-xs">لا توجد صلاحيات</div>
        </div>
        <div class="role-card__footer">
          <button
            v-can="'update_role'"
            class="btn btn--ghost btn--sm"
            @click="openEdit(role)"
          >
            تعديل
          </button>
          <button
            v-can="'delete_role'"
            class="btn btn--danger btn--sm"
            @click="confirmDelete(role)"
          >
            حذف
          </button>
        </div>
      </div>
    </div>

    <!-- Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="showModal"
          class="modal-overlay"
          @click.self="showModal = false"
        >
          <div class="modal">
            <div class="modal__header">
              <h3>{{ editing ? "تعديل الدور" : "إنشاء دور جديد" }}</h3>
              <button
                class="btn btn--icon btn--ghost"
                @click="showModal = false"
              >
                ✕
              </button>
            </div>
            <form @submit.prevent="handleSubmit">
              <div style="display: flex; flex-direction: column; gap: 1rem">
                <div class="form-group">
                  <label>اسم الدور *</label>
                  <input
                    v-model="form.name"
                    type="text"
                    class="form-input"
                    placeholder="مثال: مدير المبيعات"
                    required
                  />
                </div>

                <fieldset class="form-group scope-field">
                  <legend class="perms-label">نطاق رؤية الموظفين</legend>
                  <div class="scope-options">
                    <label
                      v-for="option in SCOPE_OPTIONS"
                      :key="option.value"
                      :class="[
                        'scope-option',
                        { active: form.dataScope === option.value },
                      ]"
                    >
                      <input
                        v-model="form.dataScope"
                        type="radio"
                        name="dataScope"
                        :value="option.value"
                      />
                      <span class="scope-option__title">{{
                        DATA_SCOPE_LABELS[option.value]
                      }}</span>
                      <small class="scope-option__hint">{{ option.hint }}</small>
                    </label>
                  </div>
                  <div v-if="form.dataScope === 'team'" class="scope-notes">
                    <p>
                      صاحب الدور لازم يكون حسابه مربوطاً بملف موظف، وإلا لن يرى
                      أي موظف.
                    </p>
                    <p v-if="companyWideChosen.length" class="scope-notes__warn">
                      هذه الصلاحيات على مستوى الشركة كلها ولن تعمل مع «فريقه
                      فقط»: {{ companyWideChosen.join("، ") }}
                    </p>
                  </div>
                </fieldset>

                <div class="form-group">
                  <div class="perms-header-row">
                    <label class="perms-label">الصلاحيات</label>
                    <label class="checkbox-label select-all-label">
                      <input
                        type="checkbox"
                        :checked="isAllSelected"
                        @change="toggleAllPermissions"
                      />
                      <span>تحديد الكل</span>
                    </label>
                  </div>

                  <div class="perms-list">
                    <label
                      v-for="perm in permissionsStore.permissions"
                      :key="perm.id"
                      class="checkbox-label"
                    >
                      <input
                        type="checkbox"
                        :value="perm.id"
                        v-model="form.permissionIds"
                      />
                      <span>{{ perm.displayNameAr || perm.name }}</span>
                      <template v-if="form.dataScope === 'team'">
                        <small
                          v-if="COMPANY_WIDE_PERMS.has(perm.name)"
                          class="perm-scope perm-scope--off"
                          title="تكشف بيانات الشركة كلها أو تتحكم في الحسابات والأدوار: تُرفض لنطاق «فريقه فقط» ولو أُسندت"
                        >
                          لا تعمل مع «فريقه فقط»
                        </small>
                        <small
                          v-else-if="noteOf(perm.name)?.kind === 'company'"
                          class="perm-scope"
                          :title="noteOf(perm.name)?.hint"
                        >
                          تسري على الشركة كلها
                        </small>
                        <small
                          v-else-if="noteOf(perm.name)"
                          class="perm-scope perm-scope--team"
                          :title="noteOf(perm.name)?.hint"
                        >
                          على فريقه فقط
                        </small>
                      </template>
                      <small
                        v-else-if="COMPANY_WIDE_REQUEST_PERMS.has(perm.name)"
                        class="perm-scope"
                        title="صاحبها يرى/يعتمد طلبات كل الموظفين، لا قسمه فقط. لاعتماد رئيس القسم لطلبات قسمه وحده لا تعطه هذه الصلاحية: فعّل خيار «رئيس القسم يعتمد» في إعدادات الموارد البشرية"
                      >
                        كل الشركة (أو فروعه) لا القسم فقط
                      </small>
                      <small
                        class="text-muted"
                        style="
                          font-size: 0.7em;
                          opacity: 0.7;
                          margin-right: 4px;
                        "
                      >
                        ({{ perm.name }})
                      </small>
                      <small
                        v-if="form.dataScope === 'team' && noteOf(perm.name)"
                        class="perm-hint"
                      >
                        {{ noteOf(perm.name)?.hint }}
                      </small>
                      <!-- <span
                        :class="`badge badge--${perm.scope}`"
                        style="margin-right: auto; margin-left: 0"
                      >
                        {{ perm.scope === "system" ? "نظام" : "مستأجر" }}
                      </span> -->
                    </label>
                  </div>
                </div>
              </div>
              <div class="modal__footer">
                <button
                  type="button"
                  class="btn btn--ghost"
                  @click="showModal = false"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  class="btn btn--primary"
                  :disabled="submitting"
                >
                  <span v-if="submitting" class="spinner" />
                  <span v-else>{{ editing ? "حفظ" : "إنشاء" }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <ConfirmDialog
      v-model="showConfirm"
      title="حذف الدور"
      :message="`هل تريد حذف دور '${deleteTarget?.name}'؟`"
      confirm-text="حذف"
      :loading="deleting"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * صلاحيات طلبات تشمل كل الشركة (أو فروع المستخدم إن كان مقيّداً) لا قسماً:
 * رئيس القسم لا يحتاجها ليعتمد طلبات قسمه (خيار في إعدادات الموارد البشرية).
 */
const COMPANY_WIDE_REQUEST_PERMS = new Set([
  "view_leaves",
  "approve_leave",
  "view_advances",
  "approve_advance",
  "view_loans",
  "approve_loan",
  "approve_bonus",
  "approve_deduction",
  "view_all_resignations",
  "approve_resignation",
]);
import { useRolesStore } from "@/stores/roles";
import { usePermissionsStore } from "@/stores/permissions";
import { useToast } from "../../composables/useToast";
import type { Role } from "@/types";
import { computed, reactive, ref, onMounted } from "vue";
import {
  COMPANY_WIDE_PERMS,
  DATA_SCOPE_LABELS,
  TEAM_SCOPE_NOTES,
  type DataScope,
} from "@/utils/access";

/** كيف تعمل الصلاحية مع «فريقه فقط» (غير المذكورة: على فريقه بلا ملحوظة) */
const noteOf = (name: string) => TEAM_SCOPE_NOTES[name];

const SCOPE_OPTIONS: { value: DataScope; hint: string }[] = [
  { value: "all", hint: "يرى كل موظفي الشركة (أو فروعه إن كان مقيَّداً بفروع)" },
  {
    value: "team",
    hint: "يرى نفسه ومن تحت إدارته بكل المستويات، ومن ينوب عنه",
  },
];

definePageMeta({ middleware: "auth" });

const store = useRolesStore();
const permissionsStore = usePermissionsStore();
const toast = useToast();

const showModal = ref(false);
const showConfirm = ref(false);
const submitting = ref(false);
const deleting = ref(false);
const editing = ref<Role | null>(null);

// ✅ هذا هو السطر الذي كان مفقوداً ويسبب المشكلة
const deleteTarget = ref<Role | null>(null);

const form = reactive({
  name: "",
  permissionIds: [] as string[],
  dataScope: "all" as DataScope,
});

/** صلاحيات مختارة لا تعمل مع «فريقه فقط» (بأسمائها المعروضة) */
const companyWideChosen = computed(() => {
  const chosen = new Set(form.permissionIds);
  return permissionsStore.permissions
    .filter((p) => chosen.has(p.id) && COMPANY_WIDE_PERMS.has(p.name))
    .map((p) => p.displayNameAr || p.name);
});

const isAllSelected = computed(() => {
  if (!permissionsStore.permissions.length) return false;
  return form.permissionIds.length === permissionsStore.permissions.length;
});

const toggleAllPermissions = () => {
  if (isAllSelected.value) {
    form.permissionIds = [];
  } else {
    form.permissionIds = permissionsStore.permissions.map(
      (p: { id: string }) => p.id,
    );
  }
};

const openCreate = () => {
  editing.value = null;
  form.name = "";
  form.permissionIds = [];
  form.dataScope = "all";
  showModal.value = true;
};

const openEdit = (role: Role) => {
  editing.value = role;
  form.name = role.name;
  form.permissionIds = role.permissions?.map((p: { id: string }) => p.id) ?? [];
  form.dataScope = role.dataScope ?? "all";
  showModal.value = true;
};

const handleSubmit = async () => {
  submitting.value = true;
  try {
    if (editing.value) {
      await store.update(editing.value.id, {
        name: form.name,
        permissionIds: form.permissionIds,
        dataScope: form.dataScope,
      });
      toast.success("تم تحديث الدور");
    } else {
      await store.create({
        name: form.name,
        scope: "tenant",
        permissionIds: form.permissionIds,
        dataScope: form.dataScope,
      });
      toast.success("تم إنشاء الدور");
    }
    showModal.value = false;
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    submitting.value = false;
  }
};

const confirmDelete = (role: Role) => {
  deleteTarget.value = role; // الآن سيتم تخزين الدور هنا بشكل صحيح
  showConfirm.value = true;
};

const doDelete = async () => {
  if (!deleteTarget.value) return;
  deleting.value = true;
  try {
    await store.remove(deleteTarget.value.id);
    toast.success("تم حذف الدور");
    showConfirm.value = false;
    deleteTarget.value = null; // تنظيف الهدف بعد الحذف
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    deleting.value = false;
  }
};

onMounted(() => {
  store.fetchAll();
  permissionsStore.fetchAll();
});
</script>

<style lang="scss">
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.perm-scope {
  margin-inline-start: 6px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(217, 119, 6, 0.12);
  color: #b45309;
  font-size: 0.72em;
  white-space: nowrap;

  &--off {
    background: rgba(220, 38, 38, 0.1);
    color: #b91c1c;
  }

  &--team {
    background: rgba(22, 163, 74, 0.1);
    color: #15803d;
  }
}

.perms-list .checkbox-label {
  flex-wrap: wrap;
}

/* سطر الملحوظة تحت الصلاحية: يبدأ تحت اسمها لا تحت المربع */
.perm-hint {
  flex-basis: 100%;
  padding-inline-start: 24px;
  color: $stb-text-muted;
  font-size: 0.72em;
  line-height: 1.5;
}

.scope-badge {
  display: inline-block;
  padding: 1px $space-2;
  border-radius: $radius-full;
  background: rgba($stb-accent, 0.12);
  color: $stb-accent;
  font-size: $font-size-xs;
  font-weight: 600;
}

.scope-field {
  border: 0;
  padding: 0;
  margin: 0;
}

.scope-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: $space-2;
  margin-top: $space-2;
}

.scope-option {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  cursor: pointer;
  transition: border-color $transition-base;

  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  &.active {
    border-color: $stb-accent;
    background: rgba($stb-accent, 0.06);
  }

  &:focus-within {
    outline: 2px solid rgba($stb-accent, 0.4);
    outline-offset: 1px;
  }

  &__title {
    font-weight: 600;
    font-size: $font-size-sm;
  }

  &__hint {
    color: $stb-text-muted;
    font-size: $font-size-xs;
    line-height: 1.5;
  }
}

.scope-notes {
  margin-top: $space-2;
  font-size: $font-size-xs;
  color: $stb-text-secondary;
  line-height: 1.6;

  &__warn {
    color: #b91c1c;
  }
}

.roles-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: $space-4;
}

.role-card {
  @include glass-card;
  padding: $space-5;
  display: flex;
  flex-direction: column;
  gap: $space-4;
  transition: all $transition-base;

  &:hover {
    @include glow-border;
  }

  &__header {
    @include flex(row, center, flex-start, $space-3);
  }

  &__icon {
    width: auto;
    height: auto;
    border-radius: $radius-lg;
    @include flex(row, center, center);
    font-size: 1.25rem;
  }

  &__info h3 {
    font-size: $font-size-base;
    font-weight: 600;
    margin-bottom: $space-1;
  }

  &__perms-title {
    font-size: $font-size-xs;
    color: $stb-text-muted;
    margin-bottom: $space-2;
    font-weight: 600;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: $space-1;
  }

  &__footer {
    @include flex(row, center, flex-end, $space-2);
    margin-top: auto;
  }
}

.perm-tag {
  font-size: $font-size-xs;
  padding: 2px $space-2;
  background: rgba($stb-primary, 0.15);
  color: $stb-text-secondary;
  border-radius: $radius-full;
  border: 1px solid rgba($stb-primary, 0.2);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &--more {
    background: rgba($stb-accent, 0.1);
    color: $stb-accent;
    border-color: rgba($stb-accent, 0.2);
  }
}

.perms-list {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  max-height: 260px;
  overflow-y: auto;
  padding: $space-3;
  background: $stb-surface;
  border-radius: $radius-md;
  border: 1px solid $stb-border;
  @include scrollbar;
}

.perms-header-row {
  padding: 0 10px;
  @include flex(row, center, space-between);
  margin-bottom: $space-2;
}

.perms-label {
  font-size: $font-size-sm;
  font-weight: 600;
  color: $stb-text-secondary;
}

.select-all-label {
  font-size: $font-size-xs;
  color: $stb-accent;
  cursor: pointer;
  user-select: none;

  input[type="checkbox"] {
    accent-color: $stb-accent;
    width: 14px;
    height: 14px;
  }
}
</style>
