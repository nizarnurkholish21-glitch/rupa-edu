import { kontakData } from '@/lib/config';

export function KontakData() {
  const k = kontakData();
  return k ? <><strong>{k.nama}</strong> (pemilik RUPA EDU), surel <a href={`mailto:${k.email}`}>{k.email}</a></>
    : <span className="badge badge-off">Kontak penanggung jawab data belum dikonfigurasi</span>;
}
