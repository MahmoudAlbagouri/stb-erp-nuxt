// utils/labels.ts — ملصقات الباركود: القوالب (رول حراري وأوراق A4 لاصقة)،
// وبناء صفحة الطباعة بمقاساتها بالملّي، والطباعة من إطار مخفي حتى لا تمسّ
// تنسيق طباعة باقي النظام (@page يختلف لكل قالب).
import { barcodeSvg, encodeBarcode } from "./barcode";

export interface LabelTemplate {
  key: string;
  label: string;
  kind: "roll" | "sheet";
  /** مقاس الملصق بالملّي */
  width: number;
  height: number;
  /** أوراق A4: الأعمدة والصفوف والهوامش والفواصل بالملّي */
  columns?: number;
  rows?: number;
  marginTop?: number;
  marginSide?: number;
  gapX?: number;
  gapY?: number;
}

export const LABEL_TEMPLATES: LabelTemplate[] = [
  { key: "roll-38x25", label: "رول 38×25 ملم", kind: "roll", width: 38, height: 25 },
  { key: "roll-50x25", label: "رول 50×25 ملم", kind: "roll", width: 50, height: 25 },
  { key: "roll-50x30", label: "رول 50×30 ملم", kind: "roll", width: 50, height: 30 },
  { key: "roll-58x40", label: "رول 58×40 ملم", kind: "roll", width: 58, height: 40 },
  {
    key: "a4-3x8",
    label: "A4 — 24 ملصقاً (70×37 ملم)",
    kind: "sheet",
    width: 70,
    height: 37,
    columns: 3,
    rows: 8,
    marginTop: 0.5,
    marginSide: 0,
  },
  {
    key: "a4-4x10",
    label: "A4 — 40 ملصقاً (52.5×29.7 ملم)",
    kind: "sheet",
    width: 52.5,
    height: 29.7,
    columns: 4,
    rows: 10,
    marginTop: 0,
    marginSide: 0,
  },
  {
    key: "a4-5x13",
    label: "A4 — 65 ملصقاً (38.1×21.2 ملم)",
    kind: "sheet",
    width: 38.1,
    height: 21.2,
    columns: 5,
    rows: 13,
    marginTop: 10.7,
    marginSide: 4.7,
    gapX: 2.5,
  },
];

export interface LabelData {
  name: string;
  /** السعر منسّقاً بعملته */
  price?: string;
  sku?: string;
  barcode?: string | null;
}

export interface LabelOptions {
  showName: boolean;
  showPrice: boolean;
  showSku: boolean;
  showBarcodeText: boolean;
  companyName?: string;
}

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const labelHtml = (label: LabelData, options: LabelOptions): string => {
  const encoded = label.barcode ? encodeBarcode(label.barcode) : null;
  const parts: string[] = [];
  if (options.companyName) {
    parts.push(`<div class="l-company">${escapeHtml(options.companyName)}</div>`);
  }
  if (options.showName) {
    parts.push(`<div class="l-name">${escapeHtml(label.name)}</div>`);
  }
  if (encoded) {
    parts.push(`<div class="l-bars">${barcodeSvg(encoded)}</div>`);
    if (options.showBarcodeText) {
      parts.push(`<div class="l-code">${escapeHtml(encoded.text)}</div>`);
    }
  }
  const footer: string[] = [];
  if (options.showPrice && label.price) {
    footer.push(`<span class="l-price">${escapeHtml(label.price)}</span>`);
  }
  if (options.showSku && label.sku) {
    footer.push(`<span class="l-sku">${escapeHtml(label.sku)}</span>`);
  }
  if (footer.length) parts.push(`<div class="l-foot">${footer.join("")}</div>`);
  return `<div class="label">${parts.join("")}</div>`;
};

/** أحجام الخط تتبع ارتفاع الملصق (المرجع 25 ملم) */
const stylesFor = (template: LabelTemplate): string => {
  const scale = Math.min(Math.max(template.height / 25, 0.8), 1.5);
  const pt = (size: number) => `${(size * scale).toFixed(1)}pt`;
  const page =
    template.kind === "roll"
      ? `@page { size: ${template.width}mm ${template.height}mm; margin: 0; }`
      : "@page { size: A4; margin: 0; }";
  const sheet =
    template.kind === "sheet"
      ? `.sheet { display: grid; grid-template-columns: repeat(${template.columns}, ${template.width}mm);
           grid-auto-rows: ${template.height}mm; column-gap: ${template.gapX ?? 0}mm;
           row-gap: ${template.gapY ?? 0}mm; padding: ${template.marginTop ?? 0}mm ${template.marginSide ?? 0}mm 0;
           width: 210mm; height: 297mm; box-sizing: border-box; page-break-after: always; break-after: page; }
         .sheet:last-child { page-break-after: auto; break-after: auto; }`
      : `.label { page-break-after: always; break-after: page; }
         .label:last-child { page-break-after: auto; break-after: auto; }`;
  return `
    ${page}
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; color: #000; }
    body { font-family: Tahoma, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .label { width: ${template.width}mm; height: ${template.height}mm; padding: 1.2mm 1.8mm;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 0.4mm; overflow: hidden; text-align: center; direction: rtl; }
    .l-company { font-size: ${pt(5.5)}; line-height: 1.1; }
    .l-name { font-size: ${pt(7)}; font-weight: 700; line-height: 1.15; max-height: 2.3em;
      overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    .l-bars { width: 100%; flex: 1 1 auto; min-height: 6mm; max-height: ${(template.height * 0.45).toFixed(1)}mm; }
    .l-bars svg { display: block; }
    .l-code { font-family: "Courier New", monospace; font-size: ${pt(6)}; letter-spacing: 0.5px; direction: ltr; line-height: 1; }
    .l-foot { display: flex; align-items: baseline; justify-content: center; gap: 2mm; }
    .l-price { font-size: ${pt(9)}; font-weight: 700; }
    .l-sku { font-size: ${pt(5.5)}; direction: ltr; }
    ${sheet}
  `;
};

/** صفحة الطباعة كاملة: ملصق لكل صفحة (رول) أو شبكة لكل ورقة (A4) */
export const buildLabelsHtml = (
  template: LabelTemplate,
  labels: LabelData[],
  options: LabelOptions,
): string => {
  const items = labels.map((label) => labelHtml(label, options));
  let body: string;
  if (template.kind === "sheet") {
    const perSheet = (template.columns ?? 1) * (template.rows ?? 1);
    const sheets: string[] = [];
    for (let i = 0; i < items.length; i += perSheet) {
      sheets.push(`<div class="sheet">${items.slice(i, i + perSheet).join("")}</div>`);
    }
    body = sheets.join("");
  } else {
    body = items.join("");
  }
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>ملصقات</title><style>${stylesFor(template)}</style></head><body>${body}</body></html>`;
};

/** يطبع الصفحة من إطار مخفي ثم يزيله */
export const printLabelsHtml = (html: string): void => {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText =
    "position:fixed;inset-inline-end:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  const cleanup = () => setTimeout(() => frame.remove(), 500);
  win.addEventListener("afterprint", cleanup, { once: true });
  // انتظار رسم الخطوط قبل الطباعة
  setTimeout(() => {
    win.focus();
    win.print();
  }, 150);
};
