'use client';

// Baris unggah satu berkas persyaratan (P2, perbaikan P6/M3). Berkas langsung diunggah ke
// POST /api/pensiun/berkas saat dipilih; id dokumen dipakai saat mengajukan.

import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrButton } from '@/components/teralur/ui';
import { unggahBerkas } from '../api/service';
import type { Dokumen } from '../api/types';
import { BerkasCard, LihatButton, lihatLokal, pesanGalat } from './shared';

export interface Slot {
  file: File;
  dok?: Dokumen;
  uploading?: boolean;
  error?: string;
}

const MAKS = 2 * 1024 * 1024;

function cekPdf(f: File) {
  if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
    toast.error('Format berkas harus PDF', { description: f.name });
    return false;
  }
  if (f.size > MAKS) {
    toast.error('Ukuran berkas melebihi 2 MB', {
      description: 'Kompres lalu unggah ulang.'
    });
    return false;
  }
  return true;
}

export function useUnggahBerkas() {
  const [slots, setSlots] = React.useState<Record<string, Slot>>({});

  const pick = React.useCallback((kode: string, file: File) => {
    if (!cekPdf(file)) return;
    setSlots((s) => ({ ...s, [kode]: { file, uploading: true } }));
    unggahBerkas(file)
      .then((dok) =>
        setSlots((s) => (s[kode]?.file === file ? { ...s, [kode]: { file, dok } } : s))
      )
      .catch((e) =>
        setSlots((s) =>
          s[kode]?.file === file ? { ...s, [kode]: { file, error: pesanGalat(e) } } : s
        )
      );
  }, []);

  const ids = React.useMemo(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(slots)) if (v.dok) out[k] = v.dok.id;
    return out;
  }, [slots]);

  const uploading = Object.values(slots).some((s) => s.uploading);
  const kosongkan = React.useCallback(() => setSlots({}), []);
  return { slots, pick, ids, uploading, kosongkan };
}

export function UnggahSlot({
  label,
  slot,
  onPick,
  existing
}: {
  label: string;
  slot?: Slot;
  onPick: (f: File) => void;
  /** Dokumen lama (mis. sebelum perbaikan), hanya untuk dilihat. */
  existing?: React.ReactNode;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const [over, setOver] = React.useState(false);
  const input = (
    <input
      ref={ref}
      type='file'
      accept='application/pdf,.pdf'
      className='hidden'
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onPick(f);
        e.target.value = '';
      }}
    />
  );
  const pilih = () => ref.current?.click();
  const dnd = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(false);
      const f = e.dataTransfer.files?.[0];
      if (f) onPick(f);
    }
  };

  if (!slot)
    return (
      <div {...dnd} className={over ? 'ring-focus rounded-[12px] ring-2' : undefined}>
        {input}
        <BerkasCard
          tone='empty'
          icon={<Lu.Upload className='size-[18px]' />}
          title={label}
          meta={existing ?? 'PDF, maks. 2 MB · seret file atau pilih'}
          action={
            <TrButton variant='secondary' aria-label={`Pilih file ${label}`} onClick={pilih}>
              Pilih file
            </TrButton>
          }
        />
      </div>
    );

  if (slot.uploading)
    return (
      <BerkasCard
        tone='active'
        title={label}
        meta={slot.file.name}
        action={
          <span className='bg-st-diproses-bg text-st-diproses-fg inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-xs font-medium'>
            <Lu.LoaderCircle className='size-3.5 animate-spin' />
            Mengunggah…
          </span>
        }
      />
    );

  if (slot.error)
    return (
      <div {...dnd}>
        {input}
        <BerkasCard
          tone='error'
          title={label}
          meta={<span className='text-st-ditolak-fg'>{slot.error}</span>}
          action={
            <TrButton variant='secondary' aria-label={`Pilih ulang ${label}`} onClick={pilih}>
              Pilih ulang
            </TrButton>
          }
        />
      </div>
    );

  return (
    <div {...dnd}>
      {input}
      <BerkasCard
        title={label}
        meta={`${slot.file.name} · PDF`}
        action={
          <div className='flex items-center gap-1'>
            <TrButton variant='ghost' size='sm' aria-label={`Ganti ${label}`} onClick={pilih}>
              Ganti
            </TrButton>
            <LihatButton onClick={() => lihatLokal(slot.file)} />
          </div>
        }
      />
    </div>
  );
}
