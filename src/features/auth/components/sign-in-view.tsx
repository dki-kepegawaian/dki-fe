'use client';

// L1 / Masuk · Semua peran (Figma 486:25694).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { FieldError, TrButton, TrCheckbox, controlCls } from '@/components/teralur/ui';
import { LembarTeralur } from '@/components/teralur/lembar';
import { cn } from '@/lib/utils';
import { login } from '../api/service';
import { saveSession } from '../utils/session';

/** Panel kiri: navy Sudin dengan lembar berlapis dari logo Teralur. */
function PanelSambutan() {
  return (
    <section className='relative hidden w-[54%] shrink-0 overflow-hidden rounded-[20px] bg-[#002266] text-white lg:block'>
      <LembarTeralur
        masuk
        className='pointer-events-none absolute -right-[12%] -bottom-[34%] h-[104%] w-auto'
      />
      <div className='relative flex h-full flex-col p-10 xl:p-12'>
        <p className='text-[15px] leading-[1.4] font-semibold'>Teralur</p>
        <p className='text-[13px] leading-[1.5] text-white/75'>
          Suku Dinas Pendidikan Wilayah I Jakarta Barat
        </p>
        <p className='mt-10 max-w-[13em] text-[34px] leading-[1.15] font-semibold tracking-[-0.025em] text-balance xl:text-[38px]'>
          Urusan kepegawaian guru, selesai di satu tempat.
        </p>
      </div>
    </section>
  );
}

const BANTUAN = {
  akun: 'Akun dibuat oleh admin Sudin. Belum punya akun? Hubungi Subbag Kepegawaian Sudin Pendidikan Wilayah I Jakarta Barat.',
  lupa: 'Kata sandi diatur ulang oleh admin Sudin. Hubungi Subbag Kepegawaian Sudin Pendidikan Wilayah I Jakarta Barat.',
  kendala:
    'Tidak bisa masuk? Pastikan nama pengguna sesuai yang diberikan admin. Bila tetap gagal, hubungi Subbag Kepegawaian Sudin Pendidikan Wilayah I Jakarta Barat.'
};

