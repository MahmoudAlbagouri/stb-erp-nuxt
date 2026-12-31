<!-- معلومة داخل النموذج: ما سيحدث، أو تنبيه هادئ لا يمنع الحفظ -->
<template>
  <p class="hr-note"><Info :size="14" /><span><slot /></span></p>
</template>

<script setup lang="ts">
import { Info } from "lucide-vue-next";
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.hr-note {
  display: flex;
  align-items: flex-start;
  gap: $space-2;
  margin: 0;
  padding: $space-3;
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  color: $stb-text-secondary;
  font-size: $font-size-xs;

  svg {
    flex-shrink: 0;
    margin-top: 3px;
    color: $stb-accent;
  }
}
</style>
