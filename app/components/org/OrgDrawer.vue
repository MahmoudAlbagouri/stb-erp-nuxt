<!--
  درج الموظف من الهيكل: بياناته وحالته اليوم، تواصل سريع، سلسلة مديريه وفريقه،
  وتعديل بطاقته لمن يملك، ورابط ملفه الكامل.
-->
<template>
  <SideDrawer
    :model-value="!!node"
    :title="node?.data.fullName ?? ''"
    :icon="UserRound"
    @update:model-value="emit('close')"
  >
    <template v-if="node" #head>
      <AuditButton
        entity="employee"
        :entity-id="node.data.id"
        :name="node.data.fullName"
        icon-only
      />
    </template>

    <div v-if="node" class="org-person">
      <section class="org-person__hero">
        <EmployeeAvatar
          :name="node.data.fullName"
          :photo="node.data.photo"
          :size="64"
        />
        <div>
          <p class="org-person__job">
            {{ node.data.jobTitle || "بلا مسمى وظيفي" }}
          </p>
          <p class="org-person__sub">
            {{
              [node.data.departmentName, node.data.branchName]
                .filter(Boolean)
                .join(" · ") || "بلا قسم"
            }}
          </p>
          <p class="org-person__chips">
            <span v-if="presence" :class="['badge', TONE_BADGE[presence.tone]]">{{
              presence.label
            }}</span>
            <span
              v-if="node.data.status !== 'active'"
              class="badge badge--inactive"
              >غير نشط</span
            >
            <span
              v-for="name in node.data.headOf"
              :key="name"
              class="badge badge--system"
              >رئيس {{ name }}</span
            >
          </p>
        </div>
      </section>

      <!-- تواصل سريع -->
      <div class="org-person__contact">
        <a
          v-if="node.data.phone"
          :href="`tel:${node.data.phone}`"
          class="btn btn--outline btn--sm"
          ><Phone :size="15" /> اتصال</a
        >
        <a
          v-if="whatsapp"
          :href="whatsapp"
          target="_blank"
          rel="noopener"
          class="btn btn--outline btn--sm"
          ><MessageCircle :size="15" /> واتساب</a
        >
        <a
          v-if="node.data.email"
          :href="`mailto:${node.data.email}`"
          class="btn btn--outline btn--sm"
          ><Mail :size="15" /> بريد</a
        >
        <NuxtLink
          v-if="can(P.EMPLOYEE_VIEW)"
          :to="`/dashboard/employees/${node.data.id}`"
          class="btn btn--primary btn--sm"
          ><ExternalLink :size="15" /> الملف الكامل</NuxtLink
        >
      </div>

      <!-- اليوم -->
      <dl v-if="node.data.attendance" class="org-person__today">
        <div>
          <dt>الحضور</dt>
          <dd>
            {{
              node.data.attendance.checkIn
                ? formatTime(node.data.attendance.checkIn)
                : "—"
            }}
          </dd>
        </div>
        <div>
          <dt>آخر بصمة</dt>
          <dd>
            {{
              node.data.attendance.checkOut &&
              node.data.attendance.checkOut !== node.data.attendance.checkIn
                ? formatTime(node.data.attendance.checkOut)
                : "—"
            }}
          </dd>
        </div>
        <div>
          <dt>التأخير</dt>
          <dd :class="{ 'is-warn': node.data.attendance.lateMinutes }">
            {{ minutesText(node.data.attendance.lateMinutes) }}
          </dd>
        </div>
      </dl>

      <p v-if="node.data.leave" class="org-person__leave">
        <CalendarDays :size="15" />
        {{ node.data.leave.current ? "في إجازة" : "إجازة قادمة" }}
        {{ dayText(node.data.leave.startDate) }} –
        {{ dayText(node.data.leave.endDate) }}
        <template v-if="node.data.leave.substituteName">
          · البديل:
          <button
            type="button"
            class="org-person__link"
            @click="emit('go', node.data.leave!.substituteId!)"
          >
            {{ node.data.leave.substituteName }}
          </button>
        </template>
      </p>

      <dl class="org-person__facts">
        <dt>الكود</dt>
        <dd class="mono" dir="ltr">{{ node.data.employeeCode }}</dd>
        <dt>الهاتف</dt>
        <dd dir="ltr">{{ node.data.phone || "—" }}</dd>
        <dt>البريد</dt>
        <dd dir="ltr">{{ node.data.email || "—" }}</dd>
        <dt>التحق في</dt>
        <dd>
          {{ node.data.hireDate ? dayText(node.data.hireDate) : "—" }}
          <small>({{ tenureText(node.data.hireDate) }})</small>
        </dd>
        <dt>وقت الدوام</dt>
        <dd>{{ node.data.shiftName || "—" }}</dd>
        <dt>العقد</dt>
        <dd>
          {{ node.data.contractType || "—" }}
          <small v-if="node.data.contractEnd">
            ينتهي {{ dayText(node.data.contractEnd) }}
          </small>
        </dd>
        <template v-if="onProbation">
          <dt>تحت التجربة</dt>
          <dd>حتى {{ dayText(node.data.probationEnd!) }}</dd>
        </template>
        <dt>حساب الدخول</dt>
        <dd>{{ node.data.roleName || (node.data.hasAccount ? "له حساب" : "بلا حساب") }}</dd>
      </dl>

      <!-- سلسلة المديرين -->
      <section v-if="chain.length" class="org-person__block">
        <h4>سلسلة المديرين</h4>
        <ol class="org-person__chain">
          <li v-for="boss in chain" :key="boss.id">
            <button
              type="button"
              class="org-person__row"
              @click="emit('go', boss.id)"
            >
              <EmployeeAvatar :name="boss.fullName" :photo="boss.photo" :size="28" />
              <span>
                {{ boss.fullName }}
                <small>{{ boss.jobTitle }}</small>
              </span>
            </button>
          </li>
        </ol>
      </section>

      <!-- فريقه -->
      <section v-if="node.children.length" class="org-person__block">
        <h4>
          فريقه
          <small>
            {{ node.children.length }} مباشر · {{ node.total }} إجمالاً
          </small>
        </h4>
        <p v-if="teamToday" class="org-person__muted">{{ teamToday }}</p>
        <ul class="org-person__team">
          <li v-for="child in node.children" :key="child.data.id">
            <button
              type="button"
              class="org-person__row"
              @click="emit('go', child.data.id)"
            >
              <EmployeeAvatar
                :name="child.data.fullName"
                :photo="child.data.photo"
                :size="28"
              />
              <span>
                {{ child.data.fullName }}
                <small>{{ child.data.jobTitle }}</small>
              </span>
              <small v-if="child.total" class="org-person__count">{{
                child.total
              }}</small>
            </button>
          </li>
        </ul>
      </section>

      <!-- تعديل البطاقة -->
      <form v-if="canManage" class="org-person__edit" @submit.prevent="save">
        <h4>تعديل البطاقة</h4>
        <div class="form-group">
          <label for="org-manager">المدير المباشر</label>
          <select id="org-manager" v-model="form.managerId" class="form-select">
            <option value="">قمة الهيكل (بلا مدير)</option>
            <option v-for="m in managerOptions" :key="m.id" :value="m.id">
              {{ m.fullName }}{{ m.jobTitle ? ` — ${m.jobTitle}` : "" }}
            </option>
          </select>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label for="org-job">المسمى الوظيفي</label>
            <input
              id="org-job"
              v-model="form.jobTitle"
              class="form-input"
              maxlength="100"
            />
          </div>
          <div class="form-group">
            <label for="org-dept">القسم</label>
            <select
              id="org-dept"
              v-model="form.departmentId"
              class="form-select"
            >
              <option value="">بلا قسم</option>
              <option
                v-for="d in store.departments"
                :key="d.id"
                :value="d.id"
              >
                {{ d.name }}
              </option>
            </select>
          </div>
        </div>
        <StbUploader
          v-model="form.photo"
          endpoint="/files/employee"
          field-name="files"
          accept="image/jpeg,image/png,image/webp"
          :max-size="5 * 1024 * 1024"
          label="الصورة"
          show-preview
          idle-title="صورة الموظف"
          hint="JPG / PNG / WebP"
          @error="toast.error"
        />
        <button class="btn btn--primary" :disabled="saving || !dirty">
          <span v-if="saving" class="spinner spinner--sm" />
          <template v-else>حفظ البطاقة</template>
        </button>
      </form>
    </div>

    <template v-if="node" #footer>
      <button type="button" class="btn btn--ghost" @click="emit('focus', node.data.id)">
        <Crosshair :size="16" /> تركيز على فريقه
      </button>
      <button
        v-if="node.children.length"
        type="button"
        class="btn btn--ghost"
        @click="emit('toggle', node.data.id)"
      >
        <ListTree :size="16" /> {{ open ? "طي الفريق" : "فتح الفريق" }}
      </button>
    </template>
  </SideDrawer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import {
  CalendarDays,
  Crosshair,
  ExternalLink,
  ListTree,
  Mail,
  MessageCircle,
  Phone,
  UserRound,
} from "lucide-vue-next";
import EmployeeAvatar from "@/components/global/EmployeeAvatar.vue";
import { useOrgChartStore } from "@/stores/orgChart";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import {
  PRESENCE_GROUPS,
  presenceOf,
  type PresenceTone,
  tenureText,
} from "@/utils/org-presence";
import { flatten, type TreeNode } from "@/utils/org-layout";
import { minutesText } from "@/utils/attendance";
import type { FileRef } from "@/types";
import type { OrgNode } from "@/types/hr";

