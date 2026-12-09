import { queryOptions } from '@tanstack/react-query';
import {
  getDaftarKP,
  getDetailKP,
  getMemenuhiSyaratKP,
  getPendidik,
  getPerkiraanKP,
  getPersyaratanKP,
  getRingkasanKP,
  getSekolah
} from './service';
import type { DaftarFilter } from './types';

export const kpKeys = {
  all: ['kenaikan-pangkat'] as const,
  list: (f: DaftarFilter) => [...kpKeys.all, 'list', f] as const,
  detail: (id: string) => [...kpKeys.all, 'detail', id] as const,
  ringkasan: () => [...kpKeys.all, 'ringkasan'] as const,
  persyaratan: () => [...kpKeys.all, 'persyaratan'] as const,
  memenuhiSyarat: () => [...kpKeys.all, 'memenuhi-syarat'] as const,
  perkiraan: (pendidikId: string) => [...kpKeys.all, 'perkiraan', pendidikId] as const
};

export const kpListQuery = (f: DaftarFilter) =>
  queryOptions({ queryKey: kpKeys.list(f), queryFn: () => getDaftarKP(f) });

export const kpDetailQuery = (id: string) =>
  queryOptions({ queryKey: kpKeys.detail(id), queryFn: () => getDetailKP(id) });

export const kpRingkasanQuery = () =>
  queryOptions({ queryKey: kpKeys.ringkasan(), queryFn: getRingkasanKP });

export const kpPersyaratanQuery = () =>
  queryOptions({
    queryKey: kpKeys.persyaratan(),
    queryFn: getPersyaratanKP,
    staleTime: 60 * 60 * 1000
  });

export const kpMemenuhiSyaratQuery = () =>
  queryOptions({ queryKey: kpKeys.memenuhiSyarat(), queryFn: getMemenuhiSyaratKP });

export const kpPerkiraanQuery = (pendidikId: string) =>
  queryOptions({
    queryKey: kpKeys.perkiraan(pendidikId),
    queryFn: () => getPerkiraanKP(pendidikId),
    enabled: !!pendidikId
  });

export const pendidikQuery = (id: string) =>
  queryOptions({
    queryKey: ['pendidik', 'detail', id],
    queryFn: () => getPendidik(id),
    enabled: !!id
  });

export const sekolahQuery = (id: string) =>
  queryOptions({
    queryKey: ['sekolah', 'detail', id],
    queryFn: () => getSekolah(id),
    enabled: !!id,
    staleTime: 60 * 60 * 1000
  });
