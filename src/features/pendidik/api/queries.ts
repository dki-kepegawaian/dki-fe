import { queryOptions } from '@tanstack/react-query';
import {
  getKategoriCounts,
  getMapelAnjab,
  getPendidik,
  getPendidikCounts,
  getPendidikList,
  getRiwayatLayanan
} from './service';
import type { PendidikQuery } from './types';

export const pendidikKeys = {
  all: ['pendidik'] as const,
  list: (q: PendidikQuery) => ['pendidik', 'list', q] as const,
  counts: (q: PendidikQuery) => ['pendidik', 'counts', q] as const,
  kategori: (q: PendidikQuery) => ['pendidik', 'kategori', q] as const,
  detail: (id: string) => ['pendidik', 'detail', id] as const,
  riwayat: (search: string) => ['pendidik', 'riwayat', search] as const,
  mapel: ['pendidik', 'mapel-anjab'] as const
};

export const pendidikListQuery = (q: PendidikQuery) =>
  queryOptions({
    queryKey: pendidikKeys.list(q),
    queryFn: () => getPendidikList(q)
  });

export const pendidikCountsQuery = (q: Omit<PendidikQuery, 'status_kepegawaian'>) =>
  queryOptions({
    queryKey: pendidikKeys.counts(q),
    queryFn: () => getPendidikCounts(q)
  });

export const kategoriCountsQuery = (q: Omit<PendidikQuery, 'kategori'>) =>
  queryOptions({
    queryKey: pendidikKeys.kategori(q),
    queryFn: () => getKategoriCounts(q)
  });

export const pendidikDetailQuery = (id: string) =>
  queryOptions({
    queryKey: pendidikKeys.detail(id),
    queryFn: () => getPendidik(id)
  });

export const riwayatLayananQuery = (search: string) =>
  queryOptions({
    queryKey: pendidikKeys.riwayat(search),
    queryFn: () => getRiwayatLayanan(search)
  });

export const mapelAnjabQuery = () =>
  queryOptions({
    queryKey: pendidikKeys.mapel,
    queryFn: getMapelAnjab,
    retry: false
  });
