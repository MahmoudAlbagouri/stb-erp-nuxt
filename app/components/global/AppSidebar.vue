<!--
  القائمة الجانبية: بحث في الصفحات (Ctrl+K)، والمثبّتة، ثم الأقسام (يُفتح قسم
  الصفحة الحالية وحده في القوائم الطويلة). مطوية في اللاب: أيقونات الأقسام،
  وصفحات كل قسم في نافذة بجواره. المحتوى في composables/useSidebarNav.ts.
-->
<template>
  <aside class="app-sidebar" :class="{ 'is-rail': rail }">
    <div class="side-brand">
      <img src="/images/logo.png" alt="STB ERP" />
      <div v-if="!rail">
        <span class="side-brand__name">STB ERP</span>
        <span class="side-brand__sub">نظام إدارة المؤسسات</span>
      </div>
    </div>

    <div class="side-search">
      <button
        v-if="rail"
        type="button"
        class="rail-btn"
        title="بحث في الصفحات (Ctrl+K)"
        aria-label="بحث في الصفحات"
        @click="focusSearch"
      >
        <Search :size="18" />
      </button>
      <label v-else class="side-search__box">
        <Search :size="15" />
        <input
          ref="searchInput"
          v-model="nav.query.value"
          type="text"
          placeholder="ابحث عن صفحة"
          aria-label="بحث في الصفحات"
          autocomplete="off"
          @keydown.enter.prevent="openResult"
          @keydown.down.prevent="moveResult(1)"
          @keydown.up.prevent="moveResult(-1)"
          @keydown.esc="clearSearch"
        />
        <button
          v-if="nav.query.value"
          type="button"
          aria-label="مسح البحث"
          @click="clearSearch"
        >
          <X :size="14" />
        </button>
        <kbd v-else dir="ltr">Ctrl K</kbd>
      </label>
    </div>

    <nav ref="navEl" class="side-nav" aria-label="القائمة الرئيسية">
      <!-- نتائج البحث -->
      <template v-if="searching">
        <SidebarLink
          v-for="(row, index) in nav.results.value"
          :key="row.item.to"
          :item="row.item"
          :caption="row.section"
          :active="index === resultIndex"
          @click="clearSearch"
        />
        <p v-if="!nav.results.value.length" class="side-nav__empty">
          لا صفحة بهذا الاسم.
        </p>
      </template>

      <template v-else>
        <div v-if="nav.pinned.value.length" class="side-group">
          <span v-if="!rail" class="side-group__title">
            <Star :size="12" /> المثبّتة
          </span>
          <SidebarLink
            v-for="item in nav.pinned.value"
            :key="item.to"
            :item="item"
            :icon-only="rail"
            :active="item.to === nav.activeTo.value"
            :count="countOf(item.to)"
            pinned
            :pinnable="!rail"
            @pin="nav.togglePin"
          />
        </div>

        <template v-for="section in nav.sections.value" :key="section.id">
          <!-- الرئيسية: بلا رأس، ظاهرة دائماً -->
          <div v-if="!section.collapsible" class="side-group">
            <SidebarLink
              v-for="item in section.items"
              :key="item.to"
              :item="item"
              :icon-only="rail"
              :active="item.to === nav.activeTo.value"
              :count="countOf(item.to)"
            />
          </div>

          <!-- مطوية: أيقونة القسم، وصفحاته في نافذة -->
          <button
            v-else-if="rail"
            type="button"
            class="rail-btn"
            :class="{
              'is-active': section.id === nav.activeSection.value,
              'is-open': flyout?.id === section.id,
              'is-locked': section.locked,
            }"
            :aria-label="section.title"
            aria-haspopup="true"
            :aria-expanded="flyout?.id === section.id"
            @mouseenter="openFlyout(section.id, $event)"
            @mouseleave="closeFlyoutSoon"
            @click="openFlyout(section.id, $event)"
          >
            <component :is="section.icon" :size="19" :stroke-width="1.75" />
          </button>

          <div
            v-else
            class="side-section"
            :class="{
              'is-open': nav.isOpen(section.id),
              'is-current': section.id === nav.activeSection.value,
            }"
          >
            <button
              type="button"
              class="side-section__head"
              :aria-expanded="nav.isOpen(section.id)"
              @click="nav.toggle(section.id)"
            >
              <component
                :is="section.icon"
                class="side-section__icon"
                :class="{ 'is-locked': section.locked }"
              />
              <span>{{ section.title }}</span>
              <Lock
                v-if="section.locked"
                :size="13"
                class="side-section__lock"
              />
              <ChevronDown :size="15" class="side-section__arrow" />
            </button>
            <!-- قسم الصفحة يُفتح بحركة: مكانها النهائي بعدها -->
            <Transition
              name="side-open"
              @after-enter="
                section.id === nav.activeSection.value && revealActive()
              "
            >
              <div v-if="nav.isOpen(section.id)" class="side-section__body">
                <div class="side-section__items">
                  <SidebarLink
                    v-for="item in section.items"
                    :key="item.to"
                    :item="item"
                    :active="item.to === nav.activeTo.value"
                    :count="countOf(item.to)"
                    :pinned="nav.isPinned(item.to)"
                    pinnable
                    @pin="nav.togglePin"
                  />
                </div>
              </div>
            </Transition>
          </div>
        </template>
      </template>
    </nav>

    <div class="side-user">
      <NuxtLink
        to="/dashboard/profile"
        class="side-user__link"
        :title="rail ? `${displayName} — ملفي الشخصي` : 'ملفي الشخصي'"
      >
        <EmployeeAvatar
          :name="displayName"
          :photo="profile.data?.personal.employee?.photo"
          :size="34"
        />
        <span v-if="!rail" class="side-user__text">
          <b>{{ displayName }}</b>
          <small>{{ roleLabel }}</small>
        </span>
      </NuxtLink>
      <button
        type="button"
        class="side-user__logout"
        title="تسجيل الخروج"
        aria-label="تسجيل الخروج"
        @click="auth.logout()"
      >
        <LogOut :size="16" />
      </button>
    </div>

    <ClientOnly>
      <Teleport to="body">
        <Transition name="fade">
          <div
            v-if="rail && flyoutSection"
            class="side-flyout"
            :style="{ top: `${flyout!.top}px` }"
            @mouseenter="keepFlyout"
            @mouseleave="closeFlyoutSoon"
          >
            <strong>{{ flyoutSection.title }}</strong>
            <SidebarLink
              v-for="item in flyoutSection.items"
              :key="item.to"
              :item="item"
              :active="item.to === nav.activeTo.value"
              :count="countOf(item.to)"
              :pinned="nav.isPinned(item.to)"
              pinnable
              @pin="nav.togglePin"
            />
          </div>
        </Transition>
      </Teleport>
    </ClientOnly>
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { ChevronDown, Lock, LogOut, Search, Star, X } from "lucide-vue-next";
import { useUiStore } from "@/stores/ui";
import { useAuthStore } from "@/stores/auth";
import { useProfileStore } from "@/stores/profile";
import { useNotificationsStore } from "@/stores/notifications";
import { useRequestsStore } from "@/stores/requests";
import { useSidebarNav } from "@/composables/useSidebarNav";

