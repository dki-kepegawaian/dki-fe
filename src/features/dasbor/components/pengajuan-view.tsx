'use client';

// D03 Daftar Pengajuan lintas modul (juga tujuan pencarian top bar ?search=).

import { keepPreviousData, useMutation, useQueries, useQuery } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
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
  TrButton,
  TrTable
} from '@/components/teralur/ui';
import { tgl } from '@/lib/format';
import { pengajuanQuery } from '../api/queries';
import { unduhPengajuanCsv } from '../api/service';
import type { PengajuanItem, PengajuanKelompok } from '../api/types';
import { PilihMenu, detailHref, labelModul, modulStatus } from './shared';

const PER_PAGE = 20;

// Modul yang ikut Daftar Pengajuan (spek.Pengajuan = true di backend).
const LAYANAN = [
  { value: 'cuti', label: 'Cuti' },
  { value: 'pensiun', label: 'Pensiun' },
  { value: 'kenaikan_pangkat', label: 'Kenaikan Pangkat' },
  { value: 'disiplin', label: 'Sikap Disiplin' },
  { value: 'dapodik', label: 'Layanan Dapodik' }
];

const KELOMPOK: { value: PengajuanKelompok | ''; label: string }[] = [
  { value: '', label: 'Semua' },
  { value: 'perlu_perbaikan', label: 'Perlu Perbaikan' },
  { value: 'menunggu_surat_fisik', label: 'Menunggu Surat Fisik' },
  { value: 'diproses', label: 'Diproses' },
  { value: 'selesai', label: 'Selesai' }
];

const tahunIni = new Date().getFullYear();
const tglRingkas = (d: string) =>
  new Date(d).getFullYear() === tahunIni ? tgl(d).replace(/\s\d{4}$/, '') : tgl(d);

function daftarLayanan(kode: string[]) {
  if (kode.length === 0) return 'Semua layanan';
  const nama = LAYANAN.filter((l) => kode.includes(l.value)).map((l, i) =>
    i === 0 ? l.label : l.label.toLowerCase()
  );
  return nama.length > 1 ? `${nama.slice(0, -1).join(', ')} dan ${nama[nama.length - 1]}` : nama[0];
}

export function PengajuanView() {
  const [{ kelompok, modul, search, page }, setQ] = useQueryStates(
    {
      kelompok: parseAsString.withDefault(''),
      modul: parseAsString.withDefault(''),
      search: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const modulList = modul ? modul.split(',').filter(Boolean) : [];
  const base = { modul: modul || undefined, search: search || undefined };

  const q = useQuery({
    ...pengajuanQuery({
      ...base,
      kelompok: kelompok as PengajuanKelompok | '',
      page,
      per_page: PER_PAGE
    }),
    placeholderData: keepPreviousData
  });
  // Angka chip: satu permintaan ringan (per_page=1) per kelompok dengan saringan yang sama.
  const hitung = useQueries({
    queries: KELOMPOK.map((k) => pengajuanQuery({ ...base, kelompok: k.value, per_page: 1 }))
  });
  const chips: ChipOption<string>[] = KELOMPOK.map((k, i) => ({
    value: k.value,
    label: k.label,
    count: hitung[i].data?.pagination.total
  }));

  const unduh = useMutation({
    mutationFn: () => unduhPengajuanCsv({ ...base, kelompok: kelompok as PengajuanKelompok | '' }),
    onSuccess: () => toast.success('Rekap diunduh', { description: 'rekap-pengajuan.csv' }),
    onError: (e) => toast.error('Rekap gagal diunduh', { description: e.message })
  });

  const columns: Column<PengajuanItem>[] = [
    {
      key: 'pegawai',
      header: 'Pegawai',
      width: 260,
      cell: (r) => (
        <PersonCell
          name={r.pegawai ?? (r.modul === 'disiplin' ? 'Identitas terbatas' : r.sekolah)}
          sub={r.nomor}
        />
      )
    },
    { key: 'sekolah', header: 'Sekolah', width: 280, cell: (r) => r.sekolah },
    {
      key: 'layanan',
      header: 'Layanan · diajukan',
      width: 220,
      cell: (r) => (
        <PersonCell
          name={<span className='font-normal'>{labelModul(r.modul, r.modul_label)}</span>}
          sub={`Diajukan ${tglRingkas(r.diajukan)}`}
        />
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 220,
      cell: (r) => <StatusBadge modul={modulStatus(r.modul)} status={r.status} />
    },
    {
      key: 'aksi',
      header: '',
      align: 'right',
      cell: (r) => <RowLink href={detailHref(r.modul, r.id)}>Buka</RowLink>
    }
  ];

  const total = q.data?.pagination.total ?? 0;

  return (
    <>
      <PageTitle
        title='Daftar Pengajuan'
        description={`${daftarLayanan(modulList)} · urut menurut pembaruan terakhir`}
        action={
          <TrButton
            variant='secondary'
            icon={<Lu.Download className='size-4' />}
            loading={unduh.isPending}
            loadingText='Mengunduh…'
            onClick={() => unduh.mutate()}
          >
            Unduh rekap
          </TrButton>
        }
      />
      <div className='flex w-full flex-wrap items-center gap-3'>
        <FilterChips
          className='flex-1'
          options={chips}
          value={kelompok}
          onChange={(v) => setQ({ kelompok: v || null, page: null })}
        />
        <PilihMenu
          multi
          prefix='Layanan'
          options={LAYANAN}
          value={modulList}
          onChange={(v) => setQ({ modul: v.length ? v.join(',') : null, page: null })}
        />
      </div>
      {search && (
        <div className='flex items-center gap-2'>
          <span className='bg-selected text-action inline-flex items-center gap-2 rounded-[8px] py-1.5 pr-1.5 pl-3 text-[13px] leading-[1.4] font-medium'>
            <Lu.Search className='size-3.5' />
            Pencarian: {search}
            <button
              type='button'
              aria-label='Hapus pencarian'
              onClick={() => setQ({ search: null, page: null })}
              className='hover:bg-surface cursor-pointer rounded-md p-0.5'
            >
              <Lu.X className='size-3.5' />
            </button>
          </span>
        </div>
      )}
      {q.isError ? (
        <div className='bg-surface border-line rounded-[16px] border'>
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        </div>
      ) : (
        <TrTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(r) => `${r.modul}-${r.id}`}
          loading={q.isPending}
          empty={
            <EmptyState
              icon={<Lu.SearchX className='size-5' />}
              title={search ? `Tidak ada pengajuan untuk “${search}”` : 'Belum ada pengajuan'}
              description={
                search
                  ? 'Periksa ejaan nama, NIP, atau nomor registrasi, atau hapus saringan.'
                  : 'Pengajuan dari sekolah di wilayah Anda akan tampil di sini.'
              }
            />
          }
          footer={
            <Pager
              page={page}
              maxPage={q.data?.pagination.max_page ?? 1}
              total={total}
              shown={q.data?.data.length ?? 0}
              onPage={(p) => setQ({ page: p })}
            />
          }
        />
      )}
    </>
  );
}
