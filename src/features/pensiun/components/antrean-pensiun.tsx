'use client';

// Q2 Antrean Pensiun (staf Sudin, admin, pimpinan).

import { useQuery } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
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
import { apiDownload } from '@/lib/api';
import { tgl, tglJam, tglPanjang } from '@/lib/format';
import { KAMUS_STATUS } from '@/lib/status';
import { pensiunListQuery, ringkasanPensiunQuery } from '../api/queries';
import type { Pensiun, PensiunStatus } from '../api/types';
import { hariIni, pesanGalat } from './shared';

const PER_PAGE = 20;
const STATUSES = Object.keys(KAMUS_STATUS.pensiun) as PensiunStatus[];
const tanpaTahun = (d?: string | null) => tgl(d).replace(/ \d{4}$/, '');

function Keterangan({ p }: { p: Pensiun }) {
  const base = 'text-xs leading-[1.4]';
  switch (p.status) {
    case 'perlu_perbaikan':
      return (
        <span className={`${base} text-st-tindakan-fg`}>
          {p.berkas_tidak_valid} berkas tidak valid
        </span>
      );
    case 'terverifikasi':
      return (
        <span className={`${base} text-ink-2`}>
          Berkas {p.jumlah_berkas}/{p.jumlah_berkas_wajib} valid
        </span>
      );
    case 'diusulkan_ke_bkd':
      return <span className={`${base} text-ink-2`}>Dikirim ke BKD {tgl(p.tanggal_kirim)}</span>;
    case 'selesai':
      return (
        <span className={`${base} text-ink-2`}>
          SK pensiun diterima {tanpaTahun(p.tanggal_sk ?? p.selesai_at)}
        </span>
      );
    case 'dibatalkan':
      return <span className={`${base} text-ink-2`}>Dibatalkan sekolah</span>;
    default:
      return (
        <span className={`${base} text-ink-2`}>
          Berkas {p.jumlah_berkas}/{p.jumlah_berkas_wajib} terunggah
        </span>
      );
  }
}

export function wilayah(sudin?: string | null) {
  if (!sudin) return '';
  return sudin.match(/(Jakarta \w+|Kepulauan Seribu)/)?.[1] ?? sudin;
}

export function AntreanPensiun() {
  const { data: me } = useMe();
  const bisaVerifikasi = me?.role === 'staf_sudin';
  const [{ status, page }, setQ] = useQueryStates(
    {
      status: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const ringkasan = useQuery(ringkasanPensiunQuery());
  const list = useQuery(
    pensiunListQuery({ status: status || undefined, page, per_page: PER_PAGE })
  );
  const [unduh, setUnduh] = React.useState(false);

  const r = ringkasan.data;
  const total = r ? STATUSES.reduce((s, k) => s + (r[k] ?? 0), 0) : undefined;
  const chips: ChipOption[] = [
    { value: '', label: 'Semua', count: total },
    ...STATUSES.map((s) => ({
      value: s,
      label: KAMUS_STATUS.pensiun[s].label,
      count: r?.[s]
    }))
  ];

  /** Kartu ringkasan menyaring antrean; klik lagi untuk kembali ke semua. */
  const pintasan = (s: PensiunStatus) => ({
    active: status === s,
    onClick: () => setQ({ status: status === s ? null : s, page: null })
  });

  const columns: Column<Pensiun>[] = [
    {
      key: 'pegawai',
      header: 'Pegawai · nomor',
      width: 300,
      cell: (p) => <PersonCell name={p.pendidik?.nama} sub={p.nomor} />
    },
    {
      key: 'sekolah',
      header: 'Sekolah',
      width: 250,
      cell: (p) => p.sekolah?.nama
    },
    { key: 'diajukan', header: 'Diajukan', width: 170, cell: (p) => tglJam(p.created_at) },
    {
      key: 'tmt',
      header: 'TMT pensiun',
      width: 260,
      cell: (p) => (
        <div className='flex flex-col gap-0.5'>
          <span>{tglPanjang(p.tmt_pensiun)}</span>
          <Keterangan p={p} />
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 'flex',
      cell: (p) => <StatusBadge modul='pensiun' status={p.status} />
    },
    {
      key: 'aksi',
      header: '',
      width: 90,
      align: 'right',
      cell: (p) => (
        <RowLink href={`/dashboard/pensiun/${p.id}`}>
          {bisaVerifikasi && p.status === 'diajukan' ? 'Tinjau' : 'Buka'}
        </RowLink>
      )
    }
  ];

  async function unduhRekap() {
    setUnduh(true);
    try {
      await apiDownload('/api/dasbor/pengajuan/ekspor', `rekap-pensiun-${hariIni()}.csv`, {
        modul: 'pensiun'
      });
    } catch (e) {
      toast.error('Gagal mengunduh rekap', { description: pesanGalat(e) });
    } finally {
      setUnduh(false);
    }
  }

  const w = wilayah(me?.sudin_nama);
  const pg = list.data?.pagination;

  return (
    <>
      <PageTitle
        title='Antrean Pensiun'
        description={`Pengajuan pensiun guru${w ? ` ${w}` : ''}`}
        action={
          <TrButton
            variant='secondary'
            icon={<Lu.Download className='size-4' />}
            loading={unduh}
            loadingText='Mengunduh…'
            onClick={unduhRekap}
          >
            Unduh rekap
          </TrButton>
        }
      />
      <div className='flex flex-col gap-3 md:flex-row'>
        <StatCard
          label='Perlu diperiksa'
          value={r?.diajukan ?? '—'}
          hint='Berkas lengkap menunggu verifikasi'
          {...pintasan('diajukan')}
        />
        <StatCard
          label='Menunggu perbaikan sekolah'
          value={r?.perlu_perbaikan ?? '—'}
          hint='Catatan sudah dikirim ke operator'
          {...pintasan('perlu_perbaikan')}
        />
        <StatCard
          label='Di BKD'
          value={r?.diusulkan_ke_bkd ?? '—'}
          hint='Usulan dikirim, menunggu SK pensiun'
          {...pintasan('diusulkan_ke_bkd')}
        />
      </div>
      <FilterChips
        options={chips}
        value={status}
        onChange={(v) => setQ({ status: v || null, page: null })}
      />
      {list.isError ? (
        <div className='bg-surface border-line rounded-[16px] border'>
          <ErrorState message={pesanGalat(list.error)} onRetry={() => list.refetch()} />
        </div>
      ) : (
        <TrTable
          columns={columns}
          rows={list.data?.data}
          rowKey={(p) => p.id}
          loading={list.isPending}
          empty={
            <EmptyState
              icon={<Lu.Briefcase className='size-5' />}
              title={
                status ? 'Tidak ada pengajuan dengan status ini' : 'Belum ada pengajuan pensiun'
              }
              description={
                status
                  ? 'Pilih status lain atau Semua untuk melihat pengajuan lainnya.'
                  : 'Pengajuan dari sekolah di wilayah Anda akan muncul di sini.'
              }
            />
          }
          footer={
            pg && pg.total > 0 ? (
              <Pager
                page={pg.page}
                maxPage={pg.max_page}
                total={pg.total}
                shown={list.data?.data.length ?? 0}
                onPage={(p) => setQ({ page: p })}
              />
            ) : undefined
          }
        />
      )}
    </>
  );
}
