'use client';

// Kartu "Ubah kata sandi" (U1 dua kolom, H5 tiga kolom). Ganti kata sandi mencabut semua sesi,
// jadi setelah berhasil sesi lokal dihapus dan pengguna diarahkan ke halaman masuk.

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Field, Panel, PanelTitle, TrButton, TrInput } from '@/components/teralur/ui';
import { changePassword } from '@/features/auth/api/service';
import { clearSession } from '@/features/auth/utils/session';
import { cn } from '@/lib/utils';

export function PasswordInput({
  invalid,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const [show, setShow] = React.useState(false);
  return (
    <div className='relative w-full'>
      <TrInput {...props} invalid={invalid} type={show ? 'text' : 'password'} className='pr-11' />
      <button
        type='button'
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        className='text-ink-2 hover:text-ink absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer p-1'
      >
        {show ? <Lu.EyeOff className='size-4' /> : <Lu.Eye className='size-4' />}
      </button>
    </div>
  );
}

type Errors = Partial<Record<'lama' | 'baru' | 'ulang', string>>;

function validate(lama: string, baru: string, ulang: string): Errors {
  const e: Errors = {};
  if (!lama) e.lama = 'Isi kata sandi saat ini.';
  if (baru.length < 8) e.baru = 'Minimal 8 karakter.';
  else if (!/[a-zA-Z]/.test(baru) || !/\d/.test(baru)) e.baru = 'Gabungkan huruf dan angka.';
  else if (baru === lama) e.baru = 'Harus beda dari kata sandi lama.';
  if (!ulang) e.ulang = 'Ketik ulang kata sandi baru.';
  else if (ulang !== baru) e.ulang = 'Tidak sama dengan kata sandi baru.';
  return e;
}

export function PasswordForm({ layout = 'two' }: { layout?: 'two' | 'three' }) {
  const router = useRouter();
  const [lama, setLama] = React.useState('');
  const [baru, setBaru] = React.useState('');
  const [ulang, setUlang] = React.useState('');
  const [errors, setErrors] = React.useState<Errors>({});

  const mutation = useMutation({
    mutationFn: () => changePassword(lama, baru),
    onSuccess: () => {
      toast.success('Kata sandi diganti', {
        description: 'Semua sesi dikeluarkan. Masuk lagi dengan kata sandi baru.'
      });
      clearSession();
      router.replace('/auth/sign-in');
    },
    onError: (e) => toast.error('Gagal mengganti kata sandi', { description: e.message })
  });

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate(lama, baru, ulang);
    setErrors(e);
    if (Object.keys(e).length === 0) mutation.mutate();
  };

  const three = layout === 'three';
  const hint = three ? 'Gabungkan huruf dan angka' : undefined;

  return (
    <Panel>
      <form onSubmit={submit} className='flex flex-col gap-4' noValidate>
        <PanelTitle>Ubah kata sandi</PanelTitle>
        <div className={cn('grid grid-cols-1 gap-4', three ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
          <Field label='Kata sandi saat ini' required error={errors.lama}>
            <PasswordInput
              value={lama}
              onChange={(e) => setLama(e.target.value)}
              autoComplete='current-password'
              invalid={!!errors.lama}
            />
          </Field>
          {!three && <div className='hidden md:block' />}
          <Field label='Kata sandi baru' required error={errors.baru} hint={hint}>
            <PasswordInput
              value={baru}
              onChange={(e) => setBaru(e.target.value)}
              placeholder='Minimal 8 karakter'
              autoComplete='new-password'
              invalid={!!errors.baru}
            />
          </Field>
          <Field label='Ulangi kata sandi baru' required error={errors.ulang}>
            <PasswordInput
              value={ulang}
              onChange={(e) => setUlang(e.target.value)}
              placeholder={three ? 'Ketik ulang' : 'Ketik ulang kata sandi baru'}
              autoComplete='new-password'
              invalid={!!errors.ulang}
            />
          </Field>
        </div>
        {!three && (
          <p className='text-ink-2 -mt-1 text-xs leading-[1.4]'>
            Gabungan huruf dan angka, beda dari kata sandi lama.
          </p>
        )}
        <div className='flex justify-end'>
          <TrButton
            type='submit'
            icon={three ? undefined : <Lu.Save className='size-4' />}
            loading={mutation.isPending}
            loadingText='Menyimpan…'
          >
            Simpan kata sandi
          </TrButton>
        </div>
      </form>
    </Panel>
  );
}
