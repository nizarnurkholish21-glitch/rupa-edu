// Isian data pameran & pengaju, dipakai saat membuat dan menyunting pengajuan.
export interface AwalPengaju {
  judul?: string; tema?: string; pengaju_nama?: string; pengaju_kategori?: 'guru' | 'umum';
  pengaju_instansi?: string; pengaju_hp?: string;
}

export function DataPengaju({ awal, kunci = false }: { awal: AwalPengaju; kunci?: boolean }) {
  return (
    <>
      <div className="field"><label htmlFor="judul">Judul pameran</label>
        <input id="judul" name="judul" required minLength={3} maxLength={120} defaultValue={awal.judul} disabled={kunci} /></div>
      <div className="field"><label htmlFor="tema">Gagasan / tema pameran</label>
        <textarea id="tema" name="tema" maxLength={1500} defaultValue={awal.tema} disabled={kunci} />
        <span className="hint">Ceritakan singkat apa yang ingin disampaikan. Teks kuratorial akhir ditulis kurator.</span></div>
      <div className="grid-3" style={{ gap: 12 }}>
        <div className="field"><label htmlFor="pengaju_nama">Nama pengaju</label>
          <input id="pengaju_nama" name="pengaju_nama" required minLength={3} maxLength={100} defaultValue={awal.pengaju_nama} disabled={kunci} /></div>
        <div className="field"><label htmlFor="pengaju_kategori">Kategori</label>
          <select id="pengaju_kategori" name="pengaju_kategori" defaultValue={awal.pengaju_kategori ?? 'umum'} disabled={kunci}>
            <option value="guru">Guru</option><option value="umum">Umum</option>
          </select></div>
        <div className="field"><label htmlFor="pengaju_instansi">Sekolah / komunitas / instansi</label>
          <input id="pengaju_instansi" name="pengaju_instansi" maxLength={160} defaultValue={awal.pengaju_instansi} disabled={kunci} /></div>
      </div>
      <div className="field"><label htmlFor="pengaju_hp">Nomor HP (WhatsApp)</label>
        <input id="pengaju_hp" name="pengaju_hp" required inputMode="tel" maxLength={20} defaultValue={awal.pengaju_hp} disabled={kunci} />
        <span className="hint">Hanya terlihat oleh kurator, untuk menghubungi Anda tentang pengajuan ini.</span></div>
    </>
  );
}
