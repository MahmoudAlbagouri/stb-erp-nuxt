// composables/useSidebarNav.ts — محتوى القائمة الجانبية: ما يراه المستخدم من
// utils/navigation.ts، وما فتحه من أقسام، وما ثبّته، وبحثه في الصفحات.
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { useLaborStore } from "@/stores/labor";
import { NAV_SECTIONS, findNavItem, type NavItem } from "@/utils/navigation";
import { normalizeArabic } from "@/utils/search";

export type SidebarItem = NavItem & { locked: boolean };
export interface SidebarSection {
  id: string;
  title: string;
  icon?: NavItem["icon"];
  collapsible?: boolean;
  items: SidebarItem[];
  /** كل صفحاته خارج الخطة */
  locked: boolean;
}

const OPEN_KEY = "stb:nav-open";
const PINS_KEY = "stb:nav-pins";
/** قائمة قصيرة لا تحتاج طياً: كل أقسامها مفتوحة ما لم يطوها المستخدم */
const SHORT_LIST = 14;

const read = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // تخزين المتصفح ممتلئ أو ممنوع: يبقى الاختيار لهذه الجلسة
  }
};

export const useSidebarNav = () => {
  const auth = useAuthStore();
  const labor = useLaborStore();
  const route = useRoute();
  const { resolve } = useAccess();

  /**
   * بدون صلاحية → العنصر لا يظهر. خارج الخطة → يظهر مقفولاً (دعوة للترقية).
   * القسم الذي لا يبقى فيه أي عنصر يختفي بالكامل.
   */
  const sections = computed<SidebarSection[]>(() =>
    NAV_SECTIONS.map((section) => {
      const items = section.items.flatMap((item): SidebarItem[] => {
        const state = resolve(item);
        if (state === "denied") return [];
        if (item.incomeTaxOnly && !labor.law?.incomeTax) return [];
        return [{ ...item, locked: state === "locked" }];
      });
      return { ...section, items, locked: items.every((i) => i.locked) };
    }).filter((section) => section.items.length > 0),
  );

  // العنصر النشط = أدق تطابق للمسار فقط (حتى لا يُضاء عنصر وأحد فروعه معاً)
  const activeTo = computed(() => findNavItem(route.path)?.to);
  const activeSection = computed(
    () =>
      sections.value.find((s) => s.items.some((i) => i.to === activeTo.value))
        ?.id,
  );

  // ─── فتح الأقسام ────────────────────────────────────
  /** اختيار المستخدم وحده يُحفظ؛ قسم الصفحة الحالية يُفتح ثم يعود لحاله */
  const chosen = ref<Record<string, boolean>>({});
  /** طوى قسم صفحته الحالية: يبقى مطوياً حتى ينتقل */
  const hidActive = ref(false);
  const isShort = computed(
    () => sections.value.reduce((n, s) => n + s.items.length, 0) <= SHORT_LIST,
  );
  const isOpen = (id: string): boolean =>
    id === activeSection.value
      ? !hidActive.value
      : (chosen.value[id] ?? isShort.value);
  const toggle = (id: string) => {
    const next = !isOpen(id);
    if (id === activeSection.value) hidActive.value = !next;
    chosen.value = { ...chosen.value, [id]: next };
    write(OPEN_KEY, chosen.value);
  };
  watch(
    () => route.path,
    () => (hidActive.value = false),
  );

  // ─── المثبّتة (لكل مستخدم على هذا الجهاز) ───────────
  const pins = ref<string[]>([]);
  const pinsKey = computed(() => `${PINS_KEY}:${auth.userId ?? ""}`);
  const loadPins = () => {
    const saved = read<unknown>(pinsKey.value, []);
    pins.value = Array.isArray(saved)
      ? saved.filter((to): to is string => typeof to === "string")
      : [];
  };
  const allItems = computed(() =>
    sections.value.flatMap((s) =>
      s.items.map((item) => ({ item, section: s.title })),
    ),
  );
  /** ما زال متاحاً له، بترتيب تثبيته */
  const pinned = computed(() =>
    pins.value.flatMap((to) => {
      const found = allItems.value.find(({ item }) => item.to === to)?.item;
      return found && !found.locked ? [found] : [];
    }),
  );
  const isPinned = (to: string) => pins.value.includes(to);
  const togglePin = (to: string) => {
    pins.value = isPinned(to)
      ? pins.value.filter((p) => p !== to)
      : [...pins.value, to];
    write(pinsKey.value, pins.value);
  };

  // ─── البحث: كل كلمة في اسم الصفحة أو قسمها ───────────
  const query = ref("");
  const results = computed(() => {
    const words = normalizeArabic(query.value).split(" ").filter(Boolean);
    if (!words.length) return [];
    return allItems.value
      .map((row) => ({
        ...row,
        name: normalizeArabic(row.item.label),
        all: normalizeArabic(`${row.item.label} ${row.section}`),
      }))
      .filter((row) => words.every((w) => row.all.includes(w)))
      .sort(
        (a, b) =>
          Number(b.name.startsWith(words[0]!)) -
            Number(a.name.startsWith(words[0]!)) ||
          Number(b.name.includes(words[0]!)) -
            Number(a.name.includes(words[0]!)),
      );
  });

  // في المتصفح فقط: أول رسم يطابق ما رسمه السيرفر
  onMounted(() => {
    chosen.value = read<Record<string, boolean>>(OPEN_KEY, {});
    loadPins();
  });
  watch(pinsKey, loadPins);

  // عناصر تخص دولاً بعينها: قانون الدولة يُطلب لمن يملك صفحاتها فقط
  const needsLaw = computed(() =>
    NAV_SECTIONS.some((section) =>
      section.items.some(
        (item) => item.incomeTaxOnly && resolve(item) === "allowed",
      ),
    ),
  );
  const loadLaw = () => {
    if (needsLaw.value) labor.fetch().catch(() => undefined);
  };
  onMounted(loadLaw);
  watch(needsLaw, loadLaw);

  return {
    sections,
    activeTo,
    activeSection,
    isOpen,
    toggle,
    pinned,
    isPinned,
    togglePin,
    query,
    results,
  };
};
