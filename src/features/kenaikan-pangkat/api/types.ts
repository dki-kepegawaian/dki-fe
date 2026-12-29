// Bentuk JSON dari dki-be/modules/kenaikanpangkat/dto (persis nama field backend).

export type KPStatus =
  | 'diajukan'
  | 'perlu_perbaikan'
  | 'terverifikasi'
  | 'diusulkan_ke_bkd'
  | 'selesai'
  | 'ditolak_bkd'
  | 'dibatalkan';

export interface PendidikRingkas {
  id: string;
  nama: string;
  nip: string | null;
  status_kepegawaian: string;
  pangkat: string;
  golongan: string;
  jabatan: string;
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

export interface SyaratKP {
  kode: string;
  label: string;
  tipe: 'berkas' | 'teks' | 'angka' | 'tanggal';
  wajib: boolean;
}

export interface PengaturanKP {
  /** Masa kerja minimal di golongan sekarang. */
  tahun_di_golongan: number;
  persyaratan: SyaratKP[];
}

export interface IsianKP extends SyaratKP {
  nilai: string;
}

export interface BerkasKP {
  jenis: string;
  label: string;
  kelompok: string;
  dokumen: DokumenRingkas | null;
  valid: boolean | null;
  catatan: string;
  dinilai_at: string | null;
}

export interface RiwayatKP {
  dari_status: string;
  ke_status: string;
  oleh: string;
  oleh_nama: string;
  catatan: string;
  created_at: string;
}

export interface KenaikanPangkat {
  id: string;
  nomor: string;
  status: KPStatus;
  /** YYYY-MM, mis. "2027-04". */
  periode: string;
  pangkat_lama: string;
  golongan_lama: string;
  pangkat_baru: string;
  golongan_baru: string;
  pendidik?: PendidikRingkas;
  sekolah?: SekolahRingkas;
  /** Hanya di detail: guru sekarang di Sudin lain, SK dicatat admin. */
  pindah_sudin: boolean;
  jumlah_berkas: number;
  berkas_tidak_valid: number;
  /** Hanya di detail. */
  berkas?: BerkasKP[];
  /** Persyaratan selain berkas. */
  isian?: IsianKP[];
  diverifikasi_at: string | null;
  nomor_surat_pengantar: string;
  tanggal_kirim: string | null;
  cara_kirim: string;
  bukti_kirim?: DokumenRingkas;
  catatan_kirim: string;
  nomor_sk: string;
  tanggal_sk: string | null;
  tmt_pangkat: string | null;
  sk?: DokumenRingkas;
  selesai_at: string | null;
  /** Hanya di detail. */
  riwayat?: RiwayatKP[];
  created_at: string;
  updated_at: string;
}

export type RingkasanKP = Record<KPStatus, number>;

export interface MasaKerja {
  tahun: number;
  bulan: number;
}

export interface PerkiraanKP {
  pendidik: PendidikRingkas;
  sekolah?: SekolahRingkas;
  periode: string;
  pangkat_lama: string;
  golongan_lama: string;
  pangkat_baru: string;
  golongan_baru: string;
  pengajuan_nomor: string | null;
  jumlah_berkas_wajib: number;
  /** Alasan belum bisa diajukan; kosong = bisa. */
  kendala: string[];
  tmt_golongan: string | null;
  masa_kerja_golongan: MasaKerja | null;
}

export interface MemenuhiSyaratKP {
  pendidik: PendidikRingkas;
  sekolah?: SekolahRingkas;
  periode: string;
  golongan_lama: string;
  golongan_baru: string;
  pangkat_baru: string;
  tmt_golongan: string;
  masa_kerja_golongan: MasaKerja;
}

export interface KirimBKDResponse {
  diusulkan: string[];
}

export interface PenilaianBerkas {
  jenis: string;
  valid: boolean;
  catatan: string;
}

/** Baris /api/pendidik (dipakai K2 cari NIP dan K5 TMT golongan). */
export interface PendidikData {
  id: string;
  nama: string;
  nip: string | null;
  jabatan: string;
  pangkat: string;
  golongan: string;
  tmt_golongan: string | null;
}

export interface SekolahData {
  id: string;
  npsn: string;
  nama: string;
}

export interface DaftarFilter {
  status?: string;
  page?: number;
  per_page?: number;
  search?: string;
  sekolah_id?: string;
  /** YYYY-MM */
  periode?: string;
}
