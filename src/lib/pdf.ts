// src/lib/pdf.ts
import * as pdfjs from "pdfjs-dist";

// Wire the worker via URL (works in Vite)
(pdfjs as any).GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

/**
 * Extracts text from a PDF using pdf.js.
 * NOTE: Scanned/image-only PDFs won't yield text (add OCR separately if needed).
 */
export async function extractPdfText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const doc = await (pdfjs as any).getDocument({ data: buf }).promise;

  let text = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = (content.items as any[])
      .map((item: any) => item.str)
      .join(" ");
    text += pageText + "\n";
  }
  return text.trim();
}
