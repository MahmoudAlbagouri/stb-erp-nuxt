<!--
  سجل تدقيق كيان واحد: من فعل ماذا ومتى، وما تغيّر فيه (قبل ← بعد). مكوّن قابل
  لإعادة الاستخدام في أي صفحة من النظام:

    <AuditTrail entity="employee" :entity-id="id" />
    <AuditTrail entity="sales_invoice" :entity-id="invoice.id" />

  النوع هو نفسه type في audit-catalog بالباك إند. بلا صلاحية view_audit_log لا
  يظهر شيء. زر جاهز يفتحه في درج: AuditButton.
-->
<template>
  <div v-if="allowed" class="audit-trail">
    <div v-if="loading && !logs.length" class="audit-trail__state">
      <span class="spinner spinner--sm" />
    </div>
    <p v-else-if="error" class="audit-trail__state">{{ error }}</p>
    <p v-else-if="!logs.length" class="audit-trail__state">
      لا حركات مسجّلة على هذا السجل بعد
    </p>
    <ol v-else class="audit-trail__list">
      <AuditEntry v-for="log in logs" :key="log.id" :log="log" />
    </ol>
    <button
      v-if="logs.length < total"
      type="button"
      class="btn btn--ghost btn--sm audit-trail__more"
      :disabled="loading"
      @click="loadMore"
    >
      <span v-if="loading" class="spinner spinner--sm" />
      <template v-else>عرض الأقدم ({{ total - logs.length }})</template>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AuditEntry from "./AuditEntry.vue";
import { useAuditStore } from "@/stores/audit";
import { useAccess } from "@/composables/useAccess";
import type { AuditLog } from "@/types/hr";

const props = defineProps<{ entity: string; entityId: string }>();

const store = useAuditStore();
const { can, P } = useAccess();
const allowed = computed(() => can(P.AUDIT_VIEW));

const logs = ref<AuditLog[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const error = ref("");

const load = async () => {
  if (!allowed.value || !props.entityId) return;
  loading.value = true;
  error.value = "";
  try {
    const res = await store.ofEntity(props.entity, props.entityId, page.value);
    logs.value =
      page.value === 1 ? res.data : [...logs.value, ...res.data];
    total.value = res.total;
  } catch (e) {
    error.value = getErrorMessage(e, "تعذر تحميل سجل التدقيق");
  } finally {
    loading.value = false;
  }
};

const loadMore = () => {
  page.value += 1;
  void load();
};

const reload = () => {
  page.value = 1;
  logs.value = [];
  total.value = 0;
  void load();
};

watch(() => [props.entity, props.entityId], reload, { immediate: true });
defineExpose({ reload });
</script>

<style lang="scss" scoped>
.audit-trail {
  display: flex;
  flex-direction: column;
  gap: $space-3;

  &__state {
    padding: $space-6 $space-4;
    color: $stb-text-muted;
    font-size: $font-size-sm;
    text-align: center;
  }

  &__list {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__more {
    align-self: center;
  }
}
</style>
