import { queryOptions } from '@tanstack/react-query';
import { getAkunCounts, getAkunList } from './service';
import type { AkunQuery } from './types';

export const akunKeys = {
  all: ['akun'] as const,
  list: (q: AkunQuery) => ['akun', 'list', q] as const,
  counts: (q: AkunQuery, roles: string[]) => ['akun', 'counts', q, roles] as const
};

export const akunListQuery = (q: AkunQuery) =>
  queryOptions({ queryKey: akunKeys.list(q), queryFn: () => getAkunList(q) });

export const akunCountsQuery = (q: Omit<AkunQuery, 'role'>, roles: string[]) =>
  queryOptions({
    queryKey: akunKeys.counts(q, roles),
    queryFn: () => getAkunCounts(q, roles)
  });
