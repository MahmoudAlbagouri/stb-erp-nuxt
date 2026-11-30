<!--
  الهيكل التنظيمي التفاعلي: شجرة المديرين والفرق.

  - سحب بالماوس/اللمس للتحريك، وCtrl + العجلة أو القرص للتكبير، ولوحة المفاتيح.
  - بحث ينتقل لمكان الموظف ويبرزه، وفلاتر القسم والفرع وحالة اليوم.
  - طي وفتح أي فريق، التركيز على فريق بعينه، خريطة مصغّرة، ملء الشاشة، وصورة PNG.
  - وضع التعديل (لمن يملك): سحب بطاقة وإفلاتها على مديرها الجديد، مع تراجع.

  لا يُرسم في الصفحة إلا ما يظهر في النافذة: ألف موظف لا يثقل التحريك.
-->
<template>
  <section
    id="org-chart"
    ref="rootEl"
    class="org"
    :class="{ 'is-fullscreen': fullscreen, 'is-editing': editing }"
    aria-label="الهيكل التنظيمي"
  >
    <!-- ══ الشريط ══ -->
    <div class="org__bar">
      <div class="org__search">
        <Search :size="15" />
        <input
          ref="searchEl"
          v-model="query"
          type="search"
          class="form-input"
          placeholder="ابحث عن موظف أو قسم أو مسمى"
          aria-label="بحث في الهيكل"
          role="combobox"
          aria-controls="org-results"
          :aria-expanded="resultsOpen"
          autocomplete="off"
          @focus="resultsOpen = true"
          @keydown.down.prevent="moveResult(1)"
          @keydown.up.prevent="moveResult(-1)"
          @keydown.enter.prevent="pickResult(results[activeResult])"
          @keydown.esc="resultsOpen = false"
          @blur="closeResultsSoon"
        />
        <span v-if="query" class="org__search-count">{{ results.length }}</span>
        <ul
          v-if="resultsOpen && query.trim()"
          id="org-results"
          class="org__results"
          role="listbox"
        >
          <li
            v-for="(result, i) in results.slice(0, 30)"
            :key="result.data.id"
            role="option"
            :aria-selected="i === activeResult"
            :class="{ 'is-active': i === activeResult }"
            @mousedown.prevent="pickResult(result)"
          >
            <EmployeeAvatar
              :name="result.data.fullName"
              :photo="result.data.photo"
              :size="28"
            />
            <span>
              {{ result.data.fullName }}
              <small>
                {{
                  [result.data.jobTitle, result.data.departmentName]
                    .filter(Boolean)
                    .join(" · ")
                }}
              </small>
            </span>
          </li>
          <li v-if="!results.length" class="org__no-result">لا نتائج</li>
        </ul>
      </div>

      <select
        v-model="departmentId"
        class="form-select org__filter"
        aria-label="القسم"
      >
        <option value="">كل الأقسام</option>
        <option v-for="d in store.departments" :key="d.id" :value="d.id">
          {{ d.name }} ({{ d.employees }})
        </option>
      </select>
      <select
        v-if="branches.length > 1"
        v-model="branchId"
        class="form-select org__filter"
        aria-label="الفرع"
      >
        <option value="">كل الفروع</option>
        <option v-for="b in branches" :key="b.id" :value="b.id">
          {{ b.name }}
        </option>
      </select>

      <div class="org__tools">
        <button
          v-if="canManage"
          type="button"
          class="btn btn--sm"
          :class="editing ? 'btn--primary' : 'btn--outline'"
          :aria-pressed="editing"
          @click="toggleEditing"
        >
          <PencilRuler :size="15" />
          {{ editing ? "إنهاء التعديل" : "تعديل الهيكل" }}
        </button>
        <button
          v-if="editing && store.history.length"
          type="button"
          class="btn btn--sm btn--ghost"
          :title="`تراجع: ${store.history.at(-1)?.label}`"
          @click="undo"
        >
          <Undo2 :size="15" /> تراجع
        </button>
        <button
          v-if="canManage"
          type="button"
          class="btn btn--sm btn--icon btn--ghost"
          title="الأقسام ورؤساؤها والتوزيع التلقائي"
          aria-label="الأقسام ورؤساؤها"
          @click="showDepartments = true"
        >
          <Settings2 :size="16" />
        </button>
        <button
          type="button"
          class="btn btn--sm btn--icon btn--ghost"
          :title="density === 'compact' ? 'عرض ممتد' : 'عرض مضغوط'"
          aria-label="كثافة العرض"
          @click="density = density === 'compact' ? 'wide' : 'compact'"
        >
          <component
            :is="density === 'compact' ? StretchHorizontal : StretchVertical"
            :size="16"
          />
        </button>
        <button
          type="button"
          class="btn btn--sm btn--icon btn--ghost"
          title="فتح كل الفرق"
          aria-label="فتح كل الفرق"
          @click="expandAll"
        >
          <UnfoldVertical :size="16" />
        </button>
        <button
          type="button"
          class="btn btn--sm btn--icon btn--ghost"
          title="طي كل الفرق"
          aria-label="طي كل الفرق"
          @click="collapseAll"
        >
          <FoldVertical :size="16" />
        </button>
        <button
          type="button"
          class="btn btn--sm btn--icon btn--ghost"
          title="تنزيل صورة الهيكل"
          aria-label="تنزيل صورة الهيكل"
          @click="exportPng"
        >
          <ImageDown :size="16" />
        </button>
        <button
          type="button"
          class="btn btn--sm btn--icon btn--ghost"
          title="تحديث"
          aria-label="تحديث"
          :disabled="store.loading"
          @click="reload"
        >
          <RefreshCw :size="16" :class="{ 'is-spinning': store.loading }" />
        </button>
        <button
          type="button"
          class="btn btn--sm btn--icon btn--ghost"
          :title="fullscreen ? 'خروج من ملء الشاشة' : 'ملء الشاشة'"
          aria-label="ملء الشاشة"
          @click="toggleFullscreen"
        >
          <component :is="fullscreen ? Minimize2 : Maximize2" :size="16" />
        </button>
      </div>
    </div>

    <!-- ══ الأرقام وفلتر حالة اليوم ══ -->
    <div v-if="nodes.length" class="org__stats">
      <span><strong>{{ nodes.length }}</strong> موظف</span>
      <span><strong>{{ managersCount }}</strong> مدير</span>
      <span><strong>{{ levels }}</strong> مستوى</span>
      <span title="متوسط من يتبع كل مدير مباشرة"
        >نطاق الإشراف <strong>{{ averageSpan }}</strong></span
      >
      <template v-if="store.chart?.attendance">
        <button
          v-for="group in presenceCounts"
          :key="group.key"
          type="button"
          class="org__presence"
          :class="[`is-${group.tone}`, { 'is-active': presence === group.key }]"
          :aria-pressed="presence === group.key"
          @click="presence = presence === group.key ? '' : group.key"
        >
          {{ group.label }} <strong>{{ group.count }}</strong>
        </button>
      </template>
      <button
        v-if="mine"
        type="button"
        class="org__presence"
        @click="reveal(mine, true)"
      >
        <LocateFixed :size="13" /> مكاني
      </button>
      <button
        v-if="filtering"
        type="button"
        class="org__presence is-active"
        @click="clearFilters"
      >
        إلغاء الفلاتر
      </button>
    </div>

    <!-- ══ مسار التركيز ══ -->
    <nav v-if="rootId" class="org__crumbs" aria-label="التركيز على فريق">
      <button type="button" @click="focusOn(null)">الهيكل كاملاً</button>
      <template v-for="crumb in crumbs" :key="crumb.id">
        <ChevronLeft :size="13" />
        <button
          type="button"
          :aria-current="crumb.id === rootId ? 'true' : undefined"
          @click="focusOn(crumb.id)"
        >
          {{ crumb.fullName }}
        </button>
      </template>
    </nav>

    <!-- ══ اللوحة ══ -->
    <div
      ref="viewport"
      class="org__canvas"
      tabindex="0"
      role="tree"
      aria-label="شجرة الموظفين — الأسهم للتحريك، + و- للتكبير"
      :class="{ 'is-panning': panning }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel="onWheel"
      @keydown="onKey"
    >
      <div v-if="store.loading && !nodes.length" class="org__state">
        <span class="spinner spinner--lg" />
      </div>
      <div v-else-if="loadError" class="org__state">
        <p>{{ loadError }}</p>
        <button class="btn btn--primary btn--sm" @click="reload">
          إعادة المحاولة
        </button>
      </div>
      <div v-else-if="!nodes.length" class="org__state">
        <Network :size="36" />
        <p>لا موظفين بعد — أضف أول موظف ليبدأ الهيكل</p>
      </div>

      <div
        v-else
        class="org__world"
        :style="{
          width: `${layout.width}px`,
          height: `${layout.height}px`,
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
        }"
      >
        <svg
          class="org__links"
          :width="layout.width"
          :height="layout.height"
          aria-hidden="true"
        >
          <path
            v-for="link in visibleLinks"
            :key="link.id"
            :d="link.d"
            :class="{ 'is-path': pathIds.has(link.id) }"
          />
        </svg>
        <div
          v-for="placed in visibleNodes"
          :key="placed.node.data.id"
          class="org__slot"
          role="treeitem"
          :aria-level="placed.node.depth + 1"
          :style="{
            transform: `translate(${placed.x}px, ${placed.y}px)`,
            width: `${CARD_W}px`,
            height: `${CARD_H}px`,
          }"
        >
          <OrgCard
            :node="placed.node"
            :color="colorOf(placed.node.data.departmentId)"
            :open="isOpen(placed.node)"
            :match="matchIds.has(placed.node.data.id)"
            :focus="focusId === placed.node.data.id"
            :dim="filtering && !matchIds.has(placed.node.data.id)"
            :selected="selected.has(placed.node.data.id)"
            :drop-target="dropId === placed.node.data.id"
            :editing="editing"
            :show-branch="branches.length > 1"
            @open="onCardOpen(placed.node)"
            @toggle="toggle(placed.node.data.id)"
          />
        </div>
      </div>

      <!-- ظل البطاقة المسحوبة -->
      <div
        v-if="drag"
        class="org__ghost"
        :style="{ transform: `translate(${drag.x}px, ${drag.y}px)` }"
      >
        <Move :size="14" />
        {{ drag.label }}
        <small>{{
          dropId
            ? `تحت ${store.byId.get(dropId)?.fullName}`
            : dropTop
              ? "إلى قمة الهيكل"
              : "أفلته على مديره الجديد"
        }}</small>
      </div>

      <!-- أدوات التكبير -->
      <div v-if="nodes.length" class="org__zoom" @pointerdown.stop>
        <button type="button" aria-label="تكبير" @click="zoomBy(1.25)">
          <Plus :size="16" />
        </button>
        <span class="mono">{{ Math.round(view.k * 100) }}%</span>
        <button type="button" aria-label="تصغير" @click="zoomBy(0.8)">
          <Minus :size="16" />
        </button>
        <button
          type="button"
          title="الهيكل كاملاً في النافذة"
          aria-label="ملاءمة"
          @click="fit()"
        >
          <Scan :size="16" />
        </button>
      </div>

      <!-- الخريطة المصغّرة -->
      <svg
        v-if="nodes.length && showMinimap"
        class="org__minimap"
        :viewBox="`0 0 ${layout.width} ${layout.height}`"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        @pointerdown.stop="onMinimap"
      >
        <rect
          v-for="placed in layout.placed"
          :key="placed.node.data.id"
          :x="placed.x"
          :y="placed.y"
          :width="CARD_W"
          :height="CARD_H"
          rx="10"
          :fill="colorOf(placed.node.data.departmentId)"
          :opacity="filtering && !matchIds.has(placed.node.data.id) ? 0.15 : 0.75"
        />
        <rect
          class="org__minimap-view"
          :x="-view.x / view.k"
          :y="-view.y / view.k"
          :width="size.w / view.k"
          :height="size.h / view.k"
        />
      </svg>

      <p v-if="hint" class="org__hint" aria-live="polite">{{ hint }}</p>
    </div>

    <!-- ══ غير الموزعين ══ -->
    <details v-if="loose.length && !rootId" class="org__loose" :open="editing">
      <summary>
        <UserX :size="15" /> لم يُوزَّعوا في الهيكل ({{ loose.length }})
        <small>بلا مدير ولا فريق — {{
          canManage
            ? "اسحبهم لمديرهم في وضع التعديل، أو وزّعهم على رؤساء أقسامهم"
            : "لم يُحدَّد مديرهم بعد"
        }}</small>
      </summary>
      <div class="org__loose-list">
        <button
          v-for="person in loose"
          :key="person.data.id"
          type="button"
          class="org__chip"
          :class="{
            'is-selected': selected.has(person.data.id),
            'is-dim': filtering && !matchIds.has(person.data.id),
          }"
          @pointerdown="onChipDown($event, person)"
          @click="onCardOpen(person)"
        >
          <EmployeeAvatar
            :name="person.data.fullName"
            :photo="person.data.photo"
            :size="24"
          />
          {{ person.data.fullName }}
          <small>{{ person.data.departmentName }}</small>
        </button>
      </div>
    </details>

    <!-- ══ دليل الألوان ══ -->
    <ul v-if="legend.length > 1" class="org__legend" aria-label="ألوان الأقسام">
      <li v-for="item in legend" :key="item.id">
        <button
          type="button"
          :class="{ 'is-active': departmentId === item.id }"
          @click="departmentId = departmentId === item.id ? '' : item.id"
        >
          <i :style="{ background: item.color }" /> {{ item.name }}
        </button>
      </li>
    </ul>

    <OrgDrawer
      :node="opened"
      :open="!!opened && isOpen(opened)"
      @close="openedId = null"
      @go="(id) => { openedId = id; reveal(id); }"
      @focus="(id) => { openedId = null; focusOn(id); }"
      @toggle="toggle"
    />
    <OrgDepartmentsModal
      v-if="canManage"
      v-model="showDepartments"
      :color-of="colorOf"
    />
  </section>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from "vue";
