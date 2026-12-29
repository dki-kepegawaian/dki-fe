'use client';

// U1 Profil Akun (staf/pimpinan/admin, Figma 486:26980) dan H5 Profil Akun Sekolah (operator, 486:28589).
// Mobile: MU1 486:31361.

import { useMutation, useQuery } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { Badge } from '@/components/teralur/status-badge';
import {
  ErrorState,
  InfoGrid,
  PageTitle,
  Panel,
  PanelTitle,
  Skeleton,
  TrInput
} from '@/components/teralur/ui';
import { ROLE_LABEL } from '@/config/nav-config';
import { riwayatMasukQuery, useMe } from '@/features/auth/api/queries';
import { keluarSesiLain } from '@/features/auth/api/service';
import type { Me, RiwayatMasuk } from '@/features/auth/api/types';
import { statusLabel } from '@/features/pendidik/api/types';
import { jam, nip, tglJam } from '@/lib/format';
import { sekolahProfilQuery } from '../api/queries';
import { KontakSudinCard } from './kontak-sudin';
import { PasswordForm } from './password-form';

export function ProfilView() {
  const me = useMe();
  if (me.isPending)
    return (
      <Panel className='flex flex-col gap-3'>
        <Skeleton className='h-3 w-1/3' />
        <Skeleton className='h-2.5 w-1/2' />
      </Panel>
    );
  if (me.isError) return <ErrorState message={me.error.message} onRetry={() => me.refetch()} />;
  return me.data.role === 'operator_sekolah' ? (
    <ProfilSekolah me={me.data} />
  ) : (
    <ProfilStaf me={me.data} />
  );
}

/* ------------------------------------------------------------ U1 */

function ReadOnly({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className='flex flex-col gap-1.5'>
      <p className='text-ink text-[13px] leading-[1.4] font-medium'>{label}</p>
      <TrInput readOnly disabled value={value || '—'} className='text-sm' />
    </div>
  );
}

function ProfilStaf({ me }: { me: Me }) {
  const wilayah = me.sudin_nama ?? (me.role === 'admin' ? 'Jakarta Barat' : '—');
  const unit =
    me.role === 'admin'
      ? 'Admin Sudin'
      : me.sudin_nama
        ? `Sudin Pendidikan Wilayah ${me.sudin_nama}`
        : '—';
  return (
    <>
      <PageTitle
        title='Kelola Profil Akun'
        description='Data akun dikelola admin Sudin · kata sandi bisa Anda ubah sendiri'
      />
      <div className='flex w-full flex-col items-start gap-4 xl:flex-row'>
        <div className='flex w-full min-w-0 flex-1 flex-col gap-4'>
          <Panel className='flex flex-col gap-4'>
            <PanelTitle
              action={
                <span className='text-ink-2 inline-flex items-center gap-1.5 text-[13px] leading-[1.4] font-medium'>
                  <Lu.ShieldCheck className='size-4' />
                  Hanya-baca
                </span>
              }
            >
              Data akun
            </PanelTitle>
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              <ReadOnly label='Nama lengkap' value={me.name} />
              <ReadOnly label='NIP' value={nip(me.nip)} />
              <ReadOnly label='Unit kerja' value={unit} />
              <ReadOnly label='Peran' value={ROLE_LABEL[me.role]} />
              <ReadOnly label='Mandat wilayah' value={wilayah} />
              <ReadOnly label='Nama pengguna' value={me.username} />
              <ReadOnly label='Email dinas' value={me.email} />
              {/* "Akun dibuat" di Figma: /api/user/me tidak mengirim tanggal dibuat, diganti nomor ponsel. */}
              <ReadOnly label='Nomor ponsel' value={me.telp_number} />
            </div>
            <p className='text-ink-2 text-xs leading-[1.4]'>
              Ada data yang salah? Hubungi admin Sudin di Subbag Kepegawaian untuk perbaikan.
            </p>
          </Panel>
          <PasswordForm />
        </div>
        <aside className='w-full shrink-0 xl:w-[340px]'>
          <RiwayatMasukPanel />
        </aside>
      </div>
    </>
  );
}

const hariPendek = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'short'
  })
    .format(new Date(iso))
    .replace('.', '');

function waktuMasuk(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const same = d.toDateString() === today.toDateString();
  return same ? `Hari ini, ${jam(iso)}` : `${hariPendek(iso)} · ${jam(iso)}`;
}

