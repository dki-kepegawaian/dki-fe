'use client';

// P6 Status Pensiun Sekolah (operator sekolah).

import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from 'nuqs';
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
  StatCard,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { apiDownload } from '@/lib/api';
import { nip, tgl, tglJam } from '@/lib/format';
import { KAMUS_STATUS } from '@/lib/status';
import { pensiunDetailQuery, pensiunListQuery, ringkasanPensiunQuery } from '../api/queries';
import type { Dokumen, Pensiun, PensiunStatus } from '../api/types';
import { LinkButton, nipLabel, pesanGalat, tmtLabel } from './shared';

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
            {[p.nomor, nipLabel(p.pendidik?.nip), `diajukan ${tglJam(p.created_at)}`]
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

/** Tahap yang dilalui tiap pengajuan; yang perlu perbaikan punya kartu sendiri di atas. */
const TAHAP: { status: PensiunStatus; hint: string }[] = [
  { status: 'diajukan', hint: 'Menunggu verifikasi Sudin' },
  { status: 'terverifikasi', hint: 'Berkas valid, menunggu dikirim ke BKD' },
  { status: 'diusulkan_ke_bkd', hint: 'Menunggu SK pensiun dari BKD' },
  { status: 'selesai', hint: 'SK pensiun bisa diunduh' }
];

export function StatusSekolah() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [{ status, page }, setQ] = useQueryStates(
    {
      status: parseAsStringLiteral(TAHAP.map((t) => t.status)),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const ringkasan = useQuery(ringkasanPensiunQuery());
  const perbaikan = useQuery(pensiunListQuery({ status: 'perlu_perbaikan', per_page: 50 }));
  const list = useQuery(
    pensiunListQuery({ status: status ?? undefined, page, per_page: PER_PAGE })
  );
  // Prefetch detail kartu perbaikan sekaligus (berkas tidak valid + catatan).
  useQueries({
    queries: (perbaikan.data?.data ?? []).map((p) => pensiunDetailQuery(p.id))
  });

  const r = ringkasan.data;
  const aktif = r
    ? r.diajukan + r.perlu_perbaikan + r.terverifikasi + r.diusulkan_ke_bkd
    : undefined;
  const rows = list.data?.data;

  const columns: Column<Pensiun>[] = [
    { key: 'nomor', header: 'Nomor', width: 160, cell: (p) => p.nomor },
    {
      key: 'guru',
      header: 'Guru',
      width: 300,
      cell: (p) => <PersonCell large name={p.pendidik?.nama} sub={nip(p.pendidik?.nip)} />
    },
    { key: 'diajukan', header: 'Diajukan', width: 170, cell: (p) => tglJam(p.created_at) },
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
      <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        {TAHAP.map((t) => (
          <StatCard
            key={t.status}
            label={KAMUS_STATUS.pensiun[t.status].label}
            value={r?.[t.status] ?? '—'}
            hint={t.hint}
            active={status === t.status}
            onClick={() => setQ({ status: status === t.status ? null : t.status, page: null })}
          />
        ))}
      </div>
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
            status ? (
              <EmptyState
                icon={<Lu.Briefcase className='size-5' />}
                title='Tidak ada pengajuan di tahap ini'
                description='Klik lagi kartu yang aktif untuk melihat semua pengajuan.'
              />
            ) : (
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
            )
          }
          footer={
            pg && pg.total > PER_PAGE ? (
              <Pager
                page={pg.page}
                maxPage={pg.max_page}
                total={pg.total}
                shown={rows?.length ?? 0}
                onPage={(n) => setQ({ page: n })}
              />
            ) : undefined
          }
        />
      )}
    </>
  );
}
