'use client';

// B1 Beranda Pimpinan.

import { useQueries, useQuery } from '@tanstack/react-query';
import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  type Column,
  EmptyState,
  ErrorState,
  PageTitle,
  Panel,
  PanelTitle,
  RowLink,
  Skeleton,
  StatCard,
  TableFooter,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { hariTgl, sapaan, tgl } from '@/lib/format';
import {
  anjabPeriodeQuery,
  anjabSekolahQuery,
  kasusQuery,
  keputusanQuery,
  ringkasanQuery
} from '../api/queries';
import type { DisiplinKasus } from '../api/types';
import { PanelLink, bulanKe, hariIniWib, namaDepan, selisihTren } from './shared';
import { TrendChart } from './trend-chart';

const TINGKAT: Record<string, string> = {
  ringan: 'Hukuman disiplin ringan',
  sedang: 'Hukuman disiplin sedang',
  berat: 'Hukuman disiplin berat'
};

const desimal = (n: number) =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n);

export function BerandaPimpinan() {
  const { data: me } = useMe();
  const kasus = useQuery(keputusanQuery(5));
  const rinci = useQueries({
    queries: (kasus.data?.data ?? []).map((k) => kasusQuery(k.id))
  });
  const ringkasan = useQuery(ringkasanQuery(bulanKe(0)));
  const periode = useQuery(anjabPeriodeQuery());
  const belum = useQuery({
    ...anjabSekolahQuery({
      periode_id: periode.data?.id,
      status: 'draf,dikirim,dikembalikan',
      per_page: 4
    }),
    enabled: !!periode.data?.id
  });

  const r = ringkasan.data;
  const delta = r ? selisihTren(r.tren) : null;
  const persen = r && r.semua.total > 0 ? Math.round((r.semua.selesai / r.semua.total) * 100) : 0;
  const anjab = r?.anjab;

  const columns: Column<DisiplinKasus>[] = [
    {
      key: 'kasus',
      header: 'Kasus',
      width: 330,
      cell: (k) => (
        <div className='flex min-w-0 flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-sm font-semibold'>{k.nomor}</p>
          <p className='text-ink-2 text-xs'>{k.sekolah?.nama}</p>
        </div>
      )
    },
    {
      key: 'usulan',
      header: 'Usulan tim pemeriksa',
      width: 260,
      cell: (k, i) => {
        const rek = rinci[i]?.data?.rekomendasi;
        if (rinci[i]?.isPending) return <Skeleton className='h-2.5 w-[180px]' />;
        if (!rek) return <span className='text-ink-3'>—</span>;
        return (
          <div className='flex min-w-0 flex-col gap-0.5 leading-[1.4]'>
            <p className='text-ink text-sm font-semibold'>{TINGKAT[rek.tingkat] ?? rek.tingkat}</p>
            <p className='text-ink-2 text-xs'>{rek.jenis_hukuman_label}</p>
          </div>
        );
      }
    },
    { key: 'sejak', header: 'Menunggu sejak', width: 150, cell: (k) => tgl(k.updated_at) },
    {
      key: 'status',
      header: 'Status',
      width: 220,
      cell: (k) => <StatusBadge modul='disiplin' status={k.status} />
    },
    {
      key: 'aksi',
      header: '',
      align: 'right',
      cell: (k) => <RowLink href={`/dashboard/disiplin/${k.id}`}>Tinjau</RowLink>
    }
  ];

  return (
    <>
      <PageTitle
        title={`${sapaan()}, ${namaDepan(me?.name)}`}
        description={[hariTgl(hariIniWib()), me?.sudin_nama && `Sudin Pendidikan ${me.sudin_nama}`]
          .filter(Boolean)
          .join(' · ')}
      />

      <Panel className='flex flex-col gap-3'>
        <PanelTitle
          action={
            !kasus.isPending && (
              <span className='text-ink-2 text-[13px] leading-[1.4]'>
                {kasus.data?.pagination.total ?? 0} kasus disiplin
              </span>
            )
          }
        >
          <span className='inline-flex items-center gap-3'>
            Keputusan
            <span className='bg-sunken text-ink-2 inline-flex items-center gap-1.5 rounded-[6px] py-1 pr-2.5 pl-2 text-xs leading-[18px] font-medium'>
              <Lu.Shield className='size-3.5' />
              Akses terbatas
            </span>
          </span>
        </PanelTitle>
        {kasus.isError ? (
          <ErrorState message={kasus.error.message} onRetry={() => kasus.refetch()} />
        ) : (
          <TrTable
            bare
            columns={columns}
            rows={kasus.data?.data}
            rowKey={(k) => k.id}
            loading={kasus.isPending}
            empty={
              <EmptyState
                icon={<Lu.CircleCheck className='size-5' />}
                title='Tidak ada kasus yang menunggu keputusan'
                description='Kasus disiplin yang siap diputuskan akan muncul di sini.'
              />
            }
            footer={
              <TableFooter>
                Identitas guru hanya tampil di halaman kasus untuk pejabat berwenang.
              </TableFooter>
            }
          />
        )}
      </Panel>

      <div className='grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          big
          label='Pengajuan bulan ini'
          value={r ? r.semua.total : '…'}
          hint={delta?.teks}
        />
        <StatCard
          big
          label='Selesai bulan ini'
          value={r ? r.semua.selesai : '…'}
          hint={r ? `${persen}% dari pengajuan masuk` : undefined}
        />
        <StatCard
          big
          label='Rata-rata waktu proses'
          value={
            r ? (r.semua.rata_hari === null ? '—' : `${desimal(r.semua.rata_hari)} hari`) : '…'
          }
          hint='Target 7 hari kerja'
        />
        <StatCard
          big
          label='Sekolah Anjab ditetapkan'
          value={r ? (anjab ? `${anjab.ditetapkan}/${anjab.total}` : '—') : '…'}
          hint={
            anjab
              ? `${anjab.total - anjab.ditetapkan} sekolah belum ditetapkan`
              : r
                ? 'Belum ada periode Anjab'
                : undefined
          }
        />
      </div>

      <div className='flex w-full flex-col gap-4 xl:flex-row xl:items-stretch'>
        <Panel className='flex min-w-0 flex-1 flex-col gap-3'>
          <PanelTitle
            sub='Semua modul · 6 bulan terakhir'
            action={
              delta && (
                <span
                  className={
                    delta.naik
                      ? 'text-st-selesai-fg text-xs font-medium'
                      : 'text-ink-2 text-xs font-medium'
                  }
                >
                  {delta.teks}
                </span>
              )
            }
          >
            Pengajuan masuk wilayah
          </PanelTitle>
          {ringkasan.isError ? (
            <ErrorState message={ringkasan.error.message} onRetry={() => ringkasan.refetch()} />
          ) : (
            <TrendChart data={r?.tren} loading={ringkasan.isPending} />
          )}
        </Panel>

        <Panel className='flex w-full shrink-0 flex-col gap-3.5 xl:w-[360px]'>
          <h2 className='text-ink text-base leading-[1.4] font-semibold'>Anjab belum ditetapkan</h2>
          {periode.isPending || belum.isLoading ? (
            <div className='flex flex-col gap-5'>
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className='h-2.5 w-full' />
              ))}
            </div>
          ) : periode.isError || belum.isError ? (
            <ErrorState
              onRetry={() => {
                periode.refetch();
                belum.refetch();
              }}
            />
          ) : !periode.data ? (
            <p className='text-ink-2 text-[13px] leading-[1.4]'>
              Belum ada periode Analisis Jabatan.
            </p>
          ) : (belum.data?.data.length ?? 0) === 0 ? (
            <p className='text-ink-2 text-[13px] leading-[1.4]'>
              Semua sekolah sudah ditetapkan untuk tahun ajaran {periode.data.tahun_ajaran}.
            </p>
          ) : (
            <ul className='flex flex-col gap-3'>
              {belum.data?.data.map((s) => (
                <li key={s.id} className='flex items-center gap-2'>
                  <span className='text-ink min-w-0 flex-1 truncate text-[13px] leading-[1.4]'>
                    {s.sekolah.nama}
                  </span>
                  <StatusBadge modul='anjab' status={s.status} />
                </li>
              ))}
            </ul>
          )}
          <div className='min-h-1 flex-1' />
          <div className='flex justify-end'>
            <PanelLink href='/dashboard/anjab/monitoring'>Lihat rekap Anjab</PanelLink>
          </div>
        </Panel>
      </div>
    </>
  );
}
