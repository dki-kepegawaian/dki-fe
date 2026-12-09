import { queryOptions } from '@tanstack/react-query';
import { getJenisSurat, getSurat, getSuratList } from './service';
import type { SuratFilter } from './types';

export const suratKeys = {
  all: ['surat'] as const,
  jenis: () => [...suratKeys.all, 'jenis'] as const,
  lists: () => [...suratKeys.all, 'list'] as const,
  list: (f: SuratFilter) => [...suratKeys.lists(), f] as const,
  detail: (id: string) => [...suratKeys.all, 'detail', id] as const,
  pratinjau: (id: string, versi: string) => [...suratKeys.all, 'pratinjau', id, versi] as const
};

export const jenisSuratQuery = () =>
  queryOptions({
    queryKey: suratKeys.jenis(),
    queryFn: getJenisSurat,
    staleTime: Infinity
  });

export const suratListQuery = (f: SuratFilter) =>
  queryOptions({ queryKey: suratKeys.list(f), queryFn: () => getSuratList(f) });

export const suratDetailQuery = (id: string) =>
  queryOptions({ queryKey: suratKeys.detail(id), queryFn: () => getSurat(id) });
