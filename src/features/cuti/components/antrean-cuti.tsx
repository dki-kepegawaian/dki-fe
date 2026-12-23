'use client';

// Q1 Antrean Cuti (staf_sudin / admin / pimpinan).

import { useQuery } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  type ChipOption,
  type Column,
  EmptyState,
  ErrorState,
  FilterChips,
  PageTitle,
  Pager,
  PersonCell,
  RowLink,
  StatCard,
  TrButton,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { SekolahFilter } from '@/features/profil/components/sekolah-filter';
import { apiDownload } from '@/lib/api';
import { bulanTahun } from '@/lib/format';
import { isoLokal } from '@/lib/hari-kerja';
import { cutiListQuery, ringkasanCutiQuery } from '../api/queries';
import type { Cuti, StatusCuti } from '../api/types';
import { JENIS_CUTI, jenisLabel, tanggalCuti } from '../utils';
import { TanpaSuratDokter, pesanGalat } from './shared';

const CHIP: { value: StatusCuti; label: string }[] = [
  { value: 'diajukan', label: 'Diajukan' },
  { value: 'perlu_perbaikan', label: 'Perlu Perbaikan' },
  { value: 'menunggu_surat_fisik', label: 'Menunggu Surat Fisik' },
  { value: 'diproses_sudin', label: 'Diproses Sudin' },
  { value: 'disetujui', label: 'Disetujui' },
  { value: 'ditolak', label: 'Ditolak' },
  { value: 'dibatalkan', label: 'Dibatalkan' }
];

// Hanya tampil bila ada isinya (Figma Q1 tidak menampilkannya).
const CHIP_BILA_ADA: StatusCuti[] = ['ditolak', 'dibatalkan'];

const PER_PAGE = 10;
const BULAN_INI = bulanTahun(new Date());
/** Dari 12 bulan ke depan sampai 12 bulan ke belakang, format YYYY-MM. */
const PILIHAN_BULAN = Array.from({ length: 25 }, (_, i) => {
  const d = new Date();
  return isoLokal(new Date(d.getFullYear(), d.getMonth() + 12 - i, 1)).slice(0, 7);
});