export default function SignInViewPage() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [show, setShow] = React.useState(false);
  const [ingat, setIngat] = React.useState(true);
  const [errors, setErrors] = React.useState<{ id?: string; pw?: string }>({});
  const [bantuan, setBantuan] = React.useState<keyof typeof BANTUAN>('akun');

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (t) => {
      saveSession(t, ingat);
      // Buang semua data akun sebelumnya di tab ini, bukan hanya profilnya.
      qc.removeQueries();
      router.replace('/dashboard');
    }
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!identifier.trim()) next.id = 'Nama pengguna wajib diisi.';
    if (!password) next.pw = 'Kata sandi wajib diisi.';
    setErrors(next);
    if (next.id || next.pw) return;
    mutation.mutate({ identifier: identifier.trim(), password });
  };

  const sesiBerakhir = params.get('sesi') === 'berakhir';

  return (
    <div className='bg-surface flex min-h-screen items-stretch p-3'>
      <PanelSambutan />

      {/* Kolom form */}
      <section className='flex min-w-0 flex-1 flex-col items-center px-4 py-4 md:px-10 lg:min-w-[420px]'>
        <div className='flex w-full items-center gap-2'>
          <div className='flex-1' />
          <button
            type='button'
            onClick={() => setBantuan('kendala')}
            className='text-ink-2 flex cursor-pointer items-center gap-1.5 text-[13px] leading-[1.4] font-medium hover:underline'
          >
            <Lu.CircleQuestionMark className='size-4' />
            Butuh bantuan?
          </button>
        </div>
        <div className='flex-1' />
        <form
          onSubmit={submit}
          className='flex w-full max-w-[360px] flex-col gap-5 py-6'
          noValidate
        >
          <div className='flex flex-col gap-1.5'>
            <div className='pb-3'>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src='/teralur/logo.svg' alt='' className='size-11' />
            </div>
            <h1 className='text-ink text-[26px] leading-[1.2] font-semibold tracking-[-0.02em]'>
              Masuk ke Teralur
            </h1>
            <p className='text-ink-2 text-sm leading-[1.5]'>
              Selamat datang kembali. Masuk dengan akun yang diberikan admin Sudin.
            </p>
          </div>

          {sesiBerakhir && !mutation.isError && (
            <div className='bg-st-tindakan-bg text-st-tindakan-fg flex items-start gap-2.5 rounded-[10px] px-3.5 py-3 text-[13px] leading-[1.5]'>
              <Lu.Clock3 className='mt-0.5 size-[18px] shrink-0' />
              Sesi berakhir. Masuk lagi untuk melanjutkan.
            </div>
          )}
          {mutation.isError && (
            <div
              role='alert'
              className='bg-st-ditolak-bg text-st-ditolak-fg flex items-start gap-2.5 rounded-[10px] px-3.5 py-3 text-[13px] leading-[1.5]'
            >
              <Lu.CircleAlert className='mt-0.5 size-[18px] shrink-0' />
              {mutation.error.message}
            </div>
          )}

          <div className='flex flex-col gap-4'>
            <div className='flex flex-col gap-1.5'>
              <label
                htmlFor='identifier'
                className='text-ink text-[13px] leading-[1.4] font-medium'
              >
                Nama pengguna
              </label>
              <input
                id='identifier'
                autoComplete='username'
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder='nama.pengguna'
                aria-invalid={!!errors.id}
                className={controlCls(!!errors.id)}
              />
              <FieldError>{errors.id}</FieldError>
            </div>
            <div className='flex flex-col gap-1.5'>
              <label htmlFor='password' className='text-ink text-[13px] leading-[1.4] font-medium'>
                Kata sandi
              </label>
              <div className='relative'>
                <input
                  id='password'
                  type={show ? 'text' : 'password'}
                  autoComplete={ingat ? 'current-password' : 'off'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={!!errors.pw}
                  className={cn(controlCls(!!errors.pw), 'pr-11')}
                />
                <button
                  type='button'
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className='text-ink-2 absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1.5'
                >
                  {show ? (
                    <Lu.EyeOff className='size-[18px]' />
                  ) : (
                    <Lu.Eye className='size-[18px]' />
                  )}
                </button>
              </div>
              <FieldError>{errors.pw}</FieldError>
            </div>
            <div className='flex items-center gap-2'>
              <TrCheckbox checked={ingat} onChange={setIngat} label='Ingat saya di perangkat ini' />
              <div className='flex-1' />
              <button
                type='button'
                onClick={() => setBantuan('lupa')}
                className='text-action shrink-0 cursor-pointer text-[13px] leading-[1.4] font-medium hover:underline'
              >
                Lupa kata sandi?
              </button>
            </div>
          </div>

          <TrButton
            type='submit'
            size='lg'
            className='w-full'
            loading={mutation.isPending}
            loadingText='Memeriksa…'
          >
            Masuk
            <Lu.ArrowRight className='size-4' />
          </TrButton>

          <div
            role='status'
            className={cn(
              'flex items-start gap-2.5 rounded-[10px] px-3.5 py-3 text-[13px] leading-[1.5] transition-colors',
              bantuan === 'akun' ? 'bg-canvas text-ink-2' : 'bg-selected text-action'
            )}
          >
            <Lu.Info className='mt-0.5 size-4 shrink-0' />
            <p key={bantuan} className='ganti-isi'>
              {BANTUAN[bantuan]}
            </p>
          </div>
        </form>
        <div className='flex-1' />
        <div className='text-ink-2 flex w-full items-center gap-2 text-xs leading-[1.4]'>
          <p>© 2026 Sudin Pendidikan Wilayah I Jakarta Barat</p>
          <div className='flex-1' />
          <p className='shrink-0'>Versi 10</p>
        </div>
      </section>
    </div>
  );
}
