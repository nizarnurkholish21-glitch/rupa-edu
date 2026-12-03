import { ActionForm } from '@/components/lms/ActionForm';
import { saveItem } from '@/app/admin/pengetahuan/actions';
import { CULTURE_LABEL } from '@/lib/nusantara';

export interface ItemFormValue { slug: string; title: string; summary: string; body: string; kind: string; topics: string[]; min_grade: number | null; source_name: string; source_url: string | null; license: string; region: string | null; culture_category: string | null; extra_sources: { name: string; url: string }[]; image_credit: string | null; published: boolean; image_url?: string | null; image_page?: string | null; image_author?: string | null; image_license?: string | null; image_alt?: string | null }
const KINDS = { konsep: 'Konsep', sejarah: 'Sejarah', tokoh: 'Tokoh', karya: 'Karya', teknik: 'Teknik', panduan: 'Panduan' };

export function ItemForm({ v }: { v?: ItemFormValue }) {
  return (
    <ActionForm action={saveItem} submit={v ? 'Simpan perubahan' : 'Simpan entri'}>
      <input type="hidden" name="original_slug" value={v?.slug ?? ''} />
      <div className="row"><div className="field"><label htmlFor="title">Judul</label><input id="title" name="title" required defaultValue={v?.title} maxLength={200} /></div>
        <div className="field"><label htmlFor="slug">Slug (alamat)</label><input id="slug" name="slug" required defaultValue={v?.slug} pattern="[a-z0-9-]{2,120}" placeholder="tenun-ikat-sumba" /></div></div>
      <div className="field"><label htmlFor="summary">Ringkasan (10–600 karakter)</label><textarea id="summary" name="summary" required defaultValue={v?.summary} maxLength={600} /></div>
      <div className="field"><label htmlFor="body">Isi: asal, konteks, teknik, makna (tulis dengan kata-kata sendiri; pisahkan paragraf dengan baris kosong)</label><textarea id="body" name="body" defaultValue={v?.body} rows={10} maxLength={20000} /></div>
      <div className="row">
        <div className="field"><label htmlFor="kind">Jenis</label><select id="kind" name="kind" defaultValue={v?.kind ?? 'karya'}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="field"><label htmlFor="culture_category">Kategori Warna Nusantara</label><select id="culture_category" name="culture_category" defaultValue={v?.culture_category ?? ''}><option value="">(bukan entri budaya)</option>{Object.entries(CULTURE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="field"><label htmlFor="region">Asal daerah</label><input id="region" name="region" defaultValue={v?.region ?? ''} maxLength={120} placeholder="Sumba, Nusa Tenggara Timur" /></div>
        <div className="field" style={{ flex: '0 0 140px' }}><label htmlFor="min_grade">Mulai kelas</label><input id="min_grade" name="min_grade" inputMode="numeric" defaultValue={v?.min_grade ?? ''} /></div>
      </div>
      <div className="field"><label htmlFor="topics">Topik (pisahkan dengan koma)</label><input id="topics" name="topics" defaultValue={v?.topics.join(', ')} /></div>
      <div className="row"><div className="field"><label htmlFor="source_name">Sumber utama</label><input id="source_name" name="source_name" required defaultValue={v?.source_name} maxLength={300} /></div>
        <div className="field"><label htmlFor="source_url">Tautan sumber (https)</label><input id="source_url" name="source_url" type="url" defaultValue={v?.source_url ?? ''} /></div></div>
      <div className="field"><label htmlFor="extra_sources">Sumber lain (satu per baris: nama lalu spasi lalu tautan https)</label><textarea id="extra_sources" name="extra_sources" defaultValue={v?.extra_sources.map((x) => `${x.name} ${x.url}`).join('\n')} rows={3} /></div>
      <div className="row"><div className="field"><label htmlFor="license">Lisensi / keterangan hak</label><input id="license" name="license" required defaultValue={v?.license ?? 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.'} maxLength={300} /></div>
        <div className="field"><label htmlFor="image_credit">Kredit gambar (bila ada)</label><input id="image_credit" name="image_credit" defaultValue={v?.image_credit ?? ''} maxLength={300} /></div></div>
      <fieldset className="stack" style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12 }}>
        <legend className="t-body-sm"><strong>Foto berlisensi terbuka (Wikimedia Commons, opsional)</strong></legend>
        <p className="hint">Buka halaman berkas di Commons, salin alamat halaman dan alamat gambarnya, lalu catat pembuat dan lisensi persis seperti tertulis. Hanya lisensi CC0, domain publik, CC BY, atau CC BY-SA.</p>
        <div className="row"><div className="field"><label htmlFor="image_page">Halaman berkas (commons.wikimedia.org/wiki/File:…)</label><input id="image_page" name="image_page" type="url" defaultValue={v?.image_page ?? ''} maxLength={500} /></div>
          <div className="field"><label htmlFor="image_url">Alamat gambar (upload.wikimedia.org/…)</label><input id="image_url" name="image_url" type="url" defaultValue={v?.image_url ?? ''} maxLength={500} /></div></div>
        <div className="row"><div className="field"><label htmlFor="image_author">Pembuat</label><input id="image_author" name="image_author" defaultValue={v?.image_author ?? ''} maxLength={200} /></div>
          <div className="field"><label htmlFor="image_license">Lisensi</label><select id="image_license" name="image_license" defaultValue={v?.image_license ?? ''}><option value="">–</option>{['CC0', 'Public domain', 'CC BY 2.0', 'CC BY 3.0', 'CC BY 4.0', 'CC BY-SA 2.0', 'CC BY-SA 3.0', 'CC BY-SA 4.0'].map((l) => <option key={l}>{l}</option>)}</select></div></div>
        <div className="field"><label htmlFor="image_alt">Teks alternatif (apa yang tampak di foto)</label><input id="image_alt" name="image_alt" defaultValue={v?.image_alt ?? ''} maxLength={300} /></div>
      </fieldset>
      <label><input type="checkbox" name="published" value="1" defaultChecked={v?.published ?? false} /> Terbitkan (wajib punya tautan sumber yang bisa diperiksa)</label>
      <p className="hint">Jangan mengklaim asal-usul motif tanpa sumber, jangan menggeneralisasi budaya, dan jangan memakai gambar tanpa izin. Konsultasikan dengan pemangku budaya bila ragu.</p>
    </ActionForm>
  );
}
