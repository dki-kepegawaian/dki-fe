'use client';

// Kelola layanan Dapodik (staf Sudin): tambah, ubah, atau nonaktifkan layanan.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Badge } from '@/components/teralur/status-badge';
import {
  ErrorState,
  Field,
  Skeleton,
  TrButton,
  TrCheckbox,
  TrInput,
  TrTextarea
} from '@/components/teralur/ui';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { dapodikKeys, layananQuery } from '../api/queries';
import { simpanLayanan } from '../api/service';
import type { Layanan } from '../api/types';

export function KelolaLayananDialog({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const q = useQuery({ ...layananQuery(), enabled: open });
  const [edit, setEdit] = React.useState<Layanan | 'baru' | null>(null);
  const tutup = (o: boolean) => {
    if (!o) setEdit(null);
    onOpenChange(o);
  };
  return (
    <Dialog open={open} onOpenChange={tutup}>
      <DialogContent className='bg-surface flex max-h-[calc(100dvh-2rem)] w-[560px] max-w-[calc(100%-2rem)] flex-col gap-5 overflow-y-auto rounded-[20px] p-7 sm:max-w-[560px]'>
        <DialogTitle className='text-ink text-lg leading-[1.3] font-semibold'>
          {edit === 'baru' ? 'Tambah layanan' : edit ? 'Ubah layanan' : 'Kelola layanan Dapodik'}
        </DialogTitle>
        <DialogDescription className='text-ink-2 text-sm leading-[1.5]'>
          Layanan aktif langsung tampil di menu pengajuan semua sekolah.
        </DialogDescription>
        {edit ? (
          <Formulir layanan={edit === 'baru' ? null : edit} onSelesai={() => setEdit(null)} />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton className='h-[240px] w-full rounded-[12px]' />
        ) : (
          <>
            <ul className='flex flex-col gap-2'>
              {q.data.map((l) => (
                <li
                  key={l.kode}
                  className='border-line flex items-center gap-3 rounded-[12px] border px-4 py-3'
                >
                  <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
                    <p className='text-ink text-sm font-medium'>{l.label}</p>
                    {l.deskripsi && <p className='text-ink-2 text-xs'>{l.deskripsi}</p>}
                  </div>
                  {!l.aktif && <Badge tone='draf'>Nonaktif</Badge>}
                  <TrButton
                    variant='ghost'
                    size='sm'
                    aria-label={`Ubah ${l.label}`}
                    onClick={() => setEdit(l)}
                  >
                    Ubah
                  </TrButton>
                </li>
              ))}
            </ul>
            <div className='flex justify-end'>
              <TrButton icon={<Lu.Plus className='size-4' />} onClick={() => setEdit('baru')}>
                Tambah layanan
              </TrButton>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Formulir({ layanan, onSelesai }: { layanan: Layanan | null; onSelesai: () => void }) {
  const qc = useQueryClient();
  const [label, setLabel] = React.useState(layanan?.label ?? '');
  const [deskripsi, setDeskripsi] = React.useState(layanan?.deskripsi ?? '');
  const [aktif, setAktif] = React.useState(layanan?.aktif ?? true);
  const [error, setError] = React.useState<string>();
  const simpan = useMutation({
    mutationFn: () =>
      simpanLayanan(layanan?.kode, { label: label.trim(), deskripsi: deskripsi.trim(), aktif }),
    onSuccess: (l) => {
      void qc.invalidateQueries({ queryKey: dapodikKeys.all });
      toast.success('Layanan tersimpan', { description: l.label });
      onSelesai();
    },
    onError: (e) => toast.error('Layanan gagal disimpan', { description: e.message })
  });
  return (
    <form
      noValidate
      className='flex flex-col gap-4'
      onSubmit={(e) => {
        e.preventDefault();
        if (!label.trim()) return setError('Isi nama layanan.');
        simpan.mutate();
      }}
    >
      <Field label='Nama layanan' required error={error}>
        <TrInput
          value={label}
          maxLength={100}
          invalid={!!error}
          onChange={(e) => {
            setLabel(e.target.value);
            setError(undefined);
          }}
        />
      </Field>
      <Field label='Penjelasan singkat'>
        <TrTextarea
          rows={2}
          maxLength={300}
          value={deskripsi}
          onChange={(e) => setDeskripsi(e.target.value)}
        />
      </Field>
      <TrCheckbox checked={aktif} onChange={setAktif} label='Tampilkan di menu pengajuan sekolah' />
      <div className='flex justify-end gap-3'>
        <TrButton variant='secondary' disabled={simpan.isPending} onClick={onSelesai}>
          Batal
        </TrButton>
        <TrButton type='submit' loading={simpan.isPending} loadingText='Menyimpan…'>
          Simpan layanan
        </TrButton>
      </div>
    </form>
  );
}
