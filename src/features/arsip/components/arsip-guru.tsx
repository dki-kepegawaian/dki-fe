'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  type Column,
  EmptyState,
  ErrorState,
  Field,
  InfoGrid,
  PageTitle,
  Pager,
  Panel,
  PersonCell,
  RowLink,
  SkeletonRows,
  TrButton,
  TrInput,
  TrTable
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { SuratArsipTabs } from '@/features/surat/components/shared';
import { nip, tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  arsipListQuery,
  cariGuruQuery,
  guruQuery,
  ringkasanQuery,
  sekolahOpsiQuery
} from '../api/queries';
import type { Arsip, Guru } from '../api/types';
import { KATEGORI, bisaUnggah, inisial, kategoriLabel, versiNomor } from './shared';

const PER_PAGE = 10;

const jabatanGuru = (g: Guru) =>
  [[g.jabatan, g.jabatan_dapodik].filter(Boolean).join(' '), g.sekolah?.nama]
    .filter(Boolean)
    .join(' · ');

/** R1 Arsip Kepegawaian Guru (staf Sudin, admin, pimpinan). */
export function ArsipGuruView() {
  const { data: me } = useMe();
  const [f, setF] = useQueryStates(
    {
      q: parseAsString.withDefault(''),
      sekolah: parseAsString.withDefault(''),
      guru: parseAsString.withDefault(''),
      kategori: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1)
    },
    { shallow: true }
  );
  const [cari, setCari] = React.useState(f.q);
  const [sekolah, setSekolah] = React.useState(f.sekolah);

  const sekolahQ = useQuery(sekolahOpsiQuery());
  const hasil = useQuery(cariGuruQuery(f.q, f.sekolah));
  const guru = useQuery(guruQuery(f.guru));

  // Satu guru ditemukan → langsung tampilkan arsipnya.
  const tunggal = hasil.data?.data.length === 1 ? hasil.data.data[0]!.id : '';
  React.useEffect(() => {
    if (tunggal && tunggal !== f.guru) setF({ guru: tunggal, page: 1 });
  }, [tunggal, f.guru, setF]);

  const cariSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setF({ q: cari.trim(), sekolah, guru: '', page: 1 });
  };

  const bolehLog = me?.role !== 'operator_sekolah';
  const daftarGuru = hasil.data && hasil.data.data.length > 1 ? hasil.data.data : null;

  return (
    <>
      <SuratArsipTabs />
      <PageTitle
        title='Arsip kepegawaian guru'
        description='Cari guru dengan NIP, NIKI, atau nama'
        action={
          bolehLog && (
            <Link
              href='/dashboard/arsip/log'
              className='text-action hover:bg-selected inline-flex items-center gap-2 rounded-[10px] px-[18px] py-2.5 text-sm font-medium'
            >
              <Lu.History className='size-4' />
              Log aktivitas
            </Link>
          )
        }
      />

      <Panel className='flex flex-col gap-3 px-5 py-5'>
        <form
          onSubmit={cariSubmit}
          className='flex w-full flex-col gap-3 md:flex-row md:items-end md:gap-3'
        >
          <Field label='Cari guru' className='flex-1'>
            <div className='relative'>
              <Lu.Search className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
              <TrInput
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder='NIP, NIKI, atau nama guru'
                className='pl-10'
              />
            </div>
          </Field>
          <Field label='Sekolah' className='md:w-[240px]'>
            <TrSelect value={sekolah} onChange={(e) => setSekolah(e.target.value)}>
              <option value=''>Semua sekolah</option>
              {sekolahQ.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama}
                </option>
              ))}
            </TrSelect>
          </Field>
          <TrButton
            type='submit'
            variant='secondary'
            className='py-3'
            icon={<Lu.Search className='size-4' />}
            loading={hasil.isFetching}
            loadingText='Mencari…'
          >
            Cari
          </TrButton>
        </form>
        {hasil.data && (
          <p className='text-ink-3 text-xs leading-[1.4]'>
            {hasil.data.pagination.total} guru ditemukan
          </p>
        )}
        {hasil.isError && (
          <ErrorState message={hasil.error.message} onRetry={() => hasil.refetch()} />
        )}
        {daftarGuru && (
          <div className='border-line flex flex-col rounded-[12px] border'>
            {daftarGuru.map((g) => (
              <div
                key={g.id}
                className={cn(
                  'border-line flex items-center gap-3 border-t px-4 py-3 first:border-t-0',
                  g.id === f.guru && 'bg-selected'
                )}
              >
                <PersonCell
                  name={g.nama}
                  sub={[nip(g.nip), jabatanGuru(g)].filter(Boolean).join(' · ')}
                  large
                />
                <div className='flex-1' />
                <RowLink onClick={() => setF({ guru: g.id, page: 1 })}>Pilih</RowLink>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {f.guru && (
        <div className='flex w-full flex-col items-start gap-5 xl:flex-row'>
          {guru.isError ? (
            <Panel className='w-full flex-1'>
              <ErrorState message={guru.error.message} onRetry={() => guru.refetch()} />
            </Panel>
          ) : !guru.data ? (
            <Panel className='w-full flex-1'>
              <SkeletonRows columns={3} rows={2} />
            </Panel>
          ) : (
            <GuruCard g={guru.data} role={me?.role} />
          )}
          <RingkasanArsip pendidikId={f.guru} />
        </div>
      )}

      <DaftarArsip
        pendidikId={f.guru}
        kategori={f.kategori}
        page={f.page}
        onKategori={(kategori) => setF({ kategori, page: 1 })}
        onPage={(page) => setF({ page })}
      />
    </>
  );
}

function GuruCard({ g, role }: { g: Guru; role?: string }) {
  const ringkas = useQuery(ringkasanQuery(g.id));
  const kelolaSurat = role === 'staf_sudin' || role === 'admin';
  return (
    <Panel className='flex w-full min-w-0 flex-1 flex-col gap-5'>
      <div className='flex items-center gap-3'>
        <span className='bg-selected text-action flex size-[52px] shrink-0 items-center justify-center rounded-full text-base font-semibold'>
          {inisial(g.nama)}
        </span>
        <div className='flex min-w-0 flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-lg font-semibold'>{g.nama}</p>
          <p className='text-ink-2 text-[13px]'>{jabatanGuru(g)}</p>
        </div>
      </div>
      <InfoGrid
        columns={3}
        className='sm:grid-cols-3'
        items={[
          { label: 'NIP', value: nip(g.nip) || '—' },
          {
            label: 'Pangkat / golongan',
            value: [g.pangkat, g.golongan].filter(Boolean).join(' · ') || '—'
          },
          {
            label: 'Status',
            value: [g.status_kepegawaian, g.tmt_cpns && `TMT ${tgl(g.tmt_cpns)}`]
              .filter(Boolean)
              .join(' · ')
          }
        ]}
      />
      <div className='border-line flex flex-wrap items-center gap-3 border-t pt-5'>
        <TrButton
          variant='secondary'
          icon={<Lu.Eye className='size-4' />}
          onClick={() =>
            document.getElementById('daftar-arsip')?.scrollIntoView({ behavior: 'smooth' })
          }
        >
          Lihat arsip · {ringkas.data?.total ?? '…'} dokumen
        </TrButton>
        {kelolaSurat && (
          <Link
            href={`/dashboard/surat/baru?jenis=tunjangan&nip=${encodeURIComponent(g.nip || g.nama)}`}
            className='bg-surface border-line text-ink hover:bg-sunken inline-flex items-center gap-2 rounded-[10px] border px-[18px] py-2.5 text-sm leading-[1.4] font-medium'
          >
            <Lu.ExternalLink className='size-4' />
            Buat surat tunjangan
          </Link>
        )}
        <div className='flex-1' />
        {bisaUnggah(role) && (
          <Link
            href={`/dashboard/arsip/baru?guru=${g.id}`}
            className='bg-action text-on-action hover:bg-action-hover inline-flex items-center gap-2 rounded-[10px] px-[18px] py-2.5 text-sm leading-[1.4] font-medium'
          >
            <Lu.Upload className='size-4' />
            Arsipkan dokumen
          </Link>
        )}
      </div>
    </Panel>
  );
}

function RingkasanArsip({ pendidikId }: { pendidikId: string }) {
  const q = useQuery(ringkasanQuery(pendidikId));
  const isi = KATEGORI.filter((k) => (q.data?.per_kategori[k] ?? 0) > 0);
  return (
    <Panel className='flex w-full shrink-0 flex-col gap-4 p-5 xl:w-[340px]'>
      <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>Ringkasan arsip</h2>
      {q.isLoading ? (
        <SkeletonRows columns={2} rows={3} />
      ) : q.isError ? (
        <p className='text-ink-2 text-[13px]'>{q.error.message}</p>
      ) : isi.length === 0 ? (
        <p className='text-ink-2 text-[13px]'>Belum ada dokumen di arsip guru ini.</p>
      ) : (
        <dl className='flex flex-col gap-3'>
          {isi.map((k) => (
            <div key={k} className='flex items-center justify-between leading-[1.4]'>
              <dt className='text-ink text-sm font-medium'>{kategoriLabel(k)}</dt>
              <dd className='text-ink-2 text-[13px]'>{q.data?.per_kategori[k]} dokumen</dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  );
}

const kolomDokumen: Column<Arsip> = {
  key: 'dok',
  header: 'Dokumen',
  width: 'flex',
  cell: (a) => <PersonCell name={a.jenis_dokumen} sub={versiNomor(a)} large />
};
const kolomGuru: Column<Arsip> = {
  key: 'guru',
  header: 'Guru',
  width: 240,
  cell: (a) => <PersonCell name={a.pendidik_nama} sub={a.sekolah_nama} />
};
const kolomSisa: Column<Arsip>[] = [
  {
    key: 'kat',
    header: 'Kategori',
    width: 160,
    cell: (a) => kategoriLabel(a.kategori)
  },
  {
    key: 'tgl',
    header: 'Tanggal · pengunggah',
    width: 200,
    cell: (a) => (
      <PersonCell
        name={<span className='font-normal'>{tgl(a.updated_at)}</span>}
        sub={a.diunggah_oleh}
        large
      />
    )
  },
  {
    key: 'aksi',
    header: '',
    width: 80,
    align: 'right',
    cell: (a) => <RowLink href={`/dashboard/arsip/${a.id}`}>Buka</RowLink>
  }
];
const COLS = [kolomDokumen, ...kolomSisa];
const COLS_GURU = [kolomDokumen, kolomGuru, ...kolomSisa];

function DaftarArsip({
  pendidikId,
  kategori,
  page,
  onKategori,
  onPage
}: {
  pendidikId: string;
  kategori: string;
  page: number;
  onKategori: (k: string) => void;
  onPage: (p: number) => void;
}) {
  const q = useQuery(
    arsipListQuery({
      pendidik_id: pendidikId || undefined,
      kategori,
      page,
      per_page: PER_PAGE
    })
  );
  const pg = q.data?.pagination;

  const columns = pendidikId ? COLS : COLS_GURU;

  return (
    <div id='daftar-arsip' className='flex w-full scroll-mt-4 flex-col gap-3 pt-2'>
      <div className='flex w-full flex-wrap items-end gap-3'>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
          <h2 className='text-ink text-lg leading-[1.4] font-semibold'>Daftar arsip</h2>
          {pg && (
            <p className='text-ink-2 text-xs leading-[1.4]'>
              Menampilkan {q.data?.data.length ?? 0} dari {pg.total} dokumen · urut terbaru
            </p>
          )}
        </div>
        <Field label='Kategori' className='w-full sm:w-[200px]'>
          <TrSelect value={kategori} onChange={(e) => onKategori(e.target.value)}>
            <option value=''>Semua kategori</option>
            {KATEGORI.map((k) => (
              <option key={k} value={k}>
                {kategoriLabel(k)}
              </option>
            ))}
          </TrSelect>
        </Field>
      </div>
      {q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : (
        <TrTable
          columns={columns}
          rows={q.data?.data}
          rowKey={(a) => a.id}
          loading={q.isLoading}
          empty={
            <EmptyState
              icon={<Lu.Archive className='size-5' />}
              title={
                kategori ? 'Tidak ada dokumen di kategori ini' : 'Belum ada dokumen diarsipkan'
              }
              description={
                pendidikId
                  ? 'Dokumen guru yang diarsipkan akan muncul di sini.'
                  : 'Cari guru untuk melihat atau mengarsipkan dokumennya.'
              }
            />
          }
          footer={
            pg && pg.max_page > 1 ? (
              <Pager
                page={pg.page}
                maxPage={pg.max_page}
                total={pg.total}
                shown={q.data?.data.length ?? 0}
                onPage={onPage}
              />
            ) : undefined
          }
        />
      )}
    </div>
  );
}
