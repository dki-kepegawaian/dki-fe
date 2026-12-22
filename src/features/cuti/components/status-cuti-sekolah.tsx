'use client';

// C6 Status Cuti Sekolah (operator_sekolah). Mobile acuan: M4.

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Crumb } from '@/components/teralur/app-shell';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  type Column,
  EmptyState,
  ErrorState,
  PageTitle,
  PersonCell,
  RowLink,
  TableFooter,
  TrButton,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { apiDownload } from '@/lib/api';
import { nip } from '@/lib/format';
import { cn } from '@/lib/utils';
import { cutiListQuery, ringkasanCutiQuery } from '../api/queries';
import { getCuti } from '../api/service';
import type { Cuti, StatusCuti } from '../api/types';
import { jenisLabel, tanggalCuti } from '../utils';
import { pesanGalat } from './shared';

const TAB = {
  semua: { label: 'Semua', status: undefined },
  perbaikan: { label: 'Perlu Perbaikan', status: 'perlu_perbaikan' },
  proses: {
    label: 'Dalam proses',
    status: 'diajukan,menunggu_surat_fisik,diproses_sudin'
  },
  selesai: { label: 'Selesai', status: 'disetujui,ditolak,dibatalkan' }
} as const;
type TabKey = keyof typeof TAB;

const LANGKAH = 10;
const MAKS_BARIS = 1000; // batas per_page server
const TAHUN_INI = new Date().getFullYear();

function useDebounced<T>(v: T, ms = 350) {
  const [d, setD] = React.useState(v);
  React.useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

function UnduhSuratIzin({ id }: { id: string }) {
  const [busy, setBusy] = React.useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const c = await getCuti(id);
      if (!c.surat_izin) throw new Error('Surat izin belum tersedia.');
      await apiDownload(c.surat_izin.url, c.surat_izin.nama_asli || `Surat_izin_${c.nomor}.pdf`);
    } catch (e) {
      toast.error('Gagal mengunduh surat izin', { description: pesanGalat(e) });
    } finally {
      setBusy(false);
    }
  };
  return busy ? (
    <span className='text-ink-2 inline-flex items-center gap-1.5 px-1 py-1.5 text-[13px]'>
      <Lu.LoaderCircle className='size-3.5 animate-spin' />
      Mengunduh…
    </span>
  ) : (
    <RowLink onClick={run}>Unduh surat izin</RowLink>
  );
}

function RingkasCard({ n, status }: { n: number | string; status: StatusCuti }) {
  return (
    <div className='bg-surface border-line flex min-w-0 flex-1 flex-col items-start gap-3 rounded-[14px] border p-5'>
      <p className='text-ink text-[28px] leading-[1.2] font-semibold'>{n}</p>
      <StatusBadge modul='cuti' status={status} />
    </div>
  );
}

