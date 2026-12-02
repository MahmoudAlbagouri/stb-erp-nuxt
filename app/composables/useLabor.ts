// composables/useLabor.ts — مسميات دولة الشركة ونماذجها في أي شاشة: الجنسية
// («مصري» لا «سعودي» لشركة مصرية)، رقم الهوية، الإقامة، والحساب البنكي.
import { computed, onMounted } from "vue";
import { useLaborStore } from "@/stores/labor";
import type { NationalityType } from "@/types";
import type { TaxCategory, WageBase } from "@/types/labor";

export const WAGE_BASE_LABEL: Record<WageBase, string> = {
  basic: "الراتب الأساسي",
  basic_housing: "الأساسي وبدل السكن",
  total: "إجمالي الراتب",
};

export const TAX_CATEGORY_LABEL: Record<TaxCategory, string> = {
  main: "جهة عمله الأصلية",
  disabled: "ذو إعاقة أو يرعاه",
  secondary: "جهة عمل غير أصلية",
  exempt: "معفى من الضريبة",
};

const NATIONALITY_TYPES: readonly NationalityType[] = [
  "saudi",
  "non_saudi",
  "outside_sponsorship",
];
/** قبل وصول قانون الدولة: مسميات عامة لا تخص دولة بعينها */
const GENERIC: Record<NationalityType, string> = {
  saudi: "مواطن",
  non_saudi: "وافد",
  outside_sponsorship: "متعاقد خارجي",
};

export const useLabor = () => {
  const store = useLaborStore();
  onMounted(() => {
    store.fetch().catch(() => undefined);
  });

  const law = computed(() => store.law);
  const nationalityLabel = (type?: string | null): string =>
    (type &&
      (law.value?.labels.nationality ?? GENERIC)[type as NationalityType]) ||
    "—";
  const nationalityOptions = computed(() =>
    NATIONALITY_TYPES.map((value) => ({
      value,
      label: nationalityLabel(value),
    })),
  );

  const nationalIdLabel = computed(
    () => law.value?.labels.nationalId ?? "رقم الهوية",
  );
  const residencyLabel = computed(
    () => law.value?.labels.residency ?? "الإقامة",
  );
  /** تنبيه لا يمنع الحفظ: طول رقم الهوية غير المعتاد في الدولة */
  const nationalIdHint = (value?: string | null, type?: string | null) => {
    const length = law.value?.labels.nationalIdLength;
    return value && length && type === "saudi" && value.length !== length
      ? `المعتاد ${length} رقماً (كتبت ${value.length})`
      : "";
  };
  const residencyRequired = computed(() => law.value?.sponsorship ?? false);

  // ─── الحساب البنكي ───
  const bankLabel = computed(
    () => law.value?.bank.label ?? "رقم الآيبان (IBAN)",
  );
  const bankHint = computed(() => law.value?.bank.hint ?? "");
  const usesIban = computed(() => law.value?.bank.iban ?? true);
  /** رسالة الخطأ، أو فارغ إن صح (السيرفر يعيد الفحص) */
  const bankError = (value?: string | null): string => {
    const account = normalizeIban(value);
    if (!account) return `${bankLabel.value} مطلوب عند الدفع البنكي`;
    if (isValidIban(account)) return "";
    if (usesIban.value) return "رقم الآيبان غير صالح";
    return account.length < 6 ? `${bankLabel.value} غير صالح` : "";
  };
  /** الآيبان بمجموعات من 4، والحساب المحلي كما هو */
  const bankText = (value?: string | null): string =>
    isValidIban(value) ? formatIban(value) : (value ?? "");

  const insuranceName = computed(
    () => law.value?.insurance?.name ?? "التأمينات",
  );

  return {
    law,
    nationalityLabel,
    nationalityOptions,
    nationalIdLabel,
    nationalIdHint,
    residencyLabel,
    residencyRequired,
    bankLabel,
    bankHint,
    usesIban,
    bankError,
    bankText,
    insuranceName,
  };
};
