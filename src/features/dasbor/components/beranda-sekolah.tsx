'use client';

// H1 Beranda Sekolah (operator_sekolah).

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  type Column,
  EmptyState,
  ErrorState,
  Panel,
  PanelTitle,
  PersonCell,
  RowLink,
  Skeleton,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { hariTgl, sapaan, tgl } from '@/lib/format';
import { anjabPeriodeQuery, anjabSekolahQuery, pengajuanQuery, tugasQuery } from '../api/queries';
import type { PengajuanItem, TugasItem } from '../api/types';
import {
  PanelLink,
  Sambutan,
  detailHref,
  hariIniWib,
  labelModul,
  modulStatus,
  namaDepan
} from './shared';

const PERBAIKAN = ['perlu_perbaikan', 'perlu_kelengkapan', 'perlu_info_tambahan'];

const PINTASAN = [
  {
    href: '/dashboard/cuti/ajukan',
    icon: Lu.CalendarDays,
    title: 'Ajukan cuti',
    sub: 'Cuti tahunan, sakit, alasan penting'
  },
  {
    href: '/dashboard/pensiun/ajukan',
    icon: Lu.BriefcaseBusiness,
    title: 'Ajukan pensiun',
    sub: 'Batas usia atau atas permintaan'
  },
  {
    href: '/dashboard/kenaikan-pangkat/ajukan',
    icon: Lu.ChartColumn,
    title: 'Kenaikan pangkat',
    sub: 'Usulan periode April dan Oktober'
  },
  {
    href: '/dashboard/dapodik',
    icon: Lu.ExternalLink,
    title: 'Layanan Dapodik',
    sub: 'Laporkan kendala data guru'
  }
];

function selisihHari(dari: string, ke: string) {
  return Math.round((Date.parse(ke) - Date.parse(dari)) / 86_400_000);
}

