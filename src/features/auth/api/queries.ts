import { queryOptions, useQuery } from '@tanstack/react-query';
import { getMe, getRiwayatMasuk } from './service';

export const authKeys = {
  me: ['auth', 'me'] as const,
  riwayat: ['auth', 'riwayat-masuk'] as const
};

export const meQuery = () =>
  queryOptions({ queryKey: authKeys.me, queryFn: getMe, staleTime: 5 * 60 * 1000, retry: 1 });

export const riwayatMasukQuery = () =>
  queryOptions({ queryKey: authKeys.riwayat, queryFn: getRiwayatMasuk });

/** Akun yang sedang login. Semua layar membaca peran & lingkup dari sini. */
export function useMe() {
  return useQuery(meQuery());
}
