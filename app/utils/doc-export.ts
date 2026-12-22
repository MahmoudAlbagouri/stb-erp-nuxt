// utils/doc-export.ts — طباعة أي مستند مرسوم وتصديره صورة أو PDF
//
// المستند يُرسم مرة واحدة (PrintDocument أو قالب فاتورة الكاشير)، ومن نفس الرسم:
//  - الطباعة: نافذة المتصفح بقاعدة ‎@page‎ للمقاس (A4، أو بكرة حرارية بطول
//    المستند) — أي طابعة معرّفة في الجهاز، حرارية كانت أو عادية.
//  - الصورة: PNG واحدة بعرض الورقة (للواتساب) — بلا إنترنت.
//  - PDF: A4 مقسّم صفحاتٍ بالقياس الفعلي (الجدول ينقسم بين الصفحات ورأسه
//    يتكرر، ورقم الصفحة أسفلها)، أو بكرة حرارية بطول المستند.
//
// كل شيء على الجهاز: لا يمر المستند بالسيرفر، فيعمل الكاشير والمكتب بلا إنترنت.
// المكتبتان تُحمَّلان عند أول تصدير فقط (لا تثقلان الصفحات).
import type { PrintPaper } from "@/types/print";

interface PaperSpec {
  /** عرض الورقة بالمليمتر */
  width: number;
  /** طول الصفحة (A4 فقط؛ البكرة بطول المستند) */
  height?: number;
  /** الهامش بالمليمتر */
  margin: number;
  label: string;
}

export const PAPER_SPECS: Record<PrintPaper, PaperSpec> = {
  a4: { width: 210, height: 297, margin: 12, label: "A4" },
  "80mm": { width: 80, margin: 3, label: "حراري 80مم" },
  "58mm": { width: 58, margin: 2, label: "حراري 58مم" },
};

export const PRINT_PAPERS: PrintPaper[] = ["a4", "80mm", "58mm"];

const PX_PER_MM = 96 / 25.4;
const mmToPx = (mm: number) => mm * PX_PER_MM;

/** قاعدة ‎@page‎ للمقاس: البكرة الحرارية بلا طول ثابت (تُقطع بطول المستند) */
export const pageRule = (paper: PrintPaper): string => {
  const spec = PAPER_SPECS[paper];
  return spec.height
    ? `@page { size: A4; margin: ${spec.margin}mm; }`
    : `@page { size: ${spec.width}mm auto; margin: ${spec.margin}mm; }`;
};

/** المستند أطول من أن يُرسم صورة واحدة */
export class DocTooLargeError extends Error {
  constructor() {
    super("المستند أطول من أن يكون صورة واحدة — صدّره PDF");
  }
}

/** ينتظر الخطوط والصور (الشعار ورمز QR) قبل الرسم أو الطباعة، وإلا خرجت فارغة */
export const waitForAssets = async (root: ParentNode): Promise<void> => {
  await document.fonts?.ready.catch(() => undefined);
  await Promise.all(
    Array.from(root.querySelectorAll<HTMLImageElement>("img")).map((img) =>
      img.decode?.().catch(() => undefined),
    ),
  );
};

/**
 * يطبع العنصر ‎.print-area‎ المعروض الآن (الطباعة تُظهره وحده) بمقاس الورق.
 * القاعدة تُحقن لحظة الطباعة ثم تُزال، فلا تتعارض المقاسات بين المستندات.
 */
export const printWithPaper = async (
  paper: PrintPaper,
  root?: ParentNode,
): Promise<void> => {
  const style = document.createElement("style");
  style.textContent = pageRule(paper);
  document.head.appendChild(style);
  try {
    if (root) await waitForAssets(root);
    window.print();
  } finally {
    style.remove();
  }
};

// ─── المسرح: نسخة مرئية خارج الشاشة ──────────────────────────────────────────

