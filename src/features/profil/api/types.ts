// Bentuk JSON dki-be modul sekolah: /api/sekolah, GET /api/sudin, /api/sekolah/{id}/profil, PUT /api/sudin/{id}/kontak.
export interface Sudin {
  id: string;
  kode: string;
  nama: string;
  kontak_unit: string;
  kontak_telepon: string;
  kontak_email: string;
  jam_layanan: string;
  /** Daftar kecamatan wilayah; hanya dari GET /api/sudin. */
  kecamatan?: string[];
  created_at: string;
  updated_at: string;
}

export interface Sekolah {
  id: string;
  sudin_id: string;
  npsn: string;
  nama: string;
  jenjang: string;
  kecamatan: string;
  alamat: string;
  kepala_sekolah: string;
  sudin?: Sudin;
  created_at: string;
  updated_at: string;
}

export interface SekolahProfil extends Sekolah {
  jumlah_guru: number;
  jumlah_tendik: number;
  guru_per_status: Record<string, number>;
  operator: string[];
  petugas_sudin: string[];
}

export interface SekolahQuery {
  search?: string;
  jenjang?: string;
  page?: number;
  per_page?: number;
}

export type SekolahPayload = Pick<
  Sekolah,
  'npsn' | 'nama' | 'jenjang' | 'kecamatan' | 'alamat' | 'kepala_sekolah'
>;

export interface KontakSudinPayload {
  kontak_unit: string;
  kontak_telepon: string;
  kontak_email: string;
  jam_layanan: string;
}
