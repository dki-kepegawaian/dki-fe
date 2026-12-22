// Bentuk JSON dari dki-be/modules/pensiun/dto & pkg/persyaratan.

export type PensiunStatus =
  | 'diajukan'
  | 'perlu_perbaikan'
  | 'terverifikasi'
  | 'diusulkan_ke_bkd'
  | 'selesai'
  | 'dibatalkan';

export type JenisPensiun = 'batas_usia' | 'atas_permintaan_sendiri';

export type StatusNikah = 'menikah' | 'belum_menikah' | 'cerai' | 'pasangan_meninggal';

export interface PendidikRingkas {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  pangkat: string;
  golongan: string;
  jabatan: string;
  tanggal_lahir: string | null;
  tmt_cpns: string | null;
}

export interface SekolahRingkas {
  id: string;
  npsn: string;
  nama: string;
}

export interface MasaKerja {
  tahun: number;
  bulan: number;
}

export interface Dokumen {
  id: string;
  nama_asli: string;
  mime_type: string;
  ukuran: number;
  url: string;
}

export interface JenisBerkas {
  kode: string;
  label: string;
  kelompok: string;
}

export interface Berkas {
  jenis: string;
  label: string;
  kelompok: string;
  dokumen: Dokumen | null;
  valid: boolean | null;
  catatan: string;
  dinilai_at: string | null;
}

export interface Riwayat {
  dari_status: string;
  ke_status: string;
  oleh: string;
  oleh_nama: string;
  catatan: string;
  created_at: string;
}

export interface Pensiun {
  id: string;
  nomor: string;
  status: PensiunStatus;
  jenis: JenisPensiun;
  status_nikah: StatusNikah;
  tmt_pensiun: string;
  masa_kerja: MasaKerja | null;
  pendidik?: PendidikRingkas;
  sekolah?: SekolahRingkas;
  jumlah_berkas: number;
  /** Sesuai status pernikahan. */
  jumlah_berkas_wajib: number;
  berkas_tidak_valid: number;
  /** Hanya di detail. */
  berkas?: Berkas[];
  diverifikasi_at: string | null;
  nomor_surat_pengantar: string;
  tanggal_kirim: string | null;
  cara_kirim: string;
  bukti_kirim?: Dokumen;
  catatan_kirim: string;
  nomor_sk: string;
  tanggal_sk: string | null;
  sk?: Dokumen;
  selesai_at: string | null;
  riwayat?: Riwayat[];
  created_at: string;
  updated_at: string;
}

export type RingkasanPensiun = Record<PensiunStatus, number>;

export interface Perkiraan {
  pendidik: PendidikRingkas;
  sekolah?: SekolahRingkas;
  batas_usia: number;
  tmt_pensiun_bup: string | null;
  masa_kerja: MasaKerja | null;
  pengajuan_nomor: string | null;
  jumlah_berkas_wajib: number;
  /** Alasan belum bisa diajukan (batas usia); kosong = bisa. */
  kendala: string[];
}

/** Item GET /api/pendidik (hanya field yang dipakai). */
export interface PendidikCari {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  jabatan: string;
}

export interface PensiunFilter {
  status?: string;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface AjukanBody {
  pendidik_id: string;
  jenis: JenisPensiun;
  status_nikah: StatusNikah;
  tmt_pensiun?: string;
  pernyataan_diperiksa: boolean;
  berkas: Record<string, string>;
}

export interface Penilaian {
  jenis: string;
  valid: boolean;
  catatan?: string;
}

export interface KirimBkdBody {
  nomor_surat_pengantar: string;
  tanggal_kirim: string;
  cara_kirim: string;
  catatan: string;
  bukti: File | null;
}

export interface SkBody {
  nomor_sk: string;
  tanggal_sk: string;
  tmt_pensiun: string;
  sk: File;
}