/**
 * ينسخ عنصراً مخفياً (‎.print-area‎) إلى مسرح خارج الشاشة بعرض الورقة ليُرسم كما
 * سيُطبع، وينفّذ `work` عليه ثم يزيله. العنصر يحمل صنف المقاس في قالبه
 * (‎.doc-capture‎ يعطيه العرض والهامش، انظر ‎_documents.scss‎).
 */
export const withStage = async <T>(
  source: HTMLElement,
  work: (node: HTMLElement) => Promise<T>,
): Promise<T> => {
  const host = createStage();
  const node = source.cloneNode(true) as HTMLElement;
  host.appendChild(node);
  try {
    await waitForAssets(node);
    return await work(node);
  } finally {
    host.remove();
  }
};

const createStage = (): HTMLElement => {
  const host = document.createElement("div");
  host.className = "doc-capture";
  host.setAttribute("dir", "rtl");
  host.setAttribute("aria-hidden", "true");
  document.body.appendChild(host);
  return host;
};

// ─── الرسم ───────────────────────────────────────────────────────────────────

/** أكبر مساحة لوحة رسم يقبلها كل متصفح (سفاري على الجوال أضيقها) */
const MAX_CANVAS_AREA = 16_000_000;
const MAX_CANVAS_SIDE = 16_000;

/** دقة الرسم: ضعف الشاشة لخط حاد، وتنزل للمستند الطويل حتى تقبله اللوحة */
const scaleFor = (width: number, height: number, preferred = 2): number => {
  const scale = Math.min(
    preferred,
    Math.sqrt(MAX_CANVAS_AREA / Math.max(1, width * height)),
    MAX_CANVAS_SIDE / Math.max(1, height),
    MAX_CANVAS_SIDE / Math.max(1, width),
  );
  if (scale < 0.75) throw new DocTooLargeError();
  return scale;
};

const toCanvas = async (
  node: HTMLElement,
  preferredScale = 2,
): Promise<HTMLCanvasElement> => {
  const { domToCanvas } = await import("modern-screenshot");
  const width = Math.ceil(node.offsetWidth);
  const height = Math.ceil(node.offsetHeight);
  return domToCanvas(node, {
    width,
    height,
    scale: scaleFor(width, height, preferredScale),
    backgroundColor: "#ffffff",
  });
};

const canvasBlob = (
  canvas: HTMLCanvasElement,
  type = "image/png",
  quality?: number,
): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("تعذر تجهيز الصورة")),
      type,
      quality,
    ),
  );

/** صورة PNG واحدة للمستند كله بعرض ورقته */
export const renderImage = async (node: HTMLElement): Promise<Blob> =>
  canvasBlob(await toCanvas(node));

// ─── تقسيم الصفحات ───────────────────────────────────────────────────────────

interface PaginateOptions {
  /** طول الصفحة بالبكسل */
  pageHeight: number;
  /** صفحة بطول ثابت (A4) أو بطول محتواها (البكرة) */
  fixedHeight: boolean;
  /** يُكتب «صفحة س من ع» أسفل كل صفحة */
  numbered: boolean;
}

/** مساحة رقم الصفحة أسفلها */
const PAGE_NUMBER_SPACE = mmToPx(7);

/**
 * يقسم المستند المرسوم على صفحات بالقياس الفعلي: أبناؤه المباشرون يوضعون
 * صفحةً صفحة، والجدول (أو كتلة ‎[data-split]‎ فيها جدول) ينقسم بين الصفحات
 * بأسطره مع تكرار رأسه، وسطر إجمالياته في آخره. كل صفحة نسخة سطحية من جذر
 * المستند (نفس أصنافه)، فتسري عليها أنماطه كما هي.
 */
