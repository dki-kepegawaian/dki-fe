'use client';

import * as React from 'react';
import { Lu } from '@/components/icons';
import { StatusBadge } from '@/components/teralur/status-badge';
import { FieldError, type ProgressStep, TrButton } from '@/components/teralur/ui';
import { bulanTahun, tglPanjang } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { KenaikanPangkat, KPStatus } from '../api/types';

export const KP_BASE = '/dashboard/kenaikan-pangkat';
export const MAKS_BERKAS = 2 * 1024 * 1024;

export function KPBadge({ status, className }: { status: string; className?: string }) {
  return <StatusBadge modul='kenaikan_pangkat' status={status} className={className} />;
}

/** "III/b → III/c". */
export const golPanah = (a?: string, b?: string) => `${a || '—'} → ${b || '—'}`;

/** "Penata Muda Tk. I · III/b". */
export const pangkatGol = (pangkat?: string, gol?: string) =>
  [pangkat, gol].filter(Boolean).join(' · ') || '—';

/**
 * Periode KP berjalan, aturan sama dengan backend: usul s.d. Januari → April tahun itu,
 * Februari–Juli → Oktober, Agustus–Desember → April tahun berikutnya. Batas = akhir bulan
 * terakhir usul (catatan kenaikan_pangkat.md).
 */
export function periodeSekarang(now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth(); // 0 = Jan
  if (m === 0) return { periode: new Date(y, 3, 1), batas: new Date(y, 0, 31) };
  if (m <= 6) return { periode: new Date(y, 9, 1), batas: new Date(y, 6, 31) };
  return { periode: new Date(y + 1, 3, 1), batas: new Date(y + 1, 0, 31) };
}

/** "2027-04" → "April 2027". */
export const labelPeriode = (p?: string | Date) => {
  if (!p) return '';
  if (p instanceof Date) return bulanTahun(p);
  const [y, m] = p.split('-').map(Number);
  return bulanTahun(new Date(y, (m || 1) - 1, 1));
};

/** Penjelasan tambahan di bawah nama berkas (slot unggah). */
export const KETERANGAN_BERKAS: Record<string, string> = {
  sertifikat_pendidik: 'Belum bersertifikat? Unggah surat keterangan dari kepala sekolah.'
};

/** Alasan pembatalan atau penolakan BKD, dari riwayat status terakhir. */
export const alasanAkhir = (d: KenaikanPangkat) =>
  d.riwayat?.findLast((r) => r.ke_status === d.status)?.catatan;

export const masaKerja = (m?: { tahun: number; bulan: number } | null) =>
  m ? `${m.tahun} th ${m.bulan} bln` : '—';

/** Langkah Progres (K2–K6). `peran` menentukan siapa "Anda"; `skMode` = K5 sedang diisi. */
export function langkahKP(
  status: KPStatus | 'draf',
  peran: 'operator' | 'staf' | 'lain',
  opts: { skMode?: boolean; kirimMode?: boolean } = {}
): ProgressStep[] {
  if (status === 'dibatalkan')
    return [
      { label: 'Diajukan sekolah', state: 'done' },
      { label: 'Dibatalkan sekolah', state: 'current' }
    ];
  if (status === 'ditolak_bkd')
    return [
      { label: 'Diajukan sekolah', state: 'done' },
      { label: 'Verifikasi berkas', state: 'done' },
      { label: 'Diusulkan ke BKD', note: 'Di luar sistem', state: 'done' },
      { label: 'Ditolak BKD', state: 'current' }
    ];
  const urut: Record<Exclude<KPStatus, 'dibatalkan' | 'ditolak_bkd'> | 'draf', number> = {
    draf: 0,
    diajukan: 1,
    perlu_perbaikan: 1,
    terverifikasi: 2,
    diusulkan_ke_bkd: 3,
    selesai: 5
  };
  let cur = urut[status];
  if (opts.skMode) cur = 4;
  const draf = status === 'draf';
  const labels: { label: string; note?: string; aktor: 'operator' | 'staf' | null }[] = [
    { label: draf ? 'Unggah berkas & ajukan' : 'Diajukan sekolah', aktor: 'operator' },
    { label: draf ? 'Verifikasi berkas Sudin' : 'Verifikasi berkas', aktor: 'staf' },
    {
      label: opts.kirimMode ? 'Kirim usulan ke BKD' : 'Diusulkan ke BKD',
      note: 'Di luar sistem',
      aktor: 'staf'
    },
    { label: 'SK terbit dari BKD', note: 'Di luar sistem', aktor: null },
    {
      label: opts.skMode ? 'Unggah SK & perbarui pangkat' : 'SK diarsipkan & pangkat diperbarui',
      aktor: 'staf'
    }
  ];
  return labels.map((l, i) => {
    const state: ProgressStep['state'] = i < cur ? 'done' : i === cur ? 'current' : 'todo';
    const anda = state === 'current' && l.aktor === peran;
    return { label: l.label, note: anda ? 'Anda' : l.note, state };
  });
}

