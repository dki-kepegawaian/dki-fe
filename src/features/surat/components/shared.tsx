'use client';

import Link from 'next/link';
import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Lu } from '@/components/icons';
import { PratinjauPdf } from '@/components/teralur/pratinjau-pdf';
import type { ProgressStep } from '@/components/teralur/ui';
import { cn } from '@/lib/utils';
import type { Surat } from '../api/types';

export const JENIS_ICON: Record<string, typeof Lu.Files> = {
  tunjangan: Lu.Files,
  aktif_mengajar: Lu.BriefcaseBusiness,
  pengantar_kenaikan_pangkat: Lu.Send,
  izin_cuti: Lu.CalendarDays,
  pengantar_pensiun: Lu.Archive
};

/** Teks kop/penanda tangan sama dengan template backend (sebelum draf disimpan). */
export const kopDari = (sudinNama?: string) =>
  sudinNama ? `Suku Dinas Pendidikan Kota Administrasi ${sudinNama}` : '';

/** Progres generator surat (S2–S5). `aktif` = indeks langkah sekarang (0..4). */
export function progresSurat(aktif: number, final = false): ProgressStep[] {
  const st = (i: number): ProgressStep['state'] =>
    i < aktif ? 'done' : i === aktif ? 'current' : 'todo';
  return [
    {
      label: 'Pilih jenis & isi data',
      note: aktif === 0 ? 'Anda' : undefined,
      state: st(0)
    },
    {
      label: 'Pratinjau & buat dokumen',
      note: aktif === 1 ? 'Anda' : undefined,
      state: st(1)
    },
    {
      label: 'Cetak & TTD basah pejabat',
      note: 'Di luar sistem',
      state: st(2)
    },
    { label: 'Unggah hasil pindai', state: st(3) },
    final
      ? {
          label: 'Serahkan ke guru/sekolah',
          note: 'Di luar sistem',
          state: st(4)
        }
      : {
          label: 'Final & serahkan',
          note: 'Penyerahan di luar sistem',
          state: st(4)
        }
  ];
}

/** "Ani", atau "Ani dan 2 lainnya" untuk surat dengan banyak guru. */
export const namaGuru = (s: Pick<Surat, 'pendidik' | 'pendidik_lain'>) => {
  const lain = s.pendidik_lain?.length ?? 0;
  return `${s.pendidik?.nama ?? '—'}${lain ? ` dan ${lain} lainnya` : ''}`;
};

/** "Penata · III/c" */
export const pangkatGol = (p?: { pangkat?: string; golongan?: string }) =>
  [p?.pangkat, p?.golongan].filter(Boolean).join(' · ');

/** "Guru Mapel · IPA" → mengikuti Figma "Guru Ahli Muda · Mapel IPA" sejauh data ada. */
export const jabatanLengkap = (p?: { jabatan?: string; jabatan_dapodik?: string }) =>
  [p?.jabatan, p?.jabatan_dapodik].filter(Boolean).join(' · ');

/** Tab navigasi Surat ↔ Arsip (menu "Surat & Arsip" staf Sudin). */
export function SuratArsipTabs() {
  const path = usePathname();
  const tabs = [
    { href: '/dashboard/surat', label: 'Generator surat', icon: Lu.FilePen },
    { href: '/dashboard/arsip', label: 'Arsip kepegawaian', icon: Lu.Archive }
  ];
  return (
    <nav className='border-line flex w-full items-center gap-1 border-b' aria-label='Surat & Arsip'>
      {tabs.map((t) => {
        const active = path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={cn(
              '-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm leading-[1.4] font-medium transition-colors',
              active ? 'border-action text-action' : 'text-ink-2 hover:text-ink border-transparent'
            )}
          >
            <t.icon className='size-4' />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Pratinjau PDF dari Blob dalam bingkai abu (S3, R2). */
export function PdfFrame({
  url,
  title,
  loading,
  error,
  className
}: {
  url?: string;
  title: string;
  loading?: boolean;
  error?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'bg-sunken flex h-[480px] w-full md:h-[680px] items-center justify-center overflow-hidden rounded-[12px]',
        className
      )}
    >
      {url ? (
        <PratinjauPdf src={url} title={title} />
      ) : loading ? (
        <div className='text-ink-2 flex items-center gap-2 text-sm'>
          <Lu.LoaderCircle className='size-4 animate-spin' />
          Memuat pratinjau…
        </div>
      ) : (
        error
      )}
    </div>
  );
}

/** URL objek untuk Blob (pratinjau PDF), dilepas otomatis saat berganti. */
export function useObjectUrl(blob?: Blob) {
  const url = React.useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  React.useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url]
  );
  return url;
}
