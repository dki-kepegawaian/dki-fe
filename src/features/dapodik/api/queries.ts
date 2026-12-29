import { queryOptions } from '@tanstack/react-query';
import {
  getLayanan,
  getPendidikSekolah,
  getRingkasan,
  getSekolah,
  getTiket,
  getTiketList
} from './service';
import type { DaftarFilter } from './types';

export const dapodikKeys = {
  all: ['dapodik'] as const,
  list: (f: DaftarFilter) => [...dapodikKeys.all, 'list', f] as const,
  layanan: () => [...dapodikKeys.all, 'layanan'] as const,
  ringkasan: () => [...dapodikKeys.all, 'ringkasan'] as const,
  detail: (id: string) => [...dapodikKeys.all, 'detail', id] as const
};

export const tiketListQuery = (f: DaftarFilter) =>
  queryOptions({ queryKey: dapodikKeys.list(f), queryFn: () => getTiketList(f) });

export const layananQuery = () =>
  queryOptions({ queryKey: dapodikKeys.layanan(), queryFn: getLayanan });

export const ringkasanQuery = () =>
  queryOptions({ queryKey: dapodikKeys.ringkasan(), queryFn: getRingkasan });

export const tiketQuery = (id: string) =>
  queryOptions({ queryKey: dapodikKeys.detail(id), queryFn: () => getTiket(id) });

export const sekolahQuery = (id: string) =>
  queryOptions({
    queryKey: ['sekolah', id] as const,
    queryFn: () => getSekolah(id),
    staleTime: 10 * 60 * 1000
  });

export const pendidikSekolahQuery = () =>
  queryOptions({
    queryKey: [...dapodikKeys.all, 'pendidik'] as const,
    queryFn: getPendidikSekolah,
    staleTime: 5 * 60 * 1000
  });
