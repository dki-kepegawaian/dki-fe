'use client';

// D02 Beranda Sudin (staf_sudin & admin).

import { useQueries, useQuery } from '@tanstack/react-query';
import { useMe } from '@/features/auth/api/queries';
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
import { Lu } from '@/components/icons';
import { hariTgl, sapaan } from '@/lib/format';
import { anjabPeriodeQuery, ringkasanQuery, tugasQuery } from '../api/queries';
import type { Ringkasan, TugasItem } from '../api/types';
import {
  BatangStatus,
  KartuModul,
  PanelLink,
  Sambutan,
  bulanKe,
  detailHref,
  hariIniWib,
  labelModul,
  modulStatus,
  namaBulan,
  namaDepan,
  selisihTren
} from './shared';
import { TrendChart } from './trend-chart';

const BULAN = [-5, -4, -3, -2, -1, 0].map((n) => bulanKe(n));
const CUTI_PENSIUN = ['cuti', 'pensiun'];
const FINAL: Record<string, string[]> = { cuti: ['disetujui', 'ditolak'], pensiun: ['selesai'] };

function statusCutiPensiun(r: Ringkasan | undefined) {
  let perbaikan = 0;
  let fisik = 0;
  let selesai = 0;
  let total = 0;
  for (const m of r?.modul ?? []) {
    if (!CUTI_PENSIUN.includes(m.kode)) continue;
    total += m.total;
    for (const [st, n] of Object.entries(m.per_status)) {
      if (st === 'perlu_perbaikan') perbaikan += n;
      else if (st === 'menunggu_surat_fisik') fisik += n;
      else if (FINAL[m.kode]?.includes(st)) selesai += n;
    }
  }
  return { perbaikan, fisik, selesai, diproses: total - perbaikan - fisik - selesai };
}

const totalModul = (r: Ringkasan | undefined, kode: string) =>
  r?.modul.find((m) => m.kode === kode)?.total ?? 0;

