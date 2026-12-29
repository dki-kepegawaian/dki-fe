'use client';

// Dialog tambah/ubah akun dan reset kata sandi (Kelola akun, tanpa frame Figma; gaya dialog Teralur).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { TrSelect } from '@/components/teralur/pilihan';
import { Field, TrButton, TrCheckbox, TrInput } from '@/components/teralur/ui';
import { Lu } from '@/components/icons';
import { ROLE_LABEL } from '@/config/nav-config';
import { unduhCsv } from '@/features/anjab/components/shared';
import type { Role } from '@/features/auth/utils/session';
import { isiDariGuru, NamaGuruInput } from '@/features/pendidik/components/cari-guru';
import { sekolahListQuery } from '@/features/profil/api/queries';
import { PasswordInput } from '@/features/profil/components/password-form';
import { angka } from '@/lib/format';
import { akunKeys } from '../api/queries';
import { buatOperatorMassal, resetPasswordAkun, tambahAkun, ubahAkun } from '../api/service';
import type { Akun, AkunBaru } from '../api/types';

/** Peran yang boleh dikelola: staf Sudin hanya operator & staf; admin semua. */
export const peranDikelola = (actor?: Role): Role[] =>
  actor === 'admin'
    ? ['staf_sudin', 'operator_sekolah', 'pimpinan', 'admin']
    : ['operator_sekolah', 'staf_sudin'];