const ui = useUiStore();
const auth = useAuthStore();
const profile = useProfileStore();
const notifications = useNotificationsStore();
const requests = useRequestsStore();
const route = useRoute();
const nav = useSidebarNav();

/** الطي خاص باللاب: في الشاشات الأصغر القائمة درج كامل دائماً */
const isDesktop = ref(true);
const rail = computed(() => isDesktop.value && !ui.sidebarOpen);

/** ما ينتظره: إشعارات لم تُقرأ، وطلبات تنتظر قراره */
const countOf = (to: string): number => {
  if (to === "/dashboard/notifications") return notifications.unreadCount;
  if (to === "/dashboard/requests") return requests.counts.inbox;
  return 0;
};

const displayName = computed(() => profile.fullName || "جاري التحميل…");
const roleLabel = computed(() => {
  if (auth.supportTenant) return "مالك النظام — وضع الدعم";
  if (auth.isSystemAdmin) return "مالك النظام";
  if (auth.isSuperAdmin) return "مالك الشركة";
  return auth.role?.name || profile.data?.personal?.user?.role || "مستخدم";
});

// ─── البحث ──────────────────────────────────────────
const searchInput = ref<HTMLInputElement | null>(null);
const resultIndex = ref(0);
const searching = computed(() => !rail.value && !!nav.query.value.trim());
watch(nav.query, () => (resultIndex.value = 0));

const focusSearch = async () => {
  if (isDesktop.value) ui.sidebarOpen = true;
  else ui.mobileNavOpen = true;
  await nextTick();
  searchInput.value?.focus();
  searchInput.value?.select();
};
const clearSearch = () => {
  nav.query.value = "";
};
const moveResult = (step: number) => {
  const total = nav.results.value.length;
  if (!total) return;
  resultIndex.value = (resultIndex.value + step + total) % total;
  void nextTick(revealActive);
};
const openResult = () => {
  const row = nav.results.value[resultIndex.value];
  if (!row) return;
  clearSearch();
  searchInput.value?.blur();
  void navigateTo(row.item.to);
};