export function BerandaSekolah() {
  const { data: me } = useMe();
  const tugas = useQuery(tugasQuery({ kategori: 'perlu_tindakan', per_page: 5, urut: 'tenggat' }));
  const berjalan = useQuery(pengajuanQuery({ per_page: 30 }));
  const periode = useQuery(anjabPeriodeQuery());
  const anjab = useQuery({
    ...anjabSekolahQuery({ periode_id: periode.data?.id, per_page: 1 }),
    enabled: !!periode.data?.id
  });

  const nPerlu = tugas.data?.pagination.total ?? 0;
  const barisBerjalan = (berjalan.data?.data ?? [])
    // Kasus disiplin terkunci PIN: tidak diketahui masih berjalan atau sudah selesai.
    .filter((r) => !['selesai', 'perlu_perbaikan', 'terkunci'].includes(r.kelompok))
    .slice(0, 5);

  const kolomTugas: Column<TugasItem>[] = [
    {
      key: 'pengajuan',
      header: 'Pengajuan / guru',
      width: 330,
      cell: (r) => (
        <PersonCell
          large
          name={r.pegawai ?? r.sekolah}
          sub={
            r.modul === 'disiplin'
              ? undefined
              : `${r.nomor} · ${labelModul(r.modul, r.modul_label)}`
          }
        />
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 220,
      cell: (r) => <StatusBadge modul={modulStatus(r.modul)} status={r.status} />
    },
    { key: 'langkah', header: 'Langkah berikutnya', width: 330, cell: (r) => r.tindakan },
    {
      key: 'aksi',
      header: '',
      align: 'right',
      cell: (r) => (
        <RowLink href={detailHref(r.modul, r.id)}>
          {PERBAIKAN.includes(r.status) && r.modul !== 'dapodik' ? 'Perbaiki' : 'Buka'}
        </RowLink>
      )
    }
  ];

  const kolomBerjalan: Column<PengajuanItem>[] = [
    {
      key: 'pengajuan',
      header: 'Pengajuan / guru',
      width: 280,
      cell: (r) => (
        <PersonCell
          large
          name={r.pegawai ?? r.sekolah}
          sub={
            r.modul === 'disiplin'
              ? undefined
              : `${r.nomor} · ${labelModul(r.modul, r.modul_label)}`
          }
        />
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 200,
      cell: (r) => <StatusBadge modul={modulStatus(r.modul)} status={r.status} />
    },
    { key: 'diperbarui', header: 'Diperbarui', width: 140, cell: (r) => tgl(r.diperbarui) },
    {
      key: 'aksi',
      header: '',
      align: 'right',
      cell: (r) => <RowLink href={detailHref(r.modul, r.id)}>Buka</RowLink>
    }
  ];

  const a = anjab.data?.data[0];
  const sisa = a ? selisihHari(hariIniWib(), a.tenggat) : 0;

  return (
    <>
      <Sambutan
        title={`${sapaan()}, ${namaDepan(me?.name)}`}
        sentence={
          tugas.isPending
            ? 'Memuat pengajuan sekolah…'
            : nPerlu > 0
              ? `${nPerlu} pengajuan perlu Anda perbaiki. Unggah ulang berkas sesuai catatan Sudin.`
              : 'Tidak ada pengajuan yang perlu diperbaiki. Semua berjalan sesuai alur.'
        }
        meta={[hariTgl(hariIniWib()), me?.sekolah_nama].filter(Boolean).join(' · ')}
        action={
          nPerlu > 0 ? { href: '#perlu-tindakan', label: 'Lihat yang perlu diperbaiki' } : undefined
        }
      />

      <Panel id='perlu-tindakan' className='flex scroll-mt-4 flex-col gap-3'>
        <PanelTitle
          action={
            !tugas.isPending && (
              <span className='text-ink-2 text-[13px] leading-[1.4]'>{nPerlu} pengajuan</span>
            )
          }
        >
          Perlu tindakan
        </PanelTitle>
        {tugas.isError ? (
          <ErrorState message={tugas.error.message} onRetry={() => tugas.refetch()} />
        ) : (
          <TrTable
            bare
            columns={kolomTugas}
            rows={tugas.data?.data}
            rowKey={(r) => `${r.modul}-${r.id}-${r.status}`}
            loading={tugas.isPending}
            empty={
              <EmptyState
                icon={<Lu.CircleCheck className='size-5' />}
                title='Tidak ada yang perlu diperbaiki'
                description='Pengajuan yang dikembalikan Sudin akan muncul di sini beserta catatannya.'
              />
            }
          />
        )}
      </Panel>

      <div className='grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        {PINTASAN.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            className='tekan tekan-kartu bg-surface border-line group focus-visible:ring-focus hover:border-focus/50 flex items-center gap-3 rounded-[16px] border p-4 shadow-[0_1px_2px_rgba(0,34,102,0.04)] outline-none hover:shadow-[0_6px_18px_-6px_rgba(0,34,102,0.18)] focus-visible:ring-2'
          >
            <span className='bg-selected text-action flex size-9 shrink-0 items-center justify-center rounded-[10px]'>
              <p.icon className='size-[18px]' />
            </span>
            <span className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
              <span className='text-ink text-sm font-semibold'>{p.title}</span>
              <span className='text-ink-2 text-xs'>{p.sub}</span>
            </span>
            <Lu.ChevronRight className='text-ink size-4 shrink-0 transition-transform group-hover:translate-x-0.5' />
          </Link>
        ))}
      </div>

      <div className='flex w-full flex-col items-start gap-4 xl:flex-row'>
        <Panel className='flex w-full min-w-0 flex-1 flex-col gap-3'>
          <PanelTitle action={<PanelLink href='/dashboard/pengajuan'>Lihat semua</PanelLink>}>
            Pengajuan berjalan
          </PanelTitle>
          {berjalan.isError ? (
            <ErrorState message={berjalan.error.message} onRetry={() => berjalan.refetch()} />
          ) : (
            <TrTable
              bare
              columns={kolomBerjalan}
              rows={barisBerjalan}
              rowKey={(r) => `${r.modul}-${r.id}`}
              loading={berjalan.isPending}
              empty={
                <EmptyState
                  title='Belum ada pengajuan berjalan'
                  description='Pengajuan yang sedang diproses Sudin akan tampil di sini.'
                />
              }
            />
          )}
        </Panel>

        <Panel className='flex w-full shrink-0 flex-col gap-3 p-5 xl:w-[340px]'>
          <div className='flex items-center gap-2'>
            <h2 className='text-ink flex-1 text-base leading-[1.4] font-semibold'>
              Pengisian data Anjab
            </h2>
            {a && <StatusBadge modul='anjab' status={a.status} />}
          </div>
          {periode.isPending || anjab.isLoading ? (
            <div className='flex flex-col gap-3'>
              <Skeleton className='h-2.5 w-full' />
              <Skeleton className='h-2.5 w-2/3' />
            </div>
          ) : periode.isError || anjab.isError ? (
            <ErrorState
              onRetry={() => {
                periode.refetch();
                anjab.refetch();
              }}
            />
          ) : !a ? (
            <p className='text-ink-2 text-[13px] leading-[1.4]'>
              Sudin belum meminta data rombel dan guru dari sekolah Anda.
            </p>
          ) : (
            <>
              <p className='text-ink-2 text-[13px] leading-[1.4]'>
                Sudin meminta data rombel dan guru {a.sekolah.nama} untuk menghitung kebutuhan guru
                tahun ajaran {a.tahun_ajaran}.
              </p>
              <dl className='flex gap-8 leading-[1.4]'>
                <div className='flex flex-col gap-0.5'>
                  <dt className='text-ink-2 text-xs'>Tenggat</dt>
                  <dd className='text-ink text-sm font-semibold'>{tgl(a.tenggat)}</dd>
                </div>
                <div className='flex flex-col gap-0.5'>
                  <dt className='text-ink-2 text-xs'>Sisa waktu</dt>
                  <dd
                    className={
                      sisa < 0
                        ? 'text-st-ditolak-fg text-sm font-semibold'
                        : 'text-ink text-sm font-semibold'
                    }
                  >
                    {sisa < 0 ? `Terlewat ${-sisa} hari` : `${sisa} hari`}
                  </dd>
                </div>
              </dl>
              <div className='flex justify-end'>
                <Link
                  href={detailHref('anjab', a.id)}
                  className='bg-surface border-line text-ink hover:bg-sunken rounded-[10px] border px-[18px] py-2.5 text-sm leading-[1.4] font-medium'
                >
                  {a.status === 'ditetapkan' ? 'Lihat data' : 'Perbarui data'}
                </Link>
              </div>
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
