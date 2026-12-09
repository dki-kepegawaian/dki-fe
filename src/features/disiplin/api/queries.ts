import { queryOptions } from '@tanstack/react-query';
import { getDisiplin, getDisiplinList, getDisiplinRingkasan } from './service';
import type { DisiplinFilter } from './types';

export const disiplinKeys = {
  all: ['disiplin'] as const,
  list: (f: DisiplinFilter) => ['disiplin', 'list', f] as const,
  ringkasan: () => ['disiplin', 'ringkasan'] as const,
  detail: (id: string) => ['disiplin', 'detail', id] as const
};

export const disiplinListQuery = (f: DisiplinFilter) =>
  queryOptions({ queryKey: disiplinKeys.list(f), queryFn: () => getDisiplinList(f) });

export const disiplinRingkasanQuery = () =>
  queryOptions({ queryKey: disiplinKeys.ringkasan(), queryFn: getDisiplinRingkasan });

export const disiplinDetailQuery = (id: string) =>
  queryOptions({ queryKey: disiplinKeys.detail(id), queryFn: () => getDisiplin(id) });
