<!--
  بطاقة موظف في القائمة: من هو، ومعلوماته بأيقوناتها، ومستنداته. لونها من أسوأ
  مواعيده: أحمر ما فات (إقامة، عقد، شهادة)، وأصفر ما قارب — والسبب مكتوب أعلاها.
-->
<template>
  <article class="emp-card" :data-tone="alerts[0]?.tone" @click="emit('open')">
    <header class="emp-card__head">
      <EmployeeAvatar :name="employee.fullName" :photo="employee.photo" :size="48" />
      <div>
        <NuxtLink
          :to="`/dashboard/employees/${employee.id}`"
          class="emp-card__name"
          @click.stop
          >{{ employee.fullName }}</NuxtLink
        >
        <span>{{ employee.jobTitle || "بلا مسمى وظيفي" }}</span>
      </div>
      <span :class="`badge badge--${employee.status}`">{{
        STATUS_LABEL[employee.status]
      }}</span>
    </header>

    <ul v-if="alerts.length" class="emp-card__alerts">
      <li v-for="alert in alerts" :key="alert.text" :data-tone="alert.tone">
        <CircleAlert v-if="alert.tone === 'danger'" :size="15" />
        <TriangleAlert v-else :size="15" />
        {{ alert.text }}
      </li>
    </ul>

    <dl class="emp-card__facts">
      <div v-for="fact in facts" :key="fact.label">
        <dt><component :is="fact.icon" :size="15" /> {{ fact.label }}</dt>
        <dd :dir="fact.ltr ? 'ltr' : undefined">{{ fact.value }}</dd>
      </div>
    </dl>

    <footer class="emp-card__foot" @click.stop>
      <span v-if="employee.user" class="emp-card__chip" title="له حساب دخول">
        <ShieldCheck :size="13" /> مستخدم
      </span>
      <button
        v-for="doc in documents"
        :key="doc.key"
        type="button"
        class="emp-card__chip"
        :title="`عرض ${doc.title}`"
        @click="emit('viewFiles', doc.files, doc.title)"
      >
        <component :is="doc.icon" :size="13" /> {{ doc.label }}
      </button>
      <button
        v-can="'update_employee'"
        class="btn btn--ghost btn--sm"
        @click="emit('edit')"
      >
        <Pencil :size="14" /> تعديل
      </button>
    </footer>
  </article>
</template>

<script setup lang="ts">
import { computed, type Component } from "vue";
import {
  Building2,
  CalendarDays,
  CircleAlert,
  FileText,
  Globe,
  GraduationCap,
  Hash,
  IdCard,
  Network,
  Pencil,
  Phone,
  ShieldCheck,
  TriangleAlert,
} from "lucide-vue-next";
import EmployeeAvatar from "@/components/global/EmployeeAvatar.vue";
import type { EmployeeAlert } from "@/utils/employee-alerts";
import type { Employee, FileRef } from "@/types";

const props = defineProps<{
  employee: Employee;
  /** الأحمر أولاً (employeeAlerts) */
  alerts: EmployeeAlert[];
  showBranch?: boolean;
}>();
const emit = defineEmits<{
  open: [];
  edit: [];
  viewFiles: [files: FileRef[], title: string];
}>();

const STATUS_LABEL: Record<Employee["status"], string> = {
  active: "نشط",
  inactive: "غير نشط",
  terminated: "منتهي الخدمة",
};

const { nationalityOptions, residencyLabel } = useLabor();

interface Fact {
  label: string;
  value: string;
  icon: Component;
  ltr?: boolean;
}

