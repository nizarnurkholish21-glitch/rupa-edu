import { createHash } from 'node:crypto';
import JSZip from 'jszip';
import tokens from '../../../design/tokens.json';
import { canvaEmbed, KUNCI_LABEL, LETTER, type Doa, type Paket, type PertemuanPaket, type SoalNorm } from './paket';

/**
 * Berkas impor Canvas, mengikuti format ekspor Canvas sendiri (diperiksa terhadap kode importer
 * instructure/canvas-lms: lib/cc/importer/canvas, lib/cc/qti/qti_items.rb, dan berkas uji spec/fixtures/migration):
 *  - qtiZip: paket QTI 1.2 (Settings → Import Course Content → "QTI .zip file"), bisa dicentang "as New Quizzes".
 *  - courseExport: "Canvas Course Export Package" (.imscc) berisi satu modul, halaman per pertemuan, dan kuis.
 * Semua isi masuk dalam keadaan TIDAK DIPUBLIKASIKAN supaya guru memeriksa dulu di Canvas.
 */

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
// Halaman Canvas tidak memuat CSS RUPA, jadi warna tombol diambil langsung dari token desain (tema terang).
const tok = (name: string) => (tokens.color.tokens as { name: string; value: { light?: string } }[]).find((t) => t.name === name)?.value.light ?? '';
const id = (...parts: (string | number)[]) => 'g' + createHash('md5').update(parts.join('|')).digest('hex');
const field = (k: string, v: string | number) => `<qtimetadatafield><fieldlabel>${k}</fieldlabel><fieldentry>${esc(String(v))}</fieldentry></qtimetadatafield>`;
const mat = (html: string) => `<material><mattext texttype="text/html">${esc(html)}</mattext></material>`;
const p = (t: string) => `<p>${esc(t).replace(/\n/g, '<br/>')}</p>`;

export function itemXml(s: SoalNorm, ident: string, n: number, points = 1): string {
  const type = s.jenis === 'pilihan_ganda' ? 'multiple_choice_question' : s.jenis === 'benar_salah' ? 'true_false_question' : 'short_answer_question';
  const answers = s.jenis === 'pilihan_ganda' ? s.pilihan : s.jenis === 'benar_salah' ? ['Benar', 'Salah'] : [];
  const aid = (i: number) => String(1000 + i);
  const correct = s.jenis === 'pilihan_ganda' ? aid(s.kunci as number) : s.jenis === 'benar_salah' ? aid(s.kunci === 'benar' ? 0 : 1) : '';
  const presentation = s.jenis === 'isian'
    ? '<response_str ident="response1" rcardinality="Single"><render_fib><response_label ident="answer1" rshuffle="No"/></render_fib></response_str>'
    : `<response_lid ident="response1" rcardinality="Single"><render_choice>${answers.map((a, i) => `<response_label ident="${aid(i)}"><material><mattext texttype="text/plain">${esc(a)}</mattext></material></response_label>`).join('')}</render_choice></response_lid>`;
  const fb = s.pembahasan ? '<respcondition continue="Yes"><conditionvar><other/></conditionvar><displayfeedback feedbacktype="Response" linkrefid="general_fb"/></respcondition>' : '';
  const cond = s.jenis === 'isian' ? (s.kunci as string[]).map((k) => `<varequal respident="response1">${esc(k)}</varequal>`).join('') : `<varequal respident="response1">${correct}</varequal>`;
  return `<item ident="${ident}" title="Soal ${n}"><itemmetadata><qtimetadata>${field('question_type', type)}${field('points_possible', points)}${field('original_answer_ids', answers.map((_, i) => aid(i)).join(','))}</qtimetadata></itemmetadata>`
    + `<presentation>${mat(`<div>${p(s.soal)}</div>`)}${presentation}</presentation>`
    + `<resprocessing><outcomes><decvar maxvalue="100" minvalue="0" varname="SCORE" vartype="Decimal"/></outcomes>${fb}<respcondition continue="No"><conditionvar>${cond}</conditionvar><setvar action="Set" varname="SCORE">100</setvar></respcondition></resprocessing>`
    + (s.pembahasan ? `<itemfeedback ident="general_fb"><flow_mat>${mat(p(s.pembahasan))}</flow_mat></itemfeedback>` : '')
    + '</item>';
}

