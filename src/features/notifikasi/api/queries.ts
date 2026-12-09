import { queryOptions } from '@tanstack/react-query';
import { getNotifikasi } from './service';
import type { NotifikasiQuery } from './types';

// Akar ['notifikasi'] juga dipakai badge top bar (['notifikasi','count']): invalidasi akar setelah mutasi.
export const notifikasiKeys = {
  all: ['notifikasi'] as const,
  list: (q: NotifikasiQuery) => ['notifikasi', 'list', q] as const
};

export const notifikasiListQuery = (q: NotifikasiQuery) =>
  queryOptions({
    queryKey: notifikasiKeys.list(q),
    queryFn: () => getNotifikasi(q),
    refetchInterval: 60_000
  });
