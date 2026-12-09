'use client';

// G01 Data Pendidik (staf/pimpinan/admin, Figma 486:13936) dan H3 Data Guru Sekolah (operator, 486:27642).
// Mobile: MG01 486:31473, MH3 486:31753. Cari `?search=` datang dari top bar.

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { Crumb, initials } from '@/components/teralur/app-shell';
import { Badge } from '@/components/teralur/status-badge';
import {
  Callout,
  type Column,
  EmptyState,
  ErrorState,
  FilterChips,
  PageTitle,
  Pager,
  PersonCell,
  RowLink,
  TrButton,
  TrTable,
  controlCls
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { sekolahListQuery } from '@/features/profil/api/queries';
import { nip } from '@/lib/format';
import { cn } from '@/lib/utils';
import { mapelAnjabQuery, pendidikCountsQuery, pendidikListQuery } from '../api/queries';
import { type AnjabGuru, type Pendidik, STATUS_KEPEGAWAIAN, statusLabel } from '../api/types';
import { identitas, kelengkapan } from '../utils';
import { PendidikFormDialog } from './pendidik-form-dialog';

const PER_PAGE = 20;

function useFilters() {
  return useQueryStates(
    {
      search: parseAsString.withDefault(''),
      status: parseAsString.withDefault(''),
      sekolah: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
}

function SearchBox({
  value,
  onChange,
  className
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  const [q, setQ] = React.useState(value);
  // Ikuti nilai URL (mis. dari top bar) tanpa effect.
  const [prev, setPrev] = React.useState(value);
  if (value !== prev) {
    setPrev(value);
    setQ(value);
  }
  React.useEffect(() => {
    if (q === value) return;
    const t = setTimeout(() => onChange(q), 350);
    return () => clearTimeout(t);
  }, [q, value, onChange]);
  return (
    <label
      className={cn(
        'bg-surface border-line focus-within:border-focus flex h-10 items-center gap-2 rounded-[10px] border pr-3 pl-3.5',
        className
      )}
    >
      <Lu.Search className='text-ink-2 size-4 shrink-0' />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder='Cari nama atau NIP'
        aria-label='Cari nama atau NIP'
        className='text-ink placeholder:text-ink-3 w-full min-w-0 bg-transparent text-[13px] outline-none'
      />
      {q && (
        <button
          type='button'
          aria-label='Hapus pencarian'
          onClick={() => setQ('')}
          className='text-ink-2 cursor-pointer'
        >
          <Lu.X className='size-3.5' />
        </button>
      )}
    </label>
  );
}

export function PendidikListView() {
  const { data: me } = useMe();
  if (!me) return null;
  return me.role === 'operator_sekolah' ? <DataGuruSekolah /> : <DataPendidik role={me.role} />;
}

/* ------------------------------------------------------------ G01 */

function DataPendidik({ role }: { role: string }) {
  const [f, setF] = useFilters();
  const pengelola = role === 'staf_sudin' || role === 'admin';
  const [tambah, setTambah] = React.useState(false);
  const base = {
    search: f.search || undefined,
    sekolah_id: f.sekolah || undefined
  };
  const list = useQuery({
    ...pendidikListQuery({
      ...base,
      status_kepegawaian: f.status || undefined,
      page: f.page,
      per_page: PER_PAGE
    }),
    placeholderData: keepPreviousData
  });
  const counts = useQuery({
    ...pendidikCountsQuery(base),
    placeholderData: keepPreviousData
  });
  const sekolah = useQuery(sekolahListQuery());

  const chips = [
    { value: '', label: 'Semua', count: counts.data?.semua },
    ...(Object.keys(STATUS_KEPEGAWAIAN) as (keyof typeof STATUS_KEPEGAWAIAN)[]).map((s) => ({
      value: s as string,
      label: STATUS_KEPEGAWAIAN[s],
      count: counts.data?.[s]
    }))
  ];

  const columns: Column<Pendidik>[] = [
    {
      key: 'pendidik',
      header: 'Pendidik',
      width: 300,
      cell: (p) => {
        const k = kelengkapan(p);
        return (
          <div className='flex items-start gap-3'>
            <span className='bg-sunken text-ink-2 flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold'>
              {initials(p.nama)}
            </span>
            <div className='flex min-w-0 flex-col gap-1.5'>
              <PersonCell large name={p.nama} sub={identitas(p, nip)} />
              {k.kosong.length > 0 && <Badge tone='tindakan'>Perlu dilengkapi</Badge>}
            </div>
          </div>
        );
      }
    },
    {
      key: 'kepegawaian',
      header: 'Kepegawaian',
      width: 150,
      cell: (p) => (
        <div className='flex flex-col items-start gap-1 leading-[1.4]'>
          <span className='bg-sunken text-ink rounded-[6px] px-1.5 py-0.5 text-xs font-medium'>
            {statusLabel(p.status_kepegawaian)}
          </span>
          <span className='text-ink-2 text-xs'>Golongan {p.golongan || '—'}</span>
        </div>
      )
    },
    {
      key: 'jabatan',
      header: 'Jabatan · SK / Dapodik',
      width: 'flex',
      cell: (p) => <PersonCell name={p.jabatan || '—'} sub={p.jabatan_dapodik || undefined} />
    },
    {
      key: 'unit',
      header: 'Unit kerja',
      width: 'flex',
      cell: (p) => (
        <PersonCell
          name={p.sekolah?.nama ?? '—'}
          sub={[p.sekolah?.kecamatan, p.sekolah?.npsn && `NPSN ${p.sekolah.npsn}`]
            .filter(Boolean)
            .join(' · ')}
        />
      )
    },
    {
      key: 'aksi',
      header: '',
      width: 80,
      align: 'right',
      cell: (p) => <RowLink href={`/dashboard/pendidik/${p.id}`}>Buka</RowLink>
    }
  ];

  const kecamatan = React.useMemo(() => {
    const m = new Map<string, { id: string; nama: string }[]>();
    for (const s of sekolah.data?.data ?? [])
      m.set(s.kecamatan || 'Lainnya', [...(m.get(s.kecamatan || 'Lainnya') ?? []), s]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [sekolah.data]);

  return (
    <>
      <PageTitle
        title='Data Pendidik'
        description='Data induk guru dari Excel Sudin · dipakai Anjab dan persuratan'
        action={
          pengelola && (
            <TrButton icon={<Lu.Plus className='size-4' />} onClick={() => setTambah(true)}>
              Tambah pendidik
            </TrButton>
          )
        }
      />
      <div className='flex w-full flex-wrap items-center gap-2'>
        <FilterChips
          options={chips}
          value={f.status}
          onChange={(v) => setF({ status: v || null, page: null })}
          className='flex-1'
        />
        <SearchBox
          value={f.search}
          onChange={(v) => setF({ search: v || null, page: null })}
          className='w-full sm:w-[220px]'
        />
        <div className='w-full sm:w-[240px]'>
          <select
            value={f.sekolah}
            onChange={(e) => setF({ sekolah: e.target.value || null, page: null })}
            aria-label='Saring sekolah'
            className={cn(
              controlCls(),
              'h-10 cursor-pointer rounded-[10px] border-line py-0 text-[13px] font-medium'
            )}
          >
            <option value=''>Sekolah: semua</option>
            {kecamatan.map(([kec, items]) => (
              <optgroup key={kec} label={`Kecamatan ${kec}`}>
                {items.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>
      {list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : (
        <TrTable
          columns={columns}
          rows={list.data?.data}
          rowKey={(p) => p.id}
          loading={list.isPending}
          empty={
            <EmptyState
              icon={<Lu.Users className='size-5' />}
              title={
                f.search || f.status || f.sekolah
                  ? 'Tidak ada pendidik yang cocok'
                  : 'Belum ada data pendidik'
              }
              description={
                f.search || f.status || f.sekolah
                  ? 'Ubah kata kunci atau saringan untuk melihat pendidik lain.'
                  : 'Data induk guru di wilayah ini akan tampil di sini.'
              }
              action={
                (f.search || f.status || f.sekolah) && (
                  <TrButton
                    variant='secondary'
                    size='sm'
                    onClick={() =>
                      setF({
                        search: null,
                        status: null,
                        sekolah: null,
                        page: null
                      })
                    }
                  >
                    Hapus saringan
                  </TrButton>
                )
              }
            />
          }
          footer={
            list.data && (
              <Pager
                page={list.data.pagination.page}
                maxPage={list.data.pagination.max_page}
                total={list.data.pagination.total}
                shown={list.data.data.length}
                onPage={(p) => setF({ page: p })}
              />
            )
          }
        />
      )}
      {pengelola && (
        <PendidikFormDialog
          open={tambah}
          onOpenChange={setTambah}
          defaultSekolahId={f.sekolah || undefined}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------ H3 */

function PillChips({
  options,
  value,
  onChange
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className='flex flex-1 flex-wrap items-center gap-2' role='tablist'>
      {options.map((o) => (
        <button
          key={o.value}
          type='button'
          role='tab'
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'cursor-pointer rounded-full border px-3.5 py-2 text-[13px] leading-[1.4] font-medium transition-colors',
            o.value === value
              ? 'border-action bg-selected text-ink'
              : 'border-line bg-surface text-ink hover:bg-sunken'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function DataGuruSekolah() {
  const { data: me } = useMe();
  const [f, setF] = useFilters();
  const base = { search: f.search || undefined };
  const list = useQuery({
    ...pendidikListQuery({
      ...base,
      status_kepegawaian: f.status || undefined,
      page: f.page,
      per_page: PER_PAGE
    }),
    placeholderData: keepPreviousData
  });
  const counts = useQuery({
    ...pendidikCountsQuery(base),
    placeholderData: keepPreviousData
  });
  const total = useQuery(pendidikCountsQuery({}));
  const anjab = useQuery(mapelAnjabQuery());

  const mapel = React.useMemo(() => {
    const m = new Map<string, AnjabGuru>();
    for (const g of anjab.data ?? []) m.set(g.pendidik_id, g);
    return m;
  }, [anjab.data]);
  const belumRiil = (anjab.data ?? []).filter((g) => !g.mapel_riil?.trim());
  const namaBelum = (list.data?.data ?? [])
    .filter((p) => belumRiil.some((g) => g.pendidik_id === p.id))
    .map((p) => p.nama.replace(/,.*$/, ''));

  const chips = [
    { value: '', label: `Semua (${counts.data?.semua ?? '…'})` },
    ...(Object.keys(STATUS_KEPEGAWAIAN) as (keyof typeof STATUS_KEPEGAWAIAN)[])
      .filter((s) => (counts.data?.[s] ?? 0) > 0 || f.status === s)
      .map((s) => ({
        value: s as string,
        label: `${STATUS_KEPEGAWAIAN[s]} (${counts.data?.[s] ?? 0})`
      }))
  ];

  const columns: Column<Pendidik>[] = [
    {
      key: 'guru',
      header: 'Guru',
      width: 280,
      cell: (p) => <PersonCell large name={p.nama} sub={identitas(p, nip)} />
    },
    {
      key: 'status',
      header: 'Status kepegawaian',
      width: 140,
      cell: (p) => statusLabel(p.status_kepegawaian)
    },
    {
      key: 'golongan',
      header: 'Golongan',
      width: 130,
      cell: (p) =>
        p.golongan ? (
          <PersonCell
            name={<span className='font-normal'>{p.golongan}</span>}
            sub={p.pangkat || undefined}
          />
        ) : (
          '—'
        )
    },
    {
      key: 'mapel',
      header: 'Mapel SK / riil',
      width: 'flex',
      cell: (p) => {
        const g = mapel.get(p.id);
        const sk = g?.mapel_sk || p.jabatan_dapodik || '—';
        const riil = g ? g.mapel_riil?.trim() : null;
        return (
          <div className='flex flex-col gap-0.5 leading-[1.4]'>
            <p className='text-ink text-[13px]'>SK: {sk}</p>
            {riil ? (
              <p className='text-ink-2 text-xs'>Riil: {riil}</p>
            ) : g ? (
              <p className='text-st-tindakan-fg text-xs font-medium'>Riil: belum diisi</p>
            ) : (
              <p className='text-ink-3 text-xs'>Riil: —</p>
            )}
          </div>
        );
      }
    },
    {
      key: 'aksi',
      header: 'Aksi',
      width: 70,
      align: 'right',
      cell: (p) => <RowLink href={`/dashboard/pendidik/${p.id}`}>Buka</RowLink>
    }
  ];

  return (
    <>
      <Crumb trail='Data guru sekolah' />
      <PageTitle
        title='Data guru sekolah'
        description={`${me?.sekolah_nama ?? ''} · ${total.data?.semua ?? '…'} guru`}
      />
      {belumRiil.length > 0 && (
        <Callout
          tone='warning'
          title={`${belumRiil.length} data perlu dilengkapi${namaBelum.length ? ` · mapel riil ${namaBelum.join(' dan ')} belum diisi` : ' · mapel riil belum diisi'}`}
        />
      )}
      <div className='flex w-full flex-wrap items-center gap-2'>
        <PillChips
          options={chips}
          value={f.status}
          onChange={(v) => setF({ status: v || null, page: null })}
        />
        <SearchBox
          value={f.search}
          onChange={(v) => setF({ search: v || null, page: null })}
          className='w-full rounded-full sm:w-[200px]'
        />
      </div>
      {list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : (
        <TrTable
          columns={columns}
          rows={list.data?.data}
          rowKey={(p) => p.id}
          loading={list.isPending}
          empty={
            <EmptyState
              icon={<Lu.Users className='size-5' />}
              title={f.search || f.status ? 'Tidak ada guru yang cocok' : 'Belum ada data guru'}
              description={
                f.search || f.status
                  ? 'Ubah kata kunci atau saringan untuk melihat guru lain.'
                  : 'Data guru sekolah diisi Sudin dari data induk kepegawaian.'
              }
            />
          }
        />
      )}
      <div className='flex w-full flex-wrap items-center gap-3'>
        <p className='text-ink-2 flex flex-1 items-center gap-1.5 text-xs leading-[1.4]'>
          <Lu.CircleHelp className='size-3.5 shrink-0' />
          Perubahan nama, NIP, atau golongan diajukan lewat Sudin.
        </p>
        {list.data && (
          <div className='flex items-center gap-3'>
            <p className='text-ink-2 text-xs leading-[1.4]'>
              Menampilkan {list.data.data.length} dari {list.data.pagination.total} guru
            </p>
            {list.data.pagination.max_page > 1 && (
              <>
                <TrButton
                  variant='secondary'
                  size='sm'
                  disabled={f.page <= 1}
                  onClick={() => setF({ page: f.page - 1 })}
                >
                  Sebelumnya
                </TrButton>
                <TrButton
                  variant='secondary'
                  size='sm'
                  disabled={f.page >= list.data.pagination.max_page}
                  onClick={() => setF({ page: f.page + 1 })}
                >
                  Berikutnya
                </TrButton>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
