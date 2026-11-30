<!--
  الموظف البديل أثناء الإجازة: يختاره من يعتمد الطلب (أو من يسجّله من الإدارة)،
  بنفس صلاحيات الغائب أو بلا صلاحيات أو بقائمة محددة تظهر هنا.
    <SubstitutePicker v-model="substitute" :employee-id :from :to />
  القيمة: SubstitutePayload أو null (بلا بديل).
-->
<template>
  <fieldset class="sub-picker">
    <legend>الموظف البديل</legend>

    <p v-if="!ready" class="sub-picker__hint">
      اختر الموظف وتاريخي الإجازة ليظهر من يصلح بديلاً
    </p>
    <p v-else-if="loading" class="sub-picker__hint">
      <span class="spinner spinner--sm" /> تحميل المرشحين...
    </p>
    <p v-else-if="error" class="sub-picker__hint is-error">{{ error }}</p>

    <template v-else-if="options">
      <div class="sub-picker__search">
        <Search :size="15" />
        <input
          v-model="search"
          type="search"
          class="form-input"
          placeholder="ابحث بالاسم أو الكود أو القسم"
          aria-label="بحث عن البديل"
        />
      </div>

      <ul class="sub-picker__list" role="listbox" aria-label="المرشحون">
        <li>
          <label class="sub-picker__option">
            <input
              type="radio"
              :name="groupName"
              :checked="!modelValue"
              @change="choose(null)"
            />
            <span class="sub-picker__name">بلا بديل</span>
          </label>
        </li>
        <li v-for="candidate in candidates" :key="candidate.id">
          <label
            class="sub-picker__option"
            :class="{ 'is-disabled': candidate.onLeave }"
          >
            <input
              type="radio"
              :name="groupName"
              :disabled="candidate.onLeave"
              :checked="modelValue?.employeeId === candidate.id"
              @change="choose(candidate)"
            />
            <span class="sub-picker__name">
              {{ candidate.fullName }}
              <small>
                {{
                  [candidate.jobTitle, candidate.departmentName]
                    .filter(Boolean)
                    .join(" · ") || candidate.employeeCode
                }}
              </small>
            </span>
            <span v-if="candidate.onLeave" class="badge badge--trial"
              >في إجازة</span
            >
            <span v-else-if="candidate.isManager" class="badge badge--system"
              >مديره</span
            >
            <span v-else-if="candidate.isTeammate" class="badge badge--active"
              >من فريقه</span
            >
            <span v-if="!candidate.hasAccount" class="badge badge--inactive"
              >بلا حساب</span
            >
          </label>
        </li>
        <li v-if="!candidates.length" class="sub-picker__hint">
          لا نتائج لهذا البحث
        </li>
      </ul>

      <div v-if="modelValue" class="sub-picker__modes">
        <p class="sub-picker__label">صلاحياته خلال الإجازة</p>
        <label
          v-for="mode in modes"
          :key="mode.value"
          class="sub-picker__mode"
          :class="{
            'is-active': modelValue.mode === mode.value,
            'is-disabled': !!mode.disabled,
          }"
        >
          <input
            type="radio"
            :name="`${groupName}-mode`"
            :value="mode.value"
            :checked="modelValue.mode === mode.value"
            :disabled="!!mode.disabled"
            @change="setMode(mode.value)"
          />
          <span>
            <strong>{{ mode.label }}</strong>
            <small>{{ mode.disabled || mode.hint }}</small>
          </span>
        </label>
      </div>

      <div v-if="modelValue?.mode === 'custom'" class="sub-picker__permissions">
        <div class="sub-picker__tools">
          <input
            v-model="permissionSearch"
            type="search"
            class="form-input"
            placeholder="ابحث في الصلاحيات"
            aria-label="بحث في الصلاحيات"
          />
          <button
            type="button"
            class="btn btn--ghost btn--sm"
            :disabled="!heldNames.length"
            @click="setPermissions(heldNames)"
          >
            صلاحيات الغائب ({{ heldNames.length }})
          </button>
          <button
            type="button"
            class="btn btn--ghost btn--sm"
            :disabled="!chosen.size"
            @click="setPermissions([])"
          >
            مسح
          </button>
        </div>
        <p class="sub-picker__hint">
          {{ chosen.size }} صلاحية مختارة من {{ options.permissions.length }}
        </p>
        <ul class="sub-picker__grid">
          <li v-for="permission in permissions" :key="permission.name">
            <label>
              <input
                type="checkbox"
                :checked="chosen.has(permission.name)"
                @change="togglePermission(permission.name)"
              />
              <span>{{ permission.labelAr }}</span>
              <small v-if="permission.held">عند الغائب</small>
            </label>
          </li>
        </ul>
      </div>

      <p v-if="modelValue && modelValue.mode !== 'none'" class="sub-picker__hint">
        <ShieldCheck :size="14" />
        تبدأ الصلاحيات مع أول يوم في الإجازة وتنتهي وحدها بآخر يوم، وتُسجَّل في
        سجل التدقيق.
      </p>
    </template>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";
