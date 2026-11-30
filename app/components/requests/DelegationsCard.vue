<!-- تفويضاتي: من أنوب عنه (وصلاحياته التي معي)، ومن ينوب عني — في ملفي الشخصي -->
<template>
  <section v-if="rows.length" id="delegations" class="card delegations">
    <h3><UserCog :size="18" /> تفويض الصلاحيات</h3>
    <ul>
      <li v-for="row in rows" :key="row.id">
        <div>
          <strong>{{ row.title }}</strong>
          <span>
            {{ dayText(row.startDate) }} – {{ dayText(row.endDate) }} ·
            {{
              row.mode === "same"
                ? "نفس الصلاحيات"
                : `${row.permissions.length} صلاحية محددة`
            }}
          </span>
        </div>
        <span :class="['badge', row.state.badge]">{{ row.state.label }}</span>
      </li>
    </ul>
    <p v-if="activeNow" class="delegations__note">
      صلاحيات التفويض الجاري تعمل الآن مع صلاحياتك. بدأت للتو ولا تراها؟ تظهر
      خلال ربع ساعة أو بتسجيل الدخول من جديد.
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { UserCog } from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { useRequestsStore } from "@/stores/requests";
import type { Delegation } from "@/types/hr";

const store = useRequestsStore();
const auth = useAuthStore();
const list = ref<Delegation[]>([]);

const dayText = (day: string) => formatDate(`${day.slice(0, 10)}T00:00:00`);

const stateOf = (d: Delegation) => {
  const today = companyToday();
  if (d.revokedAt) return { label: "أُلغي", badge: "badge--terminated" };
  if (today < d.startDate) return { label: "قادم", badge: "badge--trial" };
  if (today > d.endDate) return { label: "انتهى", badge: "badge--inactive" };
  return { label: "جارٍ", badge: "badge--active" };
};

const rows = computed(() =>
  list.value.map((d) => {
    const mine = d.toEmployee?.id === auth.decodedToken?.employeeId;
    return {
      ...d,
      mine,
      title: mine
        ? `تنوب عن ${d.fromEmployee?.fullName ?? "—"}`
        : `ينوب عنك ${d.toEmployee?.fullName ?? "—"}`,
      state: stateOf(d),
    };
  }),
);
const activeNow = computed(() =>
  rows.value.some((r) => r.mine && r.state.label === "جارٍ"),
);

onMounted(async () => {
  try {
    list.value = await store.myDelegations();
  } catch {
    // بلا تفويضات يُعرض الملف كما هو
  }
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.delegations {
  scroll-margin-top: 80px;

  h3 {
    @include flex(row, center, flex-start, $space-2);
    margin: 0 0 $space-3;
    font-size: $font-size-base;
    font-weight: 600;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    @include flex(row, center, space-between, $space-3);
    padding: $space-3 0;
    border-top: 1px solid $stb-border;
    font-size: $font-size-sm;

    strong {
      display: block;
      font-weight: 600;
    }

    div span {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }

  &__note {
    margin: $space-2 0 0;
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }
}
</style>
