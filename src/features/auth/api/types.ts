import type { Role } from '../utils/session';

export type { Role };

export interface LoginPayload {
  /** Nama pengguna atau email (layar L1 memakai nama pengguna). */
  identifier: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  role: Role;
}

export interface Me {
  id: string;
  name: string;
  username: string | null;
  nip: string | null;
  email: string;
  telp_number: string;
  role: Role;
  is_aktif: boolean;
  sudin_id: string | null;
  sudin_nama?: string;
  sekolah_id: string | null;
  sekolah_nama?: string;
}

export interface RiwayatMasuk {
  waktu: string;
  perangkat: string;
}