/** Soal uraian (essay_question): dinilai guru; pedoman penskoran tampil sebagai umpan balik setelah dinilai. */
export function essayItemXml(soal: string, pedoman: string, ident: string, n: number, points: number): string {
  return `<item ident="${ident}" title="Soal ${n}"><itemmetadata><qtimetadata>${field('question_type', 'essay_question')}${field('points_possible', points)}${field('original_answer_ids', '')}</qtimetadata></itemmetadata>`
    + `<presentation>${mat(`<div>${p(soal)}</div>`)}<response_str ident="response1" rcardinality="Single"><render_fib><response_label ident="answer1" rshuffle="No"/></render_fib></response_str></presentation>`
    + `<resprocessing><outcomes><decvar maxvalue="100" minvalue="0" varname="SCORE" vartype="Decimal"/></outcomes>${pedoman ? '<respcondition continue="No"><conditionvar><other/></conditionvar><displayfeedback feedbacktype="Response" linkrefid="general_fb"/></respcondition>' : ''}</resprocessing>`
    + (pedoman ? `<itemfeedback ident="general_fb"><flow_mat>${mat(p(pedoman))}</flow_mat></itemfeedback>` : '')
    + '</item>';
}

/** Dokumen QTI dari butir yang sudah jadi (dipakai bank soal Administrasi Guru). */
export function assessmentFromItems(ident: string, title: string, items: string[], maxAttempts: number): string {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<questestinterop xmlns="http://www.imsglobal.org/xsd/ims_qtiasiv1p2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/ims_qtiasiv1p2 http://www.imsglobal.org/xsd/ims_qtiasiv1p2p1.xsd">'
    + `<assessment ident="${ident}" title="${esc(title)}"><qtimetadata>${field('cc_maxattempts', maxAttempts)}</qtimetadata><section ident="root_section">`
    + items.join('') + '</section></assessment></questestinterop>\n';
}
export const qtiId = id;
export const qtiManifest = (ident: string, title: string, resources: string[]) => `${MANIFEST_OPEN(ident, title)}<organizations/><resources>${resources.join('')}</resources></manifest>\n`;

export function assessmentXml(ident: string, title: string, soal: SoalNorm[], maxAttempts: number): string {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<questestinterop xmlns="http://www.imsglobal.org/xsd/ims_qtiasiv1p2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/ims_qtiasiv1p2 http://www.imsglobal.org/xsd/ims_qtiasiv1p2p1.xsd">'
    + `<assessment ident="${ident}" title="${esc(title)}"><qtimetadata>${field('cc_maxattempts', maxAttempts)}</qtimetadata><section ident="root_section">`
    + soal.map((s, i) => itemXml(s, id(ident, 'q', i), i + 1)).join('') + '</section></assessment></questestinterop>\n';
}

export interface QuizEntry { ident: string; title: string; soal: SoalNorm[]; kind: 'pretest' | 'posttest'; ke: number }
export function quizEntries(planKey: string, paket: Paket, babTitle: string): QuizEntry[] {
  return paket.pertemuan.flatMap((m) => ([['pretest', m.pretest], ['posttest', m.posttest]] as const)
    .filter(([, s]) => s.length)
    .map(([kind, soal]) => ({ ident: id(planKey, m.ke, kind), title: `${kind === 'pretest' ? 'Pretest' : 'Posttest'} P${m.ke} · ${babTitle}`.slice(0, 120), soal, kind, ke: m.ke })));
}

const MANIFEST_OPEN = (ident: string, title: string) => '<?xml version="1.0" encoding="UTF-8"?>\n<manifest identifier="' + ident + '" xmlns="http://www.imsglobal.org/xsd/imsccv1p1/imscp_v1p1" xmlns:lom="http://ltsc.ieee.org/xsd/imsccv1p1/LOM/resource" xmlns:lomimscc="http://ltsc.ieee.org/xsd/imsccv1p1/LOM/manifest" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsccv1p1/imscp_v1p1 http://www.imsglobal.org/profile/cc/ccv1p1/ccv1p1_imscp_v1p2_v1p0.xsd">'
  + `<metadata><schema>IMS Common Cartridge</schema><schemaversion>1.1.0</schemaversion><lomimscc:lom><lomimscc:general><lomimscc:title><lomimscc:string>${esc(title)}</lomimscc:string></lomimscc:title></lomimscc:general></lomimscc:lom></metadata>`;

