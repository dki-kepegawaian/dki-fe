'use client';

// Potongan bersama beranda & dasbor: tautan detail modul, sambutan, kartu modul, batang status.

import Link from 'next/link';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { LembarTeralur } from '@/components/teralur/lembar';
import { Badge } from '@/components/teralur/status-badge';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { StatusTone } from '@/lib/status';
import type { TugasKategori } from '../api/types';

/* ------------------------------------------------ Modul → rute & label */

const RUTE_MODUL: Record<string, string> = {
  cuti: 'cuti',
  pensiun: 'pensiun',
  kenaikan_pangkat: 'kenaikan-pangkat',
  disiplin: 'disiplin',
  dapodik: 'dapodik',
  kinerja: 'kinerja-p3k',
  kinerja_p3k: 'kinerja-p3k',
  surat: 'surat',
  anjab: 'anjab/sekolah'
};

/** Rute detail modul dari kode modul + id backend (tautan backend: "/<kode>/<id>"). */
export function detailHref(modul: string, id: string): string {
  return `/dashboard/${RUTE_MODUL[modul] ?? modul.replace(/_/g, '-')}/${id}`;
}

/** Label modul seperti menu Figma (backend menamai Surat "Generator Surat"). */
export function labelModul(modul: string, fallback: string): string {
  if (modul === 'surat') return 'Surat & Arsip';
  return fallback;
}

/** Kode modul untuk Kamus Status (backend dasbor memakai "kinerja"). */
export const modulStatus = (modul: string) => (modul === 'kinerja' ? 'kinerja_p3k' : modul);

export const KATEGORI_TUGAS: Record<TugasKategori, { label: string; tone: StatusTone }> = {
  perlu_tindakan: { label: 'Perlu tindakan', tone: 'tindakan' },
  menunggu_fisik: { label: 'Menunggu fisik', tone: 'menunggu' },
  menunggu_ttd: { label: 'Menunggu TTD', tone: 'menunggu' }
};

export function KategoriBadge({ kategori }: { kategori: TugasKategori }) {
  const k = KATEGORI_TUGAS[kategori] ?? { label: kategori, tone: 'menunggu' as const };
  return <Badge tone={k.tone}>{k.label}</Badge>;
}

/* ------------------------------------------------ Nama, bulan */

/** "Drs. Hendra Gunawan, M.M." → "Hendra". */
export function namaDepan(name?: string): string {
  if (!name) return '';
  return (
    name
      .replace(/,.*$/, '')
      .replace(/^((Drs?|Dr|Hj?|Ir|Prof)\.?\s+)+/i, '')
      .split(/\s+/)
      .filter(Boolean)[0] ?? ''
  );
}

const jakartaYm = (d: Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit'
  }).format(d);
  return parts.slice(0, 7);
};

/** Tanggal hari ini (WIB) "YYYY-MM-DD". */
export const hariIniWib = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

/** Bulan berjalan (WIB) digeser n bulan: "2026-10". */
export function bulanKe(n = 0): string {
  const [y, m] = jakartaYm(new Date()).split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** "2026-10" → Date tanggal 1 (tengah hari agar aman zona waktu). */
export const tglBulan = (ym: string) => new Date(`${ym}-01T12:00:00+07:00`);

export const namaBulan = (ym: string) =>
  new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'Asia/Jakarta' }).format(
    tglBulan(ym)
  );

export const bulanPendek = (ym: string) =>
  new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'Asia/Jakarta' })
    .format(tglBulan(ym))
    .replace('.', '');

/** Selisih dua bulan terakhir tren: "+2 dari September". */
export function selisihTren(tren: { bulan: string; jumlah: number }[]) {
  if (tren.length < 2) return null;
  const a = tren[tren.length - 2];
  const b = tren[tren.length - 1];
  const d = b.jumlah - a.jumlah;
  return {
    naik: d > 0,
    teks: `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)} dari ${namaBulan(a.bulan)}`
  };
}

/* ------------------------------------------------ Sambutan (Hero) */

export function Sambutan({
  title,
  sentence,
  meta,
  action
}: {
  title: React.ReactNode;
  sentence: React.ReactNode;
  meta: React.ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <section className='relative flex w-full overflow-hidden rounded-[16px] bg-[#002266] text-white'>
      <div className='relative flex min-w-0 flex-1 flex-col gap-1 p-5 sm:pr-[260px] md:px-6'>
        <p className='text-xs leading-[1.4] text-white/75'>{meta}</p>
        <h1 className='text-xl leading-[1.25] font-semibold tracking-[-0.01em] text-balance lg:text-[22px]'>
          {title}
        </h1>
        <p className='max-w-[60ch] text-sm leading-[1.5] text-white/85'>{sentence}</p>
        {action && (
          <Link
            href={action.href}
            className='tekan mt-3 inline-flex w-fit items-center gap-1.5 rounded-[9px] bg-[#ffc93c] py-2 pr-2.5 pl-3.5 text-[13px] leading-[1.4] font-semibold text-[#002266] outline-none hover:bg-[#ffd668] focus-visible:ring-2 focus-visible:ring-white'
          >
            {action.label}
            <Lu.ChevronRight className='size-4' />
          </Link>
        )}
      </div>
      <LembarTeralur className='pointer-events-none absolute top-1/2 right-2 hidden size-[250px] -translate-y-[46%] sm:block' />
    </section>
  );
}