export function DialogForm({
  open,
  onOpenChange,
  busy,
  title,
  description,
  children,
  width = 560
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  busy: boolean;
  title: string;
  description?: string;
  children: React.ReactNode;
  width?: number;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent
        showCloseButton={false}
        style={{ width, maxWidth: 'calc(100% - 2rem)' }}
        className='bg-surface flex max-h-[calc(100dvh-2rem)] flex-col gap-5 overflow-y-auto rounded-[20px] p-7 ring-0 sm:max-w-none'
      >
        <div className='flex flex-col gap-1'>
          <DialogTitle className='text-ink text-lg leading-[1.3] font-semibold'>
            {title}
          </DialogTitle>
          {description && (
            <DialogDescription className='text-ink-2 text-[13px] leading-[1.5]'>
              {description}
            </DialogDescription>
          )}
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}

interface FormState {
  name: string;
  username: string;
  nip: string;
  email: string;
  telp_number: string;
  role: Role;
  sekolah_id: string;
  sudin_id: string;
  password: string;
  is_aktif: boolean;
}

type Errors = Partial<Record<keyof FormState, string>>;

export function AkunFormDialog({
  open,
  onOpenChange,
  akun,
  actorRole
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  akun?: Akun | null;
  actorRole?: Role;
}) {
  const qc = useQueryClient();
  const roles = peranDikelola(actorRole);
  const [f, setF] = React.useState<FormState>({} as FormState);
  const [errors, setErrors] = React.useState<Errors>({});
  const sekolah = useQuery({ ...sekolahListQuery(), enabled: open });

  // Isi ulang formulir setiap kali dialog dibuka (penyesuaian state saat render, bukan effect).
  const sesi = open ? (akun ?? 'baru') : null;
  const [sesiAktif, setSesiAktif] = React.useState<typeof sesi>(null);
  if (sesi !== sesiAktif) {
    setSesiAktif(sesi);
    if (open) {
      setF({
        name: akun?.name ?? '',
        username: akun?.username ?? '',
        nip: akun?.nip ?? '',
        email: akun?.email ?? '',
        telp_number: akun?.telp_number ?? '',
        role: akun?.role ?? 'operator_sekolah',
        sekolah_id: akun?.sekolah_id ?? '',
        sudin_id: akun?.sudin_id ?? '',
        password: '',
        is_aktif: akun?.is_aktif ?? true
      });
      setErrors({});
    }
  }

  const butuhSekolah = f.role === 'operator_sekolah';

  const mutation = useMutation({
    mutationFn: () => {
      const base = {
        name: f.name.trim(),
        username: f.username.trim(),
        nip: f.nip.trim(),
        email: f.email.trim(),
        telp_number: f.telp_number.trim(),
        role: f.role,
        sekolah_id: butuhSekolah ? f.sekolah_id : '',
        // Kosong = Sudin Jakarta Barat, satu-satunya wilayah Teralur.
        sudin_id: f.role === 'staf_sudin' || f.role === 'pimpinan' ? f.sudin_id : ''
      };
      return akun
        ? ubahAkun(akun.id, { ...base, is_aktif: f.is_aktif })
        : tambahAkun({ ...base, password: f.password });
    },
    onSuccess: (a) => {
      toast.success(akun ? 'Akun disimpan' : 'Akun dibuat', {
        description: `${a.name} · ${ROLE_LABEL[a.role]}`
      });
      qc.invalidateQueries({ queryKey: akunKeys.all });
      onOpenChange(false);
    },
    onError: (e) => toast.error('Gagal menyimpan akun', { description: e.message })
  });

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Errors = {};
    if (f.name.trim().length < 2) e.name = 'Isi nama lengkap.';
    if (f.username && !/^[a-z0-9._]{3,50}$/.test(f.username))
      e.username = 'Huruf kecil, angka, titik, atau garis bawah (3–50 karakter).';
    if (f.nip && !/^\d{18}$/.test(f.nip)) e.nip = 'NIP 18 digit angka.';
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Isi email dinas yang valid.';
    if (butuhSekolah && !f.sekolah_id) e.sekolah_id = 'Pilih sekolah.';
    if (!akun && f.password.length < 8) e.password = 'Minimal 8 karakter.';
    setErrors(e);
    if (Object.keys(e).length === 0) mutation.mutate();
  };

  const set =
    (k: keyof FormState) => (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setF((s) => ({ ...s, [k]: ev.target.value }));

  return (
    <DialogForm
      open={open}
      onOpenChange={onOpenChange}
      busy={mutation.isPending}
      title={akun ? 'Ubah akun' : 'Tambah akun'}
      description={
        akun
          ? undefined
          : 'Tidak ada pendaftaran mandiri: akun dibuat Sudin lalu kata sandi awal diberikan ke pemiliknya.'
      }
    >
      <form onSubmit={submit} className='flex flex-col gap-4' noValidate>
        <Field
          label='Nama lengkap'
          required
          error={errors.name}
          hint={akun ? undefined : 'Pilih dari data guru, atau ketik sendiri bila bukan guru.'}
        >
          {akun ? (
            <TrInput value={f.name ?? ''} onChange={set('name')} invalid={!!errors.name} />
          ) : (
            <NamaGuruInput
              value={f.name ?? ''}
              onChange={(name) => setF((s) => ({ ...s, name }))}
              onPilih={(p, lama) =>
                setF((s) => ({
                  ...s,
                  name: p.nama,
                  nip: isiDariGuru(s.nip, p.nip, lama?.nip),
                  email: isiDariGuru(s.email, p.email, lama?.email),
                  telp_number: isiDariGuru(s.telp_number, p.telepon, lama?.telepon),
                  sekolah_id: p.sekolah_id
                }))
              }
              invalid={!!errors.name}
            />
          )}
        </Field>
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          <Field
            label='Nama pengguna'
            error={errors.username}
            hint='Untuk masuk, mis. bimo.rajendra'
          >
            <TrInput
              value={f.username ?? ''}
              onChange={set('username')}
              invalid={!!errors.username}
              autoComplete='off'
            />
          </Field>
          <Field label='NIP' error={errors.nip}>
            <TrInput
              value={f.nip ?? ''}
              onChange={set('nip')}
              inputMode='numeric'
              maxLength={18}
              invalid={!!errors.nip}
            />
          </Field>
          <Field label='Email dinas' required error={errors.email}>
            <TrInput
              type='email'
              value={f.email ?? ''}
              onChange={set('email')}
              invalid={!!errors.email}
            />
          </Field>
          <Field label='Nomor ponsel'>
            <TrInput value={f.telp_number ?? ''} onChange={set('telp_number')} maxLength={20} />
          </Field>
        </div>
        <Field label='Peran' required>
          <TrSelect value={f.role} onChange={set('role')}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </TrSelect>
        </Field>
        {butuhSekolah && (
          <Field label='Sekolah' required error={errors.sekolah_id}>
            <TrSelect
              value={f.sekolah_id}
              onChange={set('sekolah_id')}
              invalid={!!errors.sekolah_id}
            >
              <option value=''>{sekolah.isPending ? 'Memuat sekolah…' : 'Pilih sekolah'}</option>
              {sekolah.data?.data.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama}
                </option>
              ))}
            </TrSelect>
          </Field>
        )}
        {akun ? (
          <TrCheckbox
            checked={f.is_aktif}
            onChange={(v) => setF((s) => ({ ...s, is_aktif: v }))}
            label='Akun aktif (bisa masuk ke Teralur)'
          />
        ) : (
          <Field
            label='Kata sandi awal'
            required
            error={errors.password}
            hint='Minimal 8 karakter. Minta pemilik akun menggantinya.'
          >
            <PasswordInput
              value={f.password ?? ''}
              onChange={set('password')}
              autoComplete='new-password'
              invalid={!!errors.password}
            />
          </Field>
        )}
        <div className='flex flex-wrap items-center justify-end gap-3 pt-1'>
          <TrButton
            variant='secondary'
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Batal
          </TrButton>
          <TrButton type='submit' loading={mutation.isPending} loadingText='Menyimpan…'>
            {akun ? 'Simpan perubahan' : 'Buat akun'}
          </TrButton>
        </div>
      </form>
    </DialogForm>
  );
}