const props = defineProps<{ node: TreeNode | null; open: boolean }>();
const emit = defineEmits<{
  close: [];
  go: [id: string];
  focus: [id: string];
  toggle: [id: string];
}>();

const TONE_BADGE: Record<PresenceTone, string> = {
  good: "badge--active",
  warn: "badge--pending",
  bad: "badge--terminated",
  info: "badge--trial",
  calm: "badge--inactive",
};

const store = useOrgChartStore();
const toast = useToast();
const { can, P } = useAccess();
const canManage = computed(() => can(P.ORG_CHART_MANAGE));

const dayText = (day: string) => formatDate(`${day.slice(0, 10)}T00:00:00`);
const presence = computed(() =>
  props.node ? presenceOf(props.node.data) : null,
);

/** رقم دولي بلا رموز لرابط واتساب */
const whatsapp = computed(() => {
  const digits = props.node?.data.phone?.replace(/\D/g, "") ?? "";
  return digits.length >= 10 ? `https://wa.me/${digits}` : null;
});

const onProbation = computed(() => {
  const end = props.node?.data.probationEnd;
  return !!end && end >= (store.chart?.date ?? "");
});

const chain = computed<OrgNode[]>(() => {
  const list: OrgNode[] = [];
  const seen = new Set<string>();
  let current = props.node?.data.managerId ?? null;
  while (current && !seen.has(current)) {
    seen.add(current);
    const boss = store.byId.get(current);
    if (!boss) break;
    list.unshift(boss);
    current = boss.managerId;
  }
  return list;
});

