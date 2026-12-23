'use client';

import * as React from 'react';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { Badge } from '@/components/teralur/status-badge';
import {
  Field,
  FilePicker,
  FileRow,
  TrButton,
  TrTextarea,
  controlCls,
  formatSize
} from '@/components/teralur/ui';
import { ApiError, apiBlob, apiOpen } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Cuti } from '../api/types';

export const pesanGalat = (e: unknown) =>
  e instanceof ApiError ? e.message : 'Koneksi terputus. Perubahan belum tersimpan, coba lagi.';

/** Pilihan radio berbentuk pil (C3 Kelengkapan, C4 Nota dinas, C5 Keputusan). */
export function PillRadio<V extends string>({
  options,
  value,
  onChange,
  invalid
}: {
  options: { value: V; label: string }[];
  value: V | undefined;
  onChange: (v: V) => void;
  invalid?: boolean;
}) {
  return (
    <div className='flex flex-wrap items-center gap-2' role='radiogroup'>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type='button'
            role='radio'
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'flex cursor-pointer items-center gap-2.5 rounded-[10px] border px-3.5 py-2 text-sm leading-[1.4] transition-colors',
              active
                ? 'bg-selected text-ink border-transparent font-medium'
                : 'bg-surface text-ink-2 hover:bg-sunken',
              !active && (invalid ? 'border-st-ditolak-fg' : 'border-line')
            )}
          >
            <span
              className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px]',
                active ? 'border-ink' : 'border-ink-3'
              )}
            >
              {active && <span className='bg-ink size-2 rounded-full' />}
            </span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Penanda cuti sakit yang diajukan tanpa surat keterangan dokter. */
export function TanpaSuratDokter({ cuti }: { cuti?: Pick<Cuti, 'tanpa_surat_dokter'> }) {
  if (!cuti?.tanpa_surat_dokter) return null;
  return <Badge tone='tindakan'>Tanpa surat dokter</Badge>;
}

/** Baris surat keterangan dokter yang terlampir pada pengajuan. */
export function BarisSuratDokter({ cuti }: { cuti: Cuti }) {
  if (!cuti.surat_dokter) return null;
  return (
    <FileRow
      name='Surat keterangan dokter'
      meta={`${cuti.surat_dokter.nama_asli} · ${formatSize(cuti.surat_dokter.ukuran)}`}
      action={<LihatButton url={cuti.surat_dokter.url} nama='surat keterangan dokter' />}
    />
  );
}

/** Slot surat keterangan dokter untuk cuti sakit (boleh kosong). */
export function SlotSuratDokter({
  file,
  error,
  onChange
}: {
  file: File | null;
  error?: string;
  onChange: (f: File | null) => void;
}) {
  return (
    <Field
      label='Surat keterangan dokter (opsional)'
      hint='Tanpa surat ini, pengajuan ditandai "Tanpa surat dokter" di Sudin.'
      error={error}
    >
      {file ? (
        <FileRow
          tone={error ? 'error' : 'default'}
          name='Surat keterangan dokter'
          meta={`${file.name} · ${formatSize(file.size)}`}
          action={
            <div className='flex items-center gap-1'>
              <LihatButton file={file} nama='surat keterangan dokter' />
              <button
                type='button'
                aria-label='Hapus berkas surat keterangan dokter'
                onClick={() => onChange(null)}
                className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5'
              >
                <Lu.X className='size-4' />
              </button>
            </div>
          }
        />
      ) : (
        <FilePicker file={null} invalid={!!error} onChange={onChange} />
      )}
    </Field>
  );
}