import { useRoute } from "vue-router";
import {
  ChevronLeft,
  FoldVertical,
  ImageDown,
  LocateFixed,
  Maximize2,
  Minimize2,
  Minus,
  Move,
  Network,
  PencilRuler,
  Plus,
  RefreshCw,
  Scan,
  Search,
  Settings2,
  StretchHorizontal,
  StretchVertical,
  Undo2,
  UnfoldVertical,
  UserX,
} from "lucide-vue-next";
import EmployeeAvatar from "@/components/global/EmployeeAvatar.vue";
import OrgCard from "./OrgCard.vue";
import OrgDepartmentsModal from "./OrgDepartmentsModal.vue";
import OrgDrawer from "./OrgDrawer.vue";
import { useOrgChartStore } from "@/stores/orgChart";
import { useAuthStore } from "@/stores/auth";
import { useAccess } from "@/composables/useAccess";
import { useTheme } from "@/composables/useTheme";
import { useToast } from "@/composables/useToast";
import { chartPalette } from "@/utils/charts";
import {
  buildForest,
  CARD_H,
  CARD_W,
  flatten,
  layoutForest,
  type OrgDensity,
  type PlacedNode,
  type TreeNode,
} from "@/utils/org-layout";
import {
  PRESENCE_GROUPS,
  presenceOf,
  type PresenceGroup,
} from "@/utils/org-presence";
import { renderOrgPng } from "@/utils/org-export";
import type { OrgNode } from "@/types/hr";

