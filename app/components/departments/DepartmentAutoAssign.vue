<!--
  التوزيع التلقائي: يغيّر الهيكل نفسه فيجعل رئيس القسم مديراً مباشراً لمن بلا
  مدير. أداة لمرة واحدة، غير خيار «رئيس القسم يعتمد» في الإعدادات.
-->
<template>
  <section class="card dept-auto">
    <h2>التوزيع التلقائي على رؤساء الأقسام</h2>
    <p class="doc-hint">
      أداة تغيّر الهيكل نفسه: تجعل رئيس كل قسم <strong>مديراً مباشراً</strong>
      لموظفي قسمه الذين بلا مدير. بعدها يعتمد طلباتهم بصفته مديرهم المباشر حتى
      لو كان خيار «رئيس القسم يعتمد» مقفولاً، ويظهرون تحته في الهيكل. لا تحتاجها
      إن كان الخيار مفعّلاً: الخيار وحده يوصل طلباتهم لرئيس القسم بلا تغيير في
      الهيكل.
    </p>
    <label class="checkbox-label">
      <input v-model="overwrite" type="checkbox" @change="preview = null" />
      <span>أعد توزيع من له مدير أيضاً (يلغي ترتيبك اليدوي)</span>
    </label>
    <div class="dept-auto__actions">
      <button
        type="button"
        class="btn btn--outline btn--sm"
        :disabled="busy"
        @click="loadPreview"
      >
        <span v-if="busy" class="spinner spinner--sm" />
        <template v-else>معاينة قبل التنفيذ</template>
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
    <p v-if="preview && !preview.length" class="doc-hint">
      لا أحد يحتاج توزيعاً — تأكد أن لكل قسم رئيساً
    </p>
    <ul v-else-if="preview" class="dept-auto__preview">
      <li v-for="item in preview" :key="item.employeeId">
        {{ item.fullName }} <ArrowLeft :size="12" />
        <strong>{{ item.managerName }}</strong>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { ArrowLeft } from "lucide-vue-next";
import { useDepartmentsStore } from "@/stores/departments";
import { useToast } from "@/composables/useToast";
import type { AutoAssignItem } from "@/types/hr";

const emit = defineEmits<{ done: [] }>();

const store = useDepartmentsStore();
const toast = useToast();
const overwrite = ref(false);
const busy = ref(false);
const preview = ref<AutoAssignItem[] | null>(null);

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
    emit("done");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر التوزيع"));
  } finally {
    busy.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.dept-auto {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  padding: $space-5;

  h2 {
    margin: 0;
    font-size: $font-size-base;
  }

  &__actions {
    @include flex(row, center, flex-start, $space-2);
  }

  &__preview {
    max-height: 220px;
    margin: 0;
    padding: $space-2 $space-3;
    overflow-y: auto;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    font-size: $font-size-sm;
    list-style: none;
    @include scrollbar;

    li {
      @include flex(row, center, flex-start, $space-2);
      padding: 2px 0;
    }
  }
}
</style>
