'use client';

// K1 Beranda Kenaikan Pangkat (operator sekolah).

import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  type Column,
  EmptyState,
  ErrorState,
  Panel,
  PersonCell,
  RowLink,
  Skeleton,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { nip, tgl } from '@/lib/format';
import {
  kpListQuery,
  kpMemenuhiSyaratQuery,
  kpPengaturanQuery,
  kpRingkasanQuery,
  sekolahQuery
} from '../api/queries';
import type { KenaikanPangkat, MemenuhiSyaratKP } from '../api/types';
import { golPanah, KP_BASE, KPBadge, labelPeriode, masaKerja, periodeSekarang } from './shared';

const BERJALAN = 'diajukan,perlu_perbaikan,terverifikasi,diusulkan_ke_bkd';

function Heading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className='flex w-full items-center gap-2'>
      <h2 className='text-ink flex-1 text-base leading-[1.4] font-semibold'>{children}</h2>
      {action}
    </div>
  );
}

export function PersyaratanDialog({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const q = useQuery({ ...kpPengaturanQuery(), enabled: open });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='bg-surface flex w-[480px] max-w-[calc(100%-2rem)] flex-col gap-4 rounded-[20px] p-7 sm:max-w-[480px]'>
        <DialogTitle className='text-ink text-lg leading-[1.3] font-semibold'>
          Persyaratan kenaikan pangkat
        </DialogTitle>
        <DialogDescription className='text-ink-2 text-sm'>
          Berkas berformat PDF, maks. 2 MB per berkas.
        </DialogDescription>
        {q.isLoading ? (
          <Skeleton className='h-24 w-full rounded-[12px]' />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        ) : (
          <ol className='bg-sunken flex flex-col gap-2.5 rounded-[12px] p-4'>
            {q.data?.persyaratan.map((j, i) => (
              <li key={j.kode} className='text-ink flex gap-2.5 text-sm leading-[1.4]'>
                <span className='text-ink-3 w-4 shrink-0'>{i + 1}.</span>
                {j.label}
                {!j.wajib && ' (opsional)'}
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function BerandaOperatorKP() {
  const me = useMe();
  const sekolah = useQuery(sekolahQuery(me.data?.sekolah_id ?? ''));
  const syarat = useQuery(kpMemenuhiSyaratQuery());
  const pengaturan = useQuery(kpPengaturanQuery());
  const tahun = pengaturan.data?.tahun_di_golongan ?? 4;
  const ringkasan = useQuery(kpRingkasanQuery());
  const berjalan = useQuery(kpListQuery({ status: BERJALAN, per_page: 5 }));
  const perbaikan = useQuery(kpListQuery({ status: 'perlu_perbaikan', per_page: 5 }));
  const [persyaratan, setPersyaratan] = React.useState(false);
  const { periode, batas } = periodeSekarang();
  const per = labelPeriode(periode);
  const r = ringkasan.data;
  const jumlahBerjalan = r
    ? r.diajukan + r.perlu_perbaikan + r.terverifikasi + r.diusulkan_ke_bkd
    : undefined;

  const syaratCols: Column<MemenuhiSyaratKP>[] = [
    {
      key: 'guru',
      header: 'Guru',
      width: 280,
      cell: (x) => <PersonCell large name={x.pendidik.nama} sub={nip(x.pendidik.nip)} />
    },
    {
      key: 'gol',
      header: 'Golongan',
      width: 150,
      cell: (x) => (
        <PersonCell
          name={<span className='font-normal'>{golPanah(x.golongan_lama, x.golongan_baru)}</span>}
          sub={`TMT ${tgl(x.tmt_golongan)}`}
        />
      )
    },
    {
      key: 'masa',
      header: 'Masa kerja gol.',
      width: 140,
      cell: (x) => <span className='text-sm'>{masaKerja(x.masa_kerja_golongan)}</span>
    },
    {
      key: 'aksi',
      header: '',
      align: 'right',
      width: 'flex',
      cell: (x) => (
        <Link
          href={`${KP_BASE}/ajukan?pendidik=${x.pendidik.id}`}
          className='text-action text-sm font-medium whitespace-nowrap hover:underline'
        >
          Buat pengajuan
        </Link>
      )
    }
  ];

  const berjalanCols: Column<KenaikanPangkat>[] = [
    { key: 'nomor', header: 'No. registrasi', width: 115, cell: (x) => x.nomor },
    {
      key: 'guru',
      header: 'Guru',
      width: 280,
      cell: (x) => <PersonCell large name={x.pendidik?.nama ?? '—'} sub={nip(x.pendidik?.nip)} />
    },
    {
      key: 'usulan',
      header: 'Usulan',
      width: 95,
      cell: (x) => golPanah(x.golongan_lama, x.golongan_baru)
    },
    { key: 'status', header: 'Status', width: 140, cell: (x) => <KPBadge status={x.status} /> },
    {
      key: 'aksi',
      header: '',
      align: 'right',
      width: 'flex',
      cell: (x) => (
        <RowLink href={`${KP_BASE}/${x.id}`}>
          {x.status === 'perlu_perbaikan' ? 'Perbaiki' : 'Buka'}
        </RowLink>
      )
    }
  ];

  const perluPerbaikan = perbaikan.data?.data ?? [];

  return (
    <>
      <div className='flex w-full flex-wrap items-end gap-3'>
        <div className='flex min-w-0 flex-1 flex-col gap-1'>
          <h1 className='text-ink text-[22px] leading-[1.25] font-semibold'>Kenaikan pangkat</h1>
          <p className='text-ink-2 text-[13px] leading-[1.4]'>
            {me.data?.sekolah_nama ?? sekolah.data?.nama}
            {sekolah.data?.npsn ? ` · NPSN ${sekolah.data.npsn}` : ''}
          </p>
        </div>
        <Link
          href={`${KP_BASE}/ajukan`}
          className='bg-action text-on-action hover:bg-action-hover inline-flex items-center gap-2 rounded-[9px] px-3.5 py-2 text-[13px] leading-[1.4] font-medium'
        >
          <Lu.Plus className='size-4' />
          Buat pengajuan
        </Link>
      </div>

      {/* Hero periode */}
      <div className='border-line relative flex w-full overflow-hidden rounded-[14px] border bg-surface shadow-[0_1px_2px_rgba(0,34,102,0.04)]'>
        <div className='relative z-10 flex flex-col gap-2.5 p-6'>
          <h2 className='text-ink text-lg leading-[1.3] font-semibold'>
            Periode kenaikan pangkat {per}
          </h2>
          <p className='text-ink-2 max-w-[460px] text-sm leading-[1.5]'>
            Guru yang sudah {tahun} tahun atau lebih di golongan sekarang dapat diusulkan.
          </p>
          <button
            type='button'
            onClick={() => setPersyaratan(true)}
            className='text-action inline-flex w-fit cursor-pointer items-center gap-1.5 text-sm font-medium hover:underline'
          >
            Lihat persyaratan
            <Lu.ChevronRight className='size-4' />
          </button>
          <div className='flex flex-wrap gap-7 pt-1'>
            <HeroStat value={syarat.data?.length} label='Guru memenuhi syarat' />
            <HeroStat value={jumlahBerjalan} label='Pengajuan berjalan' />
            <HeroStat value={tgl(batas)} label='Batas pengajuan ke Sudin' />
          </div>
        </div>
        <Image
          src='/teralur/ilustrasi-kenaikan-pangkat.svg'
          alt=''
          width={240}
          height={160}
          className='pointer-events-none absolute top-1/2 right-6 hidden h-[160px] w-auto -translate-y-1/2 lg:block'
        />
      </div>

      <div className='flex w-full flex-col items-start gap-5 xl:flex-row'>
        <div className='flex w-full min-w-0 flex-1 flex-col gap-5'>
          <div className='flex flex-col gap-3'>
            <Heading>Guru memenuhi syarat · {per}</Heading>
            {syarat.isError ? (
              <Panel>
                <ErrorState message={syarat.error.message} onRetry={() => syarat.refetch()} />
              </Panel>
            ) : (
              <TrTable
                columns={syaratCols}
                rows={syarat.data}
                rowKey={(x) => x.pendidik.id}
                loading={syarat.isLoading}
                empty={
                  <EmptyState
                    icon={<Lu.UserCheck className='size-5' />}
                    title='Belum ada guru memenuhi syarat'
                    description={`Guru PNS dengan masa kerja golongan ${tahun} tahun atau lebih akan muncul di sini. Pastikan TMT golongan di data guru sudah diisi.`}
                  />
                }
              />
            )}
          </div>

          <div className='flex flex-col gap-3'>
            <Heading
              action={
                <Link
                  href={`${KP_BASE}/status`}
                  className='text-action inline-flex items-center gap-1.5 text-sm font-medium hover:underline'
                >
                  Lihat semua
                  <Lu.ChevronRight className='size-4' />
                </Link>
              }
            >
              Pengajuan berjalan
            </Heading>
            {berjalan.isError ? (
              <Panel>
                <ErrorState message={berjalan.error.message} onRetry={() => berjalan.refetch()} />
              </Panel>
            ) : (
              <TrTable
                columns={berjalanCols}
                rows={berjalan.data?.data}
                rowKey={(x) => x.id}
                loading={berjalan.isLoading}
                empty={
                  <EmptyState
                    title='Belum ada pengajuan berjalan'
                    description='Pengajuan yang sudah dikirim ke Sudin akan muncul di sini.'
                    action={
                      <Link
                        href={`${KP_BASE}/ajukan`}
                        className='text-action text-sm font-medium hover:underline'
                      >
                        Buat pengajuan
                      </Link>
                    }
                  />
                }
              />
            )}
          </div>
        </div>

        <aside className='flex w-full shrink-0 flex-col gap-5 xl:w-[340px]'>
          <Panel className='flex flex-col gap-4 p-5'>
            <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>Perlu tindakan</h2>
            {perbaikan.isLoading ? (
              <Skeleton className='h-16 w-full rounded-[12px]' />
            ) : perluPerbaikan.length === 0 ? (
              <p className='text-ink-2 text-[13px] leading-[1.5]'>
                Tidak ada pengajuan yang perlu diperbaiki.
              </p>
            ) : (
              <Link
                href={
                  perluPerbaikan.length === 1
                    ? `${KP_BASE}/${perluPerbaikan[0].id}`
                    : `${KP_BASE}/status`
                }
                className='bg-st-tindakan-bg text-st-tindakan-fg flex items-start gap-2.5 rounded-[12px] px-4 py-3.5 hover:opacity-90'
              >
                <Lu.CircleAlert className='mt-0.5 size-[18px] shrink-0' />
                <div className='flex flex-col gap-1 text-[13px] leading-[1.5]'>
                  <p className='text-sm font-semibold'>
                    {perbaikan.data?.pagination.total ?? perluPerbaikan.length} pengajuan perlu
                    perbaikan
                  </p>
                  {perluPerbaikan.map((x) => (
                    <p key={x.id}>
                      {x.nomor} · perbaiki {x.berkas_tidak_valid} berkas yang tidak valid.
                    </p>
                  ))}
                </div>
              </Link>
            )}
          </Panel>
        </aside>
      </div>
      <PersyaratanDialog open={persyaratan} onOpenChange={setPersyaratan} />
    </>
  );
}

function HeroStat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className='flex flex-col gap-1 leading-[1.4]'>
      <p className='text-ink text-lg font-semibold'>{value ?? '–'}</p>
      <p className='text-ink-2 text-xs'>{label}</p>
    </div>
  );
}
