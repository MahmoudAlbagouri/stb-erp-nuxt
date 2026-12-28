// composables/useScannerGuard.ts — قارئ الباركود والمؤشر في حقل رقم
//
// القارئ يكتب كلوحة مفاتيح سريعة ثم Enter. لو كان المؤشر في خانة كمية أو مبلغ
// صار الباركود كمية (6280000001003 قطعة) أو نقداً مستلَماً. هنا يُعرف المسح من
// سرعته، فيُعاد الحقل لما كان عليه ويُسلَّم الباركود لمن يتصرف فيه.
import { onBeforeUnmount, onMounted } from "vue";

/** أبطأ فاصل بين حرفين من القارئ — لا يحافظ عليه إنسان 6 حروف متتالية */
const SCAN_GAP_MS = 50;
const SCAN_MIN_LENGTH = 6;

const isNumberField = (element: EventTarget | null) =>
  element instanceof HTMLInputElement &&
  ["numeric", "decimal"].includes(element.inputMode) &&
  element.type !== "password";

export const useScannerGuard = (options: {
  /** حقل البحث: يستقبل المسح أصلاً */
  searchInput: () => HTMLInputElement | null;
  /** مسح وقع في حقل رقم (أُعيد كما كان) */
  onScan: (code: string) => void;
  /** مسح في حقل البحث وفيه نص قديم: الباركود وحده هو المطلوب */
  onSearchScan: (code: string) => void;
}) => {
  let burst = "";
  let lastAt = 0;
  let valueBefore = "";

  const restore = (input: HTMLInputElement) => {
    input.value = valueBefore;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const onKeydown = (event: KeyboardEvent) => {
    const { key, target, timeStamp } = event;
    const quick = timeStamp - lastAt <= SCAN_GAP_MS;

    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      // أول حرف قد يقع خارج الحقول ثم ينتقل المؤشر للبحث: يُحسب من المسحة
      if (!quick) {
        burst = "";
        valueBefore = target instanceof HTMLInputElement ? target.value : "";
      }
      burst += key;
      lastAt = timeStamp;
      return;
    }
    if (key !== "Enter") return;

    const code = burst;
    burst = "";
    if (!quick || code.length < SCAN_MIN_LENGTH) return;
    const isSearch = !!target && target === options.searchInput();
    if (!isSearch && !isNumberField(target)) return;
    const input = target as HTMLInputElement;
    if (isSearch) {
      if (input.value !== code) options.onSearchScan(code);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    restore(input);
    options.onScan(code);
  };

  // قبل معالجات الحقول نفسها: Enter القارئ لا يُتم بيعاً ولا يحفظ نموذجاً
  onMounted(() => window.addEventListener("keydown", onKeydown, true));
  onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown, true));
};
