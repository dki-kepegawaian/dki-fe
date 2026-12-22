'use client';

// Kartu "Kontak Sudin" (H5 486:28589) + dialog ubah kontak untuk staf Sudin/admin.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Field, Panel, TrButton, TrInput } from '@/components/teralur/ui';
import { profilKeys } from '../api/queries';
import { ubahKontakSudin } from '../api/service';
import type { KontakSudinPayload, Sudin } from '../api/types';

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='flex flex-col gap-0.5 leading-[1.4]'>
      <p className='text-ink-2 text-xs'>{label}</p>
      <p className='text-ink text-sm font-medium break-words'>{children || '—'}</p>
    </div>
  );
}

export function KontakSudinCard({
  sudin,
  petugas,
  onEdit,
  title = 'Kontak Sudin'
}: {
  sudin: Sudin;
  petugas?: string[];
  onEdit?: () => void;
  title?: string;
}) {
  return (
    <Panel className='flex flex-col gap-3.5 p-6'>
      <div className='flex items-center gap-2'>
        <h2 className='text-ink flex-1 text-base leading-[1.4] font-semibold'>{title}</h2>
        {onEdit && (
          <TrButton
            variant='ghost'
            size='sm'
            icon={<Lu.Pencil className='size-3.5' />}
            onClick={onEdit}
          >
            Ubah
          </TrButton>
        )}
      </div>
      <p className='text-ink-2 text-[13px] leading-[1.5]'>
        {[sudin.kontak_unit, `Sudin Pendidikan ${sudin.nama}`].filter(Boolean).join(', ')}
      </p>
      <Item label='Telepon'>{sudin.kontak_telepon}</Item>
      <Item label='Email'>{sudin.kontak_email}</Item>
      <Item label='Jam layanan'>{sudin.jam_layanan?.replace(/-/g, '–')}</Item>
      {petugas && <Item label='Petugas pendamping'>{petugas.join(', ')}</Item>}
      {sudin.kontak_email && (
        <a
          href={`mailto:${sudin.kontak_email}`}
          className='bg-surface border-line text-ink hover:bg-sunken inline-flex w-fit items-center gap-2 rounded-[10px] border px-[18px] py-2.5 text-sm leading-[1.4] font-medium transition-colors'
        >
          <Lu.Send className='size-4' />
          Kirim pesan ke Sudin
        </a>
      )}
    </Panel>
  );
}

type Errors = Partial<Record<keyof KontakSudinPayload, string>>;

export function KontakSudinDialog({
  sudin,
  onOpenChange
}: {
  sudin: Sudin | null;
  onOpenChange: (open: boolean) => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = React.useState<KontakSudinPayload>({
    kontak_unit: '',
    kontak_telepon: '',
    kontak_email: '',
    jam_layanan: ''
  });
  const [errors, setErrors] = React.useState<Errors>({});

  // Isi ulang formulir setiap kali Sudin yang diubah berganti (penyesuaian state saat render).
  const [untuk, setUntuk] = React.useState<Sudin | null>(null);
  if (sudin !== untuk) {
    setUntuk(sudin);
    if (sudin)
      setForm({
        kontak_unit: sudin.kontak_unit ?? '',
        kontak_telepon: sudin.kontak_telepon ?? '',
        kontak_email: sudin.kontak_email ?? '',
        jam_layanan: sudin.jam_layanan ?? ''
      });
    setErrors({});
  }

  const mutation = useMutation({
    mutationFn: () => ubahKontakSudin(sudin!.id, form),
    onSuccess: () => {
      toast.success('Kontak Sudin disimpan', {
        description: `Sudin ${sudin?.nama}`
      });
      qc.invalidateQueries({ queryKey: profilKeys.all });
      onOpenChange(false);
    },
    onError: (e) => toast.error('Gagal menyimpan kontak', { description: e.message })
  });

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Errors = {};
    if (form.kontak_email && !/^\S+@\S+\.\S+$/.test(form.kontak_email))
      e.kontak_email = 'Format email belum benar.';
    if (form.kontak_unit.length > 150) e.kontak_unit = 'Maksimal 150 karakter.';
    if (form.kontak_telepon.length > 30) e.kontak_telepon = 'Maksimal 30 karakter.';
    if (form.jam_layanan.length > 100) e.jam_layanan = 'Maksimal 100 karakter.';
    setErrors(e);
    if (Object.keys(e).length === 0) mutation.mutate();
  };

  const set = (k: keyof KontakSudinPayload) => (ev: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: ev.target.value }));

  return (
    <Dialog open={!!sudin} onOpenChange={(o) => !mutation.isPending && onOpenChange(o)}>
      <DialogContent
        showCloseButton={false}
        className='bg-surface flex w-[520px] max-w-[calc(100%-2rem)] flex-col gap-5 rounded-[20px] p-7 ring-0 sm:max-w-[520px]'
      >
        <DialogTitle className='text-ink text-lg leading-[1.3] font-semibold'>
          Ubah kontak Sudin {sudin?.nama}
        </DialogTitle>
        <form onSubmit={submit} className='flex flex-col gap-4' noValidate>
          <Field label='Unit layanan' error={errors.kontak_unit}>
            <TrInput
              value={form.kontak_unit}
              onChange={set('kontak_unit')}
              invalid={!!errors.kontak_unit}
            />
          </Field>
          <Field label='Telepon' error={errors.kontak_telepon}>
            <TrInput
              value={form.kontak_telepon}
              onChange={set('kontak_telepon')}
              placeholder='(021) 5550 0145'
              invalid={!!errors.kontak_telepon}
            />
          </Field>
          <Field label='Email' error={errors.kontak_email}>
            <TrInput
              type='email'
              value={form.kontak_email}
              onChange={set('kontak_email')}
              invalid={!!errors.kontak_email}
            />
          </Field>
          <Field label='Jam layanan' error={errors.jam_layanan}>
            <TrInput
              value={form.jam_layanan}
              onChange={set('jam_layanan')}
              placeholder='Senin-Jumat, 08.00-16.00'
              invalid={!!errors.jam_layanan}
            />
          </Field>
          <div className='flex flex-wrap items-center justify-end gap-3 pt-1'>
            <TrButton
              variant='secondary'
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </TrButton>
            <TrButton type='submit' loading={mutation.isPending} loadingText='Menyimpan…'>
              Simpan kontak
            </TrButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
