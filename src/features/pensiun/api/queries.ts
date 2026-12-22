import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import {
  cariPendidik,
  getPensiun,
  getPensiunList,
  getPerkiraan,
  getPersyaratan,
  getRingkasanPensiun
} from './service';
import type { PensiunFilter, StatusNikah } from './types';

export const pensiunKeys = {
  all: ['pensiun'] as const,
  list: (f: PensiunFilter) => [...pensiunKeys.all, 'list', f] as const,
  detail: (id: string) => [...pensiunKeys.all, 'detail', id] as const,
  ringkasan: () => [...pensiunKeys.all, 'ringkasan'] as const,
  persyaratan: (s: StatusNikah) => [...pensiunKeys.all, 'persyaratan', s] as const,
  perkiraan: (pendidikId: string) => [...pensiunKeys.all, 'perkiraan', pendidikId] as const
};

export const pensiunListQuery = (f: PensiunFilter) =>
  queryOptions({
    queryKey: pensiunKeys.list(f),
    queryFn: () => getPensiunList(f),
    placeholderData: keepPreviousData
  });

export const pensiunDetailQuery = (id: string) =>
  queryOptions({
    queryKey: pensiunKeys.detail(id),
    queryFn: () => getPensiun(id)
  });

export const ringkasanPensiunQuery = () =>
  queryOptions({
    queryKey: pensiunKeys.ringkasan(),
    queryFn: getRingkasanPensiun
  });

export const persyaratanQuery = (statusNikah: StatusNikah) =>
  queryOptions({
    queryKey: pensiunKeys.persyaratan(statusNikah),
    queryFn: () => getPersyaratan(statusNikah),
    staleTime: Infinity
  });

export const perkiraanQuery = (pendidikId: string) =>
  queryOptions({
    queryKey: pensiunKeys.perkiraan(pendidikId),
    queryFn: () => getPerkiraan(pendidikId),
    enabled: !!pendidikId
  });

export const cariPendidikQuery = (search: string) =>
  queryOptions({
    queryKey: ['pendidik', 'cari-pensiun', search],
    queryFn: () => cariPendidik(search),
    enabled: search.length >= 3,
    staleTime: 60_000
  });