// ─── نافذة القسم (القائمة المطوية) ───────────────────
const flyout = ref<{ id: string; top: number } | null>(null);
const flyoutSection = computed(() =>
  nav.sections.value.find((s) => s.id === flyout.value?.id),
);
let flyoutTimer: ReturnType<typeof setTimeout> | undefined;
const keepFlyout = () => clearTimeout(flyoutTimer);
const closeFlyout = () => {
  keepFlyout();
  flyout.value = null;
};
const closeFlyoutSoon = () => {
  keepFlyout();
  flyoutTimer = setTimeout(closeFlyout, 200);
};
const openFlyout = (id: string, event: Event) => {
  keepFlyout();
  const count = nav.sections.value.find((s) => s.id === id)?.items.length ?? 0;
  const { top } = (event.currentTarget as HTMLElement).getBoundingClientRect();
  // لا تنزل تحت حافة الشاشة: العنوان وكل صفحة 36
  const height = Math.min(count * 38 + 56, window.innerHeight - 16);
  flyout.value = {
    id,
    top: Math.max(8, Math.min(top, window.innerHeight - height - 8)),
  };
};

// ─── الصفحة الحالية ظاهرة في قائمة طويلة ──────────────
const navEl = ref<HTMLElement | null>(null);
const revealActive = () =>
  navEl.value
    ?.querySelector(".side-section .is-active, .is-active")
    ?.scrollIntoView({ block: "nearest" });
watch(
  () => route.path,
  () => {
    closeFlyout();
    void nextTick(revealActive);
  },
);

const onKey = (event: KeyboardEvent) => {
  if (event.key === "Escape") closeFlyout();
  // KeyK لا الحرف: لوحة المفاتيح عربية غالباً
  if ((event.ctrlKey || event.metaKey) && event.code === "KeyK") {
    event.preventDefault();
    void focusSearch();
  }
};

let media: MediaQueryList | undefined;
const syncMedia = () => (isDesktop.value = media?.matches ?? true);

// في المتصفح فقط: أول رسم يطابق ما رسمه السيرفر
onMounted(async () => {
  media = window.matchMedia("(min-width: 1025px)");
  syncMedia();
  media.addEventListener("change", syncMedia);
  window.addEventListener("keydown", onKey);
  ui.restoreSidebar();
  void nextTick(revealActive);
  if (!auth.isAuthenticated) return;
  if (!auth.isSystemAdmin) void requests.fetchCounts();
  if (!profile.isLoaded) await profile.fetchProfile().catch(() => undefined);
});
onBeforeUnmount(() => {
  media?.removeEventListener("change", syncMedia);
  window.removeEventListener("keydown", onKey);
  keepFlyout();
});
</script>

<style lang="scss">
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.app-sidebar {
  position: fixed;
  top: 0;
  right: 0;
  z-index: $z-sidebar;
  display: flex;
  flex-direction: column;
  width: $sidebar-width;
  height: 100vh;
  overflow: hidden;
  background: $gradient-sidebar;
  border-left: 1px solid $stb-border;
  transition: width $transition-base;
}

