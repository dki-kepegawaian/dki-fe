// Bentuk JSON modul Anjab (dki-be/modules/anjab/dto, modules/anjab/hitung).

export type Jenjang = 'SD' | 'SMP' | 'SMA' | 'SMK';
export type AnjabStatus = 'draf' | 'dikirim' | 'dikembalikan' | 'ditetapkan';

export interface Beban {
  jenjang: Jenjang;
  mapel: string;
  tingkat: number;
  /** JP per rombel per minggu; boleh pecahan (SMK). */
  jp: number;
  /** Mapel pilihan: dihitung per kelompok belajar, bukan per rombel. */
  pilihan: boolean;
}

export type DasarJP = 'intrakurikuler' | 'total';

export interface AcuanJP {
  peraturan: string;
  beban: {
    jenjang: Jenjang;
    mapel: string;
    tingkat: number;
    jp_intrakurikuler: number;
    jp_total: number;
    pilihan: boolean;
  }[];
}

export interface Progres {
  draf: number;
  dikirim: number;
  dikembalikan: number;
  ditetapkan: number;
  total: number;
}

export interface Periode {
  id: string;
  sudin_id: string;
  tahun_ajaran: string;
  jenjang: Jenjang[];
  tanggal_buka: string;
  tanggal_tutup: string;
  acuan_peraturan: string;
  /** Kosong untuk periode yang dibuat sebelum dasar JP dicatat. */
  dasar_jp: DasarJP | '';
  jam_wajib: number;
  rasio_sd: number;
  rasio_smp: number;
  rasio_sma: number;
  batas_tmt_pensiun: string;
  terkunci: boolean;
  dibuka_at: string | null;
  beban?: Beban[];
  progres?: Progres;
  created_at: string;
}

export interface PeriodePayload {
  tahun_ajaran: string;
  jenjang: Jenjang[];
  tanggal_buka: string;
  tanggal_tutup: string;
  acuan_peraturan: string;
  dasar_jp: DasarJP | '';
  jam_wajib: number;
  rasio_sd: number;
  rasio_smp: number;
  rasio_sma: number;
  batas_tmt_pensiun: string;
  beban: Beban[];
}

export interface SekolahRingkas {
  id: string;
  npsn: string;
  nama: string;
  jenjang: Jenjang;
  kecamatan: string;
}

export interface Rombel {
  tingkat: number;
  jumlah_rombel: number;
  jumlah_siswa: number;
}

/** Jumlah kelompok belajar satu mapel pilihan di satu tingkat. */
export interface Kelompok {
  mapel: string;
  tingkat: number;
  jumlah: number;
}

export interface Guru {
  id: string;
  pendidik_id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  golongan: string;
  sertifikasi: string;
  mapel_sk: string;
  /** Sama dengan mapel_sk bila sekolah mengosongkannya. */
  mapel_riil: string;
  jp_riil: number;
  tmt_pensiun: string | null;
  dihitung: boolean;
}

export interface Riwayat {
  dari_status: string;
  ke_status: AnjabStatus;
  oleh_nama: string;
  catatan: string;
  created_at: string;
}

export interface BarisMapel {
  mapel: string;
  kebutuhan: number;
  tersedia: number;
  /** tersedia − kebutuhan; negatif = kurang */
  selisih: number;
}

export interface VersiHasil {
  mapel: BarisMapel[];
  kurang: number;
  lebih: number;
}

export interface Hasil {
  guru_total: number;
  guru_dihitung: number;
  guru_pensiun: number;
  total_rombel: number;
  total_siswa: number;
  rombel: (Rombel & { rata_rata: number; rombel_dihitung: number })[];
  versi_sk: VersiHasil;
  versi_riil: VersiHasil;
  perbedaan: { nama: string; mapel_sk: string; mapel_riil: string }[] | null;
}

export interface AnjabSekolah {
  id: string;
  periode_id: string;
  tahun_ajaran: string;
  tenggat: string;
  sekolah: SekolahRingkas;
  status: AnjabStatus;
  kiriman_ke: number;
  dikirim_at: string | null;
  catatan_sudin: string;
  ditinjau_at: string | null;
  jumlah_rombel: number;
  jumlah_guru: number;
  rombel?: Rombel[];
  kelompok?: Kelompok[];
  guru?: Guru[];
  hasil?: Hasil;
  riwayat?: Riwayat[];
}

export interface GalatImpor {
  baris: number;
  lembar: string;
  kolom: string;
  nilai: string;
  masalah: string;
}

export interface ImporHasil {
  nama_berkas: string;
  total_baris: number;
  baris_valid: number;
  baris_bermasalah: number;
  valid_per_lembar: Record<string, number> | null;
  galat: GalatImpor[] | null;
  tersimpan: boolean;
}

export interface SekolahRef {
  sekolah_id: string;
  nama: string;
  kecamatan: string;
  jumlah: number;
}

export interface Rekomendasi {
  mapel: string;
  dari: SekolahRef;
  ke: SekolahRef;
  jumlah: number;
  kecamatan_sama: boolean;
}

export interface Monitoring {
  periode_id: string;
  tahun_ajaran: string;
  total_sekolah: number;
  sekolah_ditetapkan: number;
  kekurangan_guru: number;
  kelebihan_guru: number;
  rekomendasi: Rekomendasi[];
  sekolah: {
    anjab_sekolah_id: string;
    sekolah: SekolahRingkas;
    status: AnjabStatus;
    kurang: number;
    lebih: number;
  }[];
}

/** Pendidik ringkas dari GET /api/pendidik (untuk Tambah guru). */
export interface PendidikRingkas {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  golongan: string;
  jabatan_dapodik: string;
}

export interface SekolahFilter {
  periode_id?: string;
  status?: string;
  kecamatan?: string;
  jenjang?: string;
  search?: string;
  page?: number;
  per_page?: number;
}