/* ------------------------------------------------ Kartu modul (D02) */

export function KartuModul({
  href,
  ilustrasi,
  title,
  sub
}: {
  href: string;
  ilustrasi: string;
  title: string;
  sub: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className='tekan tekan-kartu bg-surface border-line group focus-visible:ring-focus hover:border-focus/50 flex min-w-0 items-center gap-1 rounded-[16px] border py-4 pr-3 pl-5 shadow-[0_1px_2px_rgba(0,34,102,0.04)] outline-none hover:shadow-[0_6px_18px_-6px_rgba(0,34,102,0.18)] focus-visible:ring-2'
    >
      <div className='flex min-w-0 flex-1 flex-col gap-1 leading-[1.4]'>
        <p className='text-ink text-sm font-semibold'>{title}</p>
        <p className='text-ink-2 text-xs'>{sub}</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/teralur/${ilustrasi}`}
        alt=''
        width={99}
        height={66}
        className='h-[66px] w-[99px] shrink-0 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 motion-reduce:transition-none'
      />
    </Link>
  );
}

/* ------------------------------------------------ Batang status (D02 "Status Oktober") */

export function BatangStatus({
  items
}: {
  items: { label: string; value: number; color: string }[];
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className='flex flex-col gap-3.5'>
      {items.map((it) => (
        <div key={it.label} className='flex flex-col gap-1.5'>
          <div className='flex items-center gap-2 text-[13px] leading-[1.4]'>
            <span className='text-ink-2 flex-1'>{it.label}</span>
            <span className='text-ink font-semibold'>{it.value}</span>
          </div>
          <div className='bg-sunken h-1.5 w-full overflow-hidden rounded-[3px]'>
            <div
              className={cn('h-1.5 rounded-[3px]', it.color)}
              style={{ width: `${(it.value / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Tautan kecil "Lihat semua ›" di judul panel. */
export function PanelLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className='text-action inline-flex shrink-0 items-center gap-1 text-[13px] leading-[1.4] font-medium whitespace-nowrap hover:underline'
    >
      {children}
      <Lu.ChevronRight className='size-3.5' />
    </Link>
  );
}

/* ------------------------------------------------ Pemilih "Modul: Semua" / "Layanan: Cuti, Pensiun" */

export const MODUL_DASBOR: { value: string; label: string }[] = [
  { value: 'cuti', label: 'Cuti' },
  { value: 'pensiun', label: 'Pensiun' },
  { value: 'kenaikan_pangkat', label: 'Kenaikan Pangkat' },
  { value: 'disiplin', label: 'Sikap Disiplin' },
  { value: 'dapodik', label: 'Layanan Dapodik' },
  { value: 'kinerja', label: 'Kinerja P3K PW' },
  { value: 'surat', label: 'Surat & Arsip' },
  { value: 'anjab', label: 'Analisis Jabatan' }
];

/** Tombol pilihan bergaya Figma (putih, garis, chevron). `multi` = boleh pilih beberapa; kosong = semua. */
export function PilihMenu({
  prefix,
  options,
  value,
  onChange,
  multi
}: {
  prefix: string;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  multi?: boolean;
}) {
  const label =
    value.length === 0
      ? 'Semua'
      : options
          .filter((o) => value.includes(o.value))
          .map((o) => o.label)
          .join(', ');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className='tekan bg-surface border-line text-ink hover:bg-sunken focus-visible:ring-focus inline-flex h-9 max-w-full cursor-pointer items-center gap-2 rounded-[9px] border px-3 text-[13px] leading-[1.4] font-medium outline-none focus-visible:ring-2'>
        <span className='truncate'>
          {prefix}: {label}
        </span>
        <Lu.ChevronDown className='size-4 shrink-0' />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-56'>
        <DropdownMenuCheckboxItem
          checked={value.length === 0}
          closeOnClick
          onCheckedChange={() => onChange([])}
        >
          Semua
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        {options.map((o) => (
          <DropdownMenuCheckboxItem
            key={o.value}
            checked={value.includes(o.value)}
            closeOnClick={!multi}
            onCheckedChange={(c) => {
              if (!multi) return onChange([o.value]);
              onChange(c ? [...value, o.value] : value.filter((v) => v !== o.value));
            }}
          >
            {o.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
