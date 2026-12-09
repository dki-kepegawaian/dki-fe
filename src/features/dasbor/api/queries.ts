import { queryOptions } from '@tanstack/react-query';
import {
  getAnjabPeriodeTerbaru,
  getAnjabSekolah,
  getKasus,
  getKasusMenungguKeputusan,
  getPengajuan,
  getRingkasan,
  getTugas
} from './service';
import type { PengajuanQuery, TugasQuery } from './types';

export const dasborKeys = {
  all: ['dasbor'] as const,
  tugas: (q: TugasQuery) => ['dasbor', 'tugas', q] as const,
  pengajuan: (q: PengajuanQuery) => ['dasbor', 'pengajuan', q] as const,
  ringkasan: (bulan: string) => ['dasbor', 'ringkasan', bulan] as const,
  anjabPeriode: ['dasbor', 'anjab-periode'] as const,
  anjabSekolah: (q: object) => ['dasbor', 'anjab-sekolah', q] as const,
  keputusan: (n: number) => ['dasbor', 'keputusan', n] as const,
  kasus: (id: string) => ['dasbor', 'kasus', id] as const
};

export const tugasQuery = (q: TugasQuery) =>
  queryOptions({ queryKey: dasborKeys.tugas(q), queryFn: () => getTugas(q) });

export const pengajuanQuery = (q: PengajuanQuery) =>
  queryOptions({ queryKey: dasborKeys.pengajuan(q), queryFn: () => getPengajuan(q) });

/** bulan YYYY-MM; '' = bulan berjalan menurut server. */
export const ringkasanQuery = (bulan: string) =>
  queryOptions({
    queryKey: dasborKeys.ringkasan(bulan),
    queryFn: () => getRingkasan(bulan || undefined),
    staleTime: 60_000
  });

export const anjabPeriodeQuery = () =>
  queryOptions({ queryKey: dasborKeys.anjabPeriode, queryFn: getAnjabPeriodeTerbaru });

export const anjabSekolahQuery = (q: { periode_id?: string; status?: string; per_page?: number }) =>
  queryOptions({ queryKey: dasborKeys.anjabSekolah(q), queryFn: () => getAnjabSekolah(q) });

export const keputusanQuery = (n = 5) =>
  queryOptions({ queryKey: dasborKeys.keputusan(n), queryFn: () => getKasusMenungguKeputusan(n) });

export const kasusQuery = (id: string) =>
  queryOptions({ queryKey: dasborKeys.kasus(id), queryFn: () => getKasus(id), staleTime: 60_000 });