const paginate = (
  root: HTMLElement,
  host: HTMLElement,
  options: PaginateOptions,
): HTMLElement[] => {
  const pages: HTMLElement[] = [];
  let body!: HTMLElement;
  let capacity = 0;

  const newPage = () => {
    const page = root.cloneNode(false) as HTMLElement;
    page.classList.add("doc-page");
    page.style.position = "relative";
    if (options.fixedHeight) {
      page.style.height = `${options.pageHeight}px`;
      page.style.overflow = "hidden";
    }
    body = document.createElement("div");
    body.className = "doc-page__body";
    page.appendChild(body);
    host.appendChild(page);
    pages.push(page);
    const style = getComputedStyle(page);
    capacity =
      options.pageHeight -
      parseFloat(style.paddingTop) -
      parseFloat(style.paddingBottom) -
      (options.numbered ? PAGE_NUMBER_SPACE : 0);
  };
  const fits = () => body.scrollHeight <= capacity;

  /** يضع كتلة كاملة؛ لا تسعها الصفحة ← صفحة جديدة (ولو لم تسعها الجديدة تبقى) */
  const place = (block: HTMLElement) => {
    const clone = block.cloneNode(true) as HTMLElement;
    body.appendChild(clone);
    if (!fits() && body.children.length > 1) {
      clone.remove();
      newPage();
      body.appendChild(clone);
    }
  };

  const split = (block: HTMLElement) => {
    const table =
      block instanceof HTMLTableElement
        ? block
        : block.querySelector<HTMLTableElement>("table");
    if (!table) return place(block);
    const rows = Array.from(table.tBodies[0]?.rows ?? []);
    let placedAny = false;

    /** غلاف جديد للجدول: رأسه دائماً، وما قبله (عنوانه) قبل أول سطر فقط */
    const startChunk = () => {
      const shell = table.cloneNode(false) as HTMLTableElement;
      if (table.tHead) shell.appendChild(table.tHead.cloneNode(true));
      const tbody = document.createElement("tbody");
      shell.appendChild(tbody);
      let wrapper: HTMLElement = shell;
      if (block !== table) {
        wrapper = block.cloneNode(false) as HTMLElement;
        for (const child of Array.from(block.children)) {
          if (child === table) wrapper.appendChild(shell);
          else if (!placedAny) wrapper.appendChild(child.cloneNode(true));
        }
      }
      body.appendChild(wrapper);
      return { shell, tbody, wrapper };
    };

    let chunk = startChunk();
    if (!fits() && body.children.length > 1) {
      chunk.wrapper.remove();
      newPage();
      chunk = startChunk();
    }
    for (const row of rows) {
      const clone = row.cloneNode(true) as HTMLTableRowElement;
      chunk.tbody.appendChild(clone);
      if (fits()) {
        placedAny = true;
        continue;
      }
      clone.remove();
      const empty = !chunk.tbody.rows.length;
      if (empty) chunk.wrapper.remove();
      // سطر أطول من صفحة فارغة: يبقى مكانه (لا حلقة بلا نهاية)
      if (empty && body.children.length === 0) {
        body.appendChild(chunk.wrapper);
        chunk.tbody.appendChild(clone);
        placedAny = true;
        continue;
      }
      newPage();
      chunk = startChunk();
      chunk.tbody.appendChild(clone);
      placedAny = true;
    }
    if (table.tFoot) {
      const foot = table.tFoot.cloneNode(true);
      chunk.shell.appendChild(foot);
      if (!fits() && chunk.tbody.rows.length) {
        foot.parentNode?.removeChild(foot);
        newPage();
        chunk = startChunk();
        chunk.shell.appendChild(foot);
      }
    }
  };

  newPage();
  for (const block of Array.from(root.children) as HTMLElement[]) {
    if (block instanceof HTMLTableElement || block.hasAttribute("data-split")) {
      split(block);
    } else {
      place(block);
    }
  }

  // صفحة أخيرة فارغة (كتلة نُقلت ثم لم يبقَ شيء) لا تُطبع
  const filled = pages.filter((page) => page.querySelector(".doc-page__body *"));
  if (options.numbered && filled.length > 1) {
    filled.forEach((page, index) => {
      const number = document.createElement("div");
      number.textContent = `صفحة ${index + 1} من ${filled.length}`;
      Object.assign(number.style, {
        position: "absolute",
        insetInline: "0",
        bottom: `${mmToPx(PAPER_SPECS.a4.margin) / 2}px`,
        textAlign: "center",
        fontSize: "9pt",
        color: "#555",
      });
      page.appendChild(number);
    });
  }
  return filled;
};

