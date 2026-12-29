'use client';

// G02 Profil Pendidik (Figma 486:14270, mobile MG02 486:31542). Staf/admin boleh mengubah;
// operator dan pimpinan hanya membaca.

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { Crumb, initials } from '@/components/teralur/app-shell';
import { Badge, StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  ErrorState,
  Panel,
  PanelTitle,
  Skeleton,
  TrButton
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { tautanKeRute } from '@/features/notifikasi/utils';
import { ApiError } from '@/lib/api';
import { nip, tgl, tglPanjang } from '@/lib/format';
import { cn } from '@/lib/utils';
import { pendidikDetailQuery, riwayatLayananQuery } from '../api/queries';
import { KATEGORI_PENDIDIK, type Pendidik, statusLabel } from '../api/types';
import { identitas, kelengkapan, maskNik, tampil } from '../utils';
import { PendidikFormDialog } from './pendidik-form-dialog';

function Nilai({ label, value, wide }: { label: string; value?: React.ReactNode; wide?: boolean }) {
  const kosong = value === null || value === undefined || value === '';
  return (
    <div className={cn('flex flex-col gap-1 leading-[1.4]', wide && 'sm:col-span-2')}>
      <dt className='text-ink-2 text-xs'>{label}</dt>
      <dd className='text-ink text-sm font-medium break-words'>
        {kosong ? <Badge tone='tindakan'>Belum diisi</Badge> : value}
      </dd>
    </div>
  );
}

function Kartu({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Panel className='flex flex-col gap-4'>
      <PanelTitle>{title}</PanelTitle>
      <dl className='grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3'>{children}</dl>
    </Panel>
  );
}

const bulan = (d: string) =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    month: 'short',
    year: 'numeric'
  })
    .format(new Date(d))
    .replace('.', '');

const MODUL_STATUS: Record<string, string> = { kinerja: 'kinerja_p3k' };

