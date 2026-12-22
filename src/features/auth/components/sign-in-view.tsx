'use client';

// L1 / Masuk · Semua peran (Figma 486:25694).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { Lu } from '@/components/icons';
import { FieldError, TrButton, TrCheckbox, controlCls } from '@/components/teralur/ui';
import { cn } from '@/lib/utils';
import { login } from '../api/service';
import { authKeys } from '../api/queries';
import { saveSession } from '../utils/session';

export default function SignInViewPage() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [show, setShow] = React.useState(false);
  const [ingat, setIngat] = React.useState(true);
  const [errors, setErrors] = React.useState<{ id?: string; pw?: string }>({});
  const [lupa, setLupa] = React.useState(false);

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (t) => {
      saveSession(t);
      qc.removeQueries({ queryKey: authKeys.me });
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
    <div className='bg-canvas flex min-h-screen items-stretch gap-8 p-4 md:p-8'>
      {/* Panel sambutan */}
      <section className='bg-surface border-line relative hidden w-[57%] max-w-[820px] shrink flex-col justify-end overflow-hidden rounded-[14px] border pt-14 pr-14 pb-8 pl-7 lg:flex'>
        <div className='pointer-events-none absolute inset-0'>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src='/teralur/ilustrasi-masuk.svg'
            alt=''
            className='absolute inset-0 h-full w-full object-cover object-top-left'
          />
          <div
            className='absolute bottom-0 left-0 h-[316px] w-full opacity-35'
            style={{
              backgroundImage:
                'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.35) 45%, #fff 78%, #fff 100%)'
            }}
          />
        </div>
        <div className='relative flex w-fit flex-col gap-4 rounded-[24px] border border-white/85 bg-white/72 py-6 pr-9 pl-7 drop-shadow-[0_10px_14px_rgba(0,33,102,0.1)] backdrop-blur-[12px]'>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src='/teralur/logo.svg' alt='' className='size-12' />
          <p className='text-ink text-[40px] leading-[1.2] font-semibold'>Teralur</p>
          <p className='text-ink-2 text-xl leading-[1.4]'>
            Administrasi tertata. Perkembangan lebih jelas.
          </p>
          <p className='text-ink-2 text-[13px] leading-[1.4]'>
            Sistem kepegawaian guru · Sudin Pendidikan Wilayah I Jakarta Barat
          </p>
        </div>
      </section>

      {/* Kolom form */}
      <section className='bg-surface flex min-w-0 flex-1 flex-col items-center rounded-[20px] lg:min-w-[440px] px-6 py-10 md:px-16'>
        <div className='flex w-full items-center gap-2'>
          <div className='flex-1' />
          <button
            type='button'
            onClick={() => setLupa(true)}
            className='text-ink-2 flex cursor-pointer items-center gap-1.5 text-[13px] leading-[1.4] font-medium hover:underline'
          >
            <Lu.CircleQuestionMark className='size-4' />
            Butuh bantuan?
          </button>
        </div>
        <div className='flex-1' />
        <form
          onSubmit={submit}
          className='flex w-full max-w-[400px] flex-col gap-6 py-8'
          noValidate
        >
          <div className='flex flex-col gap-2'>
            <div className='flex items-center gap-3 lg:hidden'>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src='/teralur/logo.svg' alt='' className='size-10' />
            </div>
            <h1 className='text-ink text-[32px] leading-[1.2] font-semibold'>Masuk ke Teralur</h1>
            <p className='text-ink-2 text-[15px] leading-[1.5]'>
              Selamat datang kembali. Masuk dengan akun yang diberikan admin Sudin.
            </p>
          </div>

          {sesiBerakhir && !mutation.isError && (
            <div className='bg-st-tindakan-bg text-st-tindakan-fg flex items-start gap-2.5 rounded-[12px] px-4 py-3.5 text-[13px] leading-[1.5]'>
              <Lu.Clock3 className='mt-0.5 size-[18px] shrink-0' />
              Sesi berakhir. Masuk lagi untuk melanjutkan.
            </div>
          )}
          {mutation.isError && (
            <div
              role='alert'
              className='bg-st-ditolak-bg text-st-ditolak-fg flex items-start gap-2.5 rounded-[12px] px-4 py-3.5 text-[13px] leading-[1.5]'
            >
              <Lu.CircleAlert className='mt-0.5 size-[18px] shrink-0' />
              {mutation.error.message}
            </div>
          )}

          <div className='flex flex-col gap-[18px]'>
            <div className='flex flex-col gap-1.5'>
              <label htmlFor='identifier' className='text-ink text-sm leading-[1.4] font-medium'>
                Nama pengguna
              </label>
              <input
                id='identifier'
                autoComplete='username'
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder='nama.pengguna'
                aria-invalid={!!errors.id}
                className={cn(controlCls(!!errors.id), 'py-3.5')}
              />
              <FieldError>{errors.id}</FieldError>
            </div>
            <div className='flex flex-col gap-1.5'>
              <label htmlFor='password' className='text-ink text-sm leading-[1.4] font-medium'>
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
                  className={cn(controlCls(!!errors.pw), 'py-3.5 pr-12')}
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
                onClick={() => setLupa(true)}
                className='text-action cursor-pointer text-sm leading-[1.4] font-medium hover:underline'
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
            <Lu.ArrowRight className='size-[18px]' />
          </TrButton>

          <div className='bg-sunken text-ink-2 flex items-start gap-2.5 rounded-[12px] px-4 py-3.5 text-[13px] leading-[1.5]'>
            <Lu.ShieldAlert className='mt-0.5 size-[18px] shrink-0' />
            <p>
              {lupa
                ? 'Kata sandi diatur ulang oleh admin Sudin. Hubungi Subbag Kepegawaian Sudin Pendidikan Wilayah I Jakarta Barat.'
                : 'Akun dibuat oleh admin Sudin. Belum punya akun? Hubungi Subbag Kepegawaian Sudin Pendidikan Wilayah I Jakarta Barat.'}
            </p>
          </div>
        </form>
        <div className='flex-1' />
        <div className='text-ink-2 flex w-full items-center gap-2 text-xs leading-[1.4]'>
          <p>© 2026 Sudin Pendidikan Wilayah I Jakarta Barat</p>
          <div className='flex-1' />
          <p>Versi 10</p>
        </div>
      </section>
    </div>
  );
}
