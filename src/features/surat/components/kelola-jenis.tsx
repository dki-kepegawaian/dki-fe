'use client';

// Tambah atau ubah jenis surat buatan Sudin (templat sendiri, mis. surat tugas).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Field, TrButton, TrCheckbox, TrInput, TrTextarea } from '@/components/teralur/ui';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { suratKeys } from '../api/queries';
import { simpanJenisSurat } from '../api/service';
import type { JenisSurat, JenisSuratPayload } from '../api/types';

const BARU: JenisSuratPayload = {
  label: '',
  deskripsi: '',
  judul: '',
  pembuka: 'Yang bertanda tangan di bawah ini {penanda_tangan} menerangkan bahwa:',
  penutup: 'Demikian surat ini dibuat untuk dipergunakan sebagaimana mestinya.',
  banyak_guru: false,
  aktif: true
};

type Galat = Partial<Record<keyof JenisSuratPayload, string>>;

/** `jenis` null = tutup, 'baru' = tambah. */
export function JenisSuratDialog({
  jenis,
  onClose
}: {
  jenis: JenisSurat | 'baru' | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!jenis} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='bg-surface flex max-h-[calc(100dvh-2rem)] w-[600px] max-w-[calc(100%-2rem)] flex-col gap-5 overflow-y-auto rounded-[20px] p-7 sm:max-w-[600px]'>
        <DialogTitle className='text-ink text-lg leading-[1.3] font-semibold'>
          {jenis === 'baru' ? 'Tambah jenis surat' : 'Ubah jenis surat'}
        </DialogTitle>
        <DialogDescription className='text-ink-2 text-sm leading-[1.5]'>
          Kop Sudin, data guru, dan tanda tangan diisi otomatis. Di kalimat pembuka dan penutup Anda
          bisa memakai {'{penanda_tangan}'}, {'{nama}'}, {'{unit_kerja}'}, dan {'{perihal}'}.
        </DialogDescription>
        {jenis && <Formulir jenis={jenis === 'baru' ? null : jenis} onSelesai={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function Formulir({ jenis, onSelesai }: { jenis: JenisSurat | null; onSelesai: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = React.useState<JenisSuratPayload>(() =>
    jenis
      ? {
          label: jenis.label,
          deskripsi: jenis.deskripsi,
          judul: jenis.judul,
          pembuka: jenis.pembuka,
          penutup: jenis.penutup,
          banyak_guru: jenis.banyak_guru,
          aktif: jenis.aktif
        }
      : BARU
  );
  const [galat, setGalat] = React.useState<Galat>({});
  const ubah = (v: Partial<JenisSuratPayload>) => setF((x) => ({ ...x, ...v }));
  const simpan = useMutation({
    mutationFn: () => simpanJenisSurat(jenis?.kode, f),
    onSuccess: (j) => {
      void qc.invalidateQueries({ queryKey: suratKeys.all });
      toast.success('Jenis surat tersimpan', { description: j.label });
      onSelesai();
    },
    onError: (e) => toast.error('Jenis surat gagal disimpan', { description: e.message })
  });

  return (
    <form
      noValidate
      className='flex flex-col gap-4'
      onSubmit={(ev) => {
        ev.preventDefault();
        const e: Galat = {};
        if (!f.label.trim()) e.label = 'Isi nama jenis surat.';
        if (!f.judul.trim()) e.judul = 'Isi judul di dokumen.';
        if (!f.pembuka.trim()) e.pembuka = 'Isi kalimat pembuka.';
        if (!f.penutup.trim()) e.penutup = 'Isi kalimat penutup.';
        setGalat(e);
        if (!Object.keys(e).length) simpan.mutate();
      }}
    >
      <Field label='Nama jenis surat' required error={galat.label}>
        <TrInput
          value={f.label}
          maxLength={100}
          placeholder='Mis. Surat tugas'
          invalid={!!galat.label}
          onChange={(e) => ubah({ label: e.target.value })}
        />
      </Field>
      <Field label='Penjelasan singkat'>
        <TrInput
          value={f.deskripsi}
          maxLength={300}
          onChange={(e) => ubah({ deskripsi: e.target.value })}
        />
      </Field>
      <Field label='Judul di dokumen' required error={galat.judul}>
        <TrInput
          value={f.judul}
          maxLength={100}
          placeholder='Mis. SURAT TUGAS'
          invalid={!!galat.judul}
          onChange={(e) => ubah({ judul: e.target.value })}
        />
      </Field>
      <Field label='Kalimat pembuka' required error={galat.pembuka}>
        <TrTextarea
          rows={3}
          value={f.pembuka}
          maxLength={1000}
          invalid={!!galat.pembuka}
          onChange={(e) => ubah({ pembuka: e.target.value })}
        />
      </Field>
      <Field label='Kalimat penutup' required error={galat.penutup}>
        <TrTextarea
          rows={3}
          value={f.penutup}
          maxLength={1000}
          invalid={!!galat.penutup}
          onChange={(e) => ubah({ penutup: e.target.value })}
        />
      </Field>
      <TrCheckbox
        checked={f.banyak_guru}
        onChange={(banyak_guru) => ubah({ banyak_guru })}
        label='Boleh memuat lebih dari satu guru'
      />
      <TrCheckbox
        checked={f.aktif}
        onChange={(aktif) => ubah({ aktif })}
        label='Tampilkan di pilihan jenis surat'
      />
      <div className='flex justify-end gap-3'>
        <TrButton variant='secondary' disabled={simpan.isPending} onClick={onSelesai}>
          Batal
        </TrButton>
        <TrButton type='submit' loading={simpan.isPending} loadingText='Menyimpan…'>
          Simpan jenis surat
        </TrButton>
      </div>
    </form>
  );
}