function RiwayatLayanan({ p }: { p: Pendidik }) {
  const riwayat = useQuery(riwayatLayananQuery(p.nip || p.nama));
  // Dicari dengan NIP bila ada (unik); tanpa NIP dicari nama, lalu disaring nama persis.
  const items = (riwayat.data?.data ?? []).filter(
    // Kasus disiplin bersifat rahasia dan hanya dibuka dari modulnya.
    (r) => r.modul !== 'disiplin' && (!!p.nip || r.pegawai === p.nama)
  );
  return (
    <Panel className='flex flex-col gap-3 p-5'>
      <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>Riwayat layanan</h2>
      {riwayat.isPending ? (
        <div className='flex flex-col gap-3'>
          <Skeleton className='h-2.5 w-2/3' />
          <Skeleton className='h-2.5 w-1/2' />
        </div>
      ) : riwayat.isError ? (
        <ErrorState message={riwayat.error.message} onRetry={() => riwayat.refetch()} />
      ) : items.length === 0 ? (
        <p className='text-ink-2 text-[13px] leading-[1.5]'>
          Belum ada pengajuan layanan untuk pendidik ini.
        </p>
      ) : (
        <ul className='flex flex-col'>
          {items.map((r) => (
            <li key={`${r.modul}-${r.id}`} className='border-line border-t first:border-t-0'>
              <Link
                href={tautanKeRute(r.tautan) ?? '#'}
                className='hover:bg-sunken -mx-2 flex items-center gap-2 rounded-[8px] px-2 py-2.5'
              >
                <div className='flex min-w-0 flex-1 flex-col leading-[1.4]'>
                  <p className='text-ink text-[13px] font-medium'>{r.modul_label}</p>
                  <p className='text-ink-2 text-xs'>
                    {r.nomor} · {bulan(r.diajukan)}
                  </p>
                </div>
                <StatusBadge modul={MODUL_STATUS[r.modul] ?? r.modul} status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function PendidikDetailView({ id }: { id: string }) {
  const { data: me } = useMe();
  const q = useQuery(pendidikDetailQuery(id));
  const [ubah, setUbah] = React.useState(false);
  const operator = me?.role === 'operator_sekolah';
  const pengelola = me?.role === 'staf_sudin' || me?.role === 'admin';
  const back = operator
    ? { href: '/dashboard/pendidik', label: 'Kembali ke Data guru sekolah' }
    : { href: '/dashboard/pendidik', label: 'Kembali ke Data Pendidik' };
  const crumbBase = operator ? 'Data guru sekolah' : 'Data Pendidik';

  if (q.isPending)
    return (
      <>
        <Crumb trail={crumbBase} />
        <Panel className='flex items-center gap-5'>
          <Skeleton className='size-14' />
          <div className='flex flex-1 flex-col gap-2'>
            <Skeleton className='h-3.5 w-1/3' />
            <Skeleton className='h-2.5 w-1/2' />
          </div>
        </Panel>
      </>
    );
  if (q.isError)
    return (
      <>
        <Crumb trail={crumbBase} />
        <Panel>
          <ErrorState
            title={
              q.error instanceof ApiError && q.error.status === 404
                ? 'Pendidik tidak ditemukan'
                : undefined
            }
            message={q.error.message}
            onRetry={() => q.refetch()}
          />
        </Panel>
      </>
    );

  const p = q.data;
  const k = kelengkapan(p);
  const s = p.sekolah;

  return (
    <>
      <Crumb trail={`${crumbBase} / ${p.nama.replace(/,.*$/, '')}`} />
      <Link
        href={back.href}
        className='text-action inline-flex w-fit items-center gap-1.5 text-[13px] font-medium hover:underline'
      >
        <Lu.ArrowLeft className='size-4' />
        {back.label}
      </Link>

      <Panel className='flex flex-wrap items-center gap-5'>
        <span className='bg-sunken text-ink-2 flex size-14 shrink-0 items-center justify-center rounded-full text-lg font-semibold'>
          {initials(p.nama)}
        </span>
        <div className='flex min-w-0 flex-1 flex-col gap-1 leading-[1.4]'>
          <h1 className='text-ink text-lg leading-[1.3] font-semibold'>{p.nama}</h1>
          <p className='text-ink-2 text-[13px]'>
            {[identitas(p, nip), [s?.nama, s?.kecamatan].filter(Boolean).join(', ')]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {pengelola && (
          <TrButton
            variant='secondary'
            icon={<Lu.Pencil className='size-4' />}
            onClick={() => setUbah(true)}
          >
            Ubah data
          </TrButton>
        )}
      </Panel>

      {k.kosong.length > 0 && (
        <Callout
          tone='warning'
          title={`Lengkapi ${k.kosong.length} data sebelum dipakai Anjab (${k.terisi} dari ${k.total} terisi)`}
        >
          Isi {k.kosong.join(', ')}.
        </Callout>
      )}

      <div className='flex w-full flex-col items-start gap-4 xl:flex-row'>
        <div className='flex w-full min-w-0 flex-1 flex-col gap-4'>
          <Kartu title='Identitas'>
            <Nilai label='NIK' value={maskNik(p.nik)} />
            <Nilai label='NUPTK' value={p.nuptk} />
            {tampil(p, 'nip') && <Nilai label='NIP' value={nip(p.nip)} />}
            {tampil(p, 'nrk') && <Nilai label='NRK' value={p.nrk} />}
            {tampil(p, 'nikki') && <Nilai label='NIKKI' value={p.nikki} />}
            <Nilai
              label='Tanggal lahir'
              value={p.tanggal_lahir ? tglPanjang(p.tanggal_lahir) : ''}
            />
          </Kartu>
          <Kartu title='Kepegawaian'>
            <Nilai label='Kategori' value={KATEGORI_PENDIDIK[p.kategori]} />
            <Nilai label='Status kepegawaian' value={statusLabel(p.status_kepegawaian)} />
            {tampil(p, 'golongan') && <Nilai label='Golongan' value={p.golongan} />}
            {tampil(p, 'pangkat') && <Nilai label='Pangkat' value={p.pangkat} />}
            <Nilai label='Jabatan' value={p.jabatan} />
            <Nilai label='Jabatan di Dapodik' value={p.jabatan_dapodik} />
            <Nilai label='Program studi' value={p.program_studi} />
            {tampil(p, 'sertifikasi') && <Nilai label='Sertifikasi' value={p.sertifikasi} />}
            {tampil(p, 'tmt_cpns') && (
              <Nilai label='TMT CPNS' value={p.tmt_cpns && tgl(p.tmt_cpns)} />
            )}
            {tampil(p, 'tmt_golongan') && (
              <Nilai label='TMT golongan' value={p.tmt_golongan && tgl(p.tmt_golongan)} />
            )}
          </Kartu>
          <Kartu title='Unit kerja'>
            <Nilai label='Sekolah' value={s?.nama} />
            <Nilai label='NPSN' value={s?.npsn} />
            <Nilai label='Kecamatan' value={s?.kecamatan} />
          </Kartu>
          <Kartu title='Kontak dan domisili'>
            <Nilai label='Email' value={p.email} />
            <Nilai label='Telepon' value={p.telepon} />
            <div className='hidden sm:block' />
            <Nilai label='Alamat domisili' value={p.alamat_domisili} />
            <Nilai label='Kota domisili' value={p.kota_domisili} />
          </Kartu>
          {operator && (
            <p className='text-ink-2 flex items-center gap-1.5 text-xs leading-[1.4]'>
              <Lu.CircleHelp className='size-3.5 shrink-0' />
              Perubahan nama, NIP, atau golongan diajukan lewat Sudin.
            </p>
          )}
        </div>
        <aside className='w-full shrink-0 xl:w-[340px]'>
          <RiwayatLayanan p={p} />
        </aside>
      </div>

      {pengelola && <PendidikFormDialog open={ubah} onOpenChange={setUbah} pendidik={p} />}
    </>
  );
}