export function BerandaSudin() {
  const { data: me } = useMe();
  const tugas = useQuery(tugasQuery({ per_page: 3, urut: 'tenggat' }));
  const surat = useQuery(tugasQuery({ modul: 'surat', kategori: 'menunggu_ttd', per_page: 1 }));
  const periode = useQuery(anjabPeriodeQuery());
  const bulan = useQueries({ queries: BULAN.map((b) => ringkasanQuery(b)) });
  const kini = bulan[bulan.length - 1].data;
  const bulanIni = namaBulan(BULAN[BULAN.length - 1]);

  const perlu = tugas.data?.per_kategori.perlu_tindakan ?? 0;
  const totalTugas = tugas.data?.pagination.total ?? 0;
  const trenLoading = bulan.some((q) => q.isPending);
  const tren = trenLoading
    ? undefined
    : BULAN.map((b, i) => ({
        bulan: b,
        jumlah: CUTI_PENSIUN.reduce((s, k) => s + totalModul(bulan[i].data, k), 0)
      }));
  const delta = tren ? selisihTren(tren) : null;
  const st = statusCutiPensiun(kini);

  const p = periode.data;
  const hariIni = hariIniWib();
  const anjabSub = periode.isPending
    ? '…'
    : !p
      ? 'Belum ada periode'
      : !p.dibuka_at
        ? 'Periode belum dibuka'
        : p.tanggal_tutup >= hariIni
          ? 'Sekolah sedang mengisi data'
          : 'Pengisian data ditutup';

  const columns: Column<TugasItem>[] = [
    {
      key: 'pegawai',
      header: 'Pengajuan / pegawai',
      width: 330,
      cell: (r) => (
        <PersonCell
          large
          name={r.pegawai ?? r.sekolah}
          sub={`${r.nomor} · ${labelModul(r.modul, r.modul_label)}`}
        />
      )
    },
    {
      key: 'info',
      header: 'Status',
      width: 230,
      cell: (r) => <StatusBadge modul={modulStatus(r.modul)} status={r.status} />
    },
    { key: 'langkah', header: 'Langkah berikutnya', width: 330, cell: (r) => r.tindakan },
    {
      key: 'aksi',
      header: '',
      align: 'right',
      cell: (r) => (
        <RowLink href={detailHref(r.modul, r.id)}>
          {r.kategori === 'menunggu_ttd' ? 'Unggah' : 'Tinjau'}
        </RowLink>
      )
    }
  ];

  return (
    <>
      <Sambutan
        title={`${sapaan()}, ${namaDepan(me?.name)}`}
        sentence={
          tugas.isPending
            ? 'Memuat antrean Anda…'
            : perlu > 0
              ? `Ada ${perlu} pengajuan yang menunggu tindak lanjut dari Anda.`
              : 'Tidak ada pengajuan yang menunggu Anda saat ini.'
        }
        meta={hariTgl(hariIniWib())}
        action={{ href: '/dashboard/tugas', label: 'Buka antrean pemeriksaan' }}
      />

      <Panel className='flex flex-col gap-3'>
        <PanelTitle
          action={
            totalTugas > 0 && (
              <PanelLink href='/dashboard/tugas'>Lihat semua {totalTugas} tugas</PanelLink>
            )
          }
        >
          Butuh tindak lanjut
        </PanelTitle>
        {tugas.isError ? (
          <ErrorState message={tugas.error.message} onRetry={() => tugas.refetch()} />
        ) : (
          <TrTable
            bare
            columns={columns}
            rows={tugas.data?.data}
            rowKey={(r) => `${r.modul}-${r.id}-${r.status}`}
            loading={tugas.isPending}
            empty={
              <EmptyState
                icon={<Lu.CircleCheck className='size-5' />}
                title='Semua tugas sudah ditangani'
                description='Pengajuan baru yang perlu Anda periksa akan muncul di sini.'
              />
            }
          />
        )}
      </Panel>

      <div className='grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        <KartuModul
          href='/dashboard/cuti'
          ilustrasi='ilustrasi-cuti.svg'
          title='Cuti'
          sub={kini ? `${totalModul(kini, 'cuti')} pengajuan ${bulanIni}` : '…'}
        />
        <KartuModul
          href='/dashboard/pensiun'
          ilustrasi='ilustrasi-pensiun.svg'
          title='Pensiun'
          sub={kini ? `${totalModul(kini, 'pensiun')} pengajuan ${bulanIni}` : '…'}
        />
        <KartuModul
          href='/dashboard/anjab'
          ilustrasi='ilustrasi-anjab.svg'
          title='Analisis Jabatan'
          sub={anjabSub}
        />
        <KartuModul
          href='/dashboard/surat'
          ilustrasi='ilustrasi-surat-arsip.svg'
          title='Surat & Arsip'
          sub={surat.data ? `${surat.data.pagination.total} surat menunggu TTD` : '…'}
        />
      </div>

      <div className='flex w-full flex-col gap-4 xl:flex-row xl:items-stretch'>
        <Panel className='flex min-w-0 flex-1 flex-col gap-3'>
          <PanelTitle
            sub='Cuti dan pensiun · 6 bulan terakhir'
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
            Pengajuan masuk
          </PanelTitle>
          {bulan.some((q) => q.isError) ? (
            <ErrorState onRetry={() => bulan.forEach((q) => q.refetch())} />
          ) : (
            <TrendChart data={tren} loading={trenLoading} />
          )}
        </Panel>
        <Panel className='flex w-full shrink-0 flex-col gap-3.5 xl:w-[360px]'>
          <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>Status {bulanIni}</h2>
          {kini ? (
            <BatangStatus
              items={[
                { label: 'Perlu perbaikan', value: st.perbaikan, color: 'bg-data-tindakan' },
                { label: 'Menunggu surat fisik', value: st.fisik, color: 'bg-data-menunggu' },
                { label: 'Diproses Sudin', value: st.diproses, color: 'bg-data-diproses' },
                { label: 'Selesai', value: st.selesai, color: 'bg-data-selesai' }
              ]}
            />
          ) : (
            <div className='flex flex-col gap-5'>
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className='h-2.5 w-full' />
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
