import { queryOptions } from '@tanstack/react-query';
import { getNotifikasi } from './service';
import type { NotifikasiQuery } from './types';

// Akar ['notifikasi'] juga dipakai badge top bar (['notifikasi','count']): invalidasi akar setelah mutasi.
export const notifikasiKeys = {
  all: ['notifikasi'] as const,
  list: (q: NotifikasiQuery) => ['notifikasi', 'list', q] as const
};

/** Angka di lonceng dan notifikasi terbaru; disegarkan berkala oleh useNotifikasiBaru. */
export const notifikasiBelumDibacaQuery = () =>
  queryOptions({
    queryKey: [...notifikasiKeys.all, 'count'],
    queryFn: () => getNotifikasi({ per_page: 5, belum_dibaca: 1 }),
    staleTime: 0
  });

export const notifikasiListQuery = (q: NotifikasiQuery) =>
  queryOptions({
    queryKey: notifikasiKeys.list(q),
    queryFn: () => getNotifikasi(q),
    refetchInterval: 60_000
  });