const MIN_ZOOM = 0.15;
const MAX_ZOOM = 2;
/** أول فتح: يظهر مستويان، وما بعدهما مطوي (شركة كبيرة لا تزدحم) */
const OPEN_LEVELS = 2;
const DRAG_THRESHOLD = 6;

const store = useOrgChartStore();
const auth = useAuthStore();
const toast = useToast();
const route = useRoute();
const { theme } = useTheme();
const { can, P } = useAccess();

const canManage = computed(() => can(P.ORG_CHART_MANAGE));
const loadError = ref("");

const rootEl = ref<HTMLElement | null>(null);
const viewport = ref<HTMLElement | null>(null);
const searchEl = ref<HTMLInputElement | null>(null);

// ─── الشجرة ─────────────────────────────────────────
const nodes = computed(() => store.nodes);
const forest = computed(() => buildForest(nodes.value));
const all = computed(() => flatten(forest.value));
const treeById = computed(
  () => new Map(all.value.map((n) => [n.data.id, n])),
);

/** جذر بلا فريق بجانب هيكل قائم: لم يُوزَّع بعد، في صينية لا في الشجرة */
const loose = computed(() => {
  const roots = forest.value;
  if (!roots.some((root) => root.children.length)) return [];
  return roots.filter(
    (root) => !root.children.length && !root.data.headOf.length,
  );
});

/** تركيز على فريق: جذر العرض (null = الهيكل كاملاً) */
const rootId = ref<string | null>(null);
const shownRoots = computed(() => {
  const focused = rootId.value ? treeById.value.get(rootId.value) : null;
  if (focused) return [focused];
  const hidden = new Set(loose.value.map((n) => n.data.id));
  return forest.value.filter((root) => !hidden.has(root.data.id));
});

const crumbs = computed(() => {
  const list: OrgNode[] = [];
  let current = rootId.value;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    const node = store.byId.get(current);
    if (!node) break;
    list.unshift(node);
    current = node.managerId;
  }
  return list;
});

/** من قلب المستخدم حالته (طي/فتح) عن الافتراضي */
const toggled = ref(new Set<string>());
const forced = ref<"open" | "closed" | null>(null);
const isOpen = (node: TreeNode): boolean => {
  if (!node.children.length) return false;
  const base =
    forced.value === "open"
      ? true
      : forced.value === "closed"
        ? false
        : node.depth < OPEN_LEVELS;
  return toggled.value.has(node.data.id) ? !base : base;
};

const density = ref<OrgDensity>("compact");
const layout = computed(() =>
  layoutForest(shownRoots.value, isOpen, density.value),
);

const toggle = (id: string) => {
  const before = layout.value.byId.get(id);
  const next = new Set(toggled.value);
  if (!next.delete(id)) next.add(id);
  toggled.value = next;
  // البطاقة تبقى مكانها تحت المؤشر، والشجرة تتحرك حولها
  const after = layout.value.byId.get(id);
  if (before && after) {
    view.x += (before.x - after.x) * view.k;
    view.y += (before.y - after.y) * view.k;
  }
};
const expandAll = () => {
  toggled.value = new Set();
  forced.value = "open";
  void nextTick(() => fit());
};
const collapseAll = () => {
  toggled.value = new Set();
  forced.value = "closed";
  void nextTick(() => fit());
};

const focusOn = (id: string | null) => {
  rootId.value = id;
  if (id) ensureOpen(id);
  void nextTick(() => fit());
};

