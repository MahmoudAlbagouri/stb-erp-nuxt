<!--
  زر تأجيل قسط شهر في صف القرض أو السلفة أو الخصم. ما يُحصَّل مباشرة لا قسط له في
  المسير: الزر باهت، ويقول السبب عند الوقوف عليه أو الضغط (الجوال بلا وقوف).
-->
<template>
  <button
    type="button"
    class="btn btn--ghost btn--sm"
    :class="{ 'is-off': direct }"
    :title="label"
    :aria-label="label"
    :aria-disabled="direct"
    @click="direct ? toast.info(label) : emit('defer')"
  >
    <CalendarClock :size="14" />
  </button>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { CalendarClock } from "lucide-vue-next";
import { useToast } from "@/composables/useToast";

const props = defineProps<{
  /** يُحصَّل مباشرة خارج المسير */
  direct: boolean;
  /** كيف يُحوَّل للمسير من هذه الصفحة */
  hint?: string;
}>();
const emit = defineEmits<{ defer: [] }>();

const toast = useToast();
const label = computed(() =>
  props.direct
    ? ["التأجيل لما يُخصم من المسير فقط، وهذا تحصيل مباشر", props.hint]
        .filter(Boolean)
        .join(". ")
    : "تأجيل قسط شهر",
);
</script>

<style lang="scss" scoped>
.is-off {
  opacity: 0.45;
  cursor: help;
}
</style>
