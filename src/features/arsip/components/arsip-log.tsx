'use client';

import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import {
  type Column,
  EmptyState,
  ErrorState,
  Field,
  PageTitle,
  Panel,
  PersonCell,
  TableFooter,
  TrButton,
  TrInput,
  TrSelect,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { jam, tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import { akunOpsiQuery, logQuery } from '../api/queries';
import { eksporLog } from '../api/service';
import type { ArsipAksi, ArsipLog, LogFilter } from '../api/types';
import { AKSI_LABEL, PERAN_LABEL } from './shared';

const PER_PAGE = 8;

const AKSI_ICON: Record<ArsipAksi, typeof Lu.Eye> = {
  melihat: Lu.Eye,
  mengunduh: Lu.Download,
  mengunggah: Lu.Upload,
  mengganti_versi: Lu.Files
};

const columns: Column<ArsipLog>[] = [
  {
    key: 'waktu',
    header: 'Waktu',
    width: 130,
    cell: (l) => (
      <span className='leading-[1.4]'>
        {tgl(l.waktu)}
        <br />
        {jam(l.waktu)}
      </span>
    )
  },
  {
    key: 'pengguna',
    header: 'Pengguna',
    width: 230,
    cell: (l) => <PersonCell name={l.pengguna} sub={PERAN_LABEL[l.peran] ?? l.peran} large />
  },
  {
    key: 'aksi',
    header: 'Aksi',
    width: 170,
    cell: (l) => {
      const Icon = AKSI_ICON[l.aksi] ?? Lu.Activity;
      return (
        <span className='inline-flex items-center gap-2 font-medium'>
          <Icon className='size-4' />
          {AKSI_LABEL[l.aksi] ?? l.aksi}
        </span>
      );
    }
  },
  {
    key: 'dok',
    header: 'Dokumen',
    width: 'flex',
    cell: (l) => (
      <Link href={`/dashboard/arsip/${l.arsip_id}`} className='min-w-0 hover:underline'>
        <PersonCell
          name={l.jenis_dokumen}
          sub={
            l.aksi === 'mengganti_versi'
              ? `v${l.versi - 1} → v${l.versi}`
              : [`v${l.versi}`, l.keterangan === 'lampiran' && 'lampiran', l.nomor]
                  .filter(Boolean)
                  .join(' · ')
          }
          large
        />
      </Link>
    )
  },
  { key: 'guru', header: 'Guru', width: 260, cell: (l) => l.pendidik_nama }
];

/** R4 Log Aktivitas Arsip (staf Sudin, admin, pimpinan). */
export function ArsipLogView() {
  const { data: me } = useMe();
  const [f, setF] = useQueryStates(
    {
      dari: parseAsString.withDefault(''),
      sampai: parseAsString.withDefault(''),
      user: parseAsString.withDefault(''),
      aksi: parseAsString.withDefault(''),
      search: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const [cari, setCari] = React.useState(f.search);
  const [mengekspor, setMengekspor] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => {
      if (cari.trim() !== f.search) setF({ search: cari.trim(), page: 1 });
    }, 350);
    return () => clearTimeout(t);
  }, [cari, f.search, setF]);

  const base: LogFilter = {
    dari: f.dari || undefined,
    sampai: f.sampai || undefined,
    user_id: f.user || undefined,
    search: f.search || undefined
  };
  const q = useQuery({
    ...logQuery({
      ...base,
      aksi: f.aksi || undefined,
      page: f.page,
      per_page: PER_PAGE
    }),
    placeholderData: keepPreviousData
  });
  const aksiOpts: ('' | ArsipAksi)[] = [
    '',
    'melihat',
    'mengunduh',
    'mengunggah',
    'mengganti_versi'
  ];
  const hitung = useQueries({
    queries: aksiOpts.map((a) => logQuery({ ...base, aksi: a || undefined, per_page: 1 }))
  });
  const bolehAkun = me?.role === 'staf_sudin' || me?.role === 'admin';
  const akun = useQuery(akunOpsiQuery(bolehAkun));

  const pg = q.data?.pagination;
  const shown = q.data?.data.length ?? 0;
  const from = pg && shown ? (pg.page - 1) * pg.per_page + 1 : 0;

  const ekspor = async () => {
    setMengekspor(true);
    try {
      await eksporLog({ ...base, aksi: f.aksi || undefined });
    } catch (e) {
      toast.error('Ekspor log gagal', { description: (e as Error).message });
    } finally {
      setMengekspor(false);
    }
  };

  return (
    <>
      <PageTitle
        back={{
          href: '/dashboard/arsip',
          label: 'Kembali ke arsip kepegawaian'
        }}
        title='Log aktivitas arsip'
        description='Semua dokumen yang dilihat, diunduh, atau diunggah · tidak dapat diubah'
        action={
          <TrButton
            variant='secondary'
            icon={<Lu.Download className='size-4' />}
            loading={mengekspor}
            loadingText='Mengekspor…'
            onClick={ekspor}
          >
            Ekspor log (CSV)
          </TrButton>
        }
      />

      <Panel className='flex flex-col gap-4 px-5 py-5'>
        <div className='flex w-full flex-col gap-3 lg:flex-row'>
          <Field label='Rentang tanggal' className='lg:w-auto'>
            <div className='flex items-center gap-2'>
              <TrInput
                type='date'
                aria-label='Dari tanggal'
                value={f.dari}
                max={f.sampai || undefined}
                onChange={(e) => setF({ dari: e.target.value, page: 1 })}
                className='py-2.5 text-sm'
              />
              <span className='text-ink-2'>–</span>
              <TrInput
                type='date'
                aria-label='Sampai tanggal'
                value={f.sampai}
                min={f.dari || undefined}
                onChange={(e) => setF({ sampai: e.target.value, page: 1 })}
                className='py-2.5 text-sm'
              />
            </div>
          </Field>
          {bolehAkun && (
            <Field label='Pengguna' className='lg:w-[220px]'>
              <TrSelect
                value={f.user}
                onChange={(e) => setF({ user: e.target.value, page: 1 })}
                className='py-2.5 text-sm'
              >
                <option value=''>Semua pengguna</option>
                {akun.data?.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </TrSelect>
            </Field>
          )}
          <Field label='Cari guru atau dokumen' className='flex-1'>
            <div className='relative'>
              <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
              <TrInput
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder='NIP, nama guru, atau nomor dokumen'
                className='py-2.5 pl-10 text-sm'
              />
            </div>
          </Field>
        </div>
        <div className='flex flex-wrap items-center gap-2' role='tablist'>
          <span className='text-ink-2 text-xs'>Aksi:</span>
          {aksiOpts.map((a, i) => {
            const active = a === f.aksi;
            const n = hitung[i]?.data?.pagination.total;
            return (
              <button
                key={a || 'semua'}
                type='button'
                role='tab'
                aria-selected={active}
                onClick={() => setF({ aksi: a, page: 1 })}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] leading-[1.4] font-medium transition-colors',
                  active
                    ? 'border-action bg-selected text-action'
                    : 'border-line bg-surface text-ink hover:bg-sunken'
                )}
              >
                {a ? AKSI_LABEL[a] : 'Semua'}
                {n !== undefined && <span className='text-ink-2 text-xs font-normal'>{n}</span>}
              </button>
            );
          })}
        </div>
      </Panel>

      {q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : (
        <TrTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(l, i) => `${l.waktu}-${l.arsip_id}-${i}`}
          loading={q.isLoading}
          empty={
            <EmptyState
              icon={<Lu.History className='size-5' />}
              title='Belum ada aktivitas'
              description='Aktivitas melihat, mengunduh, dan mengunggah dokumen arsip akan tercatat di sini.'
            />
          }
        />
      )}

      {pg && pg.total > 0 && (
        <div className='flex w-full flex-wrap items-center gap-3'>
          <TableFooter>
            Menampilkan {from}–{from + shown - 1} dari {pg.total} aktivitas
          </TableFooter>
          <div className='flex-1' />
          <TrButton
            variant='secondary'
            disabled={pg.page <= 1}
            onClick={() => setF({ page: pg.page - 1 })}
          >
            Sebelumnya
          </TrButton>
          <TrButton
            variant='secondary'
            disabled={pg.page >= pg.max_page}
            onClick={() => setF({ page: pg.page + 1 })}
          >
            Berikutnya
            <Lu.ChevronRight className='size-4' />
          </TrButton>
        </div>
      )}
    </>
  );
}
