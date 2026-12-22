<!-- pages/dashboard/sales/reports.vue — تقارير المبيعات: حسب الفترة والصنف والعميل والبائع والفرع، المقبوضات، المرتجعات، وأعمار ديون العملاء -->
<template>
  <CommerceReports
    area="sales"
    title="تقارير المبيعات"
    description="المبيعات والأرباح والمقبوضات والمرتجعات وأعمار الديون — تُطبع A4 أو حرارياً وتُصدَّر صورة وPDF وExcel"
  />
</template>

<script setup lang="ts">
definePageMeta({ middleware: "auth" });
</script>
