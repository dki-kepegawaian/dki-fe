import { api, apiPage } from '@/lib/api';
import type {
  KontakSudinPayload,
  Sekolah,
  SekolahPayload,
  SekolahProfil,
  SekolahQuery,
  Sudin
} from './types';

export const getSekolahProfil = (id: string) => api<SekolahProfil>(`/api/sekolah/${id}/profil`);

/** Sekolah dalam lingkup akun (staf: wilayahnya; admin: semua). */
export const getSekolahList = (query?: SekolahQuery) =>
  apiPage<Sekolah>('/api/sekolah', { per_page: 1000, ...query });

/** `sudin_id` hanya dipakai admin; staf selalu menambah di Sudin-nya sendiri. */
export const tambahSekolah = (body: SekolahPayload & { sudin_id: string }) =>
  api<Sekolah>('/api/sekolah', { method: 'POST', body });

export const ubahSekolah = (id: string, body: SekolahPayload) =>
  api<Sekolah>(`/api/sekolah/${id}`, { method: 'PUT', body });

/** Admin: semua Sudin; peran lain: Sudin-nya sendiri. */
export const getSudinList = () => api<Sudin[]>('/api/sudin');

export const ubahKontakSudin = (id: string, body: KontakSudinPayload) =>
  api<Sudin>(`/api/sudin/${id}/kontak`, { method: 'PUT', body });
