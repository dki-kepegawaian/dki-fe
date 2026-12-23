// Hari kerja = Senin–Jumat di luar libur nasional dan cuti bersama. Daftar liburnya dari
// dki-be (pkg/helpers/hari_libur.go) supaya angka di layar sama dengan yang disimpan.

import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const hariLiburQuery = () =>
  queryOptions({
    queryKey: ['hari-libur'],
    queryFn: () => api<string[]>('/api/cuti/hari-libur'),
    staleTime: Infinity
  });

/** Tanggal lokal dalam format YYYY-MM-DD. */
export function isoLokal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const kerja = (d: Date, libur: string[]) =>
  d.getDay() !== 0 && d.getDay() !== 6 && !libur.includes(isoLokal(d));

/** Jumlah hari kerja antara dua tanggal YYYY-MM-DD, inklusif. */
export function hitungHariKerja(mulai: string, selesai: string, libur: string[] = []): number {
  if (!mulai || !selesai) return 0;
  const a = new Date(`${mulai}T00:00:00`);
  const b = new Date(`${selesai}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  let n = 0;
  for (const d = a; d <= b; d.setDate(d.getDate() + 1)) if (kerja(d, libur)) n++;
  return n;
}

/** Tanggal n hari kerja setelah `dari` (YYYY-MM-DD). */
export function tambahHariKerja(dari: string, n: number, libur: string[] = []): string {
  const d = new Date(`${dari}T00:00:00`);
  while (n > 0) {
    d.setDate(d.getDate() + 1);
    if (kerja(d, libur)) n--;
  }
  return isoLokal(d);
}

/** Hari berikutnya dari tanggal YYYY-MM-DD. */
export function besok(dari: string): string {
  const d = new Date(`${dari}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return isoLokal(d);
}
