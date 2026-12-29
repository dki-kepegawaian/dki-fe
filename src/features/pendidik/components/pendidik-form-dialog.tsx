'use client';

// Tambah / ubah pendidik (staf Sudin & admin): POST /api/pendidik, PUT /api/pendidik/{id} (semua kolom).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { TrSelect } from '@/components/teralur/pilihan';
import { DateInput } from '@/components/teralur/tanggal';
import { Field, TrButton, TrInput } from '@/components/teralur/ui';
import { sekolahListQuery } from '@/features/profil/api/queries';
import { pendidikKeys } from '../api/queries';
import { tambahPendidik, ubahPendidik } from '../api/service';
import {
  KATEGORI_PENDIDIK,
  type KategoriPendidik,
  STATUS_KEPEGAWAIAN,
  type Pendidik,
  type PendidikPayload,
  type StatusKepegawaian
} from '../api/types';
import { berlaku } from '../utils';

const KOSONG: PendidikPayload = {
  sekolah_id: '',
  nama: '',
  nip: '',
  nik: '',
  nuptk: '',
  nrk: '',
  nikki: '',
  kategori: 'pendidik',
  status_kepegawaian: 'PNS',
  pangkat: '',
  golongan: '',
  jabatan: '',
  jabatan_dapodik: '',
  program_studi: '',
  sertifikasi: '',
  email: '',
  telepon: '',
  alamat_domisili: '',
  kota_domisili: '',
  tanggal_lahir: '',
  tmt_cpns: '',
  tmt_golongan: ''
};

const tglInput = (v?: string | null) => (v ? v.slice(0, 10) : '');

function dariPendidik(p: Pendidik): PendidikPayload {
  return {
    ...KOSONG,
    ...Object.fromEntries(
      Object.keys(KOSONG).map((k) => [k, (p as unknown as Record<string, unknown>)[k] ?? ''])
    ),
    nip: p.nip ?? '',
    tanggal_lahir: tglInput(p.tanggal_lahir),
    tmt_cpns: tglInput(p.tmt_cpns),
    tmt_golongan: tglInput(p.tmt_golongan)
  } as PendidikPayload;
}

type Errors = Partial<Record<keyof PendidikPayload, string>>;

function validate(f: PendidikPayload): Errors {
  const e: Errors = {};
  if (!f.sekolah_id) e.sekolah_id = 'Pilih sekolah.';
  if (f.nama.trim().length < 2) e.nama = 'Isi nama lengkap beserta gelar.';
  if (f.nip && !/^\d{18}$/.test(f.nip)) e.nip = 'NIP 18 digit angka.';
  if (f.nik && !/^\d{16}$/.test(f.nik)) e.nik = 'NIK 16 digit angka.';
  if (f.nuptk && !/^\d{16}$/.test(f.nuptk)) e.nuptk = 'NUPTK 16 digit angka.';
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Format email belum benar.';
  return e;
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className='flex flex-col gap-3'>
      <legend className='text-ink pb-1 text-sm leading-[1.4] font-semibold'>{title}</legend>
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>{children}</div>
    </fieldset>
  );
}

