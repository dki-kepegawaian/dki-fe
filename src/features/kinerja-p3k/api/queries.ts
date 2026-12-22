import { queryOptions } from '@tanstack/react-query';
import {
  getPegawai,
  getPendidik,
  getPenilaian,
  getPenilaianList,
  getPenilaianSemua,
  getRingkasan,
  getSekolah
} from './service';
import type { DaftarFilter, Periode } from './types';

export const kinerjaKeys = {
  all: ['kinerja-p3k'] as const,
  list: (f: DaftarFilter) => [...kinerjaKeys.all, 'list', f] as const,
  pegawai: (p: Periode & { page?: number; search?: string }) =>
    [...kinerjaKeys.all, 'pegawai', p] as const,
  ringkasan: (p?: Partial<Periode>) => [...kinerjaKeys.all, 'ringkasan', p ?? {}] as const,
  detail: (id: string) => [...kinerjaKeys.all, 'detail', id] as const
};

export const penilaianListQuery = (f: DaftarFilter) =>
  queryOptions({ queryKey: kinerjaKeys.list(f), queryFn: () => getPenilaianList(f) });

export const penilaianSemuaQuery = (f: Omit<DaftarFilter, 'page' | 'per_page'>) =>
  queryOptions({
    queryKey: [...kinerjaKeys.all, 'semua', f] as const,
    queryFn: () => getPenilaianSemua(f)
  });

export const pegawaiQuery = (p: Periode & { page?: number; search?: string }) =>
  queryOptions({ queryKey: kinerjaKeys.pegawai(p), queryFn: () => getPegawai(p) });

export const ringkasanQuery = (p?: Partial<Periode>) =>
  queryOptions({ queryKey: kinerjaKeys.ringkasan(p), queryFn: () => getRingkasan(p) });

export const penilaianQuery = (id: string) =>
  queryOptions({ queryKey: kinerjaKeys.detail(id), queryFn: () => getPenilaian(id) });

export const pendidikQuery = (id: string) =>
  queryOptions({ queryKey: ['pendidik', id] as const, queryFn: () => getPendidik(id) });

export const sekolahQuery = (id: string) =>
  queryOptions({
    queryKey: ['sekolah', id] as const,
    queryFn: () => getSekolah(id),
    staleTime: 10 * 60 * 1000
  });
