<!-- لا نتائج للبحث أو الفلتر (السجلات موجودة) -->
<template>
  <div class="card empty-card">
    <div class="empty-state">
      <SearchX :size="32" class="empty-icon" />
      <div class="empty-state__title">لا نتائج مطابقة</div>
      <button type="button" class="btn btn--outline btn--sm" @click="list.clear()">
        مسح البحث والفلاتر
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { SearchX } from "lucide-vue-next";

defineProps<{ list: { clear: () => void } }>();
</script>
