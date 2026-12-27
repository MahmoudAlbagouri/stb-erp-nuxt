<!-- pages/dashboard/delivery/reports.vue — تقارير التوصيل: أداء الطيارين وشركات الشحن، أسباب عدم التسليم، المناطق، الفترات، وأعمار النقدية لدى الطيارين -->
<template>
  <CommerceReports
    area="delivery"
    title="تقارير التوصيل"
    description="أداء الطيارين وشركات الشحن والالتزام بالموعد وأسباب عدم التسليم والنقدية لدى الطيارين — تُطبع A4 أو حرارياً وتُصدَّر صورة وPDF وExcel"
  />
</template>

<script setup lang="ts">
definePageMeta({ middleware: "auth" });
</script>