/** Buat akun operator untuk semua sekolah yang belum punya, lalu unduh daftarnya sekali. */
export function OperatorMassalDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const unduh = (rows: AkunBaru[]) =>
    unduhCsv('akun-operator-sekolah.csv', [
      ['NPSN', 'Sekolah', 'Kecamatan', 'Nama pengguna', 'Kata sandi awal'],
      ...rows.map((a) => [a.npsn, a.sekolah, a.kecamatan, a.username, a.password])
    ]);
  const mutation = useMutation({
    mutationFn: buatOperatorMassal,
    onSuccess: (rows) => {
      unduh(rows);
      qc.invalidateQueries({ queryKey: akunKeys.all });
    },
    onError: (e) => toast.error('Gagal membuat akun operator', { description: e.message })
  });
  const hasil = mutation.data;
  return (
    <DialogForm
      open
      onOpenChange={onClose}
      busy={mutation.isPending}
      title={hasil ? `${angka(hasil.length)} akun operator dibuat` : 'Buat akun operator sekolah?'}
      description={
        hasil
          ? 'Daftar akun sudah diunduh. Simpan berkasnya: kata sandi awal tidak bisa dilihat lagi setelah dialog ini ditutup.'
          : 'Setiap sekolah terdaftar yang belum punya operator mendapat satu akun dengan nama pengguna operator.NPSN dan kata sandi awal acak. Sekolah yang sudah punya operator dilewati.'
      }
    >
      <div className='flex flex-wrap items-center justify-end gap-3'>
        <TrButton variant='secondary' disabled={mutation.isPending} onClick={onClose}>
          {hasil ? 'Tutup' : 'Batal'}
        </TrButton>
        {hasil ? (
          <TrButton icon={<Lu.Download className='size-4' />} onClick={() => unduh(hasil)}>
            Unduh lagi
          </TrButton>
        ) : (
          <TrButton
            loading={mutation.isPending}
            loadingText='Membuat akun…'
            onClick={() => mutation.mutate()}
          >
            Ya, buat akun
          </TrButton>
        )}
      </div>
    </DialogForm>
  );
}

export function ResetPasswordDialog({
  akun,
  onOpenChange
}: {
  akun: Akun | null;
  onOpenChange: (o: boolean) => void;
}) {
  const [baru, setBaru] = React.useState('');
  const [ulang, setUlang] = React.useState('');
  const [errors, setErrors] = React.useState<{ baru?: string; ulang?: string }>({});

  const [untuk, setUntuk] = React.useState<Akun | null>(null);
  if (akun !== untuk) {
    setUntuk(akun);
    setBaru('');
    setUlang('');
    setErrors({});
  }

  const mutation = useMutation({
    mutationFn: () => resetPasswordAkun(akun!.id, baru),
    onSuccess: () => {
      toast.success('Kata sandi diatur ulang', {
        description: `${akun?.name} · semua sesinya dikeluarkan`
      });
      onOpenChange(false);
    },
    onError: (e) =>
      toast.error('Gagal mengatur ulang kata sandi', {
        description: e.message
      })
  });

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: typeof errors = {};
    if (baru.length < 8) e.baru = 'Minimal 8 karakter.';
    if (ulang !== baru) e.ulang = 'Tidak sama dengan kata sandi baru.';
    setErrors(e);
    if (Object.keys(e).length === 0) mutation.mutate();
  };

  return (
    <DialogForm
      open={!!akun}
      onOpenChange={onOpenChange}
      busy={mutation.isPending}
      width={480}
      title='Atur ulang kata sandi'
      description={
        akun
          ? `${akun.name} · ${akun.username ?? akun.email}. Sampaikan kata sandi baru langsung ke pemilik akun.`
          : undefined
      }
    >
      <form onSubmit={submit} className='flex flex-col gap-4' noValidate>
        <Field label='Kata sandi baru' required error={errors.baru}>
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
            autoComplete='new-password'
            invalid={!!errors.ulang}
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
            Atur ulang
          </TrButton>
        </div>
      </form>
    </DialogForm>
  );
}
