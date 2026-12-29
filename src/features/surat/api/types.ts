// Bentuk JSON dari dki-be/modules/surat/dto/surat_dto.go.

export type SuratStatus = 'draf' | 'menunggu_ttd' | 'final' | 'dibatalkan';

/** Kode bawaan atau kode buatan Sudin. */
export type SuratJenis = string;

export interface JenisSurat {
  kode: SuratJenis;
  label: string;
  deskripsi: string;
  /** Templatnya tetap, tidak bisa diubah dari aplikasi. */
  bawaan: boolean;
  judul: string;
  pembuka: string;
  penutup: string;
  banyak_guru: boolean;
  aktif: boolean;
}

export type JenisSuratPayload = Omit<JenisSurat, 'kode' | 'bawaan'>;

export interface PendidikRingkas {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  pangkat: string;
  golongan: string;
  jabatan: string;
  jabatan_dapodik: string;
  sekolah_nama?: string;
}

export interface SekolahRingkas {
  id: string;
  npsn: string;
  nama: string;
}

export interface DokumenRingkas {
  id: string;
  nama_asli: string;
  mime_type: string;
  ukuran: number;
  url: string;
}

export interface RiwayatSurat {
  dari_status: string;
  ke_status: string;
  oleh: string;
  oleh_nama: string;
  catatan: string;
  created_at: string;
}

export interface Surat {
  id: string;
  nomor: string;
  jenis: SuratJenis;
  jenis_label: string;
  status: SuratStatus;
  perihal: string;
  tanggal_surat: string;
  keterangan: string;
  kop: string;
  penanda_tangan: string;
  pendidik?: PendidikRingkas;
  /** Guru kedua dan seterusnya (jenis surat banyak_guru). */
  pendidik_lain?: PendidikRingkas[];
  sekolah?: SekolahRingkas;
  dokumen?: DokumenRingkas;
  dokumen_ttd?: DokumenRingkas;
  final_at: string | null;
  diserahkan_at: string | null;
  alasan_batal: string;
  riwayat?: RiwayatSurat[];
  created_at: string;
  updated_at: string;
}

export interface SuratFilter {
  page?: number;
  per_page?: number;
  status?: string;
  jenis?: string;
  pendidik_id?: string;
  search?: string;
}

export interface SuratBuatPayload {
  jenis: SuratJenis;
  pendidik_id: string;
  pendidik_lain?: string[];
  perihal: string;
  tanggal_surat: string;
  nomor?: string;
  keterangan?: string;
}

export type SuratUbahPayload = Omit<SuratBuatPayload, 'jenis' | 'pendidik_id' | 'pendidik_lain'>;

/** Pendidik hasil pencarian (GET /api/pendidik). Hanya field yang dipakai layar S2. */
export interface PendidikCari {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  pangkat: string;
  golongan: string;
  jabatan: string;
  jabatan_dapodik: string;
  nikki?: string;
  sekolah?: { id: string; nama: string };
}
