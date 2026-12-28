<!-- من يطلب لنفسه فقط (بلا صلاحية عرض القائمة): طلباته في مركز الطلبات -->
<template>
  <div class="card empty-card">
    <div class="empty-state">
      <Inbox :size="36" class="empty-icon" />
      <div class="empty-state__title">طلباتك في مركز الطلبات</div>
      <div class="empty-state__text">تابع هناك حالة كل طلب ومن عليه القرار</div>
      <NuxtLink to="/dashboard/requests" class="btn btn--outline mt-4">
        فتح طلباتي
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Inbox } from "lucide-vue-next";
</script>
