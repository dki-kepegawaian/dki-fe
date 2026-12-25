// Bentuk JSON dasbor lintas modul (dki-be/modules/dasbor/service/dasbor_service.go).

/** Kode modul dasbor: cuti, pensiun, kenaikan_pangkat, disiplin, dapodik, kinerja, surat, anjab. */
export type DasborModul = string;

export type TugasKategori = 'perlu_tindakan' | 'menunggu_fisik' | 'menunggu_ttd';

export interface TugasItem {
  modul: DasborModul;
  modul_label: string;
  id: string;
  nomor: string;
  pegawai: string | null;
  sekolah: string;
  status: string;
  tindakan: string;
  kategori: TugasKategori;
  /** YYYY-MM-DD */
  tenggat: string;
  /** Negatif = terlewat. */
  sisa_hari: number;
  dibuat: string;
  /** "/<modul>/<id>" */
  tautan: string;
}

export interface TugasQuery {
  page?: number;
  per_page?: number;
  kategori?: TugasKategori | '';
  modul?: string;
  /** Bawaan server: pengajuan terbaru dulu. 'tenggat' = tenggat terdekat dulu. */
  urut?: 'tenggat';
}

export type PengajuanKelompok =
  | 'perlu_perbaikan'
  | 'menunggu_surat_fisik'
  | 'diproses'
  | 'selesai'
  /** Kasus disiplin untuk operator sekolah: status hanya terbuka dengan PIN. */
  | 'terkunci';

export interface PengajuanItem {
  modul: DasborModul;
  modul_label: string;
  id: string;
  nomor: string;
  pegawai: string | null;
  sekolah: string;
  status: string;
  kelompok: PengajuanKelompok;
  diajukan: string;
  diperbarui: string;
  tautan: string;
}

export interface PengajuanQuery {
  page?: number;
  per_page?: number;
  /** Daftar kode modul dipisah koma. */
  modul?: string;
  kelompok?: PengajuanKelompok | '';
  search?: string;
}

export interface ModulStat {
  kode: string;
  label: string;
  total: number;
  selesai: number;
  per_status: Record<string, number>;
  rata_hari: number | null;
}

export interface AnjabStat {
  tahun_ajaran: string;
  tanggal_tutup: string;
  total: number;
  ditetapkan: number;
  per_status: Record<string, number>;
}

export interface Ringkasan {
  /** YYYY-MM */
  bulan: string;
  modul: ModulStat[];
  semua: ModulStat;
  tren: { bulan: string; jumlah: number }[];
  anjab: AnjabStat | null;
}

/* ------------------------------------------------ Modul lain yang dibaca beranda */

export interface AnjabPeriode {
  id: string;
  tahun_ajaran: string;
  tanggal_buka: string;
  tanggal_tutup: string;
  terkunci: boolean;
  dibuka_at: string | null;
}

export interface AnjabSekolah {
  id: string;
  periode_id: string;
  tahun_ajaran: string;
  tenggat: string;
  sekolah: { id: string; npsn: string; nama: string; jenjang: string; kecamatan: string };
  status: string;
}

export interface DisiplinKasus {
  id: string;
  nomor: string;
  status: string;
  sekolah?: { id: string; npsn: string; nama: string; kecamatan?: string };
  rekomendasi?: { tingkat: string; jenis_hukuman_label: string } | null;
  updated_at: string;
}
