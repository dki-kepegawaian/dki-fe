import type { Arsip, ArsipAksi, ArsipKategori } from '../api/types';

export const KATEGORI_LABEL: Record<ArsipKategori, string> = {
  sk: 'SK',
  tunjangan: 'Tunjangan',
  ijazah: 'Ijazah',
  kinerja: 'Kinerja',
  surat: 'Surat',
  lainnya: 'Lainnya'
};

export const KATEGORI = Object.keys(KATEGORI_LABEL) as ArsipKategori[];

export const kategoriLabel = (k: string) => KATEGORI_LABEL[k as ArsipKategori] ?? k;

export const AKSI_LABEL: Record<ArsipAksi, string> = {
  melihat: 'Melihat',
  mengunduh: 'Mengunduh',
  mengunggah: 'Mengunggah',
  mengganti_versi: 'Mengganti versi'
};

export const PERAN_LABEL: Record<string, string> = {
  staf_sudin: 'Staf Sudin',
  operator_sekolah: 'Operator Sekolah',
  pimpinan: 'Pimpinan Sudin',
  admin: 'Admin'
};

/** "v2 · No. 800/1234/SK/2022" / "v1 · Legalisir 2009" */
export const versiNomor = (a: Pick<Arsip, 'versi_terkini' | 'nomor' | 'keterangan'>) =>
  [`v${a.versi_terkini}`, a.nomor ? `No. ${a.nomor}` : a.keterangan].filter(Boolean).join(' · ');

export const inisial = (nama: string) =>
  nama
    .split(',')[0]
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !w.endsWith('.'))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

export const bisaUnggah = (role?: string) =>
  role === 'staf_sudin' || role === 'admin' || role === 'operator_sekolah';

export const MAKS_ARSIP = 5 * 1024 * 1024;

/** Validasi berkas arsip di klien (backend tetap memvalidasi): PDF/JPG, maks 5 MB. */
export function cekBerkas(f: File): string {
  const n = f.name.toLowerCase();
  const ok = /\.(pdf|jpe?g)$/.test(n) || ['application/pdf', 'image/jpeg'].includes(f.type);
  if (!ok) return 'Format harus PDF atau JPG.';
  if (f.size > MAKS_ARSIP) return 'melebihi';
  return '';
}
