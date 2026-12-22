<!-- pages/dashboard/inventory/reports.vue — تقارير المخزون: التقييم، حركة الأصناف، الراكد، تحت حد الطلب، والصلاحية -->
<template>
  <CommerceReports
    area="inventory"
    title="تقارير المخزون"
    description="قيمة المخزون وحركة الأصناف والراكد والنواقص والصلاحية — تُطبع A4 أو حرارياً وتُصدَّر صورة وPDF وExcel"
  />
</template>

<script setup lang="ts">
definePageMeta({ middleware: "auth" });
</script>
