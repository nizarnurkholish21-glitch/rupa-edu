// Meniru pembacaan PDF di halaman unggah (pdf.js + itemsToText yang sama persis), untuk menguji
// hasil yang akan dilihat admin. Pakai: npx tsx scripts/pdf-browser-sim.ts <folder-keluaran> <berkas.pdf> [...]
// Keluaran berisi teks buku berhak cipta: JANGAN di-commit.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { itemsToText, type PdfTextItem } from '../src/lib/library/pdf-lines';

async function main() {
  const [outDir, ...files] = process.argv.slice(2);
  if (!outDir || !files.length) { console.error('Pakai: npx tsx scripts/pdf-browser-sim.ts <keluaran> <berkas.pdf>…'); process.exit(1); }
  mkdirSync(outDir, { recursive: true });
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  for (const path of files) {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(path)), verbosity: 0 }).promise;
    const pages: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      pages.push(itemsToText((await page.getTextContent()).items as PdfTextItem[]));
      page.cleanup();
    }
    await doc.destroy();
    writeFileSync(join(outDir, `${basename(path)}.browser.txt`), pages.join('\f'));
    console.log(`${basename(path)}: ${pages.length} halaman`);
  }
}
main();
