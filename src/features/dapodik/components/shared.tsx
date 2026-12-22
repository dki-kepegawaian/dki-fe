'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { FileRow, formatSize, TrButton, type ProgressStep } from '@/components/teralur/ui';
import { ApiError, apiOpen } from '@/lib/api';
import { nip } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { DapodikJenis, Lampiran, Tiket } from '../api/types';

export const JENIS: { value: DapodikJenis; label: string; description: string; judul: string }[] = [
  {
    value: 'revisi_akun_operator',
    label: 'Pergantian/revisi akun operator',
    description: 'Ganti atau perbaiki akun operator.',
    judul: 'Ajukan revisi akun operator'
  },
  {
    value: 'autentikasi_ptk',
    label: 'Autentikasi PTK/Admin Dapodik',
    description: 'Reset autentikasi akun PTK/admin.',
    judul: 'Ajukan autentikasi PTK/Admin Dapodik'
  },
  {
    value: 'kode_referral_yayasan',
    label: 'Kode referral operator yayasan',
    description: 'Minta kode referral operator yayasan.',
    judul: 'Ajukan kode referral operator yayasan'
  },
  {
    value: 'perbaikan_data_ptk',
    label: 'Perbaikan data PTK',
    description: 'Koreksi data PTK yang terkunci.',
    judul: 'Ajukan perbaikan data PTK'
  },
  {
    value: 'lainnya',
    label: 'Lainnya',
    description: 'Permintaan lain terkait Dapodik.',
    judul: 'Ajukan layanan Dapodik lainnya'
  }
];

export const jenisLabel = (j: string) => JENIS.find((x) => x.value === j)?.label ?? j;
export const isJenis = (j: string | null): j is DapodikJenis => JENIS.some((x) => x.value === j);

/** Label alasan per jenis (DP2: "Alasan pergantian"). */
export const uraianLabel = (j: string) =>
  j === 'revisi_akun_operator' ? 'Alasan pergantian' : 'Uraian permintaan';

/** NIK 16 digit → "3173 05•• •••• 0008" (DP2/DP4). */
export function samarNik(v?: string): string {
  if (!v) return '';
  const s = v.replace(/\s/g, '');
  if (s.length !== 16) return v;
  return `${s.slice(0, 4)} ${s.slice(4, 6)}•• •••• ${s.slice(12)}`;
}

/** Isi permintaan → pasangan label–nilai sesuai jenis (DP4/DP5). */
export function isianItems(t: Tiket): { label: string; value: React.ReactNode }[] {
  const i = t.isian ?? {};
  if (t.jenis === 'revisi_akun_operator')
    return [
      { label: 'Nama operator lama', value: i.nama_operator_lama },
      { label: 'Nama operator baru', value: i.nama_operator_baru },
      { label: 'NIK operator baru', value: samarNik(i.nik_operator_baru) },
      { label: 'Email operator baru', value: i.email_operator_baru }
    ];
  if (t.jenis === 'perbaikan_data_ptk')
    return [
      { label: 'PTK', value: t.pendidik?.nama },
      { label: 'NIP', value: nip(t.pendidik?.nip) },
      { label: 'Data yang diperbaiki', value: i.data_diperbaiki }
    ];
  return [];
}

/** Nama lampiran (Figma tidak memberi label di API; urutan unggah mengikuti formulir). */
export function lampiranLabel(t: Tiket, l: Lampiran, index: number): string {
  if (l.tahap !== 'pengajuan') return 'Dokumen pendukung';
  if (t.jenis === 'revisi_akun_operator')
    return ['SK penunjukan operator', 'Surat permohonan'][index] ?? `Lampiran ${index + 1}`;
  return `Lampiran ${index + 1}`;
}

export function LihatButton({ url, nama }: { url: string; nama: string }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <TrButton
      variant='ghost'
      size='sm'
      aria-label={`Lihat ${nama}`}
      loading={busy}
      icon={<Lu.Eye className='size-4' />}
      onClick={async () => {
        setBusy(true);
        try {
          await apiOpen(url);
        } catch (e) {
          toast.error('Berkas gagal dibuka', {
            description: e instanceof ApiError ? e.message : undefined
          });
        } finally {
          setBusy(false);
        }
      }}
    >
      Lihat
    </TrButton>
  );
}

export function LampiranList({ tiket }: { tiket: Tiket }) {
  const items = tiket.lampiran ?? [];
  if (items.length === 0) return <p className='text-ink-2 text-[13px]'>Tidak ada lampiran.</p>;
  let pengajuan = 0;
  return (
    <div className='flex flex-col gap-3'>
      {items.map((l, i) => {
        const idx = l.tahap === 'pengajuan' ? pengajuan++ : i;
        return (
          <FileRow
            key={l.dokumen?.id ?? i}
            name={lampiranLabel(tiket, l, idx)}
            meta={l.dokumen ? `${l.dokumen.nama_asli} · ${formatSize(l.dokumen.ukuran)}` : '—'}
            action={
              l.dokumen && <LihatButton url={l.dokumen.url} nama={lampiranLabel(tiket, l, idx)} />
            }
          />
        );
      })}
    </div>
  );
}

