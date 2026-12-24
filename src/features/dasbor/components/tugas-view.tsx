'use client';

// T1 Tugas Saya: tugas lintas modul, urut menurut tenggat terdekat.

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { Lu } from '@/components/icons';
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
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { tgl, tglJam } from '@/lib/format';
import { cn } from '@/lib/utils';
import { tugasQuery } from '../api/queries';
import type { TugasItem, TugasKategori } from '../api/types';
import { KategoriBadge, MODUL_DASBOR, PilihMenu, detailHref, labelModul } from './shared';

const PER_PAGE = 10;

function sisaLabel(n: number) {
  if (n < 0) return `Terlewat ${-n} hari`;
  if (n === 0) return 'Hari ini';
  if (n === 1) return 'Besok';
  return `${n} hari lagi`;
}

export function TugasView() {
  const { data: me } = useMe();
  const [{ kategori, modul, page }, setQ] = useQueryStates(
    {
      kategori: parseAsString.withDefault(''),
      modul: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const q = useQuery({
    ...tugasQuery({
      kategori: kategori as TugasKategori | '',
      modul,
      page,
      per_page: PER_PAGE
    }),
    placeholderData: keepPreviousData
  });

  const per = q.data?.per_kategori;
  const semua = per ? per.perlu_tindakan + per.menunggu_fisik + per.menunggu_ttd : undefined;
  const chips: ChipOption<string>[] = [
    { value: '', label: 'Semua', count: semua },
    { value: 'perlu_tindakan', label: 'Perlu tindakan', count: per?.perlu_tindakan },
    { value: 'menunggu_fisik', label: 'Menunggu fisik', count: per?.menunggu_fisik },
    { value: 'menunggu_ttd', label: 'Menunggu TTD', count: per?.menunggu_ttd }
  ];

  const columns: Column<TugasItem>[] = [
    {
      key: 'pengajuan',
      header: 'Pengajuan / pegawai',
      width: 300,
      cell: (r) => <PersonCell name={r.pegawai ?? r.sekolah} sub={r.nomor} />
    },
    {
      key: 'modul',
      header: 'Modul',
      width: 170,
      cell: (r) => labelModul(r.modul, r.modul_label)
    },
    {
      key: 'tindak',
      header: 'Tindak lanjut',
      width: 330,
      cell: (r) => (
        <div className='flex min-w-0 flex-col items-start gap-1.5'>
          <span>{r.tindakan}</span>
          <KategoriBadge kategori={r.kategori} />
        </div>
      )
    },
    { key: 'dibuat', header: 'Dibuat', width: 170, cell: (r) => tglJam(r.dibuat) },
    {
      key: 'tenggat',
      header: 'Tenggat',
      width: 160,
      cell: (r) => (
        <div className='flex flex-col gap-0.5 leading-[1.4]'>
          <span className={cn(r.sisa_hari < 0 && 'text-st-ditolak-fg')}>{tgl(r.tenggat)}</span>
          <span className={cn('text-xs', r.sisa_hari < 0 ? 'text-st-ditolak-fg' : 'text-ink-2')}>
            {sisaLabel(r.sisa_hari)}
          </span>
        </div>
      )
    },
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

  const total = q.data?.pagination.total ?? 0;
  const wilayah = me?.sudin_nama ?? me?.sekolah_nama;

  return (
    <>
      <PageTitle
        title='Tugas Saya'
        description={
          q.data
            ? `${semua ?? total} tugas lintas modul · urut menurut tenggat terdekat`
            : 'Memuat tugas…'
        }
      />
      <div className='flex w-full flex-wrap items-center gap-3'>
        <FilterChips
          className='flex-1'
          options={chips}
          value={kategori}
          onChange={(v) => setQ({ kategori: v || null, page: null })}
        />
        <PilihMenu
          prefix='Modul'
          options={MODUL_DASBOR}
          value={modul ? [modul] : []}
          onChange={(v) => setQ({ modul: v[0] ?? null, page: null })}
        />
      </div>
      {q.isError ? (
        <div className='bg-surface border-line rounded-[16px] border'>
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        </div>
      ) : (
        <TrTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(r) => `${r.modul}-${r.id}-${r.status}`}
          loading={q.isPending}
          empty={
            <EmptyState
              icon={<Lu.CircleCheck className='size-5' />}
              title={
                kategori || modul
                  ? 'Tidak ada tugas di saringan ini'
                  : 'Semua tugas sudah ditangani'
              }
              description='Tugas baru muncul otomatis saat ada pengajuan yang perlu Anda tindak lanjuti.'
            />
          }
          footer={
            <Pager
              page={page}
              maxPage={q.data?.pagination.max_page ?? 1}
              total={total}
              shown={q.data?.data.length ?? 0}
              onPage={(p) => setQ({ page: p })}
              note={`Tugas muncul otomatis dari semua modul sesuai mandat ${wilayah ?? 'Anda'}`}
            />
          }
        />
      )}
    </>
  );
}
