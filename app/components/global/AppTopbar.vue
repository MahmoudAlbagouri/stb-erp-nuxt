<template>
  <header class="app-topbar">
    <!-- ✅ زر القائمة بأيقونة Lucide -->
    <button
      class="topbar-toggle"
      @click="ui.toggleSidebar"
      aria-label="فتح/إغلاق القائمة"
    >
      <Menu :size="20" />
    </button>

    <div class="topbar-breadcrumb">
      <!-- ✅ أيقونة المنزل للصفحة الرئيسية -->
      <Home :size="16" class="breadcrumb-icon home-icon" />
      <span class="topbar-breadcrumb__sep">/</span>
      <span class="topbar-breadcrumb__current">{{ pageTitle }}</span>
    </div>
    <div class="topbar-actions">
      <!-- ✅ إضافة جرس الإشعارات هنا -->
      <!-- حركة الخلفية: يظهر حيث توجد الخلفية فقط (الرئيسية) -->
      <button
        v-if="backdropHere"
        type="button"
        class="topbar-toggle"
        :class="{ 'is-off': !motion.enabled.value }"
        :title="motion.enabled.value ? 'إيقاف حركة الخلفية' : 'تشغيل حركة الخلفية'"
        :aria-label="motion.enabled.value ? 'إيقاف حركة الخلفية' : 'تشغيل حركة الخلفية'"
        :aria-pressed="motion.enabled.value"
        @click="motion.toggle"
      >
        <Waves :size="18" />
      </button>
      <AttendanceQuick />
      <ThemeToggle />
      <OfficeMenu />
      <NotificationBell />

      <div class="topbar-badge">
        <span v-if="auth.supportTenant" class="badge badge--pending"
          >وضع الدعم</span
        >
        <span v-else-if="auth.isSuperAdmin" class="badge badge--active"
          >مالك الشركة</span
        >
        <span v-else-if="auth.isSystemAdmin" class="badge badge--active"
          >مالك النظام</span
        >
        <span v-else class="badge badge--tenant">مستخدم</span>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { useUiStore } from "@/stores/ui";
import { useAuthStore } from "@/stores/auth";
import { useRoute } from "nuxt/app";
import { computed } from "vue";
// ✅ استيراد الأيقونات
import { Menu, Home, Waves } from "lucide-vue-next";
import AttendanceQuick from "@/components/attendance/AttendanceQuick.vue";
import { findNavItem } from "@/utils/navigation";
import { backdropAllowedOn, useBackdrop } from "@/composables/useBackdrop";

const ui = useUiStore();
const auth = useAuthStore();
const route = useRoute();

// العنوان من خريطة التنقل (المصدر الوحيد لأسماء الصفحات)
const pageTitle = computed(() => findNavItem(route.path)?.label ?? "الصفحة");

const motion = useBackdrop();
const backdropHere = computed(() => backdropAllowedOn(route.path));
</script>

<style lang="scss">
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.app-topbar {
  height: $topbar-height;
  background: $stb-surface-2;
  border-bottom: 1px solid $stb-border;
  @include flex(row, center, flex-start, $space-4);
  padding: 0 $space-6;
  position: sticky;
  top: 0;
  z-index: $z-topbar;
  flex-shrink: 0;
}

.topbar-toggle {
  width: 36px;
  height: 36px;
  background: none;
  border: none;
  cursor: pointer;
  @include flex(row, center, center);
  border-radius: $radius-md;
  color: $stb-text-secondary;
  transition:
    background-color $transition-fast,
    color $transition-fast;

  &:hover {
    background: $stb-surface-3;
    color: $stb-text-primary;
  }

  &.is-off {
    color: $stb-text-muted;
    opacity: 0.6;
  }
}

.topbar-breadcrumb {
  @include flex(row, center, flex-start, $space-2);
  font-size: $font-size-sm;

  .breadcrumb-icon {
    color: $stb-text-muted;
    flex-shrink: 0;
  }

  &__sep {
    color: $stb-text-muted;
    margin: 0 $space-1;
  }

  &__current {
    color: $stb-text-primary;
    font-weight: 600;
  }
}

.topbar-actions {
  margin-right: auto;
  @include flex(row, center, flex-end, $space-3);
}

@include respond-to("sm") {
  .app-topbar {
    height: 56px;
    padding: 0 $space-3;
    gap: $space-2;
  }

  .topbar-breadcrumb {
    min-width: 0;

    .breadcrumb-icon,
    &__sep {
      display: none;
    }

    &__current {
      overflow: hidden;
      font-size: $font-size-base;
      font-weight: 600;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }

  .topbar-actions {
    gap: $space-2;
    flex-shrink: 0;
  }

  // صفة المستخدم تظهر في درج القائمة؛ لا حاجة لتكرارها في شريط ضيق
  .topbar-badge {
    display: none;
  }
}
</style>
