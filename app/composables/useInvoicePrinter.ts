// composables/useInvoicePrinter.ts — طباعة فاتورة بيع أو تصديرها من قالبها
// الضريبي (رمز QR). الصفحة تضع <SalesInvoicePrint ref="printer" …> وتمرّر
// ‎handlerFor(invoice)‎ إلى PrintMenu، والأخطاء يعرضها هو.
import { nextTick, ref } from "vue";
import { useSalesStore } from "@/stores/sales";
import type { PrintAction, PrintPaper } from "@/types/print";
import type { SalesInvoice } from "@/types/sales";

export const useInvoicePrinter = () => {
  const store = useSalesStore();
  const printer = ref<{
    print: (size: PrintPaper) => Promise<void>;
    exportAs: (paper: PrintPaper, kind: "image" | "pdf") => Promise<Blob>;
  } | null>(null);
  const printTarget = ref<SalesInvoice | null>(null);

  const handlerFor =
    (invoice: SalesInvoice) =>
    async (paper: PrintPaper, action: PrintAction) => {
      // القائمة لا تحمل أسطر الفاتورة: نحمّلها كاملة قبل الطباعة
      printTarget.value = invoice.lines
        ? invoice
        : await store.getInvoice(invoice.id);
      await store.fetchSettings();
      await nextTick();
      if (action === "print") return printer.value?.print(paper);
      return printer.value?.exportAs(paper, action === "pdf" ? "pdf" : "image");
    };

  return { printer, printTarget, handlerFor };
};