export function PendidikFormDialog({
  open,
  onOpenChange,
  pendidik,
  defaultSekolahId,
  defaultKategori = 'pendidik'
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ada = mode ubah. */
  pendidik?: Pendidik | null;
  defaultSekolahId?: string;
  defaultKategori?: KategoriPendidik;
}) {
  const qc = useQueryClient();
  const sekolah = useQuery({ ...sekolahListQuery(), enabled: open });
  const [form, setForm] = React.useState<PendidikPayload>(KOSONG);
  const [errors, setErrors] = React.useState<Errors>({});

  // Isi ulang formulir setiap kali dialog dibuka (penyesuaian state saat render, bukan effect).
  const sesi = open ? (pendidik ?? 'baru') : null;
  const [sesiAktif, setSesiAktif] = React.useState<typeof sesi>(null);
  if (sesi !== sesiAktif) {
    setSesiAktif(sesi);
    if (open) {
      setForm(
        pendidik
          ? dariPendidik(pendidik)
          : { ...KOSONG, sekolah_id: defaultSekolahId ?? '', kategori: defaultKategori }
      );
      setErrors({});
    }
  }

  const mutation = useMutation({
    mutationFn: () => {
      const body = {
        ...form,
        nama: form.nama.trim(),
        nip: form.nip ? form.nip : null
      };
      return pendidik ? ubahPendidik(pendidik.id, body) : tambahPendidik(body);
    },
    onSuccess: (p) => {
      toast.success(pendidik ? 'Data pendidik disimpan' : 'Pendidik ditambahkan', {
        description: `${p.nama}${p.sekolah?.nama ? ` · ${p.sekolah.nama}` : ''}`
      });
      qc.invalidateQueries({ queryKey: pendidikKeys.all });
      onOpenChange(false);
    },
    onError: (e) => toast.error('Gagal menyimpan pendidik', { description: e.message })
  });

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length === 0) mutation.mutate();
  };

  const set =
    (k: keyof PendidikPayload) => (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: ev.target.value }));

  // Yang tidak berlaku untuk statusnya disembunyikan, kecuali sudah berisi: datanya tetap terlihat.
  const tampil = (k: keyof PendidikPayload) =>
    berlaku(form.status_kepegawaian, k) || !!form[k] || !!pendidik?.[k];

  const tanggal = (k: 'tanggal_lahir' | 'tmt_cpns' | 'tmt_golongan', label: string) =>
    tampil(k) && (
      <Field label={label} error={errors[k]}>
        <DateInput
          value={form[k]}
          onChange={(v) => setForm((f) => ({ ...f, [k]: v }))}
          invalid={!!errors[k]}
        />
      </Field>
    );

  const input = (
    k: keyof PendidikPayload,
    label: string,
    props?: React.InputHTMLAttributes<HTMLInputElement>
  ) =>
    tampil(k) && (
      <Field label={label} error={errors[k]}>
        <TrInput
          value={(form[k] as string) ?? ''}
          onChange={set(k)}
          invalid={!!errors[k]}
          {...props}
        />
      </Field>
    );

  return (
    <Dialog open={open} onOpenChange={(o) => !mutation.isPending && onOpenChange(o)}>
      <DialogContent
        showCloseButton={false}
        className='bg-surface flex max-h-[calc(100dvh-2rem)] w-[680px] max-w-[calc(100%-2rem)] flex-col gap-5 overflow-y-auto rounded-[20px] p-7 ring-0 sm:max-w-[680px]'
      >
        <DialogTitle className='text-ink text-lg leading-[1.3] font-semibold'>
          {pendidik ? 'Ubah data pendidik' : 'Tambah pendidik'}
        </DialogTitle>
        <form onSubmit={submit} className='flex flex-col gap-6' noValidate>
          <Group title='Identitas'>
            <Field label='Nama lengkap' required error={errors.nama} className='sm:col-span-2'>
              <TrInput
                value={form.nama}
                onChange={set('nama')}
                placeholder='Nama beserta gelar'
                invalid={!!errors.nama}
              />
            </Field>
            <Field label='Kategori' required>
              <TrSelect value={form.kategori} onChange={set('kategori')}>
                {Object.entries(KATEGORI_PENDIDIK).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </TrSelect>
            </Field>
            <Field label='Status kepegawaian' required>
              <TrSelect value={form.status_kepegawaian} onChange={set('status_kepegawaian')}>
                {(Object.keys(STATUS_KEPEGAWAIAN) as StatusKepegawaian[]).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_KEPEGAWAIAN[s]}
                  </option>
                ))}
              </TrSelect>
            </Field>
            {input('nip', 'NIP', {
              inputMode: 'numeric',
              maxLength: 18,
              placeholder: '18 digit'
            })}
            {input('nik', 'NIK', {
              inputMode: 'numeric',
              maxLength: 16,
              placeholder: '16 digit'
            })}
            {input('nuptk', 'NUPTK', { inputMode: 'numeric', maxLength: 16 })}
            {input('nrk', 'NRK', { maxLength: 20 })}
            {input('nikki', 'NIKKI', { maxLength: 30 })}
            {tanggal('tanggal_lahir', 'Tanggal lahir')}
          </Group>
          <Group title='Kepegawaian'>
            {input('golongan', 'Golongan', {
              maxLength: 10,
              placeholder: 'III/b'
            })}
            {input('pangkat', 'Pangkat', { maxLength: 50 })}
            {input('jabatan', 'Jabatan', {
              maxLength: 150,
              placeholder: form.kategori === 'tendik' ? 'Tenaga Administrasi' : 'Guru Mapel'
            })}
            {input('jabatan_dapodik', 'Jabatan di Dapodik', { maxLength: 150 })}
            {input('program_studi', 'Program studi', { maxLength: 150 })}
            {input('sertifikasi', 'Sertifikasi', { maxLength: 150 })}
            {tanggal('tmt_cpns', 'TMT CPNS')}
            {tanggal('tmt_golongan', 'TMT golongan')}
          </Group>
          <Group title='Unit kerja'>
            <Field label='Sekolah' required error={errors.sekolah_id} className='sm:col-span-2'>
              <TrSelect
                value={form.sekolah_id}
                onChange={set('sekolah_id')}
                invalid={!!errors.sekolah_id}
              >
                <option value=''>{sekolah.isPending ? 'Memuat sekolah…' : 'Pilih sekolah'}</option>
                {sekolah.data?.data.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama} · {s.kecamatan}
                  </option>
                ))}
              </TrSelect>
            </Field>
          </Group>
          <Group title='Kontak dan domisili'>
            {input('email', 'Email', { type: 'email' })}
            {input('telepon', 'Telepon', { maxLength: 20 })}
            {input('alamat_domisili', 'Alamat domisili', { maxLength: 500 })}
            {input('kota_domisili', 'Kota domisili', { maxLength: 100 })}
          </Group>
          <div className='flex flex-wrap items-center justify-end gap-3'>
            <TrButton
              variant='secondary'
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </TrButton>
            <TrButton type='submit' loading={mutation.isPending} loadingText='Menyimpan…'>
              {pendidik ? 'Simpan perubahan' : 'Tambah pendidik'}
            </TrButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
