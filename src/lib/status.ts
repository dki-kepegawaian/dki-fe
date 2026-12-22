// Kamus Status v10 (Figma "Kamus Status v10"). Nada = arti, bukan modul.
// Nilai status backend snake_case → label persis Figma + nada badge.

export type StatusTone =
  | 'diproses'
  | 'tindakan'
  | 'menunggu'
  | 'eksternal'
  | 'selesai'
  | 'ditolak'
  | 'draf';

export type Modul =
  | 'cuti'
  | 'pensiun'
  | 'kenaikan_pangkat'
  | 'anjab'
  | 'surat'
  | 'dapodik'
  | 'kinerja_p3k'
  | 'disiplin';

interface StatusDef {
  label: string;
  tone: StatusTone;
}

const S = (label: string, tone: StatusTone): StatusDef => ({ label, tone });

export const KAMUS_STATUS: Record<Modul, Record<string, StatusDef>> = {
  cuti: {
    diajukan: S('Diajukan', 'diproses'),
    perlu_perbaikan: S('Perlu Perbaikan', 'tindakan'),
    menunggu_surat_fisik: S('Menunggu Surat Fisik', 'menunggu'),
    diproses_sudin: S('Diproses Sudin', 'diproses'),
    disetujui: S('Disetujui', 'selesai'),
    ditolak: S('Ditolak', 'ditolak'),
    dibatalkan: S('Dibatalkan', 'ditolak')
  },
  pensiun: {
    diajukan: S('Diajukan', 'diproses'),
    perlu_perbaikan: S('Perlu Perbaikan', 'tindakan'),
    terverifikasi: S('Terverifikasi', 'diproses'),
    diusulkan_ke_bkd: S('Diusulkan ke BKD', 'eksternal'),
    selesai: S('Selesai', 'selesai'),
    dibatalkan: S('Dibatalkan', 'ditolak')
  },
  kenaikan_pangkat: {
    diajukan: S('Diajukan', 'diproses'),
    perlu_perbaikan: S('Perlu Perbaikan', 'tindakan'),
    terverifikasi: S('Terverifikasi', 'diproses'),
    diusulkan_ke_bkd: S('Diusulkan ke BKD', 'eksternal'),
    selesai: S('Selesai', 'selesai'),
    ditolak_bkd: S('Ditolak BKD', 'ditolak'),
    dibatalkan: S('Dibatalkan', 'ditolak')
  },
  anjab: {
    draf: S('Draf', 'draf'),
    dikirim: S('Dikirim', 'diproses'),
    dikembalikan: S('Dikembalikan', 'tindakan'),
    ditetapkan: S('Ditetapkan', 'selesai')
  },
  surat: {
    draf: S('Draf', 'draf'),
    menunggu_ttd: S('Menunggu TTD', 'menunggu'),
    final: S('Final', 'selesai'),
    dibatalkan: S('Dibatalkan', 'ditolak')
  },
  dapodik: {
    baru: S('Baru', 'diproses'),
    perlu_info_tambahan: S('Perlu Info Tambahan', 'tindakan'),
    selesai: S('Selesai', 'selesai'),
    dibatalkan: S('Dibatalkan', 'ditolak')
  },
  kinerja_p3k: {
    draf: S('Draf', 'draf'),
    menunggu_ttd: S('Menunggu TTD', 'menunggu'),
    final: S('Final', 'selesai')
  },
  disiplin: {
    registrasi: S('Registrasi', 'diproses'),
    perlu_kelengkapan: S('Perlu Kelengkapan', 'tindakan'),
    pemeriksaan: S('Pemeriksaan', 'diproses'),
    menunggu_keputusan: S('Menunggu Keputusan', 'menunggu'),
    sanksi_ditetapkan: S('Sanksi Ditetapkan', 'selesai'),
    tindak_lanjut: S('Tindak Lanjut', 'menunggu'),
    selesai: S('Selesai', 'selesai'),
    tidak_dilanjutkan: S('Tidak Dilanjutkan', 'ditolak'),
    terkunci: S('Terkunci', 'menunggu')
  }
};

/** Normalisasi nama modul dari backend (mis. "kenaikan-pangkat", "kinerja-p3k"). */
export function normalizeModul(m: string): Modul {
  return m.replace(/-/g, '_') as Modul;
}

export function statusDef(modul: Modul | string, status: string): StatusDef {
  const def = KAMUS_STATUS[normalizeModul(modul)]?.[status];
  if (def) return def;
  const label = status
    .split('_')
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
  return { label, tone: 'menunggu' };
}

export const MODUL_LABEL: Record<Modul, string> = {
  cuti: 'Cuti',
  pensiun: 'Pensiun',
  kenaikan_pangkat: 'Kenaikan Pangkat',
  anjab: 'Analisis Jabatan',
  surat: 'Surat',
  dapodik: 'Layanan Dapodik',
  kinerja_p3k: 'Kinerja P3K PW',
  disiplin: 'Sikap Disiplin'
};