export function StatusCutiSekolah() {
  const router = useRouter();
  const { data: me } = useMe();
  const [{ tab, search }, setQ] = useQueryStates(
    {
      tab: parseAsString.withDefault('semua'),
      search: parseAsString.withDefault('')
    },
    { shallow: true }
  );
  const [cari, setCari] = React.useState(search);
  const cariD = useDebounced(cari);
  React.useEffect(() => {
    if (cariD !== search) setQ({ search: cariD || null });
  }, [cariD, search, setQ]);

  const [perPage, setPerPage] = React.useState(LANGKAH);
  const tabKey: TabKey = tab in TAB ? (tab as TabKey) : 'semua';

  const ringkasan = useQuery(ringkasanCutiQuery());
  const perbaikan = useQuery(cutiListQuery({ status: 'perlu_perbaikan', per_page: 1 }));
  const list = useQuery(
    cutiListQuery({
      status: TAB[tabKey].status,
      search: search || undefined,
      per_page: perPage
    })
  );

  const r = ringkasan.data ?? {};
  const nPerbaikan = r.perlu_perbaikan ?? 0;
  const contoh = perbaikan.data?.data[0];

  const columns: Column<Cuti>[] = [
    { key: 'nomor', header: 'Nomor', width: 130, cell: (c) => c.nomor },
    {
      key: 'guru',
      header: 'Guru',
      width: 250,
      cell: (c) => <PersonCell large name={c.pendidik?.nama ?? '—'} sub={nip(c.pendidik?.nip)} />
    },
    {
      key: 'jenis',
      header: 'Jenis & tanggal',
      width: 200,
      cell: (c) => (
        <div className='flex flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-sm font-medium'>{jenisLabel(c.jenis)}</p>
          <p className='text-ink-2 text-xs'>{tanggalCuti(c)}</p>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 260,
      cell: (c) => (
        <div className='flex flex-col items-start gap-2'>
          <StatusBadge modul='cuti' status={c.status} />
          {c.status === 'perlu_perbaikan' && c.catatan_perbaikan && (
            <div className='bg-st-tindakan-bg text-st-tindakan-fg flex max-w-[240px] flex-col gap-0.5 rounded-[8px] px-2.5 py-2 text-xs leading-[1.4]'>
              <span className='font-semibold'>Catatan Sudin</span>
              <span>{c.catatan_perbaikan}</span>
            </div>
          )}
        </div>
      )
    },
    {
      key: 'aksi',
      header: <span className='w-full text-right'>Aksi</span>,
      width: 'flex',
      align: 'right',
      cell: (c) =>
        c.status === 'perlu_perbaikan' ? (
          <RowLink href={`/dashboard/cuti/${c.id}`}>Perbaiki</RowLink>
        ) : c.status === 'disetujui' ? (
          <UnduhSuratIzin id={c.id} />
        ) : (
          <RowLink href={`/dashboard/cuti/${c.id}`}>Buka</RowLink>
        )
    }
  ];

  const p = list.data?.pagination;
  const shown = list.data?.data.length ?? 0;

  return (
    <>
      <Crumb trail='Cuti / Status pengajuan' />
      <PageTitle
        title='Status cuti sekolah'
        description={`${me?.sekolah_nama ?? 'Sekolah Anda'} · ${TAHUN_INI}`}
        action={
          <TrButton
            size='lg'
            className='py-2.5 text-sm'
            onClick={() => router.push('/dashboard/cuti/ajukan')}
            icon={<Lu.Plus className='size-4' />}
          >
            Ajukan cuti
          </TrButton>
        }
      />

      {nPerbaikan > 0 && (
        <Callout tone='warning' title={`${nPerbaikan} pengajuan perlu perbaikan`}>
          {nPerbaikan === 1 && contoh
            ? `Perbaiki ${contoh.nomor} sesuai catatan Sudin.`
            : 'Perbaiki sesuai catatan Sudin, lalu kirim ulang.'}
        </Callout>
      )}

      <div className='flex w-full flex-col gap-4 md:flex-row'>
        <RingkasCard n={ringkasan.isLoading ? '…' : nPerbaikan} status='perlu_perbaikan' />
        <RingkasCard
          n={ringkasan.isLoading ? '…' : (r.menunggu_surat_fisik ?? 0)}
          status='menunggu_surat_fisik'
        />
        <RingkasCard
          n={ringkasan.isLoading ? '…' : (r.diajukan ?? 0) + (r.diproses_sudin ?? 0)}
          status='diproses_sudin'
        />
      </div>

      <div className='flex w-full flex-wrap items-center gap-2'>
        <div className='flex flex-wrap items-center gap-2' role='tablist'>
          {(Object.keys(TAB) as TabKey[]).map((k) => {
            const active = k === tabKey;
            return (
              <button
                key={k}
                type='button'
                role='tab'
                aria-selected={active}
                onClick={() => {
                  setPerPage(LANGKAH);
                  setQ({ tab: k === 'semua' ? null : k });
                }}
                className={cn(
                  'cursor-pointer rounded-full border px-3.5 py-2 text-[13px] leading-[1.4] font-medium whitespace-nowrap transition-colors',
                  active
                    ? 'bg-selected border-action text-action'
                    : 'bg-surface border-line text-ink hover:bg-sunken'
                )}
              >
                {TAB[k].label}
              </button>
            );
          })}
        </div>
        <div className='flex-1' />
        <label className='bg-surface border-line flex w-full items-center gap-2 rounded-full border px-3.5 py-2 sm:w-[204px]'>
          <Lu.Search className='text-ink-2 size-4 shrink-0' />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            aria-label='Cari nama atau nomor'
            placeholder='Cari nama atau nomor'
            className='text-ink placeholder:text-ink-3 w-full bg-transparent text-[13px] outline-none'
          />
        </label>
      </div>

      {list.isError ? (
        <div className='bg-surface border-line w-full rounded-[14px] border'>
          <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
        </div>
      ) : (
        <TrTable
          columns={columns}
          rows={list.data?.data}
          rowKey={(c) => c.id}
          loading={list.isLoading}
          empty={
            search ? (
              <EmptyState
                icon={<Lu.Search className='size-5' />}
                title={`Tidak ada hasil untuk '${search}'`}
                description='Periksa ejaan nama, atau cari dengan nomor registrasi.'
                action={
                  <TrButton variant='secondary' size='sm' onClick={() => setCari('')}>
                    Hapus pencarian
                  </TrButton>
                }
              />
            ) : (
              <EmptyState
                icon={<Lu.CalendarDays className='size-5' />}
                title='Belum ada pengajuan cuti'
                description={`Pengajuan cuti guru ${me?.sekolah_nama ?? 'sekolah Anda'} akan tampil di sini.`}
                action={
                  <TrButton
                    size='sm'
                    onClick={() => router.push('/dashboard/cuti/ajukan')}
                    icon={<Lu.Plus className='size-3.5' />}
                  >
                    Ajukan cuti
                  </TrButton>
                }
              />
            )
          }
        />
      )}

      {p && p.total > 0 && (
        <div className='flex w-full items-center gap-3'>
          <TableFooter>
            Menampilkan {shown} dari {p.total} pengajuan
          </TableFooter>
          <div className='flex-1' />
          {shown < p.total && perPage < MAKS_BARIS && (
            <TrButton
              variant='secondary'
              loading={list.isFetching}
              loadingText='Memuat…'
              onClick={() => setPerPage((n) => n + LANGKAH)}
            >
              Muat lebih banyak
            </TrButton>
          )}
        </div>
      )}
    </>
  );
}
