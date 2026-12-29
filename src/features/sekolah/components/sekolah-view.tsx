'use client';

// Kelola sekolah: data master sekolah (admin & staf Sudin; tanpa frame Figma, gaya Kelola akun).

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { TrSelect } from '@/components/teralur/pilihan';
import { ImporDialog } from '@/components/teralur/impor-dialog';
import {
  type Column,
  EmptyState,
  ErrorState,
  PageTitle,
  Pager,
  PersonCell,
  TrButton,
  TrTable
} from '@/components/teralur/ui';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { useMe } from '@/features/auth/api/queries';
import { sekolahHalamanQuery } from '@/features/profil/api/queries';
import type { Sekolah } from '@/features/profil/api/types';
import { JENJANG, SekolahDetailDialog, SekolahFormDialog } from './sekolah-dialogs';

const PER_PAGE = 20;

export function SekolahView() {
  const { data: me } = useMe();
  const admin = me?.role === 'admin';
  const pengelola = admin || me?.role === 'staf_sudin';
  const [f, setF] = useQueryStates(
    {
      search: parseAsString.withDefault(''),
      jenjang: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const [q, setQ] = React.useState(f.search);
  const [prev, setPrev] = React.useState(f.search);
  if (f.search !== prev) {
    setPrev(f.search);
    setQ(f.search);
  }
  React.useEffect(() => {
    if (q === f.search) return;
    const t = setTimeout(() => setF({ search: q || null, page: null }), 350);
    return () => clearTimeout(t);
  }, [q, f.search, setF]);

  const list = useQuery({
    ...sekolahHalamanQuery({
      search: f.search.trim() || undefined,
      jenjang: f.jenjang || undefined,
      page: f.page,
      per_page: PER_PAGE
    }),
    enabled: pengelola,
    placeholderData: keepPreviousData
  });

  /** undefined = tertutup, null = sekolah baru. */
  const [form, setForm] = React.useState<Sekolah | null>();
  const [impor, setImpor] = React.useState(false);
  const [detail, setDetail] = React.useState<string | null>(null);

  if (me && !pengelola)
    return (
      <EmptyState
        icon={<Lu.Lock className='size-5' />}
        title='Halaman ini hanya untuk Sudin'
        description='Data sekolah dikelola Staf Sudin dan admin.'
      />
    );

  const columns: Column<Sekolah>[] = [
    {
      key: 'sekolah',
      header: 'Sekolah',
      width: 'flex',
      cell: (s) => <PersonCell large name={s.nama} sub={`NPSN ${s.npsn}`} />
    },
    { key: 'jenjang', header: 'Jenjang', width: 90, cell: (s) => s.jenjang },
    {
      key: 'wilayah',
      header: 'Kecamatan',
      width: 190,
      cell: (s) => (
        <PersonCell name={s.kecamatan || '—'} sub={admin ? `Sudin ${s.sudin?.nama ?? ''}` : ''} />
      )
    },
    {
      key: 'kepala',
      header: 'Kepala sekolah',
      width: 230,
      cell: (s) => s.kepala_sekolah || '—'
    },
    {
      key: 'aksi',
      header: '',
      width: 100,
      align: 'right',
      cell: (s) => (
        <DropdownMenu>
          <DropdownMenuTrigger className='text-action inline-flex cursor-pointer items-center gap-1 px-1 py-1.5 text-[13px] font-medium outline-none hover:underline'>
            Kelola
            <Lu.ChevronDown className='size-3.5' />
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='w-48'>
            <DropdownMenuItem onClick={() => setDetail(s.id)}>
              <Lu.Eye className='size-4' />
              Lihat detail
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setForm(s)}>
              <Lu.Pencil className='size-4' />
              Ubah sekolah
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    }
  ];

  const berfilter = !!(f.search || f.jenjang);

  return (
    <>
      <PageTitle
        title='Kelola sekolah'
        description={`Data master sekolah · ${`Sudin ${me?.sudin_nama ?? 'Jakarta Barat'}`}`}
        action={
          <>
            <TrButton
              variant='secondary'
              icon={<Lu.Upload className='size-4' />}
              onClick={() => setImpor(true)}
            >
              Impor Excel
            </TrButton>
            <TrButton icon={<Lu.Plus className='size-4' />} onClick={() => setForm(null)}>
              Tambah sekolah
            </TrButton>
          </>
        }
      />
      <div className='flex w-full flex-wrap items-center gap-2'>
        <label className='bg-surface border-line focus-within:border-focus flex h-9 w-full items-center gap-2 rounded-[10px] border pr-3 pl-3.5 sm:w-[280px]'>
          <Lu.Search className='text-ink-2 size-4 shrink-0' />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder='Cari nama atau NPSN'
            aria-label='Cari sekolah'
            className='text-ink placeholder:text-ink-3 w-full min-w-0 bg-transparent text-[13px] outline-none'
          />
        </label>
        <div className='w-full sm:w-[180px]'>
          <TrSelect
            value={f.jenjang}
            onChange={(e) => setF({ jenjang: e.target.value || null, page: null })}
            aria-label='Saring jenjang'
            className='border-line h-9 py-0 text-[13px] font-medium'
          >
            <option value=''>Jenjang: semua</option>
            {JENJANG.map((j) => (
              <option key={j}>{j}</option>
            ))}
          </TrSelect>
        </div>
      </div>
      {list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : (
        <TrTable
          columns={columns}
          rows={list.data?.data}
          rowKey={(s) => s.id}
          loading={!me || list.isPending}
          empty={
            <EmptyState
              icon={<Lu.School className='size-5' />}
              title={berfilter ? 'Tidak ada sekolah yang cocok' : 'Belum ada sekolah'}
              description={
                berfilter
                  ? 'Ubah kata kunci atau jenjang untuk melihat sekolah lain.'
                  : 'Tambahkan sekolah sebelum membuat akun operator dan data guru.'
              }
              action={
                berfilter && (
                  <TrButton
                    variant='secondary'
                    size='sm'
                    onClick={() => setF({ search: null, jenjang: null, page: null })}
                  >
                    Hapus saringan
                  </TrButton>
                )
              }
            />
          }
          footer={
            list.data && (
              <Pager
                page={list.data.pagination.page}
                maxPage={list.data.pagination.max_page}
                total={list.data.pagination.total}
                shown={list.data.data.length}
                onPage={(p) => setF({ page: p })}
              />
            )
          }
        />
      )}
      {form !== undefined && (
        <SekolahFormDialog
          open
          sekolah={form}
          admin={admin}
          onOpenChange={(o) => !o && setForm(undefined)}
        />
      )}
      {impor && (
        <ImporDialog
          jenis='sekolah'
          path='/api/sekolah'
          templat='templat-sekolah.xlsx'
          onClose={() => setImpor(false)}
        />
      )}
      {detail && <SekolahDetailDialog id={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
