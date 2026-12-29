// composables/useLinePricing.ts — تسعير أسطر مستند بيع في المكتب بقائمة
// الأسعار (فاتورة، أمر بيع، عرض سعر) — يستعمله SalesLinesEditor.
//
// - اختيار العميل ← applyCustomer(): قائمته تصبح قائمة المستند وتُسعَّر الأسطر.
// - تغيير القائمة ← onListChange(). إضافة أصناف ← priceNewLines().
// - تغيير الوحدة يلغي السعر اليدوي ويعيد التسعير، وتغيير الكمية (شرائح) يعيده
//   بعد توقف الكتابة. السعر المكتوب باليد أو المحفوظ لا يُكتب فوقه.
import { computed, onMounted, ref, type Ref } from "vue";
import { usePriceListsStore } from "@/stores/priceLists";
import { useAccess } from "./useAccess";
import { useToast } from "./useToast";
import type { SalesEditorLine } from "@/utils/sales-lines";

export const useLinePricing = (options: {
  lines: () => SalesEditorLine[];
  pricesIncludeTax: () => boolean;
  /** قائمة المستند ("" = سعر الصنف) */
  priceListId: Ref<string>;
  customerId: () => string | null | undefined;
  /** تاريخ المستند لفترة سريان القائمة */
  date?: () => string | undefined;
}) => {
  const priceLists = usePriceListsStore();
  const toast = useToast();
  const access = useAccess();
  // من يحرّر مستند بيع يختار قائمته (السيرفر: LOOKUP_ACCESS.PRICE_LISTS)؛ بدونها تُطبَّق قائمة العميل وتظهر باسمها
  const canListPriceLists = computed(() =>
    access.canAny([PERMS.PRODUCT_VIEW, PERMS.SALES_MANAGE]),
  );
  const listName = ref("");
  const listNotice = ref("");

  /** النشطة، والقائمة الحالية ولو أُوقفت (مسودة قديمة) */
  const listOptions = computed(() => {
    const list = priceLists.active.map((l) => ({ id: l.id, name: l.name }));
    const current = options.priceListId.value;
    if (current && !list.some((l) => l.id === current)) {
      list.push({ id: current, name: listName.value || "القائمة الحالية" });
    }
    return list;
  });

  /** useCustomer: قائمة العميل تصبح قائمة المستند (بلا أسطر = معرفتها وحدها) */
  const resolveLines = async (
    targets: SalesEditorLine[],
    useCustomer = false,
  ): Promise<void> => {
    const pending = targets.filter((line) => !line.priceManual);
    const productPrices = () => {
      for (const line of pending) {
        line.unitPrice = salesLinePrice(line, options.pricesIncludeTax());
        line.priceSource = "product";
      }
    };
    if (!useCustomer && !options.priceListId.value) {
      productPrices();
      listNotice.value = "";
      return;
    }
    // المكتب يعمل بلا إنترنت: السعر سعر الصنف ويبقى قابلاً للتعديل
    if (import.meta.client && !navigator.onLine) {
      productPrices();
      listNotice.value = "بلا اتصال — الأسعار سعر الصنف";
      return;
    }
    try {
      const resolved = await priceLists.resolveForSale({
        customerId: options.customerId(),
        priceListId: useCustomer ? undefined : options.priceListId.value || null,
        date: options.date?.(),
        lines: resolveLinesPayload(pending),
      });
      if (useCustomer) options.priceListId.value = resolved.priceList?.id ?? "";
      listName.value = resolved.priceList?.name ?? "";
      listNotice.value = priceListSkipMessage(resolved);
      applyResolvedPrices(pending, resolved, options.pricesIncludeTax());
    } catch (e) {
      toast.error(getErrorMessage(e, "تعذر حساب الأسعار"));
    }
  };

  const applyCustomer = () => {
    if (!options.customerId()) {
      // عميل نقدي: لا قائمة
      options.priceListId.value = "";
      listNotice.value = "";
      return;
    }
    return resolveLines(options.lines(), true);
  };

  const onListChange = () => resolveLines(options.lines());

  /** ما أُضيف للتو (المراجع من المصفوفة ليتفاعل التحديث) */
  const priceNewLines = (lines: SalesEditorLine[]) =>
    options.priceListId.value ? resolveLines(lines) : undefined;

  /** شامل الضريبة ⇄ قبلها: ما لم يُكتب باليد يُعاد حسابه */
  const onTaxBasisChange = () => {
    if (options.lines().some((line) => !line.priceManual)) {
      return resolveLines(options.lines());
    }
  };

  const onUnitChange = (line: SalesEditorLine) => {
    // سعر يدوي لوحدة أخرى لا معنى له بعد تغييرها
    line.priceManual = false;
    return resolveLines([line]);
  };

  const markManual = (line: SalesEditorLine) => {
    line.priceManual = true;
    line.priceSource = undefined;
  };

  const timers = new Map<number, ReturnType<typeof setTimeout>>();
  const onQuantityChange = (line: SalesEditorLine) => {
    if (!options.priceListId.value || line.priceManual) return;
    clearTimeout(timers.get(line.key));
    timers.set(
      line.key,
      setTimeout(() => void resolveLines([line]), 400),
    );
  };

  onMounted(() => {
    if (canListPriceLists.value) priceLists.fetchActive().catch(() => undefined);
  });

  return {
    canListPriceLists,
    listOptions,
    listName,
    listNotice,
    applyCustomer,
    onListChange,
    priceNewLines,
    onTaxBasisChange,
    onUnitChange,
    markManual,
    onQuantityChange,
  };
};
