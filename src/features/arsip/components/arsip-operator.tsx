'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrPage } from '@/components/teralur/page';
import {
  type Column,
  EmptyState,
  ErrorState,
  PageTitle,
  RowLink,
  SkeletonRows,
  TableFooter,
  TrButton,
  TrInput,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import { arsipListQuery } from '../api/queries';
import { unduhArsip } from '../api/service';
import type { Arsip } from '../api/types';
import { ArsipGuruView } from './arsip-guru';
import { KATEGORI, kategoriLabel } from './shared';

const LANGKAH = 8;
/** Batas per_page server; selebihnya dicari lewat kata kunci. */
const MAKS_TAMPIL = 1000;

/** /dashboard/arsip: operator sekolah → H4, peran lain → R1. */
export function ArsipView() {
  const { data: me, isLoading } = useMe();
  if (isLoading || !me)
    return (
      <TrPage crumb='Surat & Arsip / Arsip kepegawaian'>
        <SkeletonRows />
      </TrPage>
    );
  if (me.role === 'operator_sekolah')
    return (
      <TrPage crumb='Arsip dokumen'>
        <ArsipOperator sekolahNama={me.sekolah_nama ?? ''} />
      </TrPage>
    );
  return (
    <TrPage crumb='Surat & Arsip / Arsip kepegawaian'>
      <ArsipGuruView />
    </TrPage>
  );
}

const unduh = (a: Arsip) =>
  unduhArsip(a).catch((e) => toast.error('Gagal mengunduh', { description: e.message }));

const columns: Column<Arsip>[] = [
  {
    key: 'dok',
    header: 'Dokumen',
    width: 'flex',
    cell: (a) => (
      <Link href={`/dashboard/arsip/${a.id}`} className='group flex min-w-0 items-center gap-3'>
        <span className='bg-sunken text-ink-2 flex size-9 shrink-0 items-center justify-center rounded-[10px]'>
          <Lu.FileText className='size-[18px]' />
        </span>
        <span className='flex min-w-0 flex-col gap-0.5 leading-[1.4]'>
          <span className='text-ink text-sm font-medium group-hover:underline'>
            {a.jenis_dokumen}
          </span>
          <span className='text-ink-2 text-xs'>{a.nomor || `v${a.versi_terkini}`}</span>
        </span>
      </Link>
    )
  },
  { key: 'guru', header: 'Guru', width: 300, cell: (a) => a.pendidik_nama },
  {
    key: 'kat',
    header: 'Kategori',
    width: 130,
    cell: (a) => kategoriLabel(a.kategori)
  },
  {
    key: 'tgl',
    header: 'Tanggal',
    width: 140,
    cell: (a) => tgl(a.tanggal_dokumen ?? a.updated_at)
  },
  {
    key: 'aksi',
    header: 'Aksi',
    width: 80,
    align: 'right',
    cell: (a) => <RowLink onClick={() => unduh(a)}>Unduh</RowLink>
  }
];

/** H4 / MH4 Arsip Dokumen Sekolah (operator). */
function ArsipOperator({ sekolahNama }: { sekolahNama: string }) {
  const [f, setF] = useQueryStates(
    {
      search: parseAsString.withDefault(''),
      kategori: parseAsString.withDefault('')
    },
    { shallow: true }
  );
  const [cari, setCari] = React.useState(f.search);
  const [jumlah, setJumlah] = React.useState(LANGKAH);
  const q = useQuery({
    ...arsipListQuery({
      search: f.search,
      kategori: f.kategori,
      per_page: jumlah
    }),
    placeholderData: keepPreviousData
  });
  const total = q.data?.pagination.total ?? 0;
  const shown = q.data?.data.length ?? 0;

  // Debounce pencarian ke URL.
  React.useEffect(() => {
    const t = setTimeout(() => {
      if (cari.trim() !== f.search) {
        setF({ search: cari.trim() });
        setJumlah(LANGKAH);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [cari, f.search, setF]);

  const chips = [
    { value: '', label: 'Semua' },
    ...KATEGORI.map((k) => ({ value: k, label: kategoriLabel(k) }))
  ];

  return (
    <>
      <PageTitle
        title='Arsip dokumen'
        description={`${sekolahNama}${q.data ? ` · ${total} dokumen final` : ''}`}
        action={
          <Link
            href='/dashboard/arsip/baru'
            className='bg-action text-on-action hover:bg-action-hover inline-flex items-center gap-2 rounded-[10px] px-[18px] py-2.5 text-sm leading-[1.4] font-medium'
          >
            <Lu.Upload className='size-4' />
            Arsipkan dokumen
          </Link>
        }
      />
      <div className='flex w-full flex-col gap-3 lg:flex-row lg:items-center'>
        <div className='relative w-full lg:w-[420px]'>
          <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
          <TrInput
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            aria-label='Cari dokumen'
            placeholder='Cari nama dokumen, nomor, atau nama guru'
            className='py-2.5 pl-10 text-sm'
          />
        </div>
        <div className='flex flex-wrap items-center gap-2' role='tablist'>
          {chips.map((c) => {
            const active = c.value === f.kategori;
            return (
              <button
                key={c.value}
                type='button'
                role='tab'
                aria-selected={active}
                onClick={() => {
                  setF({ kategori: c.value });
                  setJumlah(LANGKAH);
                }}
                className={cn(
                  'cursor-pointer rounded-full border px-4 py-2 text-[13px] leading-[1.4] font-medium transition-colors',
                  active
                    ? 'border-action bg-selected text-action max-md:bg-ink max-md:border-ink max-md:text-on-action'
                    : 'border-line bg-surface text-ink hover:bg-sunken'
                )}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : (
        <>
          {/* Desktop: tabel (H4) */}
          <div className='hidden w-full md:block'>
            <TrTable
              columns={columns}
              rows={q.data?.data}
              rowKey={(a) => a.id}
              loading={q.isLoading}
              empty={<Kosong filter={!!(f.search || f.kategori)} />}
            />
          </div>
          {/* Mobile: daftar (MH4) */}
          <div className='bg-surface border-line w-full overflow-hidden rounded-[14px] border md:hidden'>
            {q.isLoading ? (
              <SkeletonRows columns={1} />
            ) : shown === 0 ? (
              <Kosong filter={!!(f.search || f.kategori)} />
            ) : (
              q.data?.data.map((a) => (
                <Link
                  key={a.id}
                  href={`/dashboard/arsip/${a.id}`}
                  className='border-line flex items-center gap-3 border-t px-4 py-3.5 first:border-t-0'
                >
                  <span className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
                    <span className='text-ink text-[15px] font-medium'>{a.jenis_dokumen}</span>
                    <span className='text-ink-2 truncate text-xs'>
                      {[a.nomor, a.pendidik_nama].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <Lu.ChevronRight className='text-ink-2 size-4 shrink-0' />
                </Link>
              ))
            )}
          </div>
        </>
      )}

      {q.data && shown > 0 && (
        <div className='flex w-full items-center gap-3'>
          <TableFooter>
            Menampilkan {shown} dari {total} dokumen · hanya dokumen final yang diarsipkan
          </TableFooter>
          <div className='flex-1' />
          {shown < Math.min(total, MAKS_TAMPIL) && (
            <TrButton
              variant='secondary'
              className='max-md:text-action max-md:border-0 max-md:bg-transparent max-md:px-0'
              loading={q.isFetching}
              loadingText='Memuat…'
              onClick={() => setJumlah((n) => n + LANGKAH)}
            >
              Muat lebih banyak
            </TrButton>
          )}
        </div>
      )}
    </>
  );
}

function Kosong({ filter }: { filter: boolean }) {
  return (
    <EmptyState
      icon={<Lu.Archive className='size-5' />}
      title={filter ? 'Tidak ada dokumen yang cocok' : 'Belum ada dokumen diarsipkan'}
      description={
        filter
          ? 'Ubah kata pencarian atau pilih kategori lain.'
          : 'Dokumen final guru sekolah Anda akan tersimpan di sini.'
      }
    />
  );
}