/** حضور فريقه كله اليوم: «حاضر 5 · متأخر 1 · إجازة 2» */
const teamToday = computed(() => {
  if (!props.node) return "";
  const counts = new Map<string, number>();
  for (const { data } of flatten(props.node.children)) {
    const group = presenceOf(data)?.group;
    if (group) counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  return PRESENCE_GROUPS.filter((g) => counts.get(g.key))
    .map((g) => `${g.label} ${counts.get(g.key)}`)
    .join(" · ");
});

// ─── التعديل ────────────────────────────────────────
const form = reactive({
  managerId: "",
  jobTitle: "",
  departmentId: "",
  photo: null as FileRef | null,
});
const saving = ref(false);

const fill = () => {
  const data = props.node?.data;
  form.managerId = data?.managerId ?? "";
  form.jobTitle = data?.jobTitle ?? "";
  form.departmentId = data?.departmentId ?? "";
  form.photo = data?.photo ?? null;
};
watch(() => props.node?.data.id, fill, { immediate: true });
watch(
  () => props.node?.data.managerId,
  (id) => (form.managerId = id ?? ""),
);

/** كل من ليس تحته: المدير لا يكون من فريقه */
const managerOptions = computed(() => {
  if (!props.node) return [];
  const below = new Set([
    props.node.data.id,
    ...flatten(props.node.children).map((n) => n.data.id),
  ]);
  return store.nodes
    .filter((n) => !below.has(n.id) && n.status === "active")
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "ar"));
});

