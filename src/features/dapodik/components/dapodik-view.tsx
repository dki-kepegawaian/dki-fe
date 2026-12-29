'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  type Column,
  EmptyState,
  ErrorState,
  PageTitle,
  Pager,
  Panel,
  PanelTitle,
  PersonCell,
  RowLink,
  Skeleton,
  TrButton,
  TrTable,
  FilterChips
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError, apiDownload } from '@/lib/api';
import { tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import { layananQuery, ringkasanQuery, tiketListQuery } from '../api/queries';
import type { DapodikStatus, Tiket } from '../api/types';
import { KelolaLayananDialog } from './kelola-layanan';
import { selisihHari, tiketFinal } from './shared';

export function DapodikView() {
  const { data: me, isLoading } = useMe();
  if (isLoading || !me) return null;
  return me.role === 'operator_sekolah' ? (
    <PilihLayanan />
  ) : (
    <AntreanTiket sudin={me.sudin_nama} staf={me.role === 'staf_sudin'} />
  );
}

/* ---------------------------------------------------------------- DP1 · Operator */

function PilihLayanan() {
  const router = useRouter();
  const layanan = useQuery(layananQuery());
  const pilihan = (layanan.data ?? []).filter((l) => l.aktif);
  const [dipilih, setDipilih] = React.useState('');
  const jenis = dipilih || (pilihan[0]?.kode ?? '');
  const [page, setPage] = React.useState(1);
  const list = useQuery(tiketListQuery({ page, per_page: 10 }));
  const perluInfo = useQuery(tiketListQuery({ status: 'perlu_info_tambahan', per_page: 1 }));
  // Radiogroup: hanya pilihan aktif yang masuk urutan Tab; panah memindahkan pilihan.
  const pindah = (e: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    const geser = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!geser) return;
    e.preventDefault();
    const n = (i + geser + pilihan.length) % pilihan.length;
    setDipilih(pilihan[n].kode);
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };
  const tindakan = perluInfo.data?.data[0];

  const columns: Column<Tiket>[] = [
    { key: 'nomor', header: 'Nomor tiket', width: 130, cell: (t) => t.nomor },
    { key: 'jenis', header: 'Jenis layanan', width: 220, cell: (t) => t.jenis_label },
    { key: 'dikirim', header: 'Dikirim', width: 110, cell: (t) => tgl(t.created_at) },
    {
      key: 'status',
      header: 'Status',
      width: 170,
      cell: (t) => <StatusBadge modul='dapodik' status={t.status} />
    },
    {
      key: 'aksi',
      header: '',
      width: 'flex',
      align: 'right',
      cell: (t) => <RowLink href={`/dashboard/dapodik/${t.id}`}>Buka</RowLink>
    }
  ];

  return (
    <>
      <PageTitle
        title='Ajukan layanan Dapodik'
        description='Pilih jenis layanan, lalu pantau tiket sekolah Anda.'
      />

      {tindakan && (
        <Link
          href={`/dashboard/dapodik/${tindakan.id}`}
          className='bg-st-tindakan-bg text-st-tindakan-fg flex w-full items-start gap-3 rounded-[14px] px-[18px] py-3.5 hover:opacity-90'
        >
          <Lu.CircleAlert className='mt-px size-5 shrink-0' />
          <span className='flex min-w-0 flex-col gap-1 leading-[1.4]'>
            <span className='text-sm font-semibold'>Lengkapi info tiket {tindakan.nomor}</span>
            <span className='text-[13px]'>{tindakan.permintaan_info}</span>
          </span>
        </Link>
      )}

      <Panel className='flex flex-col gap-4'>
        <PanelTitle>Pilih jenis layanan</PanelTitle>
        {layanan.isError && (
          <ErrorState message={layanan.error.message} onRetry={() => layanan.refetch()} />
        )}
        {layanan.isLoading && <Skeleton className='h-[180px] w-full rounded-[14px]' />}
        <div
          className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3'
          role='radiogroup'
          aria-label='Jenis layanan'
        >
          {pilihan.map((j, i) => {
            const active = j.kode === jenis;
            return (
              <button
                key={j.kode}
                type='button'
                role='radio'
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(e) => pindah(e, i)}
                onClick={() => setDipilih(j.kode)}
                className={cn(
                  'flex cursor-pointer flex-col gap-2 rounded-[14px] p-4 text-left transition-colors',
                  active
                    ? 'bg-selected border-focus border-2 p-[15px]'
                    : 'bg-surface border-control hover:bg-sunken border'
                )}
              >
                <span className='flex items-start gap-2.5'>
                  <span
                    className={cn(
                      'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2',
                      active ? 'border-ink' : 'border-control'
                    )}
                  >
                    {active && <span className='bg-ink size-2 rounded-full' />}
                  </span>
                  <span className='text-ink text-sm leading-[1.4] font-semibold'>{j.label}</span>
                </span>
                <span className='text-ink-2 text-xs leading-[1.4]'>{j.deskripsi}</span>
              </button>
            );
          })}
        </div>
        <div className='flex justify-end'>
          <TrButton
            disabled={!jenis}
            onClick={() => router.push(`/dashboard/dapodik/ajukan?layanan=${jenis}`)}
          >
            Lanjut isi formulir
            <Lu.ChevronRight className='size-4' />
          </TrButton>
        </div>
      </Panel>

      <div className='flex w-full flex-col gap-3'>
        <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>Tiket saya</h2>
        {list.isError ? (
          <Panel>
            <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
          </Panel>
        ) : (
          <TrTable
            columns={columns}
            rows={list.data?.data}
            rowKey={(t) => t.id}
            loading={list.isLoading}
            empty={
              <EmptyState
                icon={<Lu.Ticket className='size-5' />}
                title='Belum ada tiket'
                description='Tiket yang Anda kirim ke admin Dapodik Sudin akan muncul di sini.'
              />
            }
            footer={
              list.data && list.data.pagination.max_page > 1 ? (
                <Pager
                  page={page}
                  maxPage={list.data.pagination.max_page}
                  total={list.data.pagination.total}
                  shown={list.data.data.length}
                  onPage={setPage}
                />
              ) : undefined
            }
          />
        )}
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- DP3 · Staf Sudin */

type Saring = 'semua' | DapodikStatus;

const SARING_LABEL: Record<Saring, string> = {
  semua: 'Semua',
  baru: 'Baru',
  perlu_info_tambahan: 'Perlu Info Tambahan',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan'
};

function TenggatCell({ t }: { t: Tiket }) {
  const hari = selisihHari(t.tenggat);
  const aktif = !tiketFinal(t);
  const label =
    aktif && hari < 0
      ? `${tgl(t.tenggat).replace(/ \d{4}$/, '')} · lewat ${-hari} hari`
      : aktif && hari === 0
        ? `${tgl(t.tenggat).replace(/ \d{4}$/, '')} · hari ini`
        : tgl(t.tenggat);
  return (
    <div className='flex flex-col gap-0.5 leading-[1.4]'>
      <p className={cn('text-[13px]', aktif && hari <= 0 ? 'text-st-ditolak-fg' : 'text-ink')}>
        {label}
      </p>
      <p className='text-ink-2 text-xs'>Masuk {tgl(t.created_at)}</p>
    </div>
  );
}

function AntreanTiket({ sudin, staf }: { sudin?: string; staf: boolean }) {
  const [q, setQ] = useQueryStates(
    {
      status: parseAsString.withDefault('baru'),
      search: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const [cari, setCari] = React.useState(q.search);
  React.useEffect(() => {
    const id = setTimeout(() => {
      if (cari !== q.search) setQ({ search: cari || null, page: null });
    }, 350);
    return () => clearTimeout(id);
  }, [cari, q.search, setQ]);

  const saring = (Object.keys(SARING_LABEL) as Saring[]).includes(q.status as Saring)
    ? (q.status as Saring)
    : 'baru';
  const ringkasan = useQuery(ringkasanQuery());
  const list = useQuery(
    tiketListQuery({
      status: saring === 'semua' ? undefined : saring,
      search: q.search || undefined,
      page: q.page,
      per_page: 10,
      urut: 'tenggat'
    })
  );
  const [unduh, setUnduh] = React.useState(false);
  const [kelola, setKelola] = React.useState(false);

  const r = ringkasan.data ?? {};
  const total =
    (r.baru ?? 0) + (r.perlu_info_tambahan ?? 0) + (r.selesai ?? 0) + (r.dibatalkan ?? 0);
  const count = (s: Saring) => (ringkasan.data ? (s === 'semua' ? total : (r[s] ?? 0)) : undefined);
  const jatuh = (list.data?.data ?? []).filter(
    (t) => !tiketFinal(t) && selisihHari(t.tenggat) <= 0
  );

  const columns: Column<Tiket>[] = [
    {
      key: 'tiket',
      header: 'Tiket',
      width: 235,
      cell: (t) => (
        <div className='flex flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-[13px]'>{t.nomor}</p>
          <p className='text-ink-2 text-xs'>{t.jenis_label}</p>
        </div>
      )
    },
    {
      key: 'sekolah',
      header: 'Sekolah',
      width: 'flex',
      cell: (t) => <PersonCell large name={t.sekolah?.nama} sub={t.sekolah?.kecamatan} />
    },
    {
      key: 'status',
      header: 'Status',
      width: 176,
      cell: (t) => <StatusBadge modul='dapodik' status={t.status} />
    },
    { key: 'tenggat', header: 'Tenggat', width: 200, cell: (t) => <TenggatCell t={t} /> },
    {
      key: 'aksi',
      header: '',
      width: 90,
      align: 'right',
      cell: (t) => (
        <RowLink href={`/dashboard/dapodik/${t.id}`}>
          {staf && !tiketFinal(t) ? 'Tinjau' : 'Buka'}
        </RowLink>
      )
    }
  ];

  const unduhRekap = async () => {
    setUnduh(true);
    try {
      await apiDownload('/api/dasbor/pengajuan/ekspor', 'rekap-layanan-dapodik.csv', {
        modul: 'dapodik'
      });
    } catch (e) {
      toast.error('Rekap gagal diunduh', {
        description: e instanceof ApiError ? e.message : undefined
      });
    } finally {
      setUnduh(false);
    }
  };

  const pg = list.data?.pagination;

  return (
    <>
      <PageTitle
        title='Tinjau tiket Dapodik'
        description={`Admin Dapodik · Sudin ${sudin ?? ''}`.trim()}
        action={
          <>
            {staf && (
              <TrButton
                variant='secondary'
                icon={<Lu.Settings2 className='size-4' />}
                onClick={() => setKelola(true)}
              >
                Kelola layanan
              </TrButton>
            )}
            <TrButton
              variant='secondary'
              loading={unduh}
              loadingText='Mengunduh…'
              icon={<Lu.Download className='size-4' />}
              onClick={unduhRekap}
            >
              Unduh rekap
            </TrButton>
          </>
        }
      />
      <KelolaLayananDialog open={kelola} onOpenChange={setKelola} />

      <div className='flex w-full flex-wrap items-center gap-3'>
        <FilterChips
          options={(Object.keys(SARING_LABEL) as Saring[]).map((s) => ({
            value: s,
            label: SARING_LABEL[s],
            count: count(s)
          }))}
          value={saring}
          onChange={(v) => setQ({ status: v, page: null })}
          className='flex-1'
        />
        <label className='bg-surface border-control focus-within:border-focus flex h-9 w-full items-center gap-2 rounded-[10px] border px-3.5 sm:w-[288px]'>
          <Lu.Search className='text-ink-2 size-4 shrink-0' />
          <span className='sr-only'>Cari tiket</span>
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder='Nomor tiket atau nama sekolah'
            className='text-ink placeholder:text-ink-3 w-full bg-transparent text-sm outline-none'
          />
        </label>
      </div>

      {jatuh.length > 0 && (
        <div className='bg-st-tindakan-bg text-st-tindakan-fg flex w-full items-start gap-3 rounded-[14px] px-[18px] py-3.5'>
          <Lu.CircleAlert className='mt-px size-5 shrink-0' />
          <div className='flex flex-col gap-1 leading-[1.4]'>
            <p className='text-sm font-semibold'>{jatuh.length} tiket jatuh tenggat</p>
            <p className='text-[13px]'>
              Tinjau{' '}
              {jatuh
                .map((t) => t.nomor)
                .join(', ')
                .replace(/, ([^,]*)$/, ' dan $1')}{' '}
              lebih dulu.
            </p>
          </div>
        </div>
      )}

      {list.isError ? (
        <Panel>
          <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
        </Panel>
      ) : (
        <TrTable
          columns={columns}
          rows={list.data?.data}
          rowKey={(t) => t.id}
          loading={list.isLoading}
          empty={
            <EmptyState
              icon={<Lu.Ticket className='size-5' />}
              title={q.search ? 'Tiket tidak ditemukan' : 'Tidak ada tiket di sini'}
              description={
                q.search
                  ? 'Periksa nomor tiket atau nama sekolah, lalu cari lagi.'
                  : 'Tiket dari operator sekolah di wilayah Anda akan muncul di sini.'
              }
            />
          }
        />
      )}

      {pg && pg.total > 0 && (
        <div className='flex w-full flex-wrap items-center gap-3'>
          <p className='text-ink-2 flex-1 text-xs leading-[1.4]'>
            {pg.total} tiket{saring === 'semua' ? '' : ` ${SARING_LABEL[saring]}`} · urut menurut
            tenggat
          </p>
          {pg.max_page > 1 && (
            <>
              <TrButton
                variant='secondary'
                disabled={q.page <= 1}
                onClick={() => setQ({ page: q.page - 1 })}
              >
                Sebelumnya
              </TrButton>
              <TrButton
                variant='secondary'
                disabled={q.page >= pg.max_page}
                onClick={() => setQ({ page: q.page + 1 })}
              >
                Berikutnya
              </TrButton>
            </>
          )}
        </div>
      )}
    </>
  );
}