const ensureOpen = (id: string) => {
  const node = treeById.value.get(id);
  if (node && node.children.length && !isOpen(node)) {
    toggled.value = new Set(toggled.value).add(id);
    if (!isOpen(node)) {
      const next = new Set(toggled.value);
      next.delete(id);
      toggled.value = next;
    }
  }
};

// ─── الأرقام ────────────────────────────────────────
const managersCount = computed(
  () => all.value.filter((n) => n.children.length).length,
);
const levels = computed(() =>
  all.value.reduce((max, n) => Math.max(max, n.depth + 1), 0),
);
const averageSpan = computed(() => {
  const managers = all.value.filter((n) => n.children.length);
  if (!managers.length) return 0;
  const direct = managers.reduce((sum, n) => sum + n.children.length, 0);
  return formatNumber(direct / managers.length, 1);
});
const presenceCounts = computed(() => {
  const counts = new Map<PresenceGroup, number>();
  for (const node of nodes.value) {
    const group = presenceOf(node)?.group;
    if (group) counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  return PRESENCE_GROUPS.map((g) => ({ ...g, count: counts.get(g.key) ?? 0 }))
    .filter((g) => g.count > 0);
});
const branches = computed(() => {
  const map = new Map<string, string>();
  for (const n of nodes.value) {
    if (n.branchId && n.branchName) map.set(n.branchId, n.branchName);
  }
  return [...map].map(([id, name]) => ({ id, name }));
});

/** ملفي في الهيكل (لمن حسابه مرتبط بموظف) */
const mine = computed(() => {
  const id = auth.decodedToken?.employeeId as string | undefined;
  return id && store.byId.has(id) ? id : null;
});

// ─── ألوان الأقسام ──────────────────────────────────
const palette = computed(() => chartPalette(theme.value));
const departmentColors = computed(() => {
  const series = palette.value.series;
  return new Map(
    store.departments.map((d, i) => [
      d.id,
      d.color ?? series[i % series.length]!,
    ]),
  );
});
const colorOf = (departmentId: string | null): string =>
  (departmentId && departmentColors.value.get(departmentId)) ||
  palette.value.neutral;
const legend = computed(() =>
  store.departments
    .filter((d) => d.employees > 0)
    .map((d) => ({ id: d.id, name: d.name, color: colorOf(d.id) })),
);

// ─── البحث والفلاتر ─────────────────────────────────
const query = ref("");
const departmentId = ref("");
const branchId = ref("");
const presence = ref<PresenceGroup | "">("");
const resultsOpen = ref(false);
const activeResult = ref(0);
const focusId = ref<string | null>(null);

/** بلا تشكيل ولا همزات: «احمد» تجد «أحمد» */
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim();

const haystack = computed(
  () =>
    new Map(
      nodes.value.map((n) => [
        n.id,
        normalize(
          [
            n.fullName,
            n.employeeCode,
            n.jobTitle,
            n.departmentName,
            n.branchName,
            n.phone,
            n.email,
          ]
            .filter(Boolean)
            .join(" "),
        ),
      ]),
    ),
);

const filtering = computed(
  () =>
    !!query.value.trim() ||
    !!departmentId.value ||
    !!branchId.value ||
    !!presence.value,
);
const results = computed(() => {
  if (!filtering.value) return [];
  const words = normalize(query.value).split(/\s+/).filter(Boolean);
  return all.value.filter(({ data }) => {
    if (departmentId.value && data.departmentId !== departmentId.value) {
      return false;
    }
    if (branchId.value && data.branchId !== branchId.value) return false;
    if (presence.value && presenceOf(data)?.group !== presence.value) {
      return false;
    }
    const text = haystack.value.get(data.id) ?? "";
    return words.every((word) => text.includes(word));
  });
});
const matchIds = computed(() => new Set(results.value.map((r) => r.data.id)));

/** طريق من الجذر لكل نتيجة: خطوطه تُبرز */
const pathIds = computed(() => {
  const ids = new Set<string>();
  const targets = focusId.value ? [focusId.value] : [];
  for (const id of targets) {
    let current: string | null = id;
    while (current && !ids.has(current)) {
      ids.add(current);
      current = store.byId.get(current)?.managerId ?? null;
    }
  }
  return ids;
});

const clearFilters = () => {
  query.value = "";
  departmentId.value = "";
  branchId.value = "";
  presence.value = "";
  focusId.value = null;
};

let searchTimer: ReturnType<typeof setTimeout> | null = null;
watch([query, departmentId, branchId, presence], () => {
  activeResult.value = 0;
  if (searchTimer) clearTimeout(searchTimer);
  if (!filtering.value) {
    focusId.value = null;
    return;
  }
  // الرسم ينتقل تلقائياً لأول نتيجة بعد توقف قصير عن الكتابة
  searchTimer = setTimeout(() => {
    const first = results.value[0];
    if (!first) return;
    if (query.value.trim()) reveal(first.data.id);
    else fitMatches();
  }, 280);
});

const moveResult = (step: number) => {
  const count = Math.min(results.value.length, 30);
  if (!count) return;
  resultsOpen.value = true;
  activeResult.value = (activeResult.value + step + count) % count;
  reveal(results.value[activeResult.value]!.data.id);
};
const pickResult = (result: TreeNode | undefined) => {
  if (!result) return;
  resultsOpen.value = false;
  reveal(result.data.id);
};
const closeResultsSoon = () => {
  setTimeout(() => (resultsOpen.value = false), 150);
};

/** يفتح الطريق إليه، وينقل الرسم لمكانه، ويبرزه */
const reveal = (id: string, openCard = false) => {
  const node = store.byId.get(id);
  if (!node) return;
  // خارج الفريق المركَّز عليه: عُد للهيكل كاملاً
  if (rootId.value && !isUnder(id, rootId.value)) rootId.value = null;
  const seen = new Set<string>([id]);
  let parent = node.managerId;
  while (parent && !seen.has(parent)) {
    seen.add(parent);
    ensureOpen(parent);
    if (parent === rootId.value) break;
    parent = store.byId.get(parent)?.managerId ?? null;
  }
  focusId.value = id;
  if (openCard) openedId.value = id;
  void nextTick(() => centerOn(id));
};

const isUnder = (id: string, ancestor: string): boolean => {
  let current: string | null = id;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    if (current === ancestor) return true;
    seen.add(current);
    current = store.byId.get(current)?.managerId ?? null;
  }
  return false;
};

