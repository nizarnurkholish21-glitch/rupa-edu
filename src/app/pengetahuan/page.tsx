import { redirect } from 'next/navigation';

/** /pengetahuan tidak punya daftar sendiri; topik ditemukan lewat pencarian. */
export default function PengetahuanIndex() {
  redirect('/cari');
}
