// composables/useViewMode.ts — عرض القائمة «جدول» أو «بطاقات»، يتذكره الجهاز
//
//   const view = useViewMode("loans", "cards");
//   <HrViewSwitch v-model="view" />
//
// قائمة أصلها جدول لا تحتاج نسخة ثانية: ضع is-cards على .table-card فتصبح
// صفوفها بطاقات بنفس الأزرار (assets/scss/_table-cards.scss). المفتاح نفسه في
// أكثر من مكوّن = نفس الاختيار. على الفون العرض بطاقات دائماً.
import { computed, onMounted, ref, type Ref } from "vue";

export type ViewMode = "table" | "cards";

const PHONE = "(max-width: 640px)";
const chosen = new Map<string, Ref<ViewMode>>();
const isPhone = ref(false);
let watchingPhone = false;

const storageKey = (key: string) => `stb:${key}-view`;

const saved = (key: string): ViewMode | null => {
  try {
    const value = localStorage.getItem(storageKey(key));
    return value === "table" || value === "cards" ? value : null;
  } catch {
    return null; // تخزين المتصفح ممنوع: العرض الافتراضي
  }
};

export const useViewMode = (key: string, fallback: ViewMode = "table") => {
  if (!chosen.has(key)) chosen.set(key, ref(fallback));
  const mode = chosen.get(key)!;

  onMounted(() => {
    mode.value = saved(key) ?? mode.value;
    if (watchingPhone) return;
    watchingPhone = true;
    const query = window.matchMedia(PHONE);
    isPhone.value = query.matches;
    query.addEventListener("change", (e) => (isPhone.value = e.matches));
  });

  return computed<ViewMode>({
    get: () => (isPhone.value ? "cards" : mode.value),
    set: (value) => {
      mode.value = value;
      try {
        localStorage.setItem(storageKey(key), value);
      } catch {
        // يبقى الاختيار لهذه الزيارة
      }
    },
  });
};
