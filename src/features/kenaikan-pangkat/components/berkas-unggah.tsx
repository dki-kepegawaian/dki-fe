'use client';

// Baris unggah berkas persyaratan (K2 dan perbaikan K6): unggah langsung ke
// POST /api/kenaikan-pangkat/berkas, simpan id dokumen sampai Ajukan/Kirim perbaikan.

import * as React from 'react';
import { Lu } from '@/components/icons';
import { TrButton } from '@/components/teralur/ui';
import { apiOpen } from '@/lib/api';
import { cn } from '@/lib/utils';
import { unggahBerkasKP } from '../api/service';
import type { DokumenRingkas } from '../api/types';
import { cekPdf, DocIcon, formatMb, useFilePick } from './shared';

export interface SlotBerkas {
  dokumen?: DokumenRingkas;
  /** Berkas yang ditolak (klien/server), ditampilkan merah. */
  gagal?: { nama: string; pesan: string };
  uploading?: boolean;
}

export function useSlotBerkas(initial: Record<string, SlotBerkas> = {}) {
  const [slots, setSlots] = React.useState<Record<string, SlotBerkas>>(initial);
  const set = (kode: string, s: SlotBerkas) => setSlots((p) => ({ ...p, [kode]: s }));
  const unggah = async (kode: string, f: File) => {
    const err = cekPdf(f);
    if (err) return set(kode, { gagal: { nama: f.name, pesan: err } });
    setSlots((p) => ({ ...p, [kode]: { ...p[kode], uploading: true, gagal: undefined } }));
    try {
      const dokumen = await unggahBerkasKP(f);
      set(kode, { dokumen });
    } catch (e) {
      set(kode, { gagal: { nama: f.name, pesan: (e as Error).message } });
    }
  };
  return { slots, setSlots, unggah };
}

export function BerkasUnggahRow({
  label,
  slot,
  onFile,
  catatan,
  keterangan
}: {
  label: string;
  slot: SlotBerkas | undefined;
  onFile: (f: File) => void;
  /** Catatan Sudin (perbaikan). */
  catatan?: string;
  keterangan?: string;
}) {
  const { input, open, dropProps } = useFilePick(onFile);
  const s = slot ?? {};

  if (s.gagal)
    return (
      <div
        {...dropProps}
        className='border-st-ditolak-fg bg-st-ditolak-bg flex w-full items-center gap-4 rounded-[12px] border px-4 py-4'
      >
        {input}
        <DocIcon tone='error' />
        <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-[15px] font-medium'>{label}</p>
          <p className='text-st-ditolak-fg truncate text-xs'>
            {s.gagal.nama} · {s.gagal.pesan}
          </p>
        </div>
        <TrButton
          variant='secondary'
          size='sm'
          className='px-4 py-2 text-[15px]'
          icon={<Lu.Upload className='size-4' />}
          aria-label={`Unggah ulang ${label}`}
          onClick={open}
        >
          Unggah ulang
        </TrButton>
      </div>
    );

  if (s.dokumen && !s.uploading)
    return (
      <div
        {...dropProps}
        className='border-line flex w-full items-center gap-4 rounded-[12px] border px-4 py-4'
      >
        {input}
        <DocIcon />
        <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-[15px] font-medium'>{label}</p>
          <p className='text-ink-2 truncate text-xs'>
            {s.dokumen.nama_asli} · {formatMb(s.dokumen.ukuran)}
          </p>
        </div>
        <button
          type='button'
          onClick={() => s.dokumen && apiOpen(s.dokumen.url)}
          className='text-action inline-flex cursor-pointer items-center gap-1.5 px-2 text-[15px] font-medium hover:underline'
        >
          <Lu.Eye className='size-4' />
          Lihat
        </button>
        <TrButton variant='ghost' size='sm' aria-label={`Ganti ${label}`} onClick={open}>
          Ganti
        </TrButton>
      </div>
    );

  return (
    <div
      {...dropProps}
      className={cn(
        'bg-sunken border-line flex w-full items-center gap-4 rounded-[12px] border px-4 py-3.5',
        catatan && 'border-st-tindakan-fg/40'
      )}
    >
      {input}
      <DocIcon tone='upload' />
      <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
        <p className='text-ink text-[15px] font-medium'>{label}</p>
        {catatan ? (
          <p className='text-st-tindakan-fg text-xs'>{catatan}</p>
        ) : (
          <p className='text-ink-2 text-xs'>PDF, maks. 2 MB · seret file atau pilih</p>
        )}
        {keterangan && <p className='text-ink-2 text-xs'>{keterangan}</p>}
      </div>
      <TrButton
        variant='secondary'
        size='sm'
        className='px-4 py-2 text-[15px]'
        loading={s.uploading}
        loadingText='Mengunggah…'
        aria-label={`Pilih file ${label}`}
        onClick={open}
      >
        Pilih file
      </TrButton>
    </div>
  );
}