/** Paket QTI 1.2 berisi semua pretest/posttest. */
export async function qtiZip(planKey: string, paket: Paket, babTitle: string, only?: { ke: number; kind: 'pretest' | 'posttest' }): Promise<Uint8Array> {
  const zip = new JSZip();
  const qs = quizEntries(planKey, paket, babTitle).filter((q) => !only || (q.ke === only.ke && q.kind === only.kind));
  const res = qs.map((q) => { zip.file(`${q.ident}/${q.ident}.xml`, assessmentXml(q.ident, q.title, q.soal, q.kind === 'pretest' ? -1 : 1)); return `<resource identifier="${q.ident}" type="imsqti_xmlv1p2"><file href="${q.ident}/${q.ident}.xml"/></resource>`; });
  zip.file('imsmanifest.xml', `${MANIFEST_OPEN(id(planKey, 'qti'), `Kuis ${babTitle}`)}<organizations/><resources>${res.join('')}</resources></manifest>\n`);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

// ---------------------------------------------------------------- halaman Canvas
const list = (xs: string[], ordered = false) => (xs.length ? `<${ordered ? 'ol' : 'ul'}>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>` : '');
const h = (n: number, t: string) => `<h${n}>${esc(t)}</h${n}>`;
const link = (url: string, t: string) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(t)}</a>`;
function doaHtml(d: Doa, fallback: string) {
  if (!d.latin && !d.arab) return '';
  return h(3, d.judul || fallback) + (d.arab ? `<p dir="rtl" lang="ar" style="font-size: 1.6em;">${esc(d.arab)}</p>` : '') + (d.latin ? `<p><em>${esc(d.latin)}</em></p>` : '') + (d.arti ? p(`Artinya: ${d.arti}`) : '') + (d.sumber ? `<p><small>Sumber: ${esc(d.sumber)}</small></p>` : '');
}

/** Halaman untuk murid (dipublikasikan guru di Canvas setelah diperiksa). Tanpa skrip: Canvas membuang JavaScript di halaman. */
export function studentPageHtml(m: PertemuanPaket, rupaKuis: string | null): string {
  const embed = canvaEmbed(m.canva_url);
  return [
    m.tujuan.length ? h(2, 'Tujuan hari ini') + list(m.tujuan) : '',
    doaHtml(m.doa_pembuka, 'Doa sebelum belajar'),
    m.aktivitas.langkah.length ? h(2, 'Aktivitas hari ini') + list(m.aktivitas.langkah.map((l) => (l.menit ? `${l.nama} (${l.menit} menit)` : l.nama)), true) + (m.aktivitas.alat.length ? p(`Siapkan: ${m.aktivitas.alat.join(', ')}`) : '') : '',
    m.video.length ? h(2, 'Video pemantik') + `<ul>${m.video.map((v) => `<li>${v.url ? link(v.url, v.judul) : esc(v.judul)}${v.kanal ? ` · ${esc(v.kanal)}` : ''}${v.durasi ? ` (${esc(v.durasi)})` : ''}</li>`).join('')}</ul>` : '',
    m.canva_url ? h(2, 'Slide materi') + (embed ? `<p><iframe src="${esc(embed)}" width="100%" height="480" style="border: 0;" allowfullscreen="allowfullscreen" loading="lazy" title="Slide ${esc(m.judul)}"></iframe></p>` : '') + `<p>${link(m.canva_url, 'Buka slide di Canva')}</p>`
      : m.slide_materi.length ? h(2, 'Ringkasan materi') + m.slide_materi.map((s) => h(3, s.judul) + list(s.poin) + (s.pertanyaan ? `<p><strong>Coba pikirkan:</strong> ${esc(s.pertanyaan)}</p>` : '')).join('') : '',
    m.referensi_karya.length ? h(2, 'Contoh dan referensi karya') + `<ul>${m.referensi_karya.map((r) => `<li><strong>${esc(r.judul)}</strong>, ${esc(r.pembuat)}${r.tahun ? ` (${esc(r.tahun)})` : ''}. Sumber: ${r.url ? link(r.url, r.sumber) : esc(r.sumber)}</li>`).join('')}</ul>` : '',
    m.permainan.nama ? h(2, `Permainan: ${m.permainan.nama}`) + list(m.permainan.cara, true) : '',
    m.instruksi.length ? h(2, 'Instruksi') + list(m.instruksi, true) : '',
    rupaKuis ? `<p>Ingin berlatih lagi? ${link(rupaKuis, 'Kerjakan kuis latihan di RUPA EDU')}</p>` : '',
    doaHtml(m.doa_penutup, 'Doa penutup'),
  ].filter(Boolean).join('\n');
}

/** Halaman khusus guru (selalu tidak dipublikasikan): tombol ke slide interaktif RUPA, catatan, dan kunci. */
export function teacherPageHtml(m: PertemuanPaket, slideUrl: string): string {
  const kunci = (title: string, ss: SoalNorm[]) => (ss.length ? h(3, title) + `<ol>${ss.map((s) => `<li>${esc(s.soal)}<br/><strong>Kunci:</strong> ${esc(KUNCI_LABEL(s))}${s.pembahasan ? `<br/><small>${esc(s.pembahasan)}</small>` : ''}</li>`).join('')}</ol>` : '');
  return [
    p('Halaman ini khusus guru. Biarkan tidak dipublikasikan.'),
    `<p><a href="${esc(slideUrl)}" target="_blank" rel="noopener" style="display: inline-block; padding: 12px 20px; border-radius: 8px; background: ${tok('indigo')}; color: ${tok('on-indigo')}; font-weight: bold;">Buka slide interaktif di RUPA EDU</a></p>`,
    p('Masuk RUPA EDU dengan akun guru Anda. Slide interaktif berisi doa, pretest, aktivitas, video, materi, referensi, permainan, instruksi, posttest, dan doa penutup.'),
    m.slide_materi.some((s) => s.catatan_guru) ? h(2, 'Catatan penjelasan') + `<ol>${m.slide_materi.filter((s) => s.catatan_guru).map((s) => `<li><strong>${esc(s.judul)}</strong>: ${esc(s.catatan_guru)}</li>`).join('')}</ol>` : '',
    h(2, 'Kunci jawaban'), kunci('Pretest', m.pretest), kunci('Posttest', m.posttest),
  ].filter(Boolean).join('\n');
}

const wikiFile = (ident: string, title: string, body: string) => `<html>\n<head>\n<meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>\n<title>${esc(title)}</title>\n<meta name="identifier" content="${ident}"/>\n<meta name="editing_roles" content="teachers"/>\n<meta name="workflow_state" content="unpublished"/>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'halaman';