function RiwayatMasukPanel() {
  const riwayat = useQuery(riwayatMasukQuery());
  const [confirm, setConfirm] = React.useState(false);
  const keluar = useMutation({
    mutationFn: keluarSesiLain,
    onSuccess: () => {
      toast.success('Sesi lain dikeluarkan', {
        description: 'Hanya sesi di perangkat ini yang tetap aktif.'
      });
      setConfirm(false);
      riwayat.refetch();
    },
    onError: (e) => toast.error('Gagal mengeluarkan sesi lain', { description: e.message })
  });
  const items: RiwayatMasuk[] = riwayat.data?.slice(0, 4) ?? [];

  return (
    <Panel className='flex flex-col gap-4'>
      <PanelTitle sub={riwayat.data ? `${items.length} sesi terakhir` : undefined}>
        Riwayat masuk
      </PanelTitle>
      {riwayat.isPending ? (
        <div className='flex flex-col gap-3'>
          <Skeleton className='h-2.5 w-2/3' />
          <Skeleton className='h-2.5 w-1/2' />
        </div>
      ) : riwayat.isError ? (
        <ErrorState message={riwayat.error.message} onRetry={() => riwayat.refetch()} />
      ) : items.length === 0 ? (
        <p className='text-ink-2 text-sm'>Belum ada catatan masuk.</p>
      ) : (
        <ul className='flex flex-col'>
          {items.map((r, i) => (
            <li
              key={`${r.waktu}-${i}`}
              className='border-line flex items-start gap-3 border-t py-3 first:border-t-0 first:pt-0'
            >
              <span className='bg-sunken text-ink-2 flex size-8 shrink-0 items-center justify-center rounded-full'>
                <Lu.LogIn className='size-4' />
              </span>
              <div className='flex min-w-0 flex-1 flex-col leading-[1.4]'>
                <p className='text-ink text-[13px] font-medium'>{waktuMasuk(r.waktu)}</p>
                <p className='text-ink-2 text-xs'>{r.perangkat}</p>
              </div>
              {i === 0 && <Badge tone='selesai'>Sesi ini</Badge>}
            </li>
          ))}
        </ul>
      )}
      <button
        type='button'
        onClick={() => setConfirm(true)}
        className='text-action inline-flex w-fit cursor-pointer items-center gap-1 text-[13px] leading-[1.4] font-medium hover:underline'
      >
        Bukan Anda? Keluarkan semua sesi lain
        <Lu.ChevronRight className='size-3.5' />
      </button>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Keluarkan semua sesi lain?'
        consequence='Perangkat lain yang masuk dengan akun ini harus masuk lagi. Sesi di perangkat ini tetap aktif.'
        confirmLabel='Ya, keluarkan sesi lain'
        loadingText='Mengeluarkan…'
        loading={keluar.isPending}
        danger
        onConfirm={() => keluar.mutate()}
      />
    </Panel>
  );
}

/* ------------------------------------------------------------ H5 */

/** "081234564471" → "0812 •••• 4471". */
function maskPonsel(v?: string) {
  const s = (v ?? '').replace(/\D/g, '');
  if (s.length < 8) return v || '—';
  return `${s.slice(0, 4)} •••• ${s.slice(-4)}`;
}

function ProfilSekolah({ me }: { me: Me }) {
  const profil = useQuery({
    ...sekolahProfilQuery(me.sekolah_id ?? ''),
    enabled: !!me.sekolah_id
  });
  const riwayat = useQuery(riwayatMasukQuery());
  const p = profil.data;

  const rincianGuru = p
    ? Object.entries(p.guru_per_status)
        .filter(([, n]) => n > 0)
        .map(([s, n]) => `${n} ${statusLabel(s)}`)
        .join(', ')
    : '';

  return (
    <>
      <PageTitle
        title='Profil akun sekolah'
        description={`${me.name} · Operator ${me.sekolah_nama ?? ''}`}
      />
      <div className='flex w-full flex-col items-start gap-4 xl:flex-row'>
        <div className='flex w-full min-w-0 flex-1 flex-col gap-4'>
          <Panel className='flex flex-col gap-4'>
            <PanelTitle
              action={
                me.is_aktif ? (
                  <Badge tone='selesai'>Aktif</Badge>
                ) : (
                  <Badge tone='ditolak'>Nonaktif</Badge>
                )
              }
            >
              Data akun
            </PanelTitle>
            <InfoGrid
              items={[
                { label: 'Nama', value: me.name },
                { label: 'NIP', value: nip(me.nip) },
                { label: 'Peran', value: ROLE_LABEL[me.role] },
                { label: 'Email', value: me.email },
                { label: 'Nomor ponsel', value: maskPonsel(me.telp_number) },
                {
                  label: 'Masuk terakhir',
                  value: riwayat.data?.[0] ? tglJam(riwayat.data[0].waktu) : ''
                }
              ]}
            />
          </Panel>

          <Panel className='flex flex-col gap-4'>
            <PanelTitle>Data sekolah</PanelTitle>
            {profil.isPending ? (
              <div className='flex flex-col gap-3'>
                <Skeleton className='h-2.5 w-1/2' />
                <Skeleton className='h-2.5 w-1/3' />
              </div>
            ) : profil.isError ? (
              <ErrorState message={profil.error.message} onRetry={() => profil.refetch()} />
            ) : (
              <InfoGrid
                items={[
                  { label: 'Nama sekolah', value: p?.nama },
                  { label: 'NPSN', value: p?.npsn },
                  {
                    label: 'Kecamatan',
                    value: [p?.kecamatan, p?.sudin?.nama].filter(Boolean).join(', ')
                  },
                  { label: 'Kepala sekolah', value: p?.kepala_sekolah },
                  { label: 'Operator', value: p?.operator.join(', ') },
                  {
                    label: 'Jumlah guru',
                    value: p ? `${p.jumlah_guru} guru${rincianGuru ? ` (${rincianGuru})` : ''}` : ''
                  },
                  { label: 'Jumlah tendik', value: p ? `${p.jumlah_tendik} orang` : '' }
                ]}
              />
            )}
            <p className='text-ink-2 flex items-center gap-1.5 text-xs leading-[1.4]'>
              <Lu.CircleHelp className='size-3.5' />
              Perubahan data sekolah diajukan lewat Sudin.
            </p>
          </Panel>

          <PasswordForm layout='three' />
        </div>
        <aside className='w-full shrink-0 xl:w-[340px]'>
          {p?.sudin ? (
            <KontakSudinCard sudin={p.sudin} petugas={p.petugas_sudin} />
          ) : profil.isPending ? (
            <Panel>
              <Skeleton className='h-3 w-1/2' />
            </Panel>
          ) : null}
        </aside>
      </div>
    </>
  );
}
