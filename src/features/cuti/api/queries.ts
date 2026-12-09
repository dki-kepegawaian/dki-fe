import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import {
  cariPendidik,
  getCuti,
  getCutiList,
  getRingkasanCuti,
  getSisaTahunan,
  getStafSudin
} from './service';
import type { CutiFilter } from './types';

export const cutiKeys = {
  all: ['cuti'] as const,
  list: (f: CutiFilter) => [...cutiKeys.all, 'list', f] as const,
  detail: (id: string) => [...cutiKeys.all, 'detail', id] as const,
  ringkasan: () => [...cutiKeys.all, 'ringkasan'] as const,
  sisa: (pendidikId: string, tahun?: number) =>
    [...cutiKeys.all, 'sisa', pendidikId, tahun] as const
};

export const cutiListQuery = (f: CutiFilter) =>
  queryOptions({
    queryKey: cutiKeys.list(f),
    queryFn: () => getCutiList(f),
    placeholderData: keepPreviousData
  });

export const cutiDetailQuery = (id: string) =>
  queryOptions({ queryKey: cutiKeys.detail(id), queryFn: () => getCuti(id) });

export const ringkasanCutiQuery = () =>
  queryOptions({ queryKey: cutiKeys.ringkasan(), queryFn: getRingkasanCuti });

export const sisaTahunanQuery = (pendidikId: string, tahun?: number) =>
  queryOptions({
    queryKey: cutiKeys.sisa(pendidikId, tahun),
    queryFn: () => getSisaTahunan(pendidikId, tahun),
    enabled: !!pendidikId
  });

export const cariPendidikQuery = (search: string) =>
  queryOptions({
    queryKey: ['pendidik', 'cari-cuti', search],
    queryFn: () => cariPendidik(search),
    enabled: search.length >= 3,
    staleTime: 60_000
  });

export const stafSudinQuery = () =>
  queryOptions({
    queryKey: ['akun', 'staf-sudin'],
    queryFn: getStafSudin,
    staleTime: 5 * 60_000
  });