export interface ExportOpts { planKey: string; babTitle: string; slideUrl: (ke: number) => string; rupaKuisUrl?: (ke: number) => string | null }

/** "Canvas Course Export Package": satu modul berisi, per pertemuan, halaman murid, pretest, posttest, dan halaman guru. */
export async function courseExport(paket: Paket, o: ExportOpts): Promise<Uint8Array> {
  const zip = new JSZip();
  const quizzes = quizEntries(o.planKey, paket, o.babTitle);
  const modId = id(o.planKey, 'module');
  const items: { ident: string; type: 'WikiPage' | 'Quizzes::Quiz' | 'ContextModuleSubHeader'; title: string; ref?: string; indent: number }[] = [];
  const resources: string[] = [];
  const used = new Set<string>();
  const addPage = (key: string, title: string, body: string) => {
    const ident = id(o.planKey, 'page', key);
    let name = slug(title); while (used.has(name)) name += '-2'; used.add(name);
    zip.file(`wiki_content/${name}.html`, wikiFile(ident, title, body));
    resources.push(`<resource identifier="${ident}" type="webcontent" href="wiki_content/${name}.html"><file href="wiki_content/${name}.html"/></resource>`);
    return ident;
  };
  for (const m of paket.pertemuan) {
    items.push({ ident: id(o.planKey, 'head', m.ke), type: 'ContextModuleSubHeader', title: `Pertemuan ${m.ke}: ${m.judul}`.slice(0, 250), indent: 0 });
    const sTitle = `P${m.ke} · ${m.judul}`.slice(0, 250);
    items.push({ ident: id(o.planKey, 'item-s', m.ke), type: 'WikiPage', title: sTitle, ref: addPage(`s${m.ke}`, sTitle, studentPageHtml(m, o.rupaKuisUrl?.(m.ke) ?? null)), indent: 1 });
    for (const q of quizzes.filter((x) => x.ke === m.ke)) items.push({ ident: id(o.planKey, 'item', q.ident), type: 'Quizzes::Quiz', title: q.title, ref: q.ident, indent: 1 });
    const gTitle = `P${m.ke} · Panduan guru (jangan dipublikasikan)`;
    items.push({ ident: id(o.planKey, 'item-g', m.ke), type: 'WikiPage', title: gTitle, ref: addPage(`g${m.ke}`, gTitle, teacherPageHtml(m, o.slideUrl(m.ke))), indent: 1 });
  }
  for (const q of quizzes) {
    zip.file(`non_cc_assessments/${q.ident}.xml.qti`, assessmentXml(q.ident, q.title, q.soal, q.kind === 'pretest' ? -1 : 1));
    const graded = q.kind === 'posttest';
    zip.file(`${q.ident}/assessment_meta.xml`, '<?xml version="1.0" encoding="UTF-8"?>\n<quiz xmlns="http://canvas.instructure.com/xsd/cccv1p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="' + q.ident + '" xsi:schemaLocation="http://canvas.instructure.com/xsd/cccv1p0 http://canvas.instructure.com/xsd/cccv1p0.xsd">'
      + `<title>${esc(q.title)}</title><description>${esc(graded ? '<p>Posttest: kerjakan sendiri setelah pembelajaran.</p>' : '<p>Pretest: untuk mengetahui pengetahuan awal, tidak memengaruhi nilai.</p>')}</description>`
      + `<shuffle_answers>true</shuffle_answers><scoring_policy>keep_highest</scoring_policy><quiz_type>${graded ? 'assignment' : 'practice_quiz'}</quiz_type>`
      + `<points_possible>${graded ? q.soal.length : 0}</points_possible><allowed_attempts>${graded ? 1 : -1}</allowed_attempts><show_correct_answers>true</show_correct_answers><available>false</available></quiz>\n`);
    resources.push(`<resource identifier="${q.ident}" type="imsqti_xmlv1p2/imscc_xmlv1p1/assessment"><dependency identifierref="${q.ident}_meta"/></resource>`);
    resources.push(`<resource identifier="${q.ident}_meta" type="associatedcontent/imscc_xmlv1p1/learning-application-resource" href="${q.ident}/assessment_meta.xml"><file href="${q.ident}/assessment_meta.xml"/><file href="non_cc_assessments/${q.ident}.xml.qti"/></resource>`);
  }
  const modTitle = o.babTitle.slice(0, 250);
  zip.file('course_settings/canvas_export.txt', 'Paket ini dibuat oleh RUPA EDU dalam format ekspor Canvas.\n');
  zip.file('course_settings/module_meta.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<modules xmlns="http://canvas.instructure.com/xsd/cccv1p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://canvas.instructure.com/xsd/cccv1p0 http://canvas.instructure.com/xsd/cccv1p0.xsd">'
    + `<module identifier="${modId}"><title>${esc(modTitle)}</title><workflow_state>unpublished</workflow_state><position>1</position><require_sequential_progress>false</require_sequential_progress><items>`
    + items.map((it, i) => `<item identifier="${it.ident}"><content_type>${it.type}</content_type><workflow_state>unpublished</workflow_state><title>${esc(it.title)}</title>${it.ref ? `<identifierref>${it.ref}</identifierref>` : ''}<position>${i + 1}</position><new_tab/><indent>${it.indent}</indent></item>`).join('')
    + '</items></module></modules>\n');
  const settingsId = id(o.planKey, 'settings');
  resources.unshift(`<resource identifier="${settingsId}" type="associatedcontent/imscc_xmlv1p1/learning-application-resource" href="course_settings/canvas_export.txt"><file href="course_settings/module_meta.xml"/><file href="course_settings/canvas_export.txt"/></resource>`);
  const org = `<organizations><organization identifier="org_1" structure="rooted-hierarchy"><item identifier="LearningModules"><item identifier="${modId}"><title>${esc(modTitle)}</title>`
    + items.filter((it) => it.ref).map((it) => `<item identifier="${it.ident}" identifierref="${it.ref}"><title>${esc(it.title)}</title></item>`).join('')
    + '</item></item></organization></organizations>';
  zip.file('imsmanifest.xml', `${MANIFEST_OPEN(id(o.planKey, 'cc'), modTitle)}${org}<resources>${resources.join('')}</resources></manifest>\n`);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export { LETTER };
