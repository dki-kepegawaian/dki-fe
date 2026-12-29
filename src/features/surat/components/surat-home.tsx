'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  type Column,
  EmptyState,
  ErrorState,
  FilterChips,
  PageTitle,
  Pager,
  Panel,
  PersonCell,
  RowLink,
  Skeleton,
  TrButton,
  TrInput,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { tgl } from '@/lib/format';
import { jenisSuratQuery, suratListQuery } from '../api/queries';
import type { JenisSurat, Surat } from '../api/types';
import { JenisSuratDialog } from './kelola-jenis';
import { JENIS_ICON, namaGuru, SuratArsipTabs } from './shared';

export const bisaKelolaSurat = (role?: string) => role === 'staf_sudin' || role === 'admin';

/* ---------------------------------------------------------------- Kartu jenis surat (S1) */

function JenisCard({ j, onUbah }: { j: JenisSurat; onUbah: () => void }) {
  const Icon = JENIS_ICON[j.kode] ?? Lu.FileText;
  const kartu = (
    <Link
      href={`/dashboard/surat/baru?jenis=${j.kode}`}
      className='bg-surface border-line tekan tekan-kartu group focus-visible:ring-focus hover:border-focus/50 flex flex-col gap-3 rounded-[16px] border p-5 shadow-[0_1px_2px_rgba(0,34,102,0.04)] outline-none hover:shadow-[0_6px_18px_-6px_rgba(0,34,102,0.18)] focus-visible:ring-2'
    >
      <span className='bg-selected text-action flex size-10 items-center justify-center rounded-[10px]'>
        <Icon className='size-[18px]' />
      </span>
      <span className='text-ink text-[15px] leading-[1.4] font-semibold'>{j.label}</span>
      <span className='text-ink-2 flex-1 text-[13px] leading-[1.5]'>{j.deskripsi}</span>
      <span className='text-action inline-flex items-center gap-1 text-[13px] font-medium'>
        Pilih
        <Lu.ChevronRight className='size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5' />
      </span>
    </Link>
  );
  if (j.bawaan) return kartu;
  return (
    <div className='relative flex flex-col [&>a]:flex-1'>
      {kartu}
      <TrButton
        variant='ghost'
        size='sm'
        className='absolute top-5 right-4'
        aria-label={`Ubah jenis surat ${j.label}`}
        onClick={onUbah}
      >
        Ubah
      </TrButton>
    </div>
  );
}

