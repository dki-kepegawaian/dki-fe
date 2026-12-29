// Bentuk JSON persis dari dki-be/modules/dapodik/dto.

/** Layanan yang diatur Sudin; yang nonaktif tidak bisa diajukan. */
export interface Layanan {
  kode: string;
  label: string;
  deskripsi: string;
  aktif: boolean;
}

export type LayananPayload = Omit<Layanan, 'kode'>;

export type DapodikStatus = 'baru' | 'perlu_info_tambahan' | 'selesai' | 'dibatalkan';

export interface SekolahRingkas {
  id: string;
  npsn: string;
  nama: string;
  kecamatan: string;
}

export interface PendidikRingkas {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  jabatan: string;
}

export interface DokumenRingkas {
  id: string;
  nama_asli: string;
  mime_type: string;
  ukuran: number;
  url: string;
}

export interface Lampiran {
  /** 'pengajuan' atau 'kelengkapan'. */
  tahap: string;
  dokumen: DokumenRingkas | null;
}

export interface Riwayat {
  dari_status: string;
  ke_status: string;
  oleh: string;
  oleh_nama: string;
  catatan: string;
  created_at: string;
}

export interface Tiket {
  id: string;
  nomor: string;
  jenis: string;
  jenis_label: string;
  status: DapodikStatus;
  isian: Record<string, string>;
  uraian: string;
  /** YYYY-MM-DD */
  tenggat: string;
  terlambat: boolean;
  pengaju_nama?: string;
  sekolah?: SekolahRingkas;
  pendidik?: PendidikRingkas;
  permintaan_info: string;
  balasan_info: string;
  catatan_penyelesaian: string;
  penyelesai_nama?: string;
  diselesaikan_at: string | null;
  lampiran?: Lampiran[];
  riwayat?: Riwayat[];
  created_at: string;
  updated_at: string;
}

export type Ringkasan = Partial<Record<DapodikStatus, number>>;

export interface DaftarFilter {
  page?: number;
  per_page?: number;
  /** Satu atau beberapa status dipisah koma. */
  status?: string;
  jenis?: string;
  search?: string;
  urut?: 'tenggat';
}

export interface AjukanPayload {
  jenis: string;
  uraian: string;
  pendidik_id?: string;
  isian: Record<string, string>;
  lampiran: File[];
}

export interface TinjauPayload {
  keputusan: 'selesai' | 'perlu_info_tambahan';
  catatan: string;
}

export interface SekolahDetail extends SekolahRingkas {
  sudin?: { id: string; nama: string };
}

export interface PendidikOpsi {
  id: string;
  nama: string;
  nip: string | null;
  jabatan: string;
}