// ─── العرض: تحريك وتكبير ────────────────────────────
const view = reactive({ x: 0, y: 0, k: 1 });
const size = reactive({ w: 0, h: 0 });
const panning = ref(false);
const hint = ref("");
let hintTimer: ReturnType<typeof setTimeout> | null = null;
const showHint = (text: string) => {
  hint.value = text;
  if (hintTimer) clearTimeout(hintTimer);
  hintTimer = setTimeout(() => (hint.value = ""), 1600);
};

let animation = 0;
const reduceMotion = () =>
  import.meta.client &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** ينتقل للعرض المطلوب بحركة قصيرة (بلا حركة لمن طلب تقليلها) */
const animateTo = (target: { x: number; y: number; k: number }) => {
  cancelAnimationFrame(animation);
  if (reduceMotion() || !size.w) {
    Object.assign(view, target);
    return;
  }
  const from = { ...view };
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / 320);
    const ease = 1 - (1 - t) ** 3;
    view.x = from.x + (target.x - from.x) * ease;
    view.y = from.y + (target.y - from.y) * ease;
    view.k = from.k + (target.k - from.k) * ease;
    if (t < 1) animation = requestAnimationFrame(step);
  };
  animation = requestAnimationFrame(step);
};

const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

const fitBox = (
  box: { x: number; y: number; w: number; h: number },
  maxZoom = 1,
) => {
  if (!size.w || !box.w || !box.h) return;
  const pad = 40;
  const k = clampZoom(
    Math.min(
      maxZoom,
      (size.w - pad * 2) / box.w,
      (size.h - pad * 2) / box.h,
    ),
  );
  animateTo({
    k,
    x: (size.w - box.w * k) / 2 - box.x * k,
    // شجرة أقصر من النافذة تبدأ من أعلاها
    y:
      box.h * k < size.h - pad * 2
        ? pad - box.y * k
        : (size.h - box.h * k) / 2 - box.y * k,
  });
};
const fit = () =>
  fitBox({ x: 0, y: 0, w: layout.value.width, h: layout.value.height });

/** أول عرض: كل الشجرة إن بقيت مقروءة، وإلا رأسها في الأعلى بحجم مقروء */
const READABLE_ZOOM = 0.72;
const showStart = () => {
  const { width, height } = layout.value;
  const all = Math.min((size.w - 80) / width, (size.h - 80) / height);
  const top = layout.value.placed[0];
  if (all >= READABLE_ZOOM || !top || !size.w) return fit();
  const k = size.w < 640 ? 0.75 : READABLE_ZOOM;
  animateTo({
    k,
    x: size.w / 2 - (top.x + CARD_W / 2) * k,
    y: 40 - top.y * k,
  });
};

