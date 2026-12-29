'use client';

// Q3 Antrean Kenaikan Pangkat (staf Sudin / admin / pimpinan).

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { SearchBox } from '@/components/teralur/search-box';
import { TrSelect } from '@/components/teralur/pilihan';
import {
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
import { tgl, tglPanjang } from '@/lib/format';
import { isoLokal } from '@/lib/hari-kerja';
import { kpListQuery, kpRingkasanQuery } from '../api/queries';
import type { KenaikanPangkat, KPStatus } from '../api/types';
import { PengaturanKPDialog } from './pengaturan-kp';
import { golPanah, KP_BASE, KPBadge, labelPeriode, peranKP, periodeSekarang } from './shared';

type Chip = 'semua' | KPStatus;
const PER_PAGE = 10;

/** Periode April/Oktober: satu setelah periode berjalan sampai enam sebelumnya, format YYYY-MM. */
const PILIHAN_PERIODE = Array.from({ length: 8 }, (_, i) => {
  const { periode } = periodeSekarang();
  return isoLokal(new Date(periode.getFullYear(), periode.getMonth() + 6 - i * 6, 1)).slice(0, 7);
});

function keteranganUsulan(r: KenaikanPangkat) {
  switch (r.status) {
    case 'perlu_perbaikan':
      return <span className='text-st-tindakan-fg'>{r.berkas_tidak_valid} berkas tidak valid</span>;
    case 'diajukan':
      return `${r.jumlah_berkas} berkas terunggah`;
    case 'terverifikasi':
      return `${r.jumlah_berkas} berkas valid`;
    case 'diusulkan_ke_bkd':
      return `Dikirim ke BKD ${tgl(r.tanggal_kirim)}`;
    case 'selesai':
      return r.nomor_sk ? `SK ${r.nomor_sk}` : 'SK tercatat';
    case 'ditolak_bkd':
      return 'Usulan ditolak BKD';
    case 'dibatalkan':
      return 'Dibatalkan sekolah';
  }
}

export function AntreanKP() {
  const me = useMe();
  const staf = peranKP(me.data?.role) === 'staf';
  const [atur, setAtur] = React.useState(false);
  const [q, setQ] = useQueryStates(
    {
      status: parseAsString.withDefault('semua'),
      page: parseAsInteger.withDefault(1),
      search: parseAsString.withDefault(''),
      sekolah: parseAsString.withDefault(''),
      periode: parseAsString.withDefault('')
    },
    { shallow: true }
  );
  const chip = q.status as Chip;
  const ringkasan = useQuery(kpRingkasanQuery());
  const list = useQuery(
    kpListQuery({
      status: chip === 'semua' ? undefined : chip,
      search: q.search || undefined,
      sekolah_id: q.sekolah || undefined,
      periode: q.periode || undefined,
      page: q.page,
      per_page: PER_PAGE
    })
  );
  const r = ringkasan.data;
  const { periode, batas } = periodeSekarang();
  const siap = r?.terverifikasi ?? 0;
  const n = (s: KPStatus) => (r ? r[s] : undefined);
  // Jumlah per status berasal dari seluruh antrean, jadi disembunyikan saat filter lain aktif.
  const tersaring = !!(q.search || q.sekolah || q.periode);
  const jumlah = (s: KPStatus) => (tersaring ? undefined : n(s));
  const semua = r && !tersaring ? Object.values(r).reduce((a, x) => a + x, 0) : undefined;

  /** Kartu ringkasan menyaring antrean; klik lagi untuk kembali ke semua. */
  const pintasan = (s: KPStatus) => ({
    active: chip === s,
    onClick: () => setQ({ status: chip === s ? 'semua' : s, page: 1 })
  });

  const columns: Column<KenaikanPangkat>[] = [
    {
      key: 'pegawai',
      header: 'Pegawai · nomor',
      width: 300,
      cell: (x) => <PersonCell name={x.pendidik?.nama ?? '—'} sub={x.nomor} />
    },
    { key: 'sekolah', header: 'Sekolah', width: 250, cell: (x) => x.sekolah?.nama ?? '—' },
    {
      key: 'usulan',
      header: 'Usulan',
      width: 260,
      cell: (x) => (
        <div className='flex flex-col gap-0.5 leading-[1.4]'>
          <p className='text-[13px]'>{golPanah(x.golongan_lama, x.golongan_baru)}</p>
          <p className='text-ink-2 text-xs'>{keteranganUsulan(x)}</p>
        </div>
      )
    },
    { key: 'status', header: 'Status', width: 190, cell: (x) => <KPBadge status={x.status} /> },
    {
      key: 'aksi',
      header: '​',
      align: 'right',
      width: 'flex',
      cell: (x) => (
        <RowLink href={`${KP_BASE}/${x.id}`}>
          {staf && x.status === 'diajukan' ? 'Tinjau' : 'Buka'}
        </RowLink>
      )
    }
  ];

  const data = list.data;
  return (
    <>
      <PageTitle
        title='Antrean Kenaikan Pangkat'
        description={`Usulan periode ${labelPeriode(periode)} · batas usul sekolah ${tglPanjang(batas)}`}
        action={
          staf ? (
            <>
              <TrButton
                variant='secondary'
                icon={<Lu.Settings2 className='size-4' />}
                onClick={() => setAtur(true)}
              >
                Atur syarat
              </TrButton>
              {siap > 0 ? (
                <Link
                  href={`${KP_BASE}/kirim-bkd`}
                  className='bg-surface border-line text-ink hover:bg-sunken inline-flex items-center gap-2 rounded-[10px] border py-2.5 pr-[18px] pl-3.5 text-sm leading-[1.4] font-medium'
                >
                  <Lu.Send className='size-4' />
                  Kirim usulan ke BKD ({siap})
                </Link>
              ) : (
                <TrButton variant='secondary' disabled icon={<Lu.Send className='size-4' />}>
                  Kirim usulan ke BKD (0)
                </TrButton>
              )}
            </>
          ) : undefined
        }
      />
      <PengaturanKPDialog open={atur} onOpenChange={setAtur} />
      <div className='flex w-full flex-col gap-3 md:flex-row'>
        <StatCard
          label='Perlu diverifikasi'
          value={n('diajukan') ?? '–'}
          hint='Berkas usulan baru dari sekolah'
          {...pintasan('diajukan')}
        />
        <StatCard
          label='Menunggu perbaikan sekolah'
          value={n('perlu_perbaikan') ?? '–'}
          hint='Catatan sudah dikirim ke operator'
          {...pintasan('perlu_perbaikan')}
        />
        <StatCard
          label='Siap diusulkan ke BKD'
          value={n('terverifikasi') ?? '–'}
          hint='Terverifikasi, belum dikirim'
          {...pintasan('terverifikasi')}
        />
      </div>
      <div className='flex w-full flex-wrap items-center gap-2'>
        <FilterChips<Chip>
          className='flex-1'
          value={chip}
          onChange={(v) => setQ({ status: v, page: 1 })}
          options={[
            { value: 'semua', label: 'Semua', count: semua },
            { value: 'diajukan', label: 'Diajukan', count: jumlah('diajukan') },
            {
              value: 'perlu_perbaikan',
              label: 'Perlu Perbaikan',
              count: jumlah('perlu_perbaikan')
            },
            { value: 'terverifikasi', label: 'Terverifikasi', count: jumlah('terverifikasi') },
            {
              value: 'diusulkan_ke_bkd',
              label: 'Diusulkan ke BKD',
              count: jumlah('diusulkan_ke_bkd')
            },
            { value: 'selesai', label: 'Selesai', count: jumlah('selesai') },
            { value: 'ditolak_bkd', label: 'Ditolak BKD', count: jumlah('ditolak_bkd') },
            { value: 'dibatalkan', label: 'Dibatalkan', count: jumlah('dibatalkan') }
          ]}
        />
        <SearchBox
          value={q.search}
          onChange={(v) => setQ({ search: v || null, page: null })}
          placeholder='Cari nama, NIP, atau nomor'
          className='w-full sm:w-[240px]'
        />
        <SekolahFilter
          value={q.sekolah}
          onChange={(v) => setQ({ sekolah: v || null, page: null })}
        />
        <div className='w-full sm:w-[190px]'>
          <TrSelect
            value={q.periode}
            onChange={(e) => setQ({ periode: e.target.value || null, page: null })}
            aria-label='Saring periode'
            className='border-line h-9 py-0 text-[13px] font-medium'
          >
            <option value=''>Periode: semua</option>
            {PILIHAN_PERIODE.map((p) => (
              <option key={p} value={p}>
                {labelPeriode(p)}
              </option>
            ))}
          </TrSelect>
        </div>
        {(tersaring || chip !== 'semua') && (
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
          rows={data?.data}
          rowKey={(x) => x.id}
          loading={list.isLoading}
          empty={
            <EmptyState
              icon={<Lu.ChartNoAxesCombined className='size-5' />}
              title={tersaring ? 'Tidak ada usulan yang cocok' : 'Belum ada usulan di sini'}
              description={
                tersaring
                  ? 'Ubah atau hapus filter.'
                  : 'Usulan kenaikan pangkat dari sekolah akan muncul di antrean ini.'
              }
            />
          }
          footer={
            data && data.data.length > 0 ? (
              <Pager
                page={data.pagination.page}
                maxPage={data.pagination.max_page}
                total={data.pagination.total}
                shown={data.data.length}
                onPage={(p) => setQ({ page: p })}
                note='pengiriman ke BKD dilakukan di luar sistem melalui surat pengantar Sudin'
              />
            ) : undefined
          }
        />
      )}
    </>
  );
}
