// Bentuk JSON persis dari dki-be/modules/kinerja/dto.

export type KinerjaStatus = 'draf' | 'menunggu_ttd' | 'final';

export type ParameterKey =
  | 'berorientasi_pelayanan'
  | 'akuntabel'
  | 'kompeten'
  | 'harmonis'
  | 'loyal'
  | 'adaptif'
  | 'kolaboratif';

export type Nilai = Record<ParameterKey, number | null>;

export interface PendidikRingkas {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  jabatan: string;
}

export interface SekolahRingkas {
  id: string;
  npsn: string;
  nama: string;
  kecamatan: string;
}

export interface DokumenRingkas {
  id: string;
  nama_asli: string;
  mime_type: string;
  ukuran: number;
  url: string;
}

export interface Riwayat {
  dari_status: string;
  ke_status: string;
  oleh: string;
  oleh_nama: string;
  catatan: string;
  created_at: string;
}

export interface Penilaian {
  id: string;
  nomor: string;
  status: KinerjaStatus;
  tahun: number;
  semester: 1 | 2;
  /** "Semester 2 · Juli–Desember 2026" */
  periode: string;
  pendidik?: PendidikRingkas;
  sekolah?: SekolahRingkas;
  nilai: Nilai;
  parameter_terisi: number;
  nilai_akhir: number | null;
  predikat: string;
  dokumen_sistem?: DokumenRingkas;
  dokumen_dibuat_at: string | null;
  dokumen_ttd?: DokumenRingkas;
  difinalkan_at: string | null;
  riwayat?: Riwayat[];
  created_at: string;
  updated_at: string;
}

export interface PenilaianRingkas {
  id: string;
  nomor: string;
  status: KinerjaStatus;
  nilai_akhir: number | null;
  predikat: string;
  /** Pegawai dinilai di sekolah lamanya; hanya status dan sekolah_nama yang terisi. */
  di_sekolah_lain: boolean;
  sekolah_nama: string;
}

export interface Pegawai {
  pendidik: PendidikRingkas;
  sekolah?: SekolahRingkas;
  penilaian: PenilaianRingkas | null;
}

export type Ringkasan = Partial<Record<KinerjaStatus, number>>;

export interface Periode {
  tahun: number;
  semester: 1 | 2;
}

export interface DaftarFilter {
  page?: number;
  per_page?: number;
  status?: string;
  tahun?: number;
  semester?: number;
  search?: string;
}

export interface PendidikDetail extends PendidikRingkas {
  sekolah?: SekolahRingkas & { sudin_id: string };
}

export interface SekolahDetail extends SekolahRingkas {
  sudin?: { id: string; nama: string };
}
