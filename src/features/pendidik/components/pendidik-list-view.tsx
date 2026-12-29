'use client';

// G01 Data Pendidik (staf/pimpinan/admin, Figma 486:13936) dan H3 Data Guru Sekolah (operator, 486:27642).
// Mobile: MG01 486:31473, MH3 486:31753. Cari `?search=` datang dari top bar.

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { Crumb, initials } from '@/components/teralur/app-shell';
import { ImporDialog } from '@/components/teralur/impor-dialog';
import { SearchBox } from '@/components/teralur/search-box';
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
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { SekolahFilter } from '@/features/profil/components/sekolah-filter';
import { nip } from '@/lib/format';
import {
  kategoriCountsQuery,
  mapelAnjabQuery,
  pendidikCountsQuery,
  pendidikListQuery
} from '../api/queries';
import {
  type AnjabGuru,
  KATEGORI_PENDIDIK,
  type KategoriPendidik,
  type Pendidik,
  type PendidikQuery,
  STATUS_KEPEGAWAIAN,
  statusLabel
} from '../api/types';
import { berlaku, identitas, kelengkapan } from '../utils';
import { PendidikFormDialog } from './pendidik-form-dialog';

const PER_PAGE = 20;

function useFilters() {
  return useQueryStates(
    {
      search: parseAsString.withDefault(''),
      status: parseAsString.withDefault(''),
      kategori: parseAsString.withDefault(''),
      sekolah: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
}

/** Saringan pendidik / tendik / kepala sekolah; jumlahnya mengikuti saringan lain. */
function SaringKategori({
  value,
  onChange,
  query
}: {
  value: string;
  onChange: (v: string) => void;
  query: Omit<PendidikQuery, 'kategori'>;
}) {
  const jumlah = useQuery({ ...kategoriCountsQuery(query), placeholderData: keepPreviousData });
  return (
    <FilterChips
      menu={false}
      options={[
        { value: '', label: 'Semua', count: jumlah.data?.semua },
        ...Object.entries(KATEGORI_PENDIDIK).map(([k, label]) => ({
          value: k,
          label,
          count: jumlah.data?.[k]
        }))
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

const LabelKategori = ({ p }: { p: Pendidik }) =>
  p.kategori !== 'pendidik' && (
    <span className='bg-selected text-action rounded-[6px] px-1.5 py-0.5 text-xs font-medium'>
      {KATEGORI_PENDIDIK[p.kategori]}
    </span>
  );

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
  const [impor, setImpor] = React.useState(false);
  const base = {
    search: f.search || undefined,
    sekolah_id: f.sekolah || undefined
  };
  const kategori = f.kategori || undefined;
  const list = useQuery({
    ...pendidikListQuery({
      ...base,
      kategori,
      status_kepegawaian: f.status || undefined,
      page: f.page,
      per_page: PER_PAGE
    }),
    placeholderData: keepPreviousData
  });
  const counts = useQuery({
    ...pendidikCountsQuery({ ...base, kategori }),
    placeholderData: keepPreviousData
  });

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
            <div className='flex min-w-0 flex-col items-start gap-1.5'>
              <PersonCell large name={p.nama} sub={identitas(p, nip)} />
              <LabelKategori p={p} />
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
          {(p.golongan || berlaku(p.status_kepegawaian, 'golongan')) && (
            <span className='text-ink-2 text-xs'>Golongan {p.golongan || 'belum diisi'}</span>
          )}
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

  return (
    <>
      <PageTitle
        title='Data Pendidik dan Tendik'
        description='Data induk guru, kepala sekolah, dan tendik dari Excel Sudin · dipakai Anjab dan persuratan'
        action={
          pengelola && (
            <>
              <TrButton
                variant='secondary'
                icon={<Lu.Upload className='size-4' />}
                onClick={() => setImpor(true)}
              >
                Impor Excel
              </TrButton>
              <TrButton icon={<Lu.Plus className='size-4' />} onClick={() => setTambah(true)}>
                Tambah pendidik
              </TrButton>
            </>
          )
        }
      />
      <SaringKategori
        value={f.kategori}
        onChange={(v) => setF({ kategori: v || null, page: null })}
        query={{ ...base, status_kepegawaian: f.status || undefined }}
      />
      <div className='flex w-full flex-wrap items-center gap-2'>
        <FilterChips
          menu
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
        <SekolahFilter
          value={f.sekolah}
          onChange={(v) => setF({ sekolah: v || null, page: null })}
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
              title={
                f.search || f.status || f.kategori || f.sekolah
                  ? 'Tidak ada pendidik yang cocok'
                  : 'Belum ada data pendidik'
              }
              description={
                f.search || f.status || f.kategori || f.sekolah
                  ? 'Ubah kata kunci atau saringan untuk melihat pendidik lain.'
                  : 'Data induk guru di wilayah ini akan tampil di sini.'
              }
              action={
                (f.search || f.status || f.kategori || f.sekolah) && (
                  <TrButton
                    variant='secondary'
                    size='sm'
                    onClick={() =>
                      setF({
                        search: null,
                        status: null,
                        kategori: null,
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
      {impor && (
        <ImporDialog
          jenis='guru'
          path='/api/pendidik'
          templat='templat-guru.xlsx'
          onClose={() => setImpor(false)}
        />
      )}
      {pengelola && (
        <PendidikFormDialog
          open={tambah}
          onOpenChange={setTambah}
          defaultSekolahId={f.sekolah || undefined}
          defaultKategori={(f.kategori as KategoriPendidik) || undefined}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------ H3 */

function DataGuruSekolah() {
  const { data: me } = useMe();
  const [f, setF] = useFilters();
  const base = { search: f.search || undefined };
  const kategori = f.kategori || undefined;
  const list = useQuery({
    ...pendidikListQuery({
      ...base,
      kategori,
      status_kepegawaian: f.status || undefined,
      page: f.page,
      per_page: PER_PAGE
    }),
    placeholderData: keepPreviousData
  });
  const counts = useQuery({
    ...pendidikCountsQuery({ ...base, kategori }),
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
    { value: '', label: 'Semua', count: counts.data?.semua },
    ...(Object.keys(STATUS_KEPEGAWAIAN) as (keyof typeof STATUS_KEPEGAWAIAN)[])
      .filter((s) => (counts.data?.[s] ?? 0) > 0 || f.status === s)
      .map((s) => ({
        value: s as string,
        label: STATUS_KEPEGAWAIAN[s],
        count: counts.data?.[s] ?? 0
      }))
  ];

  const columns: Column<Pendidik>[] = [
    {
      key: 'guru',
      header: 'Guru',
      width: 280,
      cell: (p) => (
        <div className='flex flex-col items-start gap-1.5'>
          <PersonCell large name={p.nama} sub={identitas(p, nip)} />
          <LabelKategori p={p} />
        </div>
      )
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
        description={`${me?.sekolah_nama ?? ''} · ${total.data?.semua ?? '…'} orang`}
      />
      {belumRiil.length > 0 && (
        <Callout
          tone='warning'
          title={`${belumRiil.length} data perlu dilengkapi${namaBelum.length ? ` · mapel riil ${namaBelum.join(' dan ')} belum diisi` : ' · mapel riil belum diisi'}`}
        />
      )}
      <SaringKategori
        value={f.kategori}
        onChange={(v) => setF({ kategori: v || null, page: null })}
        query={{ ...base, status_kepegawaian: f.status || undefined }}
      />
      <div className='flex w-full flex-wrap items-center gap-2'>
        <FilterChips
          menu
          className='flex-1'
          options={chips}
          value={f.status}
          onChange={(v) => setF({ status: v || null, page: null })}
        />
        <SearchBox
          value={f.search}
          onChange={(v) => setF({ search: v || null, page: null })}
          className='w-full sm:w-[220px]'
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
              title={
                f.search || f.status || f.kategori
                  ? 'Tidak ada guru yang cocok'
                  : 'Belum ada data guru'
              }
              description={
                f.search || f.status || f.kategori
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
              Menampilkan {list.data.data.length} dari {list.data.pagination.total} orang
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
