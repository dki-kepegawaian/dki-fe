'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { parseAsString, useQueryState } from 'nuqs';
import { Badge } from '@/components/teralur/status-badge';
import {
  ProgressPanel,
  type ProgressStep,
  TrButton,
  type TrButtonProps
} from '@/components/teralur/ui';
import { selCsv } from '@/lib/csv';
import { periodeListQuery } from '../api/queries';
import type { Jenjang, Periode, Progres } from '../api/types';
import { periodeSaatIni } from '../periode';

export const ROMAWI = [
  '',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII'
];
export const kelas = (t: number) => `Kelas ${ROMAWI[t] ?? t}`;

export const TINGKAT: Record<Jenjang, number[]> = {
  SD: [1, 2, 3, 4, 5, 6],
  SMP: [7, 8, 9],
  SMA: [10, 11, 12],
  SMK: [10, 11, 12]
};

export const JENJANG: Jenjang[] = ['SD', 'SMP', 'SMA', 'SMK'];

/** Tingkat pertama yang belum punya JP mapel wajib; aturan yang sama diperiksa backend saat membuka. */
export function tingkatTanpaBeban(p: Periode): string | undefined {
  for (const j of p.jenjang)
    for (const t of TINGKAT[j])
      if (!p.beban?.some((b) => b.jenjang === j && b.tingkat === t && b.jp > 0 && !b.pilihan))
        return `${j} ${kelas(t)}`;
}

/** "31,6" (satu desimal, koma). */
export const desimal = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  }).format(n);

export const terkirim = (p?: Progres) => (p ? p.dikirim + p.dikembalikan + p.ditetapkan : 0);

/**
 * Periode yang dilihat: ?periode= di URL, selain itu periode saat ini.
 * `hanyaDibuka` untuk operator sekolah: periode yang baru disiapkan Sudin belum berisi apa-apa baginya.
 */
export function usePeriodeAktif(hanyaDibuka = false) {
  const [periodeId, setId] = useQueryState('periode', parseAsString.withOptions({ shallow: true }));
  const list = useQuery(periodeListQuery());
  const semua = list.data?.data ?? [];
  const items = hanyaDibuka ? semua.filter((p) => p.dibuka_at) : semua;
  const saatIni = periodeSaatIni(items);
  const aktif = items.find((p) => p.id === periodeId) ?? saatIni;
  const setPeriodeId = (id: string) => void setId(id === saatIni?.id ? null : id);
  return { list, items, aktif, saatIni, setPeriodeId };
}

/** Panel Progres alur Anjab untuk Staf Sudin (A1–A3). */
export function StafProgres({ periode, step }: { periode?: Periode; step?: 1 | 2 }) {
  const p = periode?.progres;
  const kirim = terkirim(p);
  let current = 1;
  if (step) current = step;
  else if (periode && !periode.terkunci) current = 2;
  else if (p && p.total > 0 && p.ditetapkan === p.total) current = 5;
  else if (p && p.total > 0 && p.draf + p.dikembalikan === 0) current = 4;
  else if (periode) current = 3;

  const labels = [
    'Atur periode & parameter',
    'Impor data & buka pembaruan',
    'Sekolah perbarui data',
    'Tinjau & tetapkan per sekolah',
    'Monitoring & laporan'
  ];
  const steps: ProgressStep[] = labels.map((label, i) => {
    const n = i + 1;
    const state = n < current ? 'done' : n === current ? 'current' : 'todo';
    let note: string | undefined;
    if (state === 'current')
      note = n === 3 && p ? `${kirim} dari ${p.total} terkirim` : step ? 'Anda' : undefined;
    return { label, state, note };
  });
  return <ProgressPanel title='Tahapan Anjab' steps={steps} />;
}

/** Badge selisih: Kurang n (tindakan), Sesuai (selesai), Lebih n (diproses). */
export function SelisihBadge({ selisih }: { selisih: number }) {
  if (selisih < 0) return <Badge tone='tindakan'>Kurang {-selisih}</Badge>;
  if (selisih > 0) return <Badge tone='diproses'>Lebih {selisih}</Badge>;
  return <Badge tone='selesai'>Sesuai</Badge>;
}

/** Unduh CSV yang disusun di browser (rekap, daftar galat). */
export function unduhCsv(filename: string, rows: (string | number)[][]) {
  const csv = '﻿' + rows.map((r) => r.map(selCsv).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const isStaf = (role?: string) => role === 'staf_sudin';

/** TrButton yang berpindah halaman. */
export function LinkButton({ href, ...props }: TrButtonProps & { href: string }) {
  const router = useRouter();
  return <TrButton {...props} onClick={() => router.push(href)} />;
}
