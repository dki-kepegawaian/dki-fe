'use client';

// Q3 Antrean Kenaikan Pangkat (staf Sudin / admin / pimpinan).

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { Lu } from '@/components/icons';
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
import { tgl, tglPanjang } from '@/lib/format';
import { kpListQuery, kpRingkasanQuery } from '../api/queries';
import type { KenaikanPangkat, KPStatus } from '../api/types';
import { golPanah, KP_BASE, KPBadge, labelPeriode, peranKP, periodeSekarang } from './shared';

const AKTIF: KPStatus[] = ['diajukan', 'perlu_perbaikan', 'terverifikasi', 'diusulkan_ke_bkd'];
type Chip = 'semua' | KPStatus;
const PER_PAGE = 10;

function keteranganUsulan(r: KenaikanPangkat) {
  switch (r.status) {
    case 'perlu_perbaikan':
      return <span className='text-st-tindakan-fg'>{r.berkas_tidak_valid} berkas tidak valid</span>;
    case 'diajukan':
      return `berkas ${r.jumlah_berkas}/6 terunggah`;
    case 'terverifikasi':
      return `berkas ${r.jumlah_berkas}/6 valid`;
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
  const [q, setQ] = useQueryStates(
    { status: parseAsString.withDefault('semua'), page: parseAsInteger.withDefault(1) },
    { shallow: true }
  );
  const chip = q.status as Chip;
  const ringkasan = useQuery(kpRingkasanQuery());
  const list = useQuery(
    kpListQuery({
      status: chip === 'semua' ? AKTIF.join(',') : chip,
      page: q.page,
      per_page: PER_PAGE
    })
  );
  const r = ringkasan.data;
  const { periode, batas } = periodeSekarang();
  const siap = r?.terverifikasi ?? 0;
  const n = (s: KPStatus) => (r ? r[s] : undefined);
  const semua = r ? AKTIF.reduce((a, s) => a + r[s], 0) : undefined;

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
            siap > 0 ? (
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
            )
          ) : undefined
        }
      />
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
      <FilterChips<Chip>
        value={chip}
        onChange={(v) => setQ({ status: v, page: 1 })}
        options={[
          { value: 'semua', label: 'Semua', count: semua },
          { value: 'diajukan', label: 'Diajukan', count: n('diajukan') },
          { value: 'perlu_perbaikan', label: 'Perlu Perbaikan', count: n('perlu_perbaikan') },
          { value: 'terverifikasi', label: 'Terverifikasi', count: n('terverifikasi') },
          { value: 'diusulkan_ke_bkd', label: 'Diusulkan ke BKD', count: n('diusulkan_ke_bkd') },
          { value: 'selesai', label: 'Selesai', count: n('selesai') },
          { value: 'ditolak_bkd', label: 'Ditolak BKD', count: n('ditolak_bkd') },
          { value: 'dibatalkan', label: 'Dibatalkan', count: n('dibatalkan') }
        ]}
      />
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
              title='Belum ada usulan di sini'
              description='Usulan kenaikan pangkat dari sekolah akan muncul di antrean ini.'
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
