// Bentuk JSON dari dki-be/modules/arsip/dto/arsip_dto.go.

export type ArsipKategori = 'sk' | 'tunjangan' | 'ijazah' | 'kinerja' | 'surat' | 'lainnya';

export type ArsipAksi = 'melihat' | 'mengunduh' | 'mengunggah' | 'mengganti_versi';

export interface DokumenRingkas {
  id: string;
  nama_asli: string;
  mime_type: string;
  ukuran: number;
}

export interface ArsipVersi {
  versi: number;
  catatan: string;
  diunggah_oleh: string;
  dokumen?: DokumenRingkas;
  lampiran?: DokumenRingkas;
  url: string;
  created_at: string;
}

export interface Arsip {
  id: string;
  pendidik_id: string;
  pendidik_nama: string;
  pendidik_nip: string | null;
  sekolah_id: string;
  sekolah_nama: string;
  kategori: ArsipKategori;
  jenis_dokumen: string;
  nomor: string;
  tanggal_dokumen: string | null;
  keterangan: string;
  versi_terkini: number;
  sumber_modul: string;
  diunggah_oleh: string;
  url: string;
  versi?: ArsipVersi[];
  updated_at: string;
}

export interface ArsipRingkasan {
  total: number;
  per_kategori: Partial<Record<ArsipKategori, number>>;
}

export interface ArsipLog {
  waktu: string;
  aksi: ArsipAksi;
  versi: number;
  keterangan: string;
  pengguna: string;
  peran: string;
  arsip_id: string;
  jenis_dokumen: string;
  nomor: string;
  pendidik_nama: string;
}

export interface ArsipFilter {
  page?: number;
  per_page?: number;
  pendidik_id?: string;
  kategori?: string;
  search?: string;
}

export interface LogFilter {
  page?: number;
  per_page?: number;
  dari?: string;
  sampai?: string;
  user_id?: string;
  aksi?: string;
  search?: string;
}

export interface UnggahPayload {
  pendidik_id: string;
  kategori: ArsipKategori;
  jenis_dokumen: string;
  nomor?: string;
  tanggal_dokumen?: string;
  keterangan?: string;
  berkas: File;
  lampiran?: File | null;
}

export interface VersiPayload {
  catatan?: string;
  berkas: File;
  lampiran?: File | null;
}

/** Guru (GET /api/pendidik) — field yang dipakai layar R1/R3. */
export interface Guru {
  id: string;
  nama: string;
  nip: string | null;
  nikki: string;
  status_kepegawaian: string;
  pangkat: string;
  golongan: string;
  jabatan: string;
  jabatan_dapodik: string;
  tmt_cpns: string | null;
  sekolah_id: string;
  sekolah?: { id: string; nama: string };
}

export interface SekolahOpsi {
  id: string;
  nama: string;
}

export interface AkunOpsi {
  id: string;
  name: string;
  role: string;
}