const facts = computed<Fact[]>(() => {
  const emp = props.employee;
  const rows: (Fact | false)[] = [
    { label: "الكود", value: emp.employeeCode, icon: Hash, ltr: true },
    {
      label: "القسم",
      value: emp.department?.name ?? "بلا قسم",
      icon: Network,
    },
    !!props.showBranch && {
      label: "الفرع",
      value: emp.branch?.name ?? "—",
      icon: Building2,
    },
    { label: "الجوال", value: emp.phone || "—", icon: Phone, ltr: !!emp.phone },
    {
      label: "الجنسية",
      value:
        nationalityOptions.value.find((o) => o.value === emp.nationalityType)
          ?.label ?? "—",
      icon: Globe,
    },
    !!emp.nationalId && {
      label: "رقم الهوية",
      value: emp.nationalId,
      icon: IdCard,
      ltr: true,
    },
    !!emp.iqamaExpiryDate && {
      label: residencyLabel.value,
      value: `حتى ${formatDate(emp.iqamaExpiryDate)}`,
      icon: CalendarDays,
    },
    {
      label: "العقد",
      value: !emp.contract
        ? "بلا عقد"
        : emp.contract.endDate
          ? `حتى ${formatDate(emp.contract.endDate)}`
          : "مفتوح",
      icon: FileText,
    },
  ];
  return rows.filter((row) => row !== false);
});

const documents = computed(() => {
  const emp = props.employee;
  const docs: {
    key: string;
    label: string;
    title: string;
    icon: Component;
    files: FileRef[];
  }[] = [];
  if (emp.nationalIdCard)
    docs.push({
      key: "id",
      label: "الهوية",
      title: `هوية ${emp.fullName}`,
      icon: IdCard,
      files: [emp.nationalIdCard],
    });
  if (emp.contract?.attachments?.length)
    docs.push({
      key: "contract",
      label: "العقد",
      title: `عقد ${emp.fullName}`,
      icon: FileText,
      files: emp.contract.attachments,
    });
  const certificates = (emp.educations ?? []).flatMap((edu) =>
    edu.attachment ? [edu.attachment] : [],
  );
  if (certificates.length)
    docs.push({
      key: "certificates",
      label: "المؤهلات",
      title: `مؤهلات ${emp.fullName}`,
      icon: GraduationCap,
      files: certificates,
    });
  return docs;
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;

.emp-card {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  padding: $space-4;
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  cursor: pointer;

  &:hover {
    border-color: $stb-line-strong;
  }

  // --tone من _table-cards.scss: نفس لوني صفوف الجداول
  &[data-tone] {
    background: var(--tone-soft);
    border-color: var(--tone-line);
  }

  &__head {
    display: flex;
    align-items: center;
    gap: $space-3;

    > div {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      font-size: $font-size-sm;
      color: $stb-text-secondary;
    }

    .badge {
      align-self: flex-start;
    }
  }

  &__name {
    font-size: $font-size-base;
    font-weight: 600;
    color: $stb-text-primary;

    &:hover {
      color: $stb-accent;
    }
  }

  &__alerts {
    display: flex;
    flex-direction: column;
    gap: $space-1;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      align-items: center;
      gap: $space-2;
      font-size: $font-size-sm;
      font-weight: 600;
      color: var(--tone);
    }

    svg {
      flex-shrink: 0;
    }
  }

  &__facts {
    margin: 0;

    > div {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $space-3;
      padding: 5px 0;
      font-size: $font-size-sm;
    }

    dt {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      gap: $space-2;
      color: $stb-text-muted;
    }

    dd {
      min-width: 0;
      margin: 0;
      overflow: hidden;
      font-weight: 500;
      color: $stb-text-primary;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &__foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-2;
    margin-top: auto;
    padding-top: $space-3;
    border-top: 1px solid $stb-border;
    cursor: default;

    .btn {
      margin-inline-start: auto;
    }
  }

  &__chip {
    display: inline-flex;
    align-items: center;
    gap: $space-1;
    padding: 2px $space-2;
    font: inherit;
    font-size: $font-size-xs;
    color: $stb-text-secondary;
    background: transparent;
    border: 1px solid $stb-border;
    border-radius: $radius-sm;
  }

  button.emp-card__chip {
    cursor: pointer;

    &:hover {
      color: $stb-accent;
      border-color: currentColor;
    }
  }
}
</style>