export function AntreanCuti() {
  const { data: me } = useMe();
  const [{ status, page, jenis, sekolah, bulan }, setQ] = useQueryStates(
    {
      status: parseAsString.withDefault('semua'),
      page: parseAsInteger.withDefault(1),
      jenis: parseAsString.withDefault(''),
      sekolah: parseAsString.withDefault(''),
      bulan: parseAsString.withDefault('')
    },
    { shallow: true }
  );
  const ringkasan = useQuery(ringkasanCutiQuery());
  const list = useQuery(
    cutiListQuery({
      status: status === 'semua' ? undefined : status,
      jenis: jenis || undefined,
      sekolah_id: sekolah || undefined,
      bulan: bulan || undefined,
      page,
      per_page: PER_PAGE
    })
  );
  const [unduh, setUnduh] = React.useState(false);

  // Jumlah per status berasal dari seluruh antrean, jadi disembunyikan saat filter lain aktif.
  const tersaring = !!(jenis || sekolah || bulan);
  const r = ringkasan.data ?? {};
  const total = Object.values(r).reduce((a, b) => a + (b ?? 0), 0);
  const options: ChipOption[] = [
    { value: 'semua', label: 'Semua', count: tersaring ? undefined : total },
    ...CHIP.filter(
      (c) => !CHIP_BILA_ADA.includes(c.value) || (r[c.value] ?? 0) > 0 || status === c.value
    ).map((c) => ({ ...c, count: tersaring ? undefined : (r[c.value] ?? 0) }))
  ];

  const unduhRekap = async () => {
    setUnduh(true);
    try {
      await apiDownload('/api/dasbor/pengajuan/ekspor', 'rekap-cuti.csv', {
        modul: 'cuti'
      });
    } catch (e) {
      toast.error('Gagal mengunduh rekap', { description: pesanGalat(e) });
    } finally {
      setUnduh(false);
    }
  };

  /** Kartu ringkasan menyaring antrean; klik lagi untuk kembali ke semua. */
  const pintasan = (s: StatusCuti) => ({
    active: status === s,
    onClick: () => setQ({ status: status === s ? null : s, page: null })
  });

  const columns: Column<Cuti>[] = [
    {
      key: 'pegawai',
      header: 'Pegawai · nomor',
      width: 300,
      cell: (c) => <PersonCell name={c.pendidik?.nama ?? '—'} sub={c.nomor} />
    },
    {
      key: 'sekolah',
      header: 'Sekolah',
      width: 250,
      cell: (c) => c.sekolah?.nama ?? '—'
    },
    {
      key: 'jenis',
      header: 'Jenis & tanggal',
      width: 260,
      cell: (c) => (
        <div className='flex flex-col items-start gap-0.5 leading-[1.4]'>
          <p className='text-ink text-[13px]'>{jenisLabel(c.jenis)}</p>
          <p className='text-ink-2 text-xs'>{tanggalCuti(c)}</p>
          <TanpaSuratDokter cuti={c} />
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 190,
      cell: (c) => <StatusBadge modul='cuti' status={c.status} />
    },
    {
      key: 'aksi',
      header: '',
      width: 'flex',
      align: 'right',
      cell: (c) => (
        <RowLink href={`/dashboard/cuti/${c.id}`}>
          {me?.role === 'staf_sudin' &&
          (c.status === 'diajukan' || c.status === 'menunggu_surat_fisik')
            ? 'Tinjau'
            : 'Buka'}
        </RowLink>
      )
    }
  ];

  const p = list.data?.pagination;
  const wilayah = me?.sudin_nama ? `Pengajuan cuti guru ${me.sudin_nama}` : 'Pengajuan cuti guru';

  return (
    <>
      <PageTitle
        title='Antrean Cuti'
        description={`${wilayah} · ${BULAN_INI}`}
        action={
          <TrButton
            variant='secondary'
            loading={unduh}
            loadingText='Mengunduh…'
            onClick={unduhRekap}
            icon={<Lu.Download className='size-4' />}
          >
            Unduh rekap
          </TrButton>
        }
      />

      <div className='flex w-full flex-col gap-3 md:flex-row'>
        <StatCard
          label='Perlu diperiksa'
          value={ringkasan.isLoading ? '…' : (r.diajukan ?? 0)}
          hint='Berkas digital baru dari sekolah'
          {...pintasan('diajukan')}
        />
        <StatCard
          label='Menunggu surat fisik'
          value={ringkasan.isLoading ? '…' : (r.menunggu_surat_fisik ?? 0)}
          hint='Surat bertanda tangan belum diterima'
          {...pintasan('menunggu_surat_fisik')}
        />
        <StatCard
          label='Menunggu keputusan'
          value={ringkasan.isLoading ? '…' : (r.diproses_sudin ?? 0)}
          hint='Di meja pejabat penanda tangan'
          {...pintasan('diproses_sudin')}
        />
      </div>

      <div className='flex w-full flex-wrap items-center gap-2'>
        <FilterChips
          options={options}
          value={status}
          onChange={(v) => setQ({ status: v === 'semua' ? null : v, page: null })}
          className='flex-1'
        />
        <div className='w-full sm:w-[200px]'>
          <TrSelect
            value={jenis}
            onChange={(e) => setQ({ jenis: e.target.value || null, page: null })}
            aria-label='Saring jenis cuti'
            className='border-line h-9 py-0 text-[13px] font-medium'
          >
            <option value=''>Jenis: semua</option>
            {JENIS_CUTI.map((j) => (
              <option key={j.value} value={j.value}>
                {j.label}
              </option>
            ))}
          </TrSelect>
        </div>
        <SekolahFilter value={sekolah} onChange={(v) => setQ({ sekolah: v || null, page: null })} />
        <div className='w-full sm:w-[190px]'>
          <TrSelect
            value={bulan}
            onChange={(e) => setQ({ bulan: e.target.value || null, page: null })}
            aria-label='Saring bulan cuti'
            className='border-line h-9 py-0 text-[13px] font-medium'
          >
            <option value=''>Bulan cuti: semua</option>
            {PILIHAN_BULAN.map((b) => (
              <option key={b} value={b}>
                {bulanTahun(`${b}-01`)}
              </option>
            ))}
          </TrSelect>
        </div>
        {(tersaring || status !== 'semua') && (
          <TrButton variant='ghost' size='sm' onClick={() => setQ(null)}>
            Hapus filter
          </TrButton>
        )}
      </div>

      {list.isError ? (
        <div className='bg-surface border-line w-full rounded-[16px] border'>
          <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
        </div>
      ) : (
        <TrTable
          columns={columns}
          rows={list.data?.data}
          rowKey={(c) => c.id}
          loading={list.isLoading}
          empty={
            <EmptyState
              icon={<Lu.CalendarDays className='size-5' />}
              title='Belum ada pengajuan cuti'
              description={
                tersaring
                  ? 'Tidak ada pengajuan yang cocok. Ubah atau hapus filter.'
                  : status === 'semua'
                    ? 'Pengajuan cuti guru dari sekolah di wilayah Anda akan tampil di sini.'
                    : 'Tidak ada pengajuan dengan status ini.'
              }
            />
          }
          footer={
            p && p.total > 0 ? (
              <Pager
                page={p.page}
                maxPage={p.max_page}
                total={p.total}
                shown={list.data?.data.length ?? 0}
                onPage={(n) => setQ({ page: n })}
              />
            ) : undefined
          }
        />
      )}
    </>
  );
}
