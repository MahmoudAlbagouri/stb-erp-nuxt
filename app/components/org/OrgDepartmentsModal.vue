<!--
  أقسام الهيكل: رئيس كل قسم ولونه، والتوزيع التلقائي (كل موظف بلا مدير تحت رئيس
  قسمه) بمعاينة قبل التنفيذ.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <div class="modal org-depts">
          <div class="modal__header">
            <h3>الأقسام ورؤساؤها</h3>
            <button
              type="button"
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="close"
            >
              <X :size="18" />
            </button>
          </div>

          <p v-if="!store.departments.length" class="org-depts__muted">
            لا أقسام بعد — تُضاف من نموذج الموظف
          </p>
          <ul v-else class="org-depts__list">
            <li v-for="d in store.departments" :key="d.id">
              <input
                type="color"
                :value="d.color ?? colorOf(d.id)"
                :aria-label="`لون ${d.name}`"
                @change="
                  update(d.id, {
                    color: ($event.target as HTMLInputElement).value,
                  })
                "
              />
              <span class="org-depts__name">
                {{ d.name }}
                <small>{{ d.employees }} موظف</small>
              </span>
              <select
                class="form-select"
                :aria-label="`رئيس ${d.name}`"
                :value="d.managerId ?? ''"
                @change="
                  update(d.id, {
                    managerId:
                      ($event.target as HTMLSelectElement).value || null,
                  })
                "
              >
                <option value="">بلا رئيس</option>
                <option v-for="n in people" :key="n.id" :value="n.id">
                  {{ n.fullName }}{{ n.jobTitle ? ` — ${n.jobTitle}` : "" }}
                </option>
              </select>
            </li>
          </ul>

          <section class="org-depts__auto">
            <h4>التوزيع التلقائي</h4>
            <p class="org-depts__muted">
              يضع كل موظف تحت رئيس قسمه. من رُتّب مديره باليد لا يُمسّ إلا إن
              اخترت ذلك.
            </p>
            <label class="org-depts__check">
              <input v-model="overwrite" type="checkbox" @change="preview = null" />
              أعد توزيع من له مدير أيضاً
            </label>
            <div class="org-depts__actions">
              <button
                type="button"
                class="btn btn--outline btn--sm"
                :disabled="busy"
                @click="loadPreview"
              >
                <span v-if="busy" class="spinner spinner--sm" />
                <template v-else>معاينة</template>
              </button>
              <button
                v-if="preview?.length"
                type="button"
                class="btn btn--primary btn--sm"
                :disabled="busy"
                @click="apply"
              >
                توزيع {{ preview.length }} موظف
              </button>
            </div>
            <p v-if="preview && !preview.length" class="org-depts__muted">
              لا أحد يحتاج توزيعاً — تأكد أن لكل قسم رئيساً
            </p>
            <ul v-else-if="preview" class="org-depts__preview">
              <li v-for="item in preview" :key="item.employeeId">
                {{ item.fullName }} <ArrowLeft :size="12" />
                <strong>{{ item.managerName }}</strong>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ArrowLeft, X } from "lucide-vue-next";
import { useOrgChartStore } from "@/stores/orgChart";
import { useToast } from "@/composables/useToast";

const props = defineProps<{
  modelValue: boolean;
  colorOf: (departmentId: string) => string;
}>();
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

const store = useOrgChartStore();
const toast = useToast();
const overwrite = ref(false);
const busy = ref(false);
const preview = ref<{ employeeId: string; fullName: string; managerName: string }[] | null>(
  null,
);

const people = computed(() =>
  store.nodes
    .filter((n) => n.status === "active")
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "ar")),
);

const close = () => emit("update:modelValue", false);
watch(
  () => props.modelValue,
  () => (preview.value = null),
);

const update = async (
  id: string,
  payload: { managerId?: string | null; color?: string | null },
) => {
  preview.value = null;
  try {
    await store.updateDepartment(id, payload);
    toast.success("حُفظ القسم");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ القسم"));
    await store.fetch();
  }
};

const loadPreview = async () => {
  busy.value = true;
  try {
    preview.value = await store.autoAssignPreview(overwrite.value);
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    busy.value = false;
  }
};

const apply = async () => {
  busy.value = true;
  try {
    const moved = await store.autoAssign(overwrite.value);
    toast.success(`وُزّع ${moved} موظف على رؤساء أقسامهم`);
    preview.value = null;
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر التوزيع"));
  } finally {
    busy.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.org-depts {
  max-width: 680px;
  padding: $space-5;

  h4 {
    margin: 0 0 $space-1;
    font-size: $font-size-sm;
    font-weight: 600;
  }

  &__muted {
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: $space-2;
    max-height: 300px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
    @include scrollbar;

    li {
      display: grid;
      grid-template-columns: 32px 1fr minmax(0, 1.4fr);
      gap: $space-3;
      align-items: center;
    }

    input[type="color"] {
      width: 32px;
      height: 32px;
      padding: 0;
      border: 1px solid $stb-border-light;
      border-radius: $radius-sm;
      background: none;
      cursor: pointer;
    }
  }

  &__name {
    font-size: $font-size-sm;
    font-weight: 500;

    small {
      display: block;
      color: $stb-text-muted;
      font-weight: 400;
    }
  }

  &__auto {
    display: flex;
    flex-direction: column;
    gap: $space-3;
    margin-top: $space-5;
    padding-top: $space-4;
    border-top: 1px solid $stb-border;
  }

  &__check {
    @include flex(row, center, flex-start, $space-2);
    font-size: $font-size-sm;

    input {
      accent-color: $stb-primary;
    }
  }

  &__actions {
    @include flex(row, center, flex-start, $space-2);
  }

  &__preview {
    max-height: 180px;
    margin: 0;
    padding: $space-2 $space-3;
    overflow-y: auto;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface;
    font-size: $font-size-sm;
    list-style: none;
    @include scrollbar;

    li {
      @include flex(row, center, flex-start, $space-2);
      padding: 2px 0;
    }

    strong {
      font-weight: 600;
    }
  }
}
</style>
