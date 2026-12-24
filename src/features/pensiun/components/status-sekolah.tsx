'use client';

// P6 Status Pensiun Sekolah (operator sekolah).

import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { parseAsInteger, useQueryState } from 'nuqs';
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
  PersonCell,
  RowLink,
  Skeleton,
  TrButton,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { apiDownload } from '@/lib/api';
import { nip, tgl, tglPanjang } from '@/lib/format';
import { cn } from '@/lib/utils';
import { pensiunDetailQuery, pensiunListQuery, ringkasanPensiunQuery } from '../api/queries';
import type { Dokumen, Pensiun } from '../api/types';
import { LinkButton, nipLabel, pangkatGol, pesanGalat, tmtLabel } from './shared';

const PER_PAGE = 20;

export function unduhSk(sk: Dokumen) {
  apiDownload(sk.url, sk.nama_asli).catch((e) =>
    toast.error('Gagal mengunduh SK', { description: pesanGalat(e) })
  );
}

function KartuPerbaikan({ p }: { p: Pensiun }) {
  const detail = useQuery(pensiunDetailQuery(p.id));
  const salah = (detail.data?.berkas ?? []).filter((b) => b.valid === false);
  const dinilai = salah
    .map((b) => b.dinilai_at)
    .filter(Boolean)
    .sort()
    .at(-1);
  const n = p.berkas_tidak_valid;
  return (
    <Panel className='flex flex-col gap-4 p-5'>
      <div className='flex items-start gap-3'>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-sm font-semibold'>{p.pendidik?.nama}</p>
          <p className='text-ink-2 text-xs'>
            {[p.nomor, nipLabel(p.pendidik?.nip), `diajukan ${tgl(p.created_at)}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <StatusBadge modul='pensiun' status={p.status} />
      </div>
      <div className='bg-st-tindakan-bg flex flex-col gap-3 rounded-[12px] px-4 py-3.5'>
        <p className='text-st-tindakan-fg text-sm leading-[1.4] font-semibold'>
          {n} berkas tidak valid menurut Sudin
          {dinilai ? ` (dinilai ${tgl(dinilai)})` : ''}
        </p>
        {detail.isPending ? (
          <Skeleton className='h-2.5 w-[240px]' />
        ) : (
          <ul className='flex flex-col gap-2.5'>
            {salah.map((b) => (
              <li key={b.jenis} className='flex items-start gap-2.5'>
                <Lu.X className='text-st-ditolak-fg mt-0.5 size-4 shrink-0' />
                <div className='flex flex-col leading-[1.4]'>
                  <span className='text-ink text-[13px] font-medium'>{b.label}</span>
                  <span className='text-ink-2 text-xs'>{b.catatan}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className='flex flex-wrap items-center gap-2'>
        <LinkButton
          href={`/dashboard/pensiun/${p.id}`}
          variant='secondary'
          size='lg'
          className='font-medium'
          icon={<Lu.Eye className='size-[18px]' />}
        >
          Lihat detail
        </LinkButton>
        <LinkButton
          href={`/dashboard/pensiun/${p.id}/berkas`}
          size='lg'
          className='font-medium'
          icon={<Lu.Upload className='size-[18px]' />}
        >
          Unggah ulang {n} berkas
        </LinkButton>
      </div>
    </Panel>
  );
}

const TAHAP = ['Diajukan', 'Terverifikasi', 'Diusulkan ke BKD', 'SK terbit', 'Selesai'];
const CAPAI: Record<Pensiun['status'], number> = {
  diajukan: 0,
  perlu_perbaikan: 0,
  terverifikasi: 1,
  diusulkan_ke_bkd: 2,
  selesai: 4,
  dibatalkan: -1
};

/** Stepper horizontal 5 tahap (P6). */
export function TahapPensiun({ status }: { status: Pensiun['status'] }) {
  const capai = CAPAI[status];
  return (
    <ol className='grid grid-cols-5 gap-0'>
      {TAHAP.map((t, i) => {
        const done = i <= capai;
        return (
          <li key={t} className='flex flex-col gap-2'>
            <div className='flex items-center'>
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full',
                  done ? 'bg-st-selesai-bg text-st-selesai-fg' : 'bg-sunken text-ink-3'
                )}
              >
                {done ? (
                  <Lu.Check className='size-3.5' strokeWidth={2.5} />
                ) : (
                  <span className='text-xs'>{i + 1}</span>
                )}
              </span>
              {i < TAHAP.length - 1 && (
                <span
                  className={cn('mx-1 h-0.5 flex-1', i < capai ? 'bg-st-selesai-fg' : 'bg-line')}
                />
              )}
            </div>
            <span
              className={cn(
                'text-[13px] leading-[1.4]',
                done ? 'text-ink font-medium' : 'text-ink-3'
              )}
            >
              {t}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function KartuBerjalan({ p }: { p: Pensiun }) {
  // Item daftar tidak memuat dokumen SK; ambil dari detail.
  const detail = useQuery({
    ...pensiunDetailQuery(p.id),
    enabled: p.status === 'selesai' && !p.sk
  });
  const sk = p.sk ?? detail.data?.sk;
  return (
    <Panel className='flex flex-col gap-5'>
      <div className='flex items-start gap-3'>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-sm font-semibold'>{p.pendidik?.nama}</p>
          <p className='text-ink-2 text-xs'>
            {[p.nomor, nipLabel(p.pendidik?.nip), pangkatGol(p.pendidik)]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <StatusBadge modul='pensiun' status={p.status} />
      </div>
      <div className='overflow-x-auto'>
        <div className='min-w-[520px]'>
          <TahapPensiun status={p.status} />
        </div>
      </div>
      {p.status === 'selesai' && sk ? (
        <div className='bg-sunken flex flex-wrap items-center gap-4 rounded-[12px] px-6 py-4'>
          <Lu.FileText className='text-action size-5 shrink-0' />
          <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
            <p className='text-ink text-sm font-medium'>SK pensiun No. {p.nomor_sk}</p>
            <p className='text-ink-2 text-xs'>TMT pensiun {tglPanjang(p.tmt_pensiun)}</p>
          </div>
          <TrButton
            size='lg'
            className='font-medium'
            icon={<Lu.Download className='size-[18px]' />}
            onClick={() => unduhSk(sk)}
          >
            Unduh SK pensiun
          </TrButton>
        </div>
      ) : (
        <div className='bg-sunken flex items-center gap-4 rounded-[12px] px-6 py-4'>
          <Lu.CalendarDays className='text-action size-5 shrink-0' />
          <p className='text-ink text-sm font-medium'>TMT pensiun {tmtLabel(p, true)}</p>
        </div>
      )}
    </Panel>
  );
}

export function StatusSekolah() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [page, setPage] = useQueryState(
    'page',
    parseAsInteger.withDefault(1).withOptions({ shallow: true })
  );
  const ringkasan = useQuery(ringkasanPensiunQuery());
  const perbaikan = useQuery(pensiunListQuery({ status: 'perlu_perbaikan', per_page: 50 }));
  const list = useQuery(pensiunListQuery({ page, per_page: PER_PAGE }));
  // Prefetch detail kartu perbaikan sekaligus (berkas tidak valid + catatan).
  useQueries({
    queries: (perbaikan.data?.data ?? []).map((p) => pensiunDetailQuery(p.id))
  });

  const r = ringkasan.data;
  const aktif = r
    ? r.diajukan + r.perlu_perbaikan + r.terverifikasi + r.diusulkan_ke_bkd
    : undefined;
  const rows = list.data?.data;
  const sorotan =
    rows?.find((p) => p.status === 'selesai') ??
    rows?.find((p) => p.status !== 'perlu_perbaikan' && p.status !== 'dibatalkan');

  const columns: Column<Pensiun>[] = [
    { key: 'nomor', header: 'Nomor', width: 160, cell: (p) => p.nomor },
    {
      key: 'guru',
      header: 'Guru',
      width: 360,
      cell: (p) => <PersonCell large name={p.pendidik?.nama} sub={nip(p.pendidik?.nip)} />
    },
    { key: 'tmt', header: 'TMT pensiun', width: 180, cell: (p) => tmtLabel(p) },
    {
      key: 'status',
      header: 'Status',
      width: 'flex',
      cell: (p) => <StatusBadge modul='pensiun' status={p.status} />
    },
    {
      key: 'aksi',
      header: 'Aksi',
      width: 170,
      align: 'right',
      cell: (p) =>
        p.status === 'perlu_perbaikan' ? (
          <RowLink href={`/dashboard/pensiun/${p.id}/berkas`}>Perbaiki</RowLink>
        ) : p.status === 'selesai' ? (
          <div className='flex items-center justify-end gap-3'>
            <RowLink
              onClick={() =>
                qc
                  .fetchQuery(pensiunDetailQuery(p.id))
                  .then((d) => d.sk && unduhSk(d.sk))
                  .catch((e) => toast.error('Gagal mengunduh SK', { description: pesanGalat(e) }))
              }
            >
              Unduh SK
            </RowLink>
            <RowLink href={`/dashboard/pensiun/${p.id}`}>Buka</RowLink>
          </div>
        ) : (
          <RowLink href={`/dashboard/pensiun/${p.id}`}>Buka</RowLink>
        )
    }
  ];

  const pg = list.data?.pagination;

  return (
    <>
      <PageTitle
        title='Status pensiun sekolah'
        description={[me?.sekolah_nama, aktif !== undefined ? `${aktif} pengajuan aktif` : '']
          .filter(Boolean)
          .join(' · ')}
        action={
          <LinkButton
            href={'/dashboard/pensiun/ajukan'}
            variant='secondary'
            size='lg'
            className='font-medium'
            icon={<Lu.Plus className='size-5' />}
          >
            Buat pengajuan
          </LinkButton>
        }
      />
      {perbaikan.data?.data.map((p) => (
        <KartuPerbaikan key={p.id} p={p} />
      ))}
      {sorotan && (
        <>
          <h2 className='text-ink pt-1 text-lg leading-[1.4] font-semibold'>
            Selesai dan berjalan
          </h2>
          <KartuBerjalan p={sorotan} />
        </>
      )}
      {list.isError ? (
        <div className='bg-surface border-line rounded-[16px] border'>
          <ErrorState message={pesanGalat(list.error)} onRetry={() => list.refetch()} />
        </div>
      ) : (
        <TrTable
          columns={columns}
          rows={rows}
          rowKey={(p) => p.id}
          loading={list.isPending}
          empty={
            <EmptyState
              icon={<Lu.Briefcase className='size-5' />}
              title='Belum ada pengajuan pensiun'
              description='Ajukan pensiun guru dengan berkas persyaratan lengkap. Status dari Sudin muncul di sini.'
              action={
                <LinkButton
                  href={'/dashboard/pensiun/ajukan'}
                  icon={<Lu.Plus className='size-4' />}
                >
                  Buat pengajuan
                </LinkButton>
              }
            />
          }
          footer={
            pg && pg.total > PER_PAGE ? (
              <Pager
                page={pg.page}
                maxPage={pg.max_page}
                total={pg.total}
                shown={rows?.length ?? 0}
                onPage={(n) => setPage(n)}
              />
            ) : undefined
          }
        />
      )}
    </>
  );
}
