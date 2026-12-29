// Bentuk JSON dki-be modul akun (dto.TambahRequest / UbahRequest, respons = UserResponse).
import type { Role } from '@/features/auth/utils/session';

export interface Akun {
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

/** Akun operator baru; kata sandinya hanya dikirim sekali oleh server. */
export interface AkunBaru {
  npsn: string;
  sekolah: string;
  kecamatan: string;
  username: string;
  password: string;
}

export interface AkunQuery {
  page?: number;
  per_page?: number;
  search?: string;
  role?: string;
  sekolah_id?: string;
  /** 'true' | 'false' */
  aktif?: string;
}

interface AkunBase {
  name: string;
  username: string;
  nip: string;
  email: string;
  telp_number: string;
  role: Role;
  sekolah_id: string;
  sudin_id: string;
}

export type TambahAkunPayload = AkunBase & { password: string };
export type UbahAkunPayload = AkunBase & { is_aktif: boolean };
