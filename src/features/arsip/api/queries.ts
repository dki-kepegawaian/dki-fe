import { queryOptions } from '@tanstack/react-query';
import {
  cariGuru,
  getAkunOpsi,
  getArsip,
  getArsipList,
  getGuru,
  getLog,
  getRingkasan,
  getSekolahOpsi
} from './service';
import type { ArsipFilter, LogFilter } from './types';

export const arsipKeys = {
  all: ['arsip'] as const,
  lists: () => [...arsipKeys.all, 'list'] as const,
  list: (f: ArsipFilter) => [...arsipKeys.lists(), f] as const,
  detail: (id: string) => [...arsipKeys.all, 'detail', id] as const,
  ringkasan: (pendidikId: string) => [...arsipKeys.all, 'ringkasan', pendidikId] as const,
  log: (f: LogFilter) => [...arsipKeys.all, 'log', f] as const,
  guru: (id: string) => [...arsipKeys.all, 'guru', id] as const,
  cariGuru: (q: string, sekolah: string) => [...arsipKeys.all, 'cari-guru', q, sekolah] as const
};

export const arsipListQuery = (f: ArsipFilter) =>
  queryOptions({ queryKey: arsipKeys.list(f), queryFn: () => getArsipList(f) });

export const arsipDetailQuery = (id: string) =>
  queryOptions({ queryKey: arsipKeys.detail(id), queryFn: () => getArsip(id) });

export const ringkasanQuery = (pendidikId: string) =>
  queryOptions({
    queryKey: arsipKeys.ringkasan(pendidikId),
    queryFn: () => getRingkasan(pendidikId),
    enabled: !!pendidikId
  });

export const logQuery = (f: LogFilter) =>
  queryOptions({ queryKey: arsipKeys.log(f), queryFn: () => getLog(f) });

export const guruQuery = (id: string) =>
  queryOptions({
    queryKey: arsipKeys.guru(id),
    queryFn: () => getGuru(id),
    enabled: !!id
  });

export const cariGuruQuery = (q: string, sekolah: string) =>
  queryOptions({
    queryKey: arsipKeys.cariGuru(q, sekolah),
    queryFn: () => cariGuru(q, sekolah || undefined),
    enabled: !!q || !!sekolah
  });

export const sekolahOpsiQuery = () =>
  queryOptions({
    queryKey: ['arsip', 'opsi', 'sekolah'],
    queryFn: getSekolahOpsi,
    staleTime: 600_000
  });

export const akunOpsiQuery = (enabled: boolean) =>
  queryOptions({
    queryKey: ['arsip', 'opsi', 'akun'],
    queryFn: getAkunOpsi,
    staleTime: 600_000,
    enabled
  });
