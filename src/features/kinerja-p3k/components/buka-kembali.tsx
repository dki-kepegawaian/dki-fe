'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { Callout, Field, TrButton, TrTextarea } from '@/components/teralur/ui';
import { tgl } from '@/lib/format';
import { kinerjaKeys } from '../api/queries';
import { bukaKembali } from '../api/service';
import type { Penilaian } from '../api/types';
import { nilaiPredikat } from './shared';

/** Staf Sudin mengembalikan penilaian Menunggu TTD ke draf agar nilainya bisa diperbaiki. */
export function BukaKembaliButton({ p }: { p: Penilaian }) {
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [alasan, setAlasan] = React.useState('');
  const [error, setError] = React.useState('');
  const m = useMutation({
    mutationFn: () => bukaKembali(p.id, alasan.trim()),
    onSuccess: (r) => {
      setOpen(false);
      void qc.invalidateQueries({ queryKey: kinerjaKeys.all });
      toast.success('Penilaian dibuka kembali', {
        description: `${r.nomor} · ${r.pendidik?.nama ?? ''}`
      });
    },
    onError: (e) => toast.error('Penilaian gagal dibuka kembali', { description: e.message })
  });

  return (
    <>
      <TrButton
        variant='secondary'
        icon={<Lu.RefreshCw className='size-4' />}
        onClick={() => setOpen(true)}
      >
        Buka kembali nilai
      </TrButton>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title='Buka kembali penilaian ini?'
        items={[
          { label: 'Pegawai', value: `${p.pendidik?.nama ?? ''} · ${p.sekolah?.nama ?? ''}` },
          { label: 'Nilai akhir', value: nilaiPredikat(p.nilai_akhir, p.predikat) }
        ]}
        consequence='Penilaian kembali menjadi draf dan dokumen yang sudah dicetak tidak berlaku. Operator sekolah memperbaiki nilai lalu membuat dokumen baru.'
        cancelLabel='Batal'
        confirmLabel='Ya, buka kembali'
        loading={m.isPending}
        onConfirm={() =>
          alasan.trim()
            ? m.mutate()
            : setError('Alasan wajib diisi agar operator tahu perbaikannya.')
        }
      >
        <Field label='Alasan' required error={error}>
          <TrTextarea
            rows={3}
            maxLength={1000}
            value={alasan}
            invalid={!!error}
            onChange={(e) => {
              setAlasan(e.target.value);
              setError('');
            }}
          />
        </Field>
      </ConfirmDialog>
    </>
  );
}

/** Alasan Sudin membuka kembali, selama penilaian masih draf. */
export function AlasanBukaKembali({ p }: { p: Penilaian }) {
  const r = p.riwayat?.at(-1);
  if (p.status !== 'draf' || r?.dari_status !== 'menunggu_ttd') return null;
  return (
    <Callout tone='warning' title={`Dibuka kembali Sudin ${tgl(r.created_at)}`}>
      <p className='whitespace-pre-line'>{r.catatan}</p>
    </Callout>
  );
}
