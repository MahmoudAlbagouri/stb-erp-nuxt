// composables/usePrinter.ts — طباعة أي مستند وتصديره من أي صفحة بسطر واحد
//
//   const printer = usePrinter();
//   await printer.run(doc, "80mm", "print");   // أو "image" / "pdf" / "share"
//
// المستند يرسمه PrintHost (مرة في التطبيق، app.vue) ثم يُطبع أو يُصدَّر من
// نفس الرسم، ويُزال بعدها. الصفحة لا تحمل قالب طباعة خاصاً بها.
import { nextTick, shallowRef } from "vue";
import { useCompanyStore } from "@/stores/company";
import type { PrintAction, PrintDoc, PrintPaper } from "@/types/print";
import {
  docFileName,
  printWithPaper,
  renderImage,
  renderPdf,
  shareFile,
  waitForAssets,
} from "@/utils/doc-export";
import { saveBlob } from "@/utils/download";

export interface PrintJob {
  doc: PrintDoc;
  paper: PrintPaper;
  /** print: داخل ‎.print-area‎ (تُظهره الطباعة وحده)؛ capture: مسرح خارج الشاشة */
  mode: "print" | "capture";
}

const job = shallowRef<PrintJob | null>(null);
let busy = false;

const PAPER_KEY = "stb.print.paper.";

/** آخر مقاس اختاره المستخدم لهذا النوع من المستندات على هذا الجهاز */
export const rememberedPaper = (
  kind: string,
  fallback: PrintPaper = "a4",
): PrintPaper => {
  try {
    const saved = localStorage.getItem(PAPER_KEY + kind.split(":")[0]);
    return saved === "a4" || saved === "80mm" || saved === "58mm"
      ? saved
      : fallback;
  } catch {
    return fallback;
  }
};

export const rememberPaper = (kind: string, paper: PrintPaper): void => {
  try {
    localStorage.setItem(PAPER_KEY + kind.split(":")[0], paper);
  } catch {
    /* تخزين ممتلئ أو ممنوع: يبقى الاختيار للجلسة فقط */
  }
};

export const usePrinter = () => {
  const company = useCompanyStore();

  /** يرسم المستند وينفّذ المطلوب؛ يرمي رسالة عربية إن فشل التصدير */
  const run = async (
    doc: PrintDoc,
    paper: PrintPaper,
    action: PrintAction,
  ): Promise<void> => {
    if (busy) return;
    busy = true;
    try {
      // الترويسة (الاسم والشعار والرقم الضريبي): مرة في الجلسة، وفشلها لا يمنع
      await company.fetchBranding();
      job.value = { doc, paper, mode: action === "print" ? "print" : "capture" };
      await nextTick();
      const node = document.querySelector<HTMLElement>("[data-print-host] .pdoc");
      if (!node) throw new Error("تعذر تجهيز المستند");

      if (action === "print") {
        await printWithPaper(paper, node);
        return;
      }
      await waitForAssets(node);
      const name = doc.filename || docFileName(doc.title, doc.number);
      const isPdf = action === "pdf";
      const blob = isPdf
        ? await renderPdf(node, paper)
        : await renderImage(node);
      const fileName = `${name}.${isPdf ? "pdf" : "png"}`;
      if (action === "share") await shareFile(blob, fileName, doc.title);
      else saveBlob(blob, fileName);
    } finally {
      job.value = null;
      busy = false;
    }
  };

  return { job, run };
};
