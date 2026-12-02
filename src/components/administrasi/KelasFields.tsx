// Isian Data Kelas Saya (dipakai di formulir baru dan ubah). Fase ditentukan otomatis dari kelas (X = E, XI/XII = F).
export interface KelasNilai { school_id?: string; tahun_ajaran: string; tingkat?: string; rombel: string; jp_per_minggu: number; menit_per_jp: number; guru_nama: string; guru_nip: string }

export function KelasFields({ v, sekolah, baru }: { v: KelasNilai; sekolah: { id: string; name: string }[]; baru: boolean }) {
  return (
    <>
      {baru ? (
        sekolah.length > 1 ? (
          <div className="field"><label htmlFor="school_id">Satuan pendidikan</label>
            <select id="school_id" name="school_id" defaultValue={v.school_id ?? sekolah[0]?.id} required>{sekolah.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        ) : <input type="hidden" name="school_id" value={sekolah[0]?.id ?? ''} />
      ) : null}
      <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="tahun_ajaran">Tahun ajaran</label>
          <input id="tahun_ajaran" name="tahun_ajaran" defaultValue={v.tahun_ajaran} required pattern="20[0-9]{2}/20[0-9]{2}" disabled={!baru} placeholder="2026/2027" /></div>
        <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="tingkat">Kelas</label>
          <select id="tingkat" name="tingkat" defaultValue={v.tingkat ?? 'X'} required>
            <option value="X">X (Fase E)</option><option value="XI">XI (Fase F)</option><option value="XII">XII (Fase F)</option>
          </select></div>
      </div>
      <div className="field"><label htmlFor="rombel">Rombel yang Anda ajar</label>
        <input id="rombel" name="rombel" defaultValue={v.rombel} required placeholder="X-1, X-2, X-3" />
        <span className="hint">Pisahkan dengan koma. Cara cepat rombel paralel: tulis <strong>X-1..6</strong> untuk X-1 sampai X-6.</span></div>
      <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: '1 1 140px' }}><label htmlFor="jp_per_minggu">JP per minggu</label>
          <input id="jp_per_minggu" name="jp_per_minggu" type="number" min={1} max={10} defaultValue={v.jp_per_minggu} required /></div>
        <div className="field" style={{ flex: '1 1 140px' }}><label htmlFor="menit_per_jp">Menit per JP</label>
          <input id="menit_per_jp" name="menit_per_jp" type="number" min={30} max={60} defaultValue={v.menit_per_jp} required /></div>
      </div>
      <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
        <div className="field" style={{ flex: '2 1 220px' }}><label htmlFor="guru_nama">Nama guru (untuk tanda tangan)</label>
          <input id="guru_nama" name="guru_nama" defaultValue={v.guru_nama} required maxLength={120} /></div>
        <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="guru_nip">NIP/NIY (boleh kosong)</label>
          <input id="guru_nip" name="guru_nip" defaultValue={v.guru_nip} maxLength={40} /></div>
      </div>
    </>
  );
}

export function tahunAjaranSekarang(now = new Date()): string {
  const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1;
  return m >= 6 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}
