<!--
  رأس الملف الشخصي: من أنا (الصورة والاسم والدور والقسم والمدير) وبياناتي. الحقل
  الفارغ لا يظهر، والحساب غير المربوط بملف موظف تظهر بيانات دخوله فقط.
-->
<template>
  <section class="card identity">
    <div class="identity__head">
      <EmployeeAvatar
        :name="store.fullName"
        :photo="employee?.photo"
        :size="72"
      />
      <div class="identity__who">
        <h2>{{ store.fullName }}</h2>
        <p v-if="position">{{ position }}</p>
        <div class="identity__tags">
          <span class="badge badge--system">{{ roleLabel }}</span>
          <span v-if="employee?.branchName" class="identity__tag">
            <MapPin :size="13" /> {{ employee.branchName }}
          </span>
          <span v-if="employee?.managerName" class="identity__tag">
            <UserRound :size="13" /> مديري: {{ employee.managerName }}
          </span>
        </div>
      </div>
    </div>

    <dl class="identity__facts">
      <div v-for="fact in facts" :key="fact.label" class="fact">
        <span class="fact__icon"><component :is="fact.icon" :size="16" /></span>
        <div>
          <dt>{{ fact.label }}</dt>
          <dd :class="{ 'is-late': fact.late }">
            <bdi :dir="fact.ltr ? 'ltr' : undefined">{{ fact.value }}</bdi>
          </dd>
        </div>
      </div>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { computed, type Component } from "vue";
import {
  AtSign,
  Calendar,
  Globe,
  Hash,
  IdCard,
  Mail,
  MapPin,
  Phone,
  UserRound,
} from "lucide-vue-next";
import { useProfileStore } from "@/stores/profile";
import { useAuthStore } from "@/stores/auth";

const store = useProfileStore();
const auth = useAuthStore();
const { nationalityLabel, residencyLabel } = useLabor();

const user = computed(() => store.data?.personal.user);
const employee = computed(() => store.data?.personal.employee ?? null);

const position = computed(() =>
  [employee.value?.jobTitle, employee.value?.department?.name]
    .filter(Boolean)
    .join(" · "),
);
const roleLabel = computed(() => {
  if (auth.isSystemAdmin) return "مالك النظام";
  if (auth.isSuperAdmin) return "مالك الشركة";
  return user.value?.role || "مستخدم";
});

interface Fact {
  label: string;
  value: string;
  icon: Component;
  ltr?: boolean;
  late?: boolean;
}
const facts = computed<Fact[]>(() => {
  const e = employee.value;
  const u = user.value;
  const rows: (Omit<Fact, "value"> & { value?: string | null })[] = [
    { label: "كود الموظف", value: e?.employeeCode, icon: Hash, ltr: true },
    { label: "رقم الهاتف", value: e?.phone, icon: Phone, ltr: true },
    { label: "البريد الإلكتروني", value: u?.email, icon: Mail, ltr: true },
    { label: "اسم المستخدم", value: u?.username, icon: AtSign, ltr: true },
    {
      label: e ? "تاريخ التعيين" : "تاريخ إنشاء الحساب",
      value: formatDate(e ? e.joinDate : u?.joinedAt),
      icon: Calendar,
      ltr: true,
    },
    {
      label: "الجنسية",
      value: e ? nationalityLabel(e.nationalityType) : null,
      icon: Globe,
    },
    {
      label: `انتهاء ${residencyLabel.value}`,
      value: e?.iqamaExpiryDate ? formatDate(e.iqamaExpiryDate) : null,
      late:
        !!e?.iqamaExpiryDate &&
        e.iqamaExpiryDate.slice(0, 10) < companyToday(),
      icon: IdCard,
      ltr: true,
    },
  ];
  return rows.filter((f): f is Fact => !!f.value && f.value !== "—");
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.identity {
  margin-bottom: $space-4;

  &__head {
    @include flex(row, center, flex-start, $space-4);
  }
  &__who {
    min-width: 0;

    h2 {
      margin: 0;
      font-size: $font-size-xl;
      font-weight: 600;
      color: $stb-text-primary;
      overflow-wrap: anywhere;
    }
    p {
      margin: 2px 0 0;
      font-size: $font-size-sm;
      color: $stb-text-secondary;
    }
  }
  &__tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-2 $space-3;
    margin-top: $space-2;
  }
  &__tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
  &__facts {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
    gap: $space-4;
    margin: $space-5 0 0;
    padding-top: $space-4;
    border-top: 1px solid $stb-border;
  }
}

.fact {
  @include flex(row, center, flex-start, $space-3);
  min-width: 0;

  &__icon {
    @include flex(row, center, center);
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border-radius: $radius-md;
    background: $stb-brand-soft;
    color: $stb-accent;
  }
  > div {
    min-width: 0;
  }
  dt {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }
  dd {
    margin: 0;
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-primary;
    overflow-wrap: anywhere;

    &.is-late {
      color: $stb-danger;
    }
  }
}

@include respond-to("sm") {
  .identity__facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: $space-3;
  }
  .fact__icon {
    display: none;
  }
}
</style>
