import { queryOptions } from '@tanstack/react-query';
import {
  cariPendidik,
  getAcuanJP,
  getMonitoring,
  getPeriode,
  getPeriodeList,
  getSekolah,
  getSekolahList,
  getSekolahSemua
} from './service';
import type { SekolahFilter } from './types';

export const anjabKeys = {
  all: ['anjab'] as const,
  acuan: () => [...anjabKeys.all, 'acuan-jp'] as const,
  periode: () => [...anjabKeys.all, 'periode'] as const,
  periodeList: () => [...anjabKeys.periode(), 'list'] as const,
  periodeDetail: (id: string) => [...anjabKeys.periode(), 'detail', id] as const,
  monitoring: (id: string) => [...anjabKeys.all, 'monitoring', id] as const,
  sekolah: () => [...anjabKeys.all, 'sekolah'] as const,
  list: (f: SekolahFilter) => [...anjabKeys.sekolah(), 'list', f] as const,
  semua: (periodeId: string) => [...anjabKeys.sekolah(), 'semua', periodeId] as const,
  detail: (id: string) => [...anjabKeys.sekolah(), 'detail', id] as const,
  pendidik: (sekolahId: string, q: string) => [...anjabKeys.all, 'pendidik', sekolahId, q] as const
};

export const acuanJPQuery = () =>
  queryOptions({ queryKey: anjabKeys.acuan(), queryFn: getAcuanJP, staleTime: Infinity });

export const periodeListQuery = () =>
  queryOptions({ queryKey: anjabKeys.periodeList(), queryFn: getPeriodeList });

export const periodeQuery = (id: string) =>
  queryOptions({
    queryKey: anjabKeys.periodeDetail(id),
    queryFn: () => getPeriode(id)
  });

export const monitoringQuery = (id: string) =>
  queryOptions({
    queryKey: anjabKeys.monitoring(id),
    queryFn: () => getMonitoring(id)
  });

export const sekolahListQuery = (f: SekolahFilter) =>
  queryOptions({
    queryKey: anjabKeys.list(f),
    queryFn: () => getSekolahList(f)
  });

export const sekolahSemuaQuery = (periodeId: string) =>
  queryOptions({
    queryKey: anjabKeys.semua(periodeId),
    queryFn: () => getSekolahSemua(periodeId)
  });

export const sekolahQuery = (id: string) =>
  queryOptions({
    queryKey: anjabKeys.detail(id),
    queryFn: () => getSekolah(id)
  });

export const pendidikQuery = (sekolahId: string, q: string) =>
  queryOptions({
    queryKey: anjabKeys.pendidik(sekolahId, q),
    queryFn: () => cariPendidik(sekolahId, q)
  });