/** Tombol "Lihat" berkas lokal (File) atau berkas backend (url). */
export function LihatButton({
  file,
  url,
  nama
}: {
  file?: File | null;
  url?: string;
  /** Nama berkas untuk pembaca layar. */
  nama: string;
}) {
  const [busy, setBusy] = React.useState(false);
  const open = async () => {
    if (file) {
      const u = URL.createObjectURL(file);
      window.open(u, '_blank');
      setTimeout(() => URL.revokeObjectURL(u), 60_000);
      return;
    }
    if (!url) return;
    setBusy(true);
    try {
      await apiOpen(url);
    } finally {
      setBusy(false);
    }
  };
  return (
    <TrButton
      variant='ghost'
      size='sm'
      aria-label={`Lihat ${nama}`}
      loading={busy}
      onClick={open}
      icon={<Lu.Eye className='size-4' />}
    >
      Lihat
    </TrButton>
  );
}

/** Pratinjau berkas permohonan di dalam halaman (PDF lewat iframe, gambar lewat img). */
export function BerkasPreview({ url, mime }: { url: string; mime: string }) {
  const [src, setSrc] = React.useState<string | null>(null);
  const [gagal, setGagal] = React.useState(false);
  React.useEffect(() => {
    let u: string | null = null;
    let batal = false;
    apiBlob(url)
      .then((b) => {
        if (batal) return;
        u = URL.createObjectURL(b);
        setSrc(u);
      })
      .catch(() => !batal && setGagal(true));
    return () => {
      batal = true;
      if (u) URL.revokeObjectURL(u);
    };
  }, [url]);

  return (
    <div className='bg-sunken flex h-[420px] w-full items-center justify-center overflow-hidden rounded-[12px]'>
      {gagal ? (
        <p className='text-ink-2 text-[13px]'>
          Pratinjau tidak tersedia. Unduh berkas untuk membukanya.
        </p>
      ) : !src ? (
        <Lu.LoaderCircle className='text-ink-3 size-5 animate-spin' />
      ) : mime.startsWith('image/') ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt='Pratinjau berkas' className='max-h-full max-w-full object-contain' />
      ) : (
        <iframe src={src} title='Pratinjau berkas' className='size-full border-0' />
      )}
    </div>
  );
}

/** Dialog konfirmasi dengan isian alasan atau catatan yang wajib diisi (maks 1.000 karakter). */
export function DialogAlasan({
  label,
  placeholder,
  onKirim,
  ...dialog
}: Omit<React.ComponentProps<typeof ConfirmDialog>, 'children' | 'onConfirm'> & {
  label: string;
  placeholder?: string;
  onKirim: (isi: string) => void;
}) {
  const [isi, setIsi] = React.useState('');
  const [err, setErr] = React.useState('');
  return (
    <ConfirmDialog
      {...dialog}
      onConfirm={() => {
        if (!isi.trim()) return setErr(`${label} wajib diisi.`);
        onKirim(isi.trim());
      }}
    >
      <Field label={label} required error={err}>
        <TrTextarea
          rows={3}
          maxLength={1000}
          value={isi}
          invalid={!!err}
          placeholder={placeholder}
          onChange={(e) => {
            setIsi(e.target.value);
            setErr('');
          }}
        />
      </Field>
    </ConfirmDialog>
  );
}

const MAKS = 10 * 1024 * 1024;
/** Validasi berkas unggahan: PDF/JPG/PNG maks 10 MB. */
export function cekBerkas(
  f: File | null | undefined,
  wajib = 'Berkas wajib diunggah.'
): string | undefined {
  if (!f) return wajib;
  if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) return 'Format file harus PDF, JPG, atau PNG.';
  if (f.size > MAKS) return 'Ukuran melebihi 10 MB. Kompres file lalu unggah ulang.';
  return undefined;
}

/** Isian tanggal dengan ikon kalender (C1, C4, C5). */
export function DateInput({
  value,
  onChange,
  invalid,
  min,
  max,
  id
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  min?: string;
  max?: string;
  id?: string;
}) {
  return (
    <div className='relative w-full'>
      <Lu.CalendarDays className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
      <input
        id={id}
        type='date'
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        className={cn(controlCls(invalid), 'pl-10')}
      />
    </div>
  );
}