/** Admin hanya memantau, jadi termasuk 'lain'. */
export const peranKP = (role?: string): 'operator' | 'staf' | 'lain' =>
  role === 'operator_sekolah' ? 'operator' : role === 'staf_sudin' ? 'staf' : 'lain';

/** Validasi berkas sisi klien: PDF, maks 2 MB. */
export function cekPdf(f: File): string | null {
  const pdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
  if (!pdf) return 'Format harus PDF';
  if (f.size > MAKS_BERKAS) return 'Ukuran melebihi 2 MB';
  return null;
}

/** Ikon dokumen dalam kotak 36 (warna mengikuti status). */
export function DocIcon({ tone = 'default' }: { tone?: 'default' | 'ok' | 'error' | 'upload' }) {
  return (
    <div
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-[10px]',
        tone === 'default' && 'text-action',
        tone === 'ok' && 'bg-st-selesai-bg text-st-selesai-fg',
        tone === 'error' && 'text-st-ditolak-fg bg-white',
        tone === 'upload' && 'bg-surface text-ink-2'
      )}
    >
      {tone === 'upload' ? (
        <Lu.Upload className='size-[18px]' />
      ) : (
        <Lu.FileText className='size-[18px]' />
      )}
    </div>
  );
}

/** Tombol pilih file tersembunyi + seret-lepas (K2/K6 baris berkas). */
export function useFilePick(onFile: (f: File) => void, accept = '.pdf,application/pdf') {
  const ref = React.useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type='file'
      accept={accept}
      className='hidden'
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onFile(f);
        e.target.value = '';
      }}
    />
  );
  const dropProps = {
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer.files?.[0];
      if (f) onFile(f);
    }
  };
  return { input, open: () => ref.current?.click(), dropProps };
}

/** Pemilih berkas PDF satu baris (K4 bukti, K5 SK): kotak abu + "Pilih file" atau baris berkas. */
export function PdfPicker({
  label,
  file,
  onChange,
  error,
  hint = 'PDF, maks. 2 MB · seret file atau pilih'
}: {
  label: string;
  file: File | null;
  onChange: (f: File | null) => void;
  error?: string;
  hint?: string;
}) {
  const { input, open, dropProps } = useFilePick((f) => onChange(f));
  const url = React.useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  React.useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return (
    <div className='flex flex-col gap-1.5'>
      {input}
      {file ? (
        <div
          {...dropProps}
          className={cn(
            'flex w-full items-center gap-4 rounded-[12px] border px-4 py-4 sm:px-6',
            error ? 'border-st-ditolak-fg' : 'border-line'
          )}
        >
          <DocIcon />
          <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
            <p className='text-ink text-sm font-medium'>{label}</p>
            <p className='text-ink-2 truncate text-xs'>
              {file.name} · {formatMb(file.size)}
            </p>
          </div>
          {url && (
            <a
              href={url}
              target='_blank'
              rel='noreferrer'
              className='text-action inline-flex items-center gap-1.5 text-sm font-medium hover:underline'
            >
              <Lu.Eye className='size-4' />
              Lihat
            </a>
          )}
          <TrButton variant='ghost' size='sm' onClick={open}>
            Ganti
          </TrButton>
          <button
            type='button'
            aria-label='Hapus berkas'
            onClick={() => onChange(null)}
            className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5'
          >
            <Lu.X className='size-4' />
          </button>
        </div>
      ) : (
        <div
          {...dropProps}
          className={cn(
            'bg-sunken flex w-full items-center gap-4 rounded-[12px] border border-dashed px-4 py-3.5',
            error ? 'border-st-ditolak-fg' : 'border-line'
          )}
        >
          <DocIcon tone='upload' />
          <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
            <p className='text-ink text-sm font-medium'>{label}</p>
            <p className='text-ink-2 text-xs'>{hint}</p>
          </div>
          <TrButton variant='secondary' size='sm' onClick={open}>
            Pilih file
          </TrButton>
        </div>
      )}
      <FieldError>{error}</FieldError>
    </div>
  );
}

/** Ukuran gaya Figma: "1,2 MB" / "193 KB". */
export function formatMb(bytes?: number) {
  if (bytes === undefined || bytes === null) return '';
  if (bytes < 100 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

const p2 = (n: number) => String(n).padStart(2, '0');

export const tglIso = (d = new Date()) => {
  const p = p2;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** "20 Feb 2027 · 0045/KP.02.03/2027" dsb. */
export const gabung = (...xs: (string | null | undefined)[]) => xs.filter(Boolean).join(' · ');

export const tglP = (d?: string | null) => (d ? tglPanjang(d) : '—');

export type { KenaikanPangkat };