export function JenisGrid() {
  const q = useQuery(jenisSuratQuery());
  const [edit, setEdit] = React.useState<JenisSurat | 'baru' | null>(null);
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  const nonaktif = q.data?.filter((j) => !j.aktif) ?? [];
  return (
    <div className='flex w-full flex-col gap-4'>
      <div className='grid w-full grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'>
        {q.isLoading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className='bg-surface border-line flex flex-col gap-3 rounded-[16px] border p-5'
              >
                <Skeleton className='size-10 rounded-[10px]' />
                <Skeleton className='h-3 w-48' />
                <Skeleton className='h-2.5 w-full' />
                <Skeleton className='h-2.5 w-2/3' />
              </div>
            ))
          : q.data
              ?.filter((j) => j.aktif)
              .map((j) => <JenisCard key={j.kode} j={j} onUbah={() => setEdit(j)} />)}
      </div>
      <div className='flex flex-wrap items-center gap-2'>
        <TrButton
          variant='secondary'
          icon={<Lu.Plus className='size-4' />}
          onClick={() => setEdit('baru')}
        >
          Tambah jenis surat
        </TrButton>
        {nonaktif.map((j) => (
          <TrButton key={j.kode} variant='ghost' size='sm' onClick={() => setEdit(j)}>
            {j.label} (nonaktif)
          </TrButton>
        ))}
      </div>
      <JenisSuratDialog jenis={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

/* ---------------------------------------------------------------- Tabel surat */

const columns: Column<Surat>[] = [
  {
    key: 'nomor',
    header: 'Nomor surat',
    width: 230,
    cell: (s) => (
      <Link
        href={`/dashboard/surat/${s.id}`}
        data-row-link=''
        className='hover:text-action wrap-anywhere hover:underline'
      >
        {s.nomor || '—'}
      </Link>
    )
  },
  {
    key: 'jenis',
    header: 'Jenis surat',
    width: 250,
    cell: (s) => s.jenis_label
  },
  {
    key: 'guru',
    header: 'Guru',
    width: 'flex',
    cell: (s) => <PersonCell name={namaGuru(s)} sub={s.sekolah?.nama} large />
  },
  {
    key: 'tanggal',
    header: 'Tanggal',
    width: 140,
    cell: (s) => tgl(s.tanggal_surat)
  },
  {
    key: 'status',
    header: 'Status',
    width: 150,
    align: 'right',
    cell: (s) => <StatusBadge modul='surat' status={s.status} />
  }
];

export function SuratTable({
  rows,
  loading,
  footer,
  empty
}: {
  rows?: Surat[];
  loading?: boolean;
  footer?: React.ReactNode;
  empty?: React.ReactNode;
}) {
  return (
    <TrTable
      columns={columns}
      rows={rows}
      rowKey={(s) => s.id}
      loading={loading}
      footer={footer}
      empty={
        empty ?? (
          <EmptyState
            icon={<Lu.FileText className='size-5' />}
            title='Belum ada surat'
            description='Surat yang dibuat dari generator akan muncul di sini.'
          />
        )
      }
    />
  );
}

/* ---------------------------------------------------------------- S1 Pilih jenis surat */

/** Surat hanya untuk Sudin; tanpa ini operator melihat kerangka abu sampai API menolak. */
function khususSudin<P extends object>(Isi: React.ComponentType<P>) {
  return function KhususSudin(props: P) {
    const { data: me } = useMe();
    if (!me) return null;
    if (me.role !== 'operator_sekolah') return <Isi {...props} />;
    return (
      <Panel>
        <EmptyState
          icon={<Lu.Lock className='size-5' />}
          title='Tidak punya akses'
          description='Generator surat hanya untuk Sudin. Dokumen sekolah Anda ada di Arsip kepegawaian.'
          action={<RowLink href='/dashboard/arsip'>Buka arsip</RowLink>}
        />
      </Panel>
    );
  };
}

export const SuratHome = khususSudin(function SuratHome() {
  const { data: me } = useMe();
  const kelola = bisaKelolaSurat(me?.role);
  const list = useQuery(suratListQuery({ per_page: 5 }));

  return (
    <>
      <SuratArsipTabs />
      <PageTitle
        title={kelola ? 'Pilih jenis surat' : 'Generator surat'}
        description={
          kelola ? 'Data guru diisi otomatis dari data induk.' : 'Surat yang dibuat staf Sudin.'
        }
      />
      {kelola && <JenisGrid />}

      <div className='flex w-full items-center justify-between pt-4'>
        <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>Surat terakhir</h2>
        <RowLink href='/dashboard/surat/daftar'>Lihat semua</RowLink>
      </div>
      {list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : (
        <SuratTable rows={list.data?.data} loading={list.isLoading} />
      )}
    </>
  );
});

/* ---------------------------------------------------------------- Daftar semua surat */

const STATUS_OPTS = [
  { value: '', label: 'Semua' },
  { value: 'draf', label: 'Draf' },
  { value: 'menunggu_ttd', label: 'Menunggu TTD' },
  { value: 'final', label: 'Final' },
  { value: 'dibatalkan', label: 'Dibatalkan' }
];

export const SuratDaftar = khususSudin(function SuratDaftar() {
  const [f, setF] = useQueryStates(
    {
      status: parseAsString.withDefault(''),
      search: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const [cari, setCari] = React.useState(f.search);
  const list = useQuery(
    suratListQuery({
      status: f.status,
      search: f.search,
      page: f.page,
      per_page: 10
    })
  );
  const pg = list.data?.pagination;

  return (
    <>
      <SuratArsipTabs />
      <PageTitle
        title='Daftar surat'
        description='Semua surat dari generator, urut terbaru.'
        back={{ href: '/dashboard/surat', label: 'Kembali ke generator surat' }}
      />
      <div className='flex w-full flex-wrap items-center gap-3'>
        <FilterChips
          options={STATUS_OPTS}
          value={f.status}
          onChange={(status) => setF({ status, page: 1 })}
        />
        <div className='flex-1' />
        <form
          className='relative w-full md:w-[360px]'
          onSubmit={(e) => {
            e.preventDefault();
            setF({ search: cari.trim(), page: 1 });
          }}
        >
          <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
          <TrInput
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            aria-label='Cari nomor surat, nama, atau NIP guru'
            placeholder='Cari nomor surat, nama, atau NIP guru'
            className='py-2.5 pl-10 text-sm'
          />
        </form>
      </div>
      {list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : (
        <SuratTable
          rows={list.data?.data}
          loading={list.isLoading}
          empty={
            <EmptyState
              icon={<Lu.FileText className='size-5' />}
              title={f.status || f.search ? 'Tidak ada surat yang cocok' : 'Belum ada surat'}
              description={
                f.status || f.search
                  ? 'Ubah filter status atau kata pencarian.'
                  : 'Surat yang dibuat dari generator akan muncul di sini.'
              }
            />
          }
          footer={
            pg && (
              <Pager
                page={pg.page}
                maxPage={pg.max_page}
                total={pg.total}
                shown={list.data?.data.length ?? 0}
                onPage={(page) => setF({ page })}
              />
            )
          }
        />
      )}
    </>
  );
});
