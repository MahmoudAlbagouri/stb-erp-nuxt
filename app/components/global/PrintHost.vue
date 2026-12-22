<!--
  PrintHost — مكان رسم المستند المطلوب طباعته أو تصديره (مرة في app.vue).
  الطباعة: داخل ‎.print-area‎ (مخفي على الشاشة، ووحده يظهر في الطباعة).
  التصدير: مسرح خارج الشاشة بعرض الورقة (‎.doc-capture‎) تُرسم منه الصورة والـ PDF.
-->
<template>
  <Teleport to="body">
    <div v-if="job?.mode === 'print'" class="print-area" data-print-host>
      <PrintDocument :doc="job.doc" :paper="job.paper" />
    </div>
    <div
      v-else-if="job"
      class="doc-capture"
      data-print-host
      aria-hidden="true"
    >
      <PrintDocument :doc="job.doc" :paper="job.paper" />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { usePrinter } from "@/composables/usePrinter";

const { job } = usePrinter();
</script>