const changes = computed(() => {
  const data = props.node?.data;
  if (!data) return {};
  return {
    ...(form.managerId !== (data.managerId ?? "")
      ? { managerId: form.managerId || null }
      : {}),
    ...(form.jobTitle.trim() !== (data.jobTitle ?? "")
      ? { jobTitle: form.jobTitle.trim() }
      : {}),
    ...(form.departmentId !== (data.departmentId ?? "")
      ? { departmentId: form.departmentId || null }
      : {}),
    ...(form.photo?.id !== data.photo?.id
      ? { photoFileId: form.photo?.id ?? null }
      : {}),
  };
});
const dirty = computed(() => Object.keys(changes.value).length > 0);

const save = async () => {
  if (!props.node) return;
  saving.value = true;
  try {
    await store.updateEmployee(props.node.data.id, changes.value);
    toast.success("حُفظت البطاقة");
    fill();
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ البطاقة"));
  } finally {
    saving.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.org-person {
  display: flex;
  flex-direction: column;
  gap: $space-5;

  p {
    margin: 0;
  }

  h4 {
    @include flex(row, baseline, flex-start, $space-2);
    margin: 0 0 $space-2;
    font-size: $font-size-sm;
    font-weight: 600;

    small {
      color: $stb-text-muted;
      font-weight: 400;
    }
  }

  &__hero {
    @include flex(row, center, flex-start, $space-4);
  }

  &__job {
    font-weight: 600;
  }

  &__sub,
  &__muted {
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: $space-1;
    margin-top: $space-2 !important;
  }

  &__contact {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
  }

  &__today {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    margin: 0;
    border: 1px solid $stb-border;
    border-radius: $radius-lg;

    > div {
      padding: $space-3;

      & + div {
        border-inline-start: 1px solid $stb-border;
      }
    }

    dt {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }

    dd {
      margin: 2px 0 0;
      font-weight: 500;
      font-variant-numeric: tabular-nums;

      &.is-warn {
        color: $stb-warning;
      }
    }
  }

  &__leave {
    @include flex(row, center, flex-start, $space-2);
    flex-wrap: wrap;
    padding: $space-3;
    border-radius: $radius-md;
    background: $stb-brand-soft;
    font-size: $font-size-sm;
  }

  &__link {
    padding: 0;
    border: 0;
    background: none;
    color: $stb-accent;
    font: inherit;
    cursor: pointer;
  }

  &__facts {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: $space-2 $space-5;
    margin: 0;
    font-size: $font-size-sm;

    dt {
      color: $stb-text-muted;
    }

    dd {
      margin: 0;
      text-align: start;
      overflow-wrap: anywhere;

      small {
        color: $stb-text-muted;
      }
    }
  }

  &__chain,
  &__team {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__row {
    @include flex(row, center, flex-start, $space-3);
    width: 100%;
    padding: $space-2;
    border: 0;
    border-radius: $radius-md;
    background: none;
    color: inherit;
    font: inherit;
    font-size: $font-size-sm;
    text-align: start;
    cursor: pointer;

    &:hover {
      background: $stb-surface-3;
    }

    > span:not(.emp-avatar) {
      flex: 1;
      min-width: 0;
    }

    small {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }

  &__count {
    font-variant-numeric: tabular-nums;
  }

  &__edit {
    display: flex;
    flex-direction: column;
    gap: $space-3;
    padding-top: $space-4;
    border-top: 1px solid $stb-border;
  }
}
</style>