/** Slot unggah lampiran (DP2): kotak abu putus-putus + "Pilih file"; terisi = baris berkas. */
export function LampiranSlot({
  label,
  hint,
  required,
  file,
  onChange,
  error
}: {
  label: string;
  hint?: string;
  required?: boolean;
  file: File | null;
  onChange: (f: File | null) => void;
  error?: string;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type='file'
      accept='.pdf,application/pdf'
      className='hidden'
      onChange={(e) => {
        onChange(e.target.files?.[0] ?? null);
        e.target.value = '';
      }}
    />
  );
  const title = (
    <>
      {label}
      {required && ' *'}
    </>
  );
  if (file)
    return (
      <div className='flex flex-col gap-1.5'>
        {input}
        <FileRow
          name={title}
          meta={`${file.name} · ${formatSize(file.size)}`}
          tone={error ? 'error' : 'default'}
          action={
            <div className='flex items-center gap-1'>
              <TrButton
                variant='ghost'
                size='sm'
                aria-label={`Lihat ${label}`}
                icon={<Lu.Eye className='size-4' />}
                onClick={() => window.open(URL.createObjectURL(file), '_blank')}
              >
                Lihat
              </TrButton>
              <TrButton
                variant='ghost'
                size='sm'
                aria-label={`Ganti ${label}`}
                onClick={() => ref.current?.click()}
              >
                Ganti
              </TrButton>
            </div>
          }
        />
        {error && (
          <p role='alert' className='text-st-ditolak-fg text-xs'>
            {error}
          </p>
        )}
      </div>
    );
  return (
    <div className='flex flex-col gap-1.5'>
      {input}
      <div
        className={cn(
          'bg-sunken flex w-full items-center gap-3 rounded-[12px] border border-dashed px-4 py-3',
          error ? 'border-st-ditolak-fg' : 'border-control'
        )}
      >
        <div className='bg-surface text-action flex size-9 shrink-0 items-center justify-center rounded-[10px]'>
          <Lu.Upload className='size-[18px]' />
        </div>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-sm font-medium'>{title}</p>
          {hint && <p className='text-ink-2 text-xs'>{hint}</p>}
        </div>
        <TrButton
          variant='secondary'
          size='sm'
          aria-label={`Pilih file ${label}`}
          onClick={() => ref.current?.click()}
        >
          Pilih file
        </TrButton>
      </div>
      {error && (
        <p role='alert' className='text-st-ditolak-fg text-xs'>
          {error}
        </p>
      )}
    </div>
  );
}

/** Langkah Progres tiket. `peran` menentukan siapa "Anda". */
export function progresTiket(
  t: Pick<Tiket, 'status'> | null,
  peran: 'operator' | 'staf'
): ProgressStep[] {
  const ujung = peran === 'staf' ? 'Selesai + catatan ke sekolah' : 'Selesai + catatan';
  if (!t)
    return [
      { label: 'Isi formulir & lampiran', note: 'Anda', state: 'current' },
      { label: 'Tiket dikirim', state: 'todo' },
      { label: 'Ditinjau admin Dapodik', state: 'todo' },
      { label: 'Diproses di aplikasi Dapodik', note: 'Di luar sistem', state: 'todo' },
      { label: ujung, state: 'todo' }
    ];
  if (t.status === 'dibatalkan')
    return [
      { label: 'Tiket dikirim', state: 'done' },
      { label: 'Dibatalkan sekolah', state: 'done' }
    ];
  const selesai = t.status === 'selesai';
  const steps: ProgressStep[] = [
    { label: 'Tiket dikirim', state: 'done' },
    {
      label: 'Ditinjau admin Dapodik',
      note: peran === 'staf' && t.status === 'baru' ? 'Anda' : undefined,
      state: t.status === 'baru' ? 'current' : 'done'
    }
  ];
  if (t.status === 'perlu_info_tambahan')
    steps.push({
      label: 'Perlu Info Tambahan',
      note: peran === 'operator' ? 'Anda' : 'Sekolah',
      state: 'current'
    });
  steps.push(
    {
      label: 'Diproses di aplikasi Dapodik',
      note: 'Di luar sistem',
      state: selesai ? 'done' : 'todo'
    },
    { label: ujung, state: selesai ? 'done' : 'todo' }
  );
  return steps;
}

/** Tiket yang tidak perlu ditindaklanjuti lagi. */
export const tiketFinal = (t: Pick<Tiket, 'status'>) =>
  t.status === 'selesai' || t.status === 'dibatalkan';

/** Hari kalender dari hari ini ke tanggal YYYY-MM-DD (negatif = lewat). */
export function selisihHari(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.UTC(y, m - 1, d) - today) / 86_400_000);
}