import { Search, ShieldCheck } from "lucide-vue-next";
import { useRequestsStore } from "@/stores/requests";
import type {
  SubstituteCandidate,
  SubstituteMode,
  SubstituteOptions,
  SubstitutePayload,
} from "@/types/hr";

const props = defineProps<{
  modelValue: SubstitutePayload | null;
  employeeId: string;
  from: string;
  to: string;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: SubstitutePayload | null];
}>();

const store = useRequestsStore();
const groupName = useId();
const options = ref<SubstituteOptions | null>(null);
const loading = ref(false);
const error = ref("");
const search = ref("");
const permissionSearch = ref("");

const ready = computed(
  () =>
    !!props.employeeId &&
    !!props.from &&
    !!props.to &&
    props.to >= props.from,
);

const matches = (text: string, query: string) =>
  text.toLowerCase().includes(query.trim().toLowerCase());

const candidates = computed(() =>
  (options.value?.candidates ?? []).filter((c) =>
    matches(
      `${c.fullName} ${c.employeeCode} ${c.departmentName ?? ""} ${c.jobTitle ?? ""}`,
      search.value,
    ),
  ),
);

const selected = computed(
  () =>
    options.value?.candidates.find(
      (c) => c.id === props.modelValue?.employeeId,
    ) ?? null,
);

const modes = computed(() => {
  const absent = options.value?.employee;
  const noAccount =
    selected.value && !selected.value.hasAccount
      ? "البديل بلا حساب دخول"
      : "";
  return [
    {
      value: "same" as SubstituteMode,
      label: "نفس الصلاحيات",
      hint: absent?.roleName
        ? `كل صلاحيات «${absent.roleName}»`
        : "كل صلاحيات الغائب",
      disabled:
        noAccount ||
        (absent?.isSuperAdmin
          ? "صلاحيات مدير الشركة لا تُنسخ — اختر قائمة"
          : "") ||
        (!absent?.hasAccount || !absent.roleName
          ? "الغائب بلا حساب أو مسمى يحمل صلاحيات"
          : ""),
    },
    {
      value: "custom" as SubstituteMode,
      label: "صلاحيات مختلفة",
      hint: "تختارها من القائمة",
      disabled: noAccount,
    },
    {
      value: "none" as SubstituteMode,
      label: "بلا صلاحيات",
      hint: "يُسجَّل بديلاً ويقرر في طلبات فريق الغائب فقط",
      disabled: "",
    },
  ];
});

const heldNames = computed(() =>
  (options.value?.permissions ?? [])
    .filter((p) => p.held)
    .map((p) => p.name),
);
const chosen = computed(() => new Set(props.modelValue?.permissions ?? []));
const permissions = computed(() =>
  (options.value?.permissions ?? []).filter((p) =>
    matches(`${p.labelAr} ${p.name}`, permissionSearch.value),
  ),
);

const choose = (candidate: SubstituteCandidate | null) => {
  if (!candidate) {
    emit("update:modelValue", null);
    return;
  }
  const absent = options.value!.employee;
  const same =
    candidate.hasAccount &&
    absent.hasAccount &&
    !!absent.roleName &&
    !absent.isSuperAdmin;
  emit("update:modelValue", {
    employeeId: candidate.id,
    mode: same ? "same" : "none",
    permissions: [],
  });
};

