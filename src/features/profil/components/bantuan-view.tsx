'use client';

// Bantuan & kontak Sudin (tanpa frame khusus; gaya kartu "Kontak Sudin" H5).
// Operator: kontak Sudin sekolahnya. Staf/pimpinan: Sudin wilayahnya. Admin: Sudin Jakarta Barat.
// Staf Sudin dan admin bisa mengubah kontak lewat PUT /api/sudin/{id}/kontak.

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import * as React from 'react';
import { Lu } from '@/components/icons';
import {
  EmptyState,
  ErrorState,
  PageTitle,
  Panel,
  PanelTitle,
  Skeleton
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { sekolahProfilQuery, sudinListQuery } from '../api/queries';
import type { Sudin } from '../api/types';
import { KontakSudinCard, KontakSudinDialog } from './kontak-sudin';
import { cn } from '@/lib/utils';

const PANDUAN = [
  {
    icon: Lu.KeyRound,
    title: 'Lupa atau ingin mengganti kata sandi',
    body: 'Ganti sendiri di Profil akun. Bila lupa, minta admin Sudin mengatur ulang kata sandi.',
    href: '/dashboard/profil',
    link: 'Buka profil akun'
  },
  {
    icon: Lu.Clock3,
    title: 'Memantau kabar pengajuan',
    body: 'Setiap perubahan status, tenggat, dan permintaan perbaikan dikirim ke Notifikasi.',
    href: '/dashboard/notifikasi',
    link: 'Buka notifikasi'
  },
  {
    icon: Lu.UserPen,
    title: 'Data guru atau sekolah keliru',
    body: 'Perubahan nama, NIP, golongan, atau data sekolah diajukan ke Sudin lewat kontak di halaman ini.',
    href: '/dashboard/pendidik',
    link: 'Buka data guru'
  }
];

export function BantuanView() {
  const { data: me } = useMe();
  const operator = me?.role === 'operator_sekolah';
  const bisaUbah = me?.role === 'staf_sudin' || me?.role === 'admin';

  const profil = useQuery({
    ...sekolahProfilQuery(me?.sekolah_id ?? ''),
    enabled: operator && !!me?.sekolah_id
  });
  const sudins = useQuery({ ...sudinListQuery(), enabled: !!me && !operator });
  const [edit, setEdit] = React.useState<Sudin | null>(null);

  const q = operator ? profil : sudins;
  const list: Sudin[] = operator
    ? profil.data?.sudin
      ? [profil.data.sudin]
      : []
    : (sudins.data ?? []).filter(
        // Akun tanpa Sudin (admin) memakai Jakarta Barat, satu-satunya wilayah Teralur.
        (s) => (me?.sudin_id ? s.id === me.sudin_id : s.kode === 'JB')
      );

  return (
    <>
      <PageTitle
        title='Bantuan & kontak Sudin'
        description={
          operator
            ? `${me?.sekolah_nama ?? ''} · layanan kepegawaian dibina ${list[0] ? `Sudin ${list[0].nama}` : 'Sudin'}`
            : 'Kontak layanan kepegawaian yang tampil di profil sekolah'
        }
      />
      <div className='flex w-full flex-col items-start gap-4 xl:flex-row'>
        <div className='flex w-full min-w-0 flex-1 flex-col gap-4'>
          {!me || q.isPending ? (
            <Panel className='flex flex-col gap-3'>
              <Skeleton className='h-3 w-1/3' />
              <Skeleton className='h-2.5 w-1/2' />
            </Panel>
          ) : q.isError ? (
            <Panel>
              <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
            </Panel>
          ) : list.length === 0 ? (
            <Panel>
              <EmptyState
                icon={<Lu.Phone className='size-5' />}
                title='Kontak Sudin belum tersedia'
                description='Belum ada sekolah di wilayah akun ini, jadi kontak Sudin belum bisa ditampilkan.'
              />
            </Panel>
          ) : (
            <div className={cn('grid grid-cols-1 gap-4', list.length > 1 && 'lg:grid-cols-2')}>
              {list.map((s) => (
                <KontakSudinCard
                  key={s.id}
                  sudin={s}
                  title={list.length > 1 || !operator ? `Kontak Sudin ${s.nama}` : 'Kontak Sudin'}
                  petugas={operator ? profil.data?.petugas_sudin : undefined}
                  onEdit={bisaUbah ? () => setEdit(s) : undefined}
                />
              ))}
            </div>
          )}
        </div>
        <aside className='w-full shrink-0 xl:w-[340px]'>
          <Panel className='flex flex-col gap-4'>
            <PanelTitle>Panduan singkat</PanelTitle>
            <ul className='flex flex-col'>
              {PANDUAN.map((p) => (
                <li
                  key={p.title}
                  className='border-line flex gap-3 border-t py-3 first:border-t-0 first:pt-0'
                >
                  <span className='bg-sunken text-ink-2 flex size-8 shrink-0 items-center justify-center rounded-full'>
                    <p.icon className='size-4' />
                  </span>
                  <div className='flex min-w-0 flex-col gap-1 leading-[1.4]'>
                    <p className='text-ink text-[13px] font-medium'>{p.title}</p>
                    <p className='text-ink-2 text-xs leading-[1.5]'>{p.body}</p>
                    <Link
                      href={p.href}
                      className='text-action inline-flex w-fit items-center gap-1 text-xs font-medium hover:underline'
                    >
                      {p.link}
                      <Lu.ChevronRight className='size-3' />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>
      <KontakSudinDialog sudin={edit} onOpenChange={(o) => !o && setEdit(null)} />
    </>
  );
}
