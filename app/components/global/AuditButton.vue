<!--
  زر «السجل»: يفتح درج تدقيق سجل بعينه (من عدّله ومتى وماذا تغيّر). ضعه في أي
  صفحة: <AuditButton entity="product" :entity-id="product.id" :name="product.name" />
  لا يظهر لمن لا يملك عرض سجل التدقيق.
-->
<template>
  <button
    v-if="allowed && entityId"
    type="button"
    class="btn"
    :class="
      iconOnly ? 'btn--icon btn--ghost btn--sm' : 'btn--ghost btn--sm'
    "
    title="سجل التدقيق: من فعل ماذا ومتى"
    aria-label="سجل التدقيق"
    @click.stop="open = true"
  >
    <History :size="15" />
    <span v-if="!iconOnly">السجل</span>
  </button>
  <SideDrawer
    v-if="allowed"
    v-model="open"
    :title="name ? `سجل: ${name}` : 'سجل التدقيق'"
    :icon="History"
    width="560px"
  >
    <AuditTrail v-if="open" :entity="entity" :entity-id="entityId" />
  </SideDrawer>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { History } from "lucide-vue-next";
import AuditTrail from "@/components/audit/AuditTrail.vue";
import { useAccess } from "@/composables/useAccess";

defineOptions({ inheritAttrs: false });
defineProps<{
  entity: string;
  entityId: string;
  name?: string | null;
  iconOnly?: boolean;
}>();

const { can, P } = useAccess();
const allowed = computed(() => can(P.AUDIT_VIEW));
const open = ref(false);
</script>