const setMode = (mode: SubstituteMode) => {
  if (!props.modelValue) return;
  emit("update:modelValue", {
    ...props.modelValue,
    mode,
    permissions: mode === "custom" ? heldNames.value : [],
  });
};

const setPermissions = (names: string[]) => {
  if (!props.modelValue) return;
  emit("update:modelValue", { ...props.modelValue, permissions: names });
};

const togglePermission = (name: string) => {
  const next = new Set(chosen.value);
  if (!next.delete(name)) next.add(name);
  setPermissions([...next]);
};

watch(
  () => [props.employeeId, props.from, props.to] as const,
  async ([employeeId, from, to]) => {
    options.value = null;
    error.value = "";
    if (!ready.value) return;
    loading.value = true;
    try {
      const loaded = await store.substituteOptions(employeeId, from, to);
      // تغيّر الموظف أو التاريخ أثناء التحميل: النتيجة القديمة تُهمل
      if (
        employeeId !== props.employeeId ||
        from !== props.from ||
        to !== props.to
      ) {
        return;
      }
      options.value = loaded;
      const current = loaded.candidates.find(
        (c) => c.id === props.modelValue?.employeeId,
      );
      if (props.modelValue && (!current || current.onLeave)) {
        emit("update:modelValue", null);
      }
    } catch (e) {
      error.value = getErrorMessage(e, "تعذر تحميل المرشحين");
    } finally {
      loading.value = false;
    }
  },
  { immediate: true },
);
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.sub-picker {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  margin: 0;
  padding: $space-4;
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  background: $stb-surface;

  legend {
    padding: 0 $space-2;
    font-size: 13px;
    font-weight: 600;
    color: $stb-text-primary;
  }

  &__hint {
    @include flex(row, center, flex-start, $space-2);
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-xs;

    &.is-error {
      color: $stb-danger;
    }
  }

  &__search {
    position: relative;

    svg {
      position: absolute;
      inset-block: 0;
      inset-inline-start: $space-3;
      margin-block: auto;
      color: $stb-text-muted;
      pointer-events: none;
    }

    .form-input {
      padding-inline-start: 34px;
    }
  }

  &__list {
    max-height: 190px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface-2;
    list-style: none;
    @include scrollbar;

    li + li {
      border-top: 1px solid $stb-border;
    }

    .sub-picker__hint {
      padding: $space-3;
    }
  }

  &__option {
    @include flex(row, center, flex-start, $space-3);
    padding: $space-2 $space-3;
    cursor: pointer;

    &:hover {
      background: $stb-surface-3;
    }

    &.is-disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $font-size-sm;

    small {
      display: block;
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }

  &__label {
    margin: 0 0 $space-2;
    font-size: 13px;
    font-weight: 500;
    color: $stb-text-secondary;
  }

  &__modes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    gap: $space-2;

    .sub-picker__label {
      grid-column: 1 / -1;
      margin: 0;
    }
  }

  &__mode {
    @include flex(row, flex-start, flex-start, $space-2);
    padding: $space-3;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface-2;
    cursor: pointer;

    strong {
      display: block;
      font-size: $font-size-sm;
      font-weight: 600;
    }

    small {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }

    &.is-active {
      border-color: $stb-accent;
      background: $stb-brand-soft;
    }

    &.is-disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  }

  &__tools {
    @include flex(row, center, flex-start, $space-2);
    flex-wrap: wrap;
    margin-bottom: $space-2;

    .form-input {
      flex: 1;
      min-width: 160px;
    }
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 2px $space-3;
    max-height: 220px;
    margin: $space-2 0 0;
    padding: $space-2;
    overflow-y: auto;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface-2;
    list-style: none;
    @include scrollbar;

    label {
      @include flex(row, flex-start, flex-start, $space-2);
      padding: $space-1;
      font-size: $font-size-xs;
      color: $stb-text-primary;
      cursor: pointer;
    }

    small {
      margin-inline-start: auto;
      flex-shrink: 0;
      color: $stb-success;
    }
  }

  input[type="radio"],
  input[type="checkbox"] {
    flex-shrink: 0;
    margin-top: 3px;
    accent-color: $stb-primary;
  }
}
</style>
