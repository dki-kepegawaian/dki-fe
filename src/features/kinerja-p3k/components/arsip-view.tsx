'use client';

import { useQuery } from '@tanstack/react-query';
import { parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  type Column,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  PageTitle,
  Panel,
  PanelTitle,
  PersonCell,
  Skeleton,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError, apiDownload } from '@/lib/api';
import { tgl } from '@/lib/format';
import { penilaianListQuery, penilaianSemuaQuery } from '../api/queries';
import type { Penilaian } from '../api/types';
import { FinalHero } from './penilaian-detail-view';
import { daftarPeriode, nilaiPredikat, parsePeriode, periodeKey, periodeLabel } from './shared';

function UnduhLink({ p }: { p: Penilaian }) {
  const [busy, setBusy] = React.useState(false);
  const doc = p.dokumen_ttd ?? p.dokumen_sistem;
  if (!doc) return null;
  return (
    <button
      type='button'
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await apiDownload(doc.url, doc.nama_asli);
        } catch (e) {
          toast.error('Dokumen gagal diunduh', {
            description: e instanceof ApiError ? e.message : undefined
          });
        } finally {
          setBusy(false);
        }
      }}
      className='text-action inline-flex cursor-pointer items-center gap-1 px-1 py-1.5 text-sm font-medium whitespace-nowrap hover:underline disabled:opacity-60'
    >
      {busy ? <Lu.LoaderCircle className='size-3.5 animate-spin' /> : null}
      Unduh
      <Lu.ChevronRight className='size-3.5' />
    </button>
  );
}

const columns: Column<Penilaian>[] = [
  {
    key: 'pegawai',
    header: 'Pegawai',
    width: 'flex',
    cell: (p) => <PersonCell large name={p.pendidik?.nama} sub={p.pendidik?.jabatan} />
  },
  {
    key: 'nilai',
    header: 'Nilai akhir',
    width: 126,
    cell: (p) => nilaiPredikat(p.nilai_akhir, p.predikat)
  },
  { key: 'ditetapkan', header: 'Ditetapkan', width: 108, cell: (p) => tgl(p.difinalkan_at) },
  {
    key: 'status',
    header: 'Status',
    width: 100,
    cell: (p) => <StatusBadge modul='kinerja_p3k' status={p.status} />
  },
  { key: 'aksi', header: '', width: 80, align: 'right', cell: (p) => <UnduhLink p={p} /> }
];

export function ArsipView() {
  const { data: me } = useMe();
  const [q, setQ] = useQueryStates(
    { periode: parseAsString.withDefault(''), cari: parseAsString.withDefault('') },
    { shallow: true }
  );
  const [cari, setCari] = React.useState(q.cari);
  React.useEffect(() => {
    const id = setTimeout(() => {
      if (cari !== q.cari) setQ({ cari: cari || null });
    }, 350);
    return () => clearTimeout(id);
  }, [cari, q.cari, setQ]);

  const periode = parsePeriode(q.periode);
  const list = useQuery(
    penilaianSemuaQuery({
      status: 'final',
      tahun: periode?.tahun,
      semester: periode?.semester,
      search: q.cari || undefined
    })
  );
  // Kartu sorotan: dokumen Final terbaru, tidak ikut saringan.
  const terbaru = useQuery(penilaianListQuery({ status: 'final', per_page: 1 }));
  const rows = React.useMemo(() => list.data ?? [], [list.data]);

  const grup = React.useMemo(() => {
    const m = new Map<string, Penilaian[]>();
    for (const p of [...rows].sort((a, b) => b.tahun - a.tahun || b.semester - a.semester)) {
      const k = periodeKey(p);
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return [...m.entries()];
  }, [rows]);

  const unit =
    me?.role === 'operator_sekolah'
      ? me.sekolah_nama
      : me?.sudin_nama
        ? `Sudin ${me.sudin_nama}`
        : '';

  return (
    <>
      <PageTitle
        back={{ href: '/dashboard/kinerja-p3k', label: 'Kembali ke Kinerja P3K PW' }}
        title='Unduh dokumen kinerja Final'
        description={`${unit ?? ''} · ${terbaru.data?.pagination.total ?? 0} dokumen`}
      />

      {terbaru.isLoading ? (
        <Panel className='h-[180px]' />
      ) : terbaru.data?.data[0] ? (
        <FinalHero p={terbaru.data.data[0]} />
      ) : null}

      <DetailLayout
        main={
          list.isError ? (
            <Panel>
              <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
            </Panel>
          ) : list.isLoading ? (
            <div className='flex flex-col gap-3'>
              <Skeleton className='h-4 w-[280px]' />
              <TrTable columns={columns} rows={undefined} rowKey={(p) => p.id} loading />
            </div>
          ) : grup.length === 0 ? (
            <Panel>
              <EmptyState
                icon={<Lu.Archive className='size-5' />}
                title={q.cari || periode ? 'Dokumen tidak ditemukan' : 'Belum ada dokumen Final'}
                description={
                  q.cari || periode
                    ? 'Ubah periode atau nama pegawai, lalu cari lagi.'
                    : 'Dokumen kinerja yang sudah ditetapkan Final oleh Sudin akan tersimpan di sini.'
                }
              />
            </Panel>
          ) : (
            grup.map(([k, items]) => (
              <section key={k} className='flex flex-col gap-3'>
                <h2 className='flex items-baseline gap-2'>
                  <span className='text-ink text-[15px] leading-[1.4] font-semibold'>
                    {periodeLabel(parsePeriode(k)!)}
                  </span>
                  <span className='text-ink-2 text-[13px]'>{items.length} dokumen</span>
                </h2>
                <TrTable columns={columns} rows={items} rowKey={(p) => p.id} />
              </section>
            ))
          )
        }
        aside={
          <Panel className='flex flex-col gap-4 p-5'>
            <PanelTitle>Saring arsip</PanelTitle>
            <Field label='Periode'>
              <TrSelect
                value={q.periode}
                onChange={(e) => setQ({ periode: e.target.value || null })}
              >
                <option value=''>Semua periode</option>
                {daftarPeriode(6).map((p) => (
                  <option key={periodeKey(p)} value={periodeKey(p)}>
                    {periodeLabel(p)}
                  </option>
                ))}
              </TrSelect>
            </Field>
            <Field label='Pegawai'>
              <label className='bg-surface border-control focus-within:border-focus flex items-center gap-2 rounded-[12px] border px-4 py-3'>
                <Lu.Search className='text-ink-2 size-4 shrink-0' />
                <span className='sr-only'>Cari nama pegawai</span>
                <input
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder='Cari nama pegawai'
                  className='text-ink placeholder:text-ink-3 w-full bg-transparent text-sm outline-none'
                />
              </label>
            </Field>
          </Panel>
        }
      />
    </>
  );
}