const fitMatches = () => {
  const placed = layout.value.placed.filter((p) =>
    matchIds.value.has(p.node.data.id),
  );
  if (!placed.length) {
    const first = results.value[0];
    if (first) reveal(first.data.id);
    return;
  }
  const x1 = Math.min(...placed.map((p) => p.x));
  const y1 = Math.min(...placed.map((p) => p.y));
  const x2 = Math.max(...placed.map((p) => p.x + CARD_W));
  const y2 = Math.max(...placed.map((p) => p.y + CARD_H));
  fitBox({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
};

const centerOn = (id: string) => {
  const placed = layout.value.byId.get(id);
  if (!placed) return;
  const k = Math.max(view.k, 0.75);
  animateTo({
    k,
    x: size.w / 2 - (placed.x + CARD_W / 2) * k,
    y: size.h / 2 - (placed.y + CARD_H / 2) * k,
  });
};

const zoomAt = (factor: number, px: number, py: number) => {
  const k = clampZoom(view.k * factor);
  const ratio = k / view.k;
  view.x = px - (px - view.x) * ratio;
  view.y = py - (py - view.y) * ratio;
  view.k = k;
};
const zoomBy = (factor: number) => zoomAt(factor, size.w / 2, size.h / 2);

const point = (event: { clientX: number; clientY: number }) => {
  const box = viewport.value!.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
};

const onWheel = (event: WheelEvent) => {
  // العجلة وحدها تمرر الصفحة (إلا في ملء الشاشة): لا نخطف تمريرها
  if (!event.ctrlKey && !event.metaKey && !fullscreen.value) {
    showHint("Ctrl + عجلة الماوس للتكبير، واسحب للتحريك");
    return;
  }
  event.preventDefault();
  const { x, y } = point(event);
  if (event.ctrlKey || event.metaKey || !event.shiftKey) {
    zoomAt(Math.exp(-event.deltaY * 0.0016), x, y);
  } else {
    view.x -= event.deltaY;
  }
};

// ─── المؤشر: تحريك، قرص، وسحب بطاقة ─────────────────
const pointers = new Map<number, { x: number; y: number }>();
let pinch: { distance: number; k: number } | null = null;
let press: {
  id: number;
  x: number;
  y: number;
  moved: boolean;
  cardId: string | null;
} | null = null;

const drag = ref<{ ids: string[]; label: string; x: number; y: number } | null>(
  null,
);
const dropId = ref<string | null>(null);
const dropTop = ref(false);
const selected = ref(new Set<string>());
const editing = ref(false);

const cardIdOf = (event: Event): string | null =>
  (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-org-id]")
    ?.dataset.orgId ?? null;

const onPointerDown = (event: PointerEvent) => {
  if (event.button !== 0 && event.pointerType === "mouse") return;
  cancelAnimationFrame(animation);
  pointers.set(event.pointerId, point(event));
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { distance: Math.hypot(a!.x - b!.x, a!.y - b!.y), k: view.k };
    press = null;
    drag.value = null;
    return;
  }
  press = {
    id: event.pointerId,
    ...point(event),
    moved: false,
    cardId: editing.value ? cardIdOf(event) : null,
  };
};

/** سحب موظف من صينية غير الموزعين */
const onChipDown = (event: PointerEvent, person: TreeNode) => {
  if (!editing.value || !viewport.value) return;
  pointers.set(event.pointerId, point(event));
  press = {
    id: event.pointerId,
    ...point(event),
    moved: false,
    cardId: person.data.id,
  };
  const move = (e: PointerEvent) => onPointerMove(e);
  const up = (e: PointerEvent) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    onPointerUp(e);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
};

const onPointerMove = (event: PointerEvent) => {
  const last = pointers.get(event.pointerId);
  if (!last) return;
  const now = point(event);
  pointers.set(event.pointerId, now);

  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const distance = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    const factor = (pinch.k * distance) / pinch.distance / view.k;
    zoomAt(factor, (a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
    return;
  }
  if (!press || press.id !== event.pointerId) return;

  if (!press.moved) {
    if (Math.hypot(now.x - press.x, now.y - press.y) < DRAG_THRESHOLD) return;
    press.moved = true;
    if (press.cardId) startDrag(press.cardId);
    else panning.value = true;
    // بعد بدء السحب فقط: التقاط المؤشر من أول ضغطة يمنع الضغط على البطاقة
    (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(
      event.pointerId,
    );
  }
  if (drag.value) {
    drag.value = { ...drag.value, x: now.x, y: now.y };
    updateDrop(now);
    edgePan(now);
  } else {
    view.x += now.x - last.x;
    view.y += now.y - last.y;
  }
};

const onPointerUp = (event: PointerEvent) => {
  pointers.delete(event.pointerId);
  if (pointers.size < 2) pinch = null;
  const wasDrag = drag.value;
  const moved = press?.moved ?? false;
  if (wasDrag) void finishDrag();
  panning.value = false;
  if (moved) {
    // ما بعد السحب ليس ضغطة: لا يُفتح درج البطاقة
    suppressClick = true;
    setTimeout(() => (suppressClick = false), 0);
  }
  press = null;
};
let suppressClick = false;

const startDrag = (id: string) => {
  const ids = selected.value.has(id) ? [...selected.value] : [id];
  drag.value = {
    ids,
    label:
      ids.length > 1
        ? `${ids.length} موظفين`
        : (store.byId.get(id)?.fullName ?? ""),
    x: 0,
    y: 0,
  };
};

/** البطاقة تحت المؤشر: مدير صالح (ليس المسحوب ولا من تحته) */
const updateDrop = (at: { x: number; y: number }) => {
  const x = (at.x - view.x) / view.k;
  const y = (at.y - view.y) / view.k;
  const hit = layout.value.placed.find(
    (p) => x >= p.x && x <= p.x + CARD_W && y >= p.y && y <= p.y + CARD_H,
  );
  const id = hit?.node.data.id ?? null;
  const valid =
    !!id && !!drag.value && !drag.value.ids.some((d) => isUnder(id, d));
  dropId.value = valid ? id : null;
  dropTop.value = !hit && at.y >= 0 && at.y < 46;
};

let edgeTimer: ReturnType<typeof setInterval> | null = null;
let edge = { x: 0, y: 0 };
/** قرب الحافة أثناء السحب: اللوحة تتحرك وحدها */
const edgePan = (at: { x: number; y: number }) => {
  const zone = 48;
  edge = {
    x: at.x < zone ? 1 : at.x > size.w - zone ? -1 : 0,
    y: at.y < 0 ? 0 : at.y < zone ? 1 : at.y > size.h - zone ? -1 : 0,
  };
  if ((edge.x || edge.y) && !edgeTimer) {
    edgeTimer = setInterval(() => {
      view.x += edge.x * 12;
      view.y += edge.y * 12;
    }, 16);
  } else if (!edge.x && !edge.y) stopEdgePan();
};
const stopEdgePan = () => {
  if (edgeTimer) clearInterval(edgeTimer);
  edgeTimer = null;
};

const finishDrag = async () => {
  stopEdgePan();
  const current = drag.value!;
  const target = dropId.value;
  const toTop = dropTop.value;
  drag.value = null;
  dropId.value = null;
  dropTop.value = false;
  if (!target && !toTop) return;
  const ids = current.ids.filter(
    (id) => (store.byId.get(id)?.managerId ?? null) !== target,
  );
  if (!ids.length) return;
  const boss = target ? store.byId.get(target)?.fullName : null;
  try {
    await store.move(
      ids,
      target,
      `${current.label} ${boss ? `تحت ${boss}` : "إلى القمة"}`,
    );
    selected.value = new Set();
    if (target) ensureOpen(target);
    toast.success(
      boss ? `${current.label} الآن تحت ${boss}` : `${current.label} في القمة`,
    );
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر النقل"));
  }
};

const undo = async () => {
  try {
    await store.undo();
    toast.success("تم التراجع");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر التراجع"));
    await store.fetch();
  }
};

const toggleEditing = () => {
  editing.value = !editing.value;
  selected.value = new Set();
  if (editing.value) {
    showHint("اسحب بطاقة وأفلتها على مديرها الجديد — الضغط يحدد أكثر من موظف");
  }
};

// ─── البطاقة والدرج ─────────────────────────────────
const openedId = ref<string | null>(null);
const opened = computed(() =>
  openedId.value ? (treeById.value.get(openedId.value) ?? null) : null,
);
const showDepartments = ref(false);

const onCardOpen = (node: TreeNode) => {
  if (suppressClick) return;
  const { id } = node.data;
  if (editing.value) {
    // في التعديل: الضغط يحدد (لنقل مجموعة معاً)
    const next = new Set(selected.value);
    if (!next.delete(id)) next.add(id);
    selected.value = next;
    return;
  }
  focusId.value = id;
  openedId.value = id;
};

const onKey = (event: KeyboardEvent) => {
  const pan = 60;
  switch (event.key) {
    case "ArrowRight":
      view.x -= pan;
      break;
    case "ArrowLeft":
      view.x += pan;
      break;
    case "ArrowUp":
      view.y += pan;
      break;
    case "ArrowDown":
      view.y -= pan;
      break;
    case "+":
    case "=":
      zoomBy(1.2);
      break;
    case "-":
      zoomBy(0.83);
      break;
    case "0":
      fit();
      break;
    case "/":
      searchEl.value?.focus();
      break;
    case "Escape":
      if (!selected.value.size) return;
      selected.value = new Set();
      break;
    case "z":
      if (!(event.ctrlKey || event.metaKey) || !editing.value) return;
      void undo();
      break;
    default:
      return;
  }
  event.preventDefault();
};

// ─── ما يظهر فقط يُرسم ──────────────────────────────
const inView = (p: PlacedNode): boolean => {
  const margin = 200;
  const left = p.x * view.k + view.x;
  const top = p.y * view.k + view.y;
  return (
    left + CARD_W * view.k > -margin &&
    left < size.w + margin &&
    top + CARD_H * view.k > -margin &&
    top < size.h + margin
  );
};
const visibleNodes = computed(() => layout.value.placed.filter(inView));
const visibleLinks = computed(() => {
  // شجرة صغيرة: كل خطوطها. الكبيرة: خطوط ما ظهر وما ظهر مديره
  if (layout.value.links.length < 400) return layout.value.links;
  const shown = new Set(visibleNodes.value.map((p) => p.node.data.id));
  return layout.value.links.filter(
    (l) =>
      shown.has(l.id) || shown.has(store.byId.get(l.id)?.managerId ?? ""),
  );
});
const showMinimap = computed(
  () =>
    layout.value.placed.length > 12 &&
    (layout.value.width * view.k > size.w ||
      layout.value.height * view.k > size.h),
);
const onMinimap = (event: PointerEvent) => {
  const box = (event.currentTarget as SVGElement).getBoundingClientRect();
  const scale = Math.min(
    box.width / layout.value.width,
    box.height / layout.value.height,
  );
  const offX = (box.width - layout.value.width * scale) / 2;
  const offY = (box.height - layout.value.height * scale) / 2;
  const x = (event.clientX - box.left - offX) / scale;
  const y = (event.clientY - box.top - offY) / scale;
  animateTo({
    k: view.k,
    x: size.w / 2 - x * view.k,
    y: size.h / 2 - y * view.k,
  });
};

// ─── ملء الشاشة والصورة ─────────────────────────────
const fullscreen = ref(false);
const toggleFullscreen = () => {
  fullscreen.value = !fullscreen.value;
  document.documentElement.classList.toggle("org-lock", fullscreen.value);
  void nextTick(() => fit());
};
const onEscape = (event: KeyboardEvent) => {
  if (event.key === "Escape" && fullscreen.value && !openedId.value) {
    toggleFullscreen();
  }
};

const exportPng = async () => {
  try {
    await renderOrgPng(layout.value, {
      colorOf,
      palette: palette.value,
      title: rootId.value
        ? `فريق ${store.byId.get(rootId.value)?.fullName}`
        : "الهيكل التنظيمي",
    });
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر تجهيز الصورة"));
  }
};

// ─── التحميل ────────────────────────────────────────
const reload = async () => {
  loadError.value = "";
  try {
    await store.fetch();
  } catch (e) {
    loadError.value = getErrorMessage(e, "تعذر تحميل الهيكل التنظيمي");
  }
};

/** رابط مباشر لموظف في الهيكل: ‎/dashboard?org=<id> */
const openFromRoute = () => {
  const id = route.query.org;
  if (typeof id !== "string" || !store.byId.has(id)) return;
  rootEl.value?.scrollIntoView({ block: "start" });
  reveal(id, true);
};
watch(() => route.query.org, openFromRoute);

let observer: ResizeObserver | null = null;
onMounted(async () => {
  const measureSize = () => {
    size.w = viewport.value?.clientWidth ?? 0;
    size.h = viewport.value?.clientHeight ?? 0;
  };
  measureSize();
  observer = new ResizeObserver(() => {
    const first = !size.w;
    measureSize();
    if (first) showStart();
  });
  if (viewport.value) observer.observe(viewport.value);
  window.addEventListener("keydown", onEscape);

  await reload();
  await nextTick();
  showStart();
  openFromRoute();
});
onBeforeUnmount(() => {
  observer?.disconnect();
  cancelAnimationFrame(animation);
  stopEdgePan();
  window.removeEventListener("keydown", onEscape);
  document.documentElement.classList.remove("org-lock");
  if (searchTimer) clearTimeout(searchTimer);
  if (hintTimer) clearTimeout(hintTimer);
});
</script>

<style lang="scss">
// الصفحة خلف ملء الشاشة لا تتمرر
.org-lock,
.org-lock body {
  overflow: hidden;
}
</style>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.org {
  display: flex;
  flex-direction: column;
  border: 1px solid $stb-border;
  border-radius: $radius-lg;
  background: $stb-surface-2;
  scroll-margin-top: calc(#{$topbar-height} + #{$space-4});

  &.is-fullscreen {
    position: fixed;
    inset: 0;
    z-index: calc(#{$z-modal} - 10);
    border: 0;
    border-radius: 0;

    .org__canvas {
      flex: 1;
      height: auto;
    }
  }

  &__bar {
    @include flex(row, center, flex-start, $space-2);
    flex-wrap: wrap;
    padding: $space-3;
    border-bottom: 1px solid $stb-border;
  }

  &__search {
    position: relative;
    flex: 1 1 240px;
    max-width: 360px;

    > svg {
      position: absolute;
      inset-block: 0;
      inset-inline-start: $space-3;
      margin-block: auto;
      color: $stb-text-muted;
      pointer-events: none;
    }

    .form-input {
      padding-inline-start: 34px;
    }
  }

  &__search-count {
    position: absolute;
    inset-block: 0;
    inset-inline-end: 34px;
    height: fit-content;
    margin-block: auto;
    color: $stb-text-muted;
    font-size: $font-size-xs;
    pointer-events: none;
  }

  &__results {
    position: absolute;
    inset-inline: 0;
    top: calc(100% + 4px);
    z-index: $z-dropdown;
    max-height: 320px;
    margin: 0;
    padding: $space-1;
    overflow-y: auto;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface-2;
    box-shadow: $shadow-md;
    list-style: none;
    @include scrollbar;

    li {
      @include flex(row, center, flex-start, $space-3);
      padding: $space-2;
      border-radius: $radius-sm;
      font-size: $font-size-sm;
      cursor: pointer;

      &:hover,
      &.is-active {
        background: $stb-surface-3;
      }

      small {
        display: block;
        color: $stb-text-muted;
        font-size: $font-size-xs;
      }
    }
  }

  &__no-result {
    color: $stb-text-muted;
    cursor: default !important;
  }

  &__filter {
    width: auto;
    min-width: 140px;
    max-width: 200px;
  }

  &__tools {
    @include flex(row, center, flex-end, $space-1);
    flex-wrap: wrap;
    margin-inline-start: auto;
  }

  &__stats {
    @include flex(row, center, flex-start, $space-4);
    flex-wrap: wrap;
    padding: $space-2 $space-4;
    border-bottom: 1px solid $stb-border;
    color: $stb-text-muted;
    font-size: $font-size-xs;

    strong {
      color: $stb-text-primary;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }

  &__presence {
    @include flex(row, center, flex-start, 5px);
    padding: 3px $space-2;
    border: 1px solid $stb-border;
    border-radius: $radius-full;
    background: none;
    color: $stb-text-secondary;
    font: inherit;
    cursor: pointer;

    &:hover,
    &.is-active {
      border-color: $stb-accent;
      background: $stb-brand-soft;
    }

    &.is-good strong {
      color: $stb-success;
    }
    &.is-warn strong {
      color: $stb-warning;
    }
    &.is-bad strong {
      color: $stb-danger;
    }
    &.is-info strong {
      color: $stb-info;
    }
  }

  &__crumbs {
    @include flex(row, center, flex-start, $space-1);
    flex-wrap: wrap;
    padding: $space-2 $space-4;
    border-bottom: 1px solid $stb-border;
    background: $stb-brand-soft;
    color: $stb-text-muted;
    font-size: $font-size-xs;

    button {
      padding: 0 $space-1;
      border: 0;
      background: none;
      color: $stb-accent;
      font: inherit;
      cursor: pointer;

      &[aria-current] {
        color: $stb-text-primary;
        font-weight: 600;
      }
    }
  }

  &__canvas {
    position: relative;
    height: clamp(420px, 68vh, 760px);
    overflow: hidden;
    background: $stb-dark;
    cursor: grab;
    outline: none;
    // اللمس: التمرير الرأسي للصفحة يبقى حتى يبدأ سحب بإصبعين أو على اللوحة
    touch-action: none;
    user-select: none;

    &:focus-visible {
      box-shadow: inset 0 0 0 2px $stb-focus-ring;
    }

    &.is-panning {
      cursor: grabbing;
    }
  }

  &__world {
    position: absolute;
    inset-block-start: 0;
    left: 0;
    transform-origin: 0 0;
    will-change: transform;
  }

  &__links {
    position: absolute;
    inset: 0;
    overflow: visible;
    pointer-events: none;

    path {
      fill: none;
      stroke: $stb-border-light;
      stroke-width: 1.5;
      stroke-linejoin: round;

      &.is-path {
        stroke: $stb-accent;
        stroke-width: 2.5;
      }
    }
  }

  &__slot {
    position: absolute;
    top: 0;
    left: 0;
  }

  &__state {
    position: absolute;
    inset: 0;
    @include flex(column, center, center, $space-3);
    color: $stb-text-muted;
    text-align: center;
  }

  &__ghost {
    position: absolute;
    top: 8px;
    left: 8px;
    z-index: 5;
    @include flex(row, center, flex-start, $space-2);
    padding: $space-2 $space-3;
    border: 1px solid $stb-accent;
    border-radius: $radius-md;
    background: $stb-surface-2;
    box-shadow: $shadow-md;
    font-size: $font-size-sm;
    white-space: nowrap;
    pointer-events: none;

    small {
      color: $stb-text-muted;
    }
  }

  &__zoom {
    position: absolute;
    inset-block-end: $space-3;
    inset-inline-start: $space-3;
    z-index: 4;
    @include flex(column, center, center);
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface-2;
    cursor: default;

    button {
      @include flex(row, center, center);
      width: 34px;
      height: 32px;
      border: 0;
      background: none;
      color: $stb-text-secondary;
      cursor: pointer;

      &:hover {
        background: $stb-surface-3;
        color: $stb-text-primary;
      }
    }

    span {
      color: $stb-text-muted;
      font-size: 10px;
    }
  }

  &__minimap {
    position: absolute;
    inset-block-end: $space-3;
    inset-inline-end: $space-3;
    z-index: 4;
    width: 190px;
    height: 120px;
    padding: 4px;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    background: $stb-surface-2;
    cursor: pointer;
  }

  &__minimap-view {
    fill: none;
    stroke: $stb-accent;
    stroke-width: 2px;
    vector-effect: non-scaling-stroke;
  }

  &__hint {
    position: absolute;
    inset-block-start: $space-3;
    inset-inline: 0;
    width: fit-content;
    max-width: 90%;
    margin: 0 auto;
    padding: $space-2 $space-4;
    border-radius: $radius-full;
    background: $stb-text-primary;
    color: $stb-surface-2;
    font-size: $font-size-xs;
    pointer-events: none;
  }

  &__loose {
    padding: $space-3 $space-4;
    border-top: 1px solid $stb-border;
    font-size: $font-size-sm;

    summary {
      @include flex(row, center, flex-start, $space-2);
      flex-wrap: wrap;
      cursor: pointer;

      small {
        color: $stb-text-muted;
      }
    }
  }

  &__loose-list {
    display: flex;
    flex-wrap: wrap;
    gap: $space-2;
    max-height: 160px;
    margin-top: $space-3;
    overflow-y: auto;
    @include scrollbar;
  }

  &__chip {
    @include flex(row, center, flex-start, $space-2);
    padding: 3px $space-3 3px 4px;
    border: 1px solid $stb-border;
    border-radius: $radius-full;
    background: none;
    color: $stb-text-primary;
    font: inherit;
    font-size: $font-size-xs;
    cursor: pointer;
    touch-action: none;

    .is-editing & {
      cursor: grab;
    }

    small {
      color: $stb-text-muted;
    }

    &.is-selected {
      border-color: $stb-accent;
      background: $stb-brand-soft;
    }

    &.is-dim {
      opacity: 0.35;
    }
  }

  &__legend {
    display: flex;
    flex-wrap: wrap;
    gap: $space-1 $space-3;
    margin: 0;
    padding: $space-2 $space-4;
    border-top: 1px solid $stb-border;
    list-style: none;

    button {
      @include flex(row, center, flex-start, 6px);
      padding: 2px;
      border: 0;
      background: none;
      color: $stb-text-secondary;
      font: inherit;
      font-size: $font-size-xs;
      cursor: pointer;

      &.is-active {
        color: $stb-text-primary;
        font-weight: 600;
      }
    }

    i {
      width: 10px;
      height: 10px;
      border-radius: 2px;
    }
  }

  .is-spinning {
    animation: org-spin 0.9s linear infinite;
  }
}

@keyframes org-spin {
  to {
    transform: rotate(-360deg);
  }
}

@include respond-to("sm") {
  .org {
    &__canvas {
      height: 70vh;
    }

    &__search,
    &__filter {
      flex: 1 1 100%;
      max-width: none;
    }

    &__tools {
      margin-inline-start: 0;
    }

    &__minimap {
      width: 120px;
      height: 80px;
    }
  }
}
</style>
