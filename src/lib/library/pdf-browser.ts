'use client';
// Ekstraksi teks PDF di browser dengan pdf.js. Hasil per halaman dipisah form feed (\f), sama seperti pdftotext.
// PDF hasil pindai (tanpa lapisan teks) menghasilkan halaman kosong; OCR belum tersedia (direncanakan).

import { itemsToText, type PdfTextItem } from './pdf-lines';

export async function pdfToText(file: File, onProgress?: (done: number, total: number) => void): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    pages.push(itemsToText(content.items as PdfTextItem[]));
    page.cleanup();
    onProgress?.(n, doc.numPages);
  }
  await doc.destroy();
  return pages.join('\f');
}

export async function sha256Hex(file: File): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