.side-brand {
  @include flex(row, center, flex-start, $space-3);
  flex-shrink: 0;
  padding: $space-4 $space-4 $space-3;

  img {
    width: 34px;
    height: 34px;
    object-fit: contain;
    flex-shrink: 0;
  }
  &__name {
    display: block;
    font-size: 15px;
    font-weight: 600;
    color: $stb-text-primary;
  }
  &__sub {
    display: block;
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
}

.side-search {
  flex-shrink: 0;
  padding: 0 $space-3 $space-3;
  border-bottom: 1px solid $stb-border;

  &__box {
    @include flex(row, center, flex-start, $space-2);
    height: 36px;
    padding: 0 $space-2 0 6px;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface;
    color: $stb-text-muted;
    cursor: text;

    &:focus-within {
      border-color: $stb-accent;
      box-shadow: 0 0 0 3px $stb-focus-ring;
    }
    svg {
      flex-shrink: 0;
    }
    input {
      flex: 1;
      min-width: 0;
      padding: 0;
      border: 0;
      outline: 0;
      background: none;
      color: $stb-text-primary;
      font: inherit;
      font-size: 13px;

      &::placeholder {
        color: $stb-text-muted;
      }
    }
    button {
      @include flex(row, center, center);
      width: 24px;
      height: 24px;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      cursor: pointer;
    }
    kbd {
      padding: 1px 6px;
      border: 1px solid $stb-border;
      border-radius: $radius-sm;
      font-family: $font-mono;
      font-size: 10px;
      white-space: nowrap;

      // بلا لوحة مفاتيح: لا اختصار يُعرض
      @include respond-to("lg") {
        display: none;
      }
    }
  }
}

.side-nav {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
  padding: $space-3 $space-2;
  @include scrollbar;

  &__empty {
    padding: $space-6 $space-3;
    color: $stb-text-muted;
    font-size: $font-size-sm;
    text-align: center;
  }
}

.side-group {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin-bottom: $space-2;
  padding-bottom: $space-2;
  border-bottom: 1px solid $stb-border;

  &__title {
    @include flex(row, center, flex-start, 6px);
    padding: 2px $space-3 $space-1;
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
}

.side-section {
  &__head {
    @include flex(row, center, flex-start, $space-3);
    width: 100%;
    min-height: 38px;
    padding: 6px $space-3;
    border: 0;
    border-radius: $radius-md;
    background: none;
    color: $stb-text-primary;
    font: inherit;
    font-size: $font-size-sm;
    font-weight: 600;
    text-align: start;
    cursor: pointer;
    transition: background-color $transition-fast;

    > span {
      flex: 1;
      min-width: 0;
    }
    &:hover {
      background: $stb-surface-3;
    }
    &:focus-visible {
      outline: 2px solid $stb-accent;
      outline-offset: -2px;
    }
  }
  &__icon {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    stroke-width: 1.75px;
    color: $stb-text-muted;

    &.is-locked {
      opacity: 0.6;
    }
  }
  // قسم الصفحة الحالية معروف ولو كان مطوياً
  &.is-current &__icon {
    color: $stb-accent;
  }
  &__lock {
    flex-shrink: 0;
    color: $stb-warning;
  }
  &__arrow {
    flex-shrink: 0;
    color: $stb-text-muted;
    transition: transform $transition-base;
  }
  &.is-open &__arrow {
    transform: rotate(180deg);
  }
  &__body {
    display: grid;
    grid-template-rows: 1fr;
  }
  &__items {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-height: 0;
    overflow: hidden;
    margin: 2px 20px $space-2 0;
    padding-right: $space-2;
    border-right: 1px solid $stb-border;

    // الصفحات تحت رأس بأيقونة: أصغر منه درجة
    .nav-link {
      min-height: 34px;
      gap: 10px;
      font-size: 13px;
    }
    .nav-link__icon {
      width: 16px;
      height: 16px;
    }
  }
}

.side-open-enter-active,
.side-open-leave-active {
  transition:
    grid-template-rows $transition-base,
    opacity $transition-base;
}
.side-open-enter-from,
.side-open-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .side-open-enter-active,
  .side-open-leave-active {
    transition: none;
  }
}

.side-user {
  @include flex(row, center, space-between, $space-2);
  flex-shrink: 0;
  padding: $space-3;
  border-top: 1px solid $stb-border;

  &__link {
    @include flex(row, center, flex-start, $space-3);
    flex: 1;
    min-width: 0;
    padding: 6px;
    border-radius: $radius-md;
    text-decoration: none;
    transition: background-color $transition-fast;

    &:hover {
      background: $stb-surface-3;
    }
  }
  &__text {
    min-width: 0;

    b,
    small {
      display: block;
      @include truncate;
    }
    b {
      font-size: 13px;
      font-weight: 600;
      color: $stb-text-primary;
    }
    small {
      font-size: $font-size-xs;
      color: $stb-text-muted;
    }
  }
  &__logout {
    @include flex(row, center, center);
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: none;
    color: $stb-text-muted;
    cursor: pointer;

    &:hover {
      border-color: $stb-danger;
      background: $stb-danger-soft;
      color: $stb-danger;
    }
  }
}

.rail-btn {
  @include flex(row, center, center);
  position: relative;
  flex-shrink: 0;
  width: 100%;
  height: 38px;
  padding: 0;
  border: 0;
  border-radius: $radius-md;
  background: none;
  color: $stb-text-secondary;
  cursor: pointer;

  &:hover,
  &.is-open {
    background: $stb-surface-3;
    color: $stb-text-primary;
  }
  &.is-active {
    background: $stb-brand-soft;
    color: $stb-accent;
  }
  &.is-locked {
    opacity: 0.5;
  }
  &:focus-visible {
    outline: 2px solid $stb-accent;
    outline-offset: -2px;
  }
}

.app-sidebar.is-rail {
  .side-brand {
    justify-content: center;
    padding-inline: 0;
  }
  .side-search {
    padding-inline: $space-2;
  }
  .side-nav {
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
  .nav-link {
    justify-content: center;
    min-height: 38px;
    padding: 0;
  }
  .side-user {
    flex-direction: column;
    padding-inline: 0;
  }
}

.side-flyout {
  position: fixed;
  right: $sidebar-collapsed + 6px;
  z-index: $z-dropdown;
  display: flex;
  flex-direction: column;
  gap: 1px;
  width: 240px;
  max-height: calc(100vh - 16px);
  overflow-y: auto;
  padding: $space-2;
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  background: $stb-surface-2;
  box-shadow: $shadow-lg;
  direction: rtl;
  @include scrollbar;

  > strong {
    padding: 6px $space-3 $space-2;
    font-size: $font-size-sm;
    color: $stb-text-primary;
  }
}
</style>
