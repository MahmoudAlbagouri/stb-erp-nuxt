<!-- pages/dashboard/purchasing/reports.vue — تقارير المشتريات والموردين: حسب الفترة والمورد والصنف، السداد، المرتجعات، وأعمار مستحقات الموردين -->
<template>
  <CommerceReports
    area="purchasing"
    title="تقارير المشتريات والموردين"
    description="المشتريات ومتوسط التكلفة والسداد والمرتجعات وأعمار مستحقات الموردين — تُطبع A4 أو حرارياً وتُصدَّر صورة وPDF وExcel"
  />
</template>

<script setup lang="ts">
definePageMeta({ middleware: "auth" });
</script>
