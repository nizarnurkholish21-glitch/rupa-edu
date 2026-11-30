import { ActionForm } from '@/components/lms/ActionForm';
import { reportArtwork } from '@/app/karya/actions';

export function ReportForm({ id }: { id: string }) {
  return (
    <details className="panel" style={{ marginTop: 32 }}>
      <summary>Laporkan karya ini</summary>
      <p className="t-body-sm muted" style={{ marginTop: 8 }}>Laporan dibaca guru/moderator. Laporan tentang data pribadi anak langsung menyembunyikan karya sampai ditinjau.</p>
      <ActionForm action={reportArtwork} submit="Kirim laporan" resetOnOk={false}>
        <input type="hidden" name="id" value={id} />
        <fieldset className="stack" style={{ gap: 4, border: 0, padding: 0 }}><legend className="t-body-sm">Alasan</legend>
          <label><input type="radio" name="alasan" value="data_pribadi" required /> Menampilkan data pribadi anak (wajah, nama lengkap, sekolah, alamat, kontak)</label>
          <label><input type="radio" name="alasan" value="hak_cipta" /> Melanggar hak cipta / bukan karya pembuatnya</label>
          <label><input type="radio" name="alasan" value="tidak_pantas" /> Isi tidak pantas</label>
          <label><input type="radio" name="alasan" value="lainnya" /> Lainnya</label>
        </fieldset>
        <div className="field"><label htmlFor="catatan-lapor">Keterangan (opsional)</label><textarea id="catatan-lapor" name="catatan" maxLength={1000} /></div>
      </ActionForm>
    </details>
  );
}
