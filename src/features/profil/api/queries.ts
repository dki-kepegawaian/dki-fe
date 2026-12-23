import { queryOptions } from '@tanstack/react-query';
import type { SekolahQuery } from './types';
import { getSekolahList, getSekolahProfil, getSudinList } from './service';

export const profilKeys = {
  all: ['profil'] as const,
  sekolah: (id: string) => ['profil', 'sekolah', id] as const,
  sekolahList: ['profil', 'sekolah-list'] as const,
  sekolahHalaman: (q: SekolahQuery) => ['profil', 'sekolah-halaman', q] as const,
  sudin: ['profil', 'sudin'] as const
};

export const sekolahProfilQuery = (id: string) =>
  queryOptions({
    queryKey: profilKeys.sekolah(id),
    queryFn: () => getSekolahProfil(id)
  });

export const sekolahListQuery = () =>
  queryOptions({
    queryKey: profilKeys.sekolahList,
    queryFn: () => getSekolahList(),
    staleTime: 5 * 60 * 1000
  });

export const sekolahHalamanQuery = (q: SekolahQuery) =>
  queryOptions({ queryKey: profilKeys.sekolahHalaman(q), queryFn: () => getSekolahList(q) });

export const sudinListQuery = () =>
  queryOptions({ queryKey: profilKeys.sudin, queryFn: getSudinList });
