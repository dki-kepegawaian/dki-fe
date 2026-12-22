interface PeriodeWaktu {
  tahun_ajaran: string;
  tanggal_tutup: string;
  dibuka_at: string | null;
}

/** Hari tersisa sampai tanggal (YYYY-MM-DD) termasuk hari itu; negatif bila lewat. */
export function sisaHari(tanggal: string): number {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = tanggal.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - today) / 86_400_000);
}

export type TahapPeriode = 'persiapan' | 'berjalan' | 'ditutup';

export const tahapPeriode = (p: PeriodeWaktu): TahapPeriode =>
  !p.dibuka_at ? 'persiapan' : sisaHari(p.tanggal_tutup) >= 0 ? 'berjalan' : 'ditutup';

/**
 * Periode yang dibuka lebih dulu di layar. `items` urut tahun ajaran terbaru dulu.
 * Yang masih diisi sekolah menang atas yang baru disiapkan, supaya periode berjalan tidak
 * tersembunyi begitu Sudin menyiapkan tahun berikutnya. Aturan sama di dasbor backend (AnjabTerkini).
 */
export const periodeSaatIni = <T extends PeriodeWaktu>(items: T[]): T | undefined =>
  items.find((p) => tahapPeriode(p) === 'berjalan') ?? items.find((p) => p.dibuka_at) ?? items[0];