// ─── PDF ─────────────────────────────────────────────────────────────────────

/** طول أطول صفحة PDF للبكرة الحرارية (~1.3م) — الأطول يُقسم على صفحات */
const THERMAL_PAGE_LIMIT = 5000;

/**
 * PDF للمستند المرسوم: A4 مقسّماً صفحات، أو بكرة حرارية بطول المستند. الصفحات
 * صور (العربية تُرسم كما في المتصفح تماماً)؛ للنص القابل للنسخ اطبع إلى PDF.
 */
export const renderPdf = async (
  node: HTMLElement,
  paper: PrintPaper,
): Promise<Blob> => {
  const { jsPDF } = await import("jspdf");
  const spec = PAPER_SPECS[paper];
  const host = createStage();
  try {
    const pages = spec.height
      ? paginate(node, host, {
          pageHeight: mmToPx(spec.height),
          fixedHeight: true,
          numbered: true,
        })
      : node.offsetHeight > THERMAL_PAGE_LIMIT
        ? paginate(node, host, {
            pageHeight: THERMAL_PAGE_LIMIT,
            fixedHeight: false,
            numbered: false,
          })
        : [node];

    let pdf: InstanceType<typeof jsPDF> | null = null;
    for (const page of pages) {
      await waitForAssets(page);
      const canvas = await toCanvas(page);
      const width = spec.width;
      const height = spec.height ?? (canvas.height / canvas.width) * width;
      const orientation = height >= width ? "portrait" : "landscape";
      if (!pdf) {
        pdf = new jsPDF({
          unit: "mm",
          format: [width, height],
          orientation,
          compress: true,
        });
      } else {
        pdf.addPage([width, height], orientation);
      }
      // A4 بالـ JPEG (أصغر حجماً)، والبكرة بالـ PNG (أبيض وأسود: أصغر وأحدّ)
      const image = spec.height
        ? canvas.toDataURL("image/jpeg", 0.92)
        : canvas.toDataURL("image/png");
      pdf.addImage(
        image,
        spec.height ? "JPEG" : "PNG",
        0,
        0,
        width,
        height,
        undefined,
        "FAST",
      );
    }
    if (!pdf) throw new Error("المستند فارغ");
    return pdf.output("blob");
  } finally {
    host.remove();
  }
};

// ─── المشاركة ────────────────────────────────────────────────────────────────

/** يدعم الجهاز مشاركة ملف (الجوال: واتساب وغيره) */
export const canShareFiles = (): boolean => {
  if (typeof navigator === "undefined" || !navigator.canShare) return false;
  try {
    return navigator.canShare({
      files: [new File([""], "x.png", { type: "image/png" })],
    });
  } catch {
    return false;
  }
};

/** يشارك الملف من الجوال؛ ألغاه المستخدم = لا خطأ */
export const shareFile = async (
  blob: Blob,
  fileName: string,
  title: string,
): Promise<void> => {
  const file = new File([blob], fileName, { type: blob.type });
  try {
    await navigator.share({ files: [file], title });
  } catch (error) {
    if ((error as DOMException)?.name !== "AbortError") throw error;
  }
};

/** اسم ملف آمن من عنوان المستند ورقمه */
export const docFileName = (...parts: (string | null | undefined)[]): string =>
  parts
    .filter(Boolean)
    .join(" ")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "_")
    .slice(0, 120) || "document";
