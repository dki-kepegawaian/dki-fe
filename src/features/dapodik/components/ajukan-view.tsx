'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  Callout,
  DetailLayout,
  EmptyState,
  ErrorState,
  Field,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  Skeleton,
  SummaryPanel,
  TrButton,
  TrInput,
  TrTextarea
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { isiDariGuru, NamaGuruInput } from '@/features/pendidik/components/cari-guru';
import { ApiError } from '@/lib/api';
import { angka, nip } from '@/lib/format';
import { dapodikKeys, layananQuery, pendidikSekolahQuery, sekolahQuery } from '../api/queries';
import { ajukanTiket } from '../api/service';
import type { Layanan } from '../api/types';
import { judulLayanan, LampiranSlot, progresTiket, uraianLabel } from './shared';

const MAKS = 2 * 1024 * 1024;
// Batas panjang di server (dki-be/modules/dapodik/dto).
const MAKS_ISIAN = 1000;
const MAKS_URAIAN = 2000;

interface Slot {
  key: string;
  label: string;
  hint?: string;
  required?: boolean;
}

const slotsFor = (j: string): Slot[] =>
  j === 'revisi_akun_operator'
    ? [
        { key: 'sk', label: 'SK penunjukan operator', required: true },
        {
          key: 'surat',
          label: 'Surat permohonan',
          hint: 'Ditandatangani kepala sekolah',
          required: true
        }
      ]
    : [{ key: 'pendukung', label: 'Dokumen pendukung', hint: 'Opsional' }];

type Errors = Partial<Record<string, string>>;

export function AjukanView() {
  const params = useSearchParams();
  const kode = params.get('layanan');
  const daftar = useQuery(layananQuery());
  const layanan = daftar.data?.find((l) => l.kode === kode && l.aktif);
  const router = useRouter();
  const { data: me } = useMe();

  if (me && me.role !== 'operator_sekolah')
    return (
      <EmptyState
        icon={<Lu.Lock className='size-5' />}
        title='Hanya untuk operator sekolah'
        description='Tiket Dapodik diajukan oleh operator sekolah.'
      />
    );
  if (daftar.isLoading) return <Skeleton className='h-[320px] w-full rounded-[14px]' />;
  if (daftar.isError)
    return <ErrorState message={daftar.error.message} onRetry={() => daftar.refetch()} />;
  if (!layanan)
    return (
      <EmptyState
        title='Jenis layanan belum dipilih'
        description='Pilih jenis layanan Dapodik lebih dulu.'
        action={
          <TrButton onClick={() => router.push('/dashboard/dapodik')}>Pilih layanan</TrButton>
        }
      />
    );
  return <AjukanForm layanan={layanan} key={layanan.kode} />;
}

function AjukanForm({ layanan }: { layanan: Layanan }) {
  const jenis = layanan.kode;
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const sekolah = useQuery({ ...sekolahQuery(me?.sekolah_id ?? ''), enabled: !!me?.sekolah_id });
  const ptk = useQuery({ ...pendidikSekolahQuery(), enabled: jenis === 'perbaikan_data_ptk' });
  const slots = slotsFor(jenis);

  const [isian, setIsian] = React.useState<Record<string, string>>({});
  const [uraian, setUraian] = React.useState('');
  const [pendidikId, setPendidikId] = React.useState('');
  const [files, setFiles] = React.useState<Record<string, File | null>>({});
  const [errors, setErrors] = React.useState<Errors>({});

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setIsian((s) => ({ ...s, [k]: e.target.value }));

  const pickFile = (k: string) => (f: File | null) => {
    setFiles((s) => ({ ...s, [k]: f }));
    setErrors((s) => ({
      ...s,
      [`file_${k}`]:
        f && f.size > MAKS
          ? 'Ukuran berkas lebih dari 2 MB.'
          : f && !/\.pdf$/i.test(f.name)
            ? 'Berkas harus PDF.'
            : undefined
    }));
  };

  const wajibKurang = slots.filter((s) => s.required && !files[s.key]);

  const mutation = useMutation({
    mutationFn: ajukanTiket,
    onSuccess: (t) => {
      qc.invalidateQueries({ queryKey: dapodikKeys.all });
      toast.success('Tiket terkirim', { description: `${t.nomor} · ${layanan.label}` });
      router.push(`/dashboard/dapodik/${t.id}`);
    },
    onError: (e) =>
      toast.error('Tiket gagal dikirim', {
        description: e instanceof ApiError ? e.message : undefined
      })
  });

  const validate = (): Errors => {
    const e: Errors = {};
    const wajib = (k: string, label: string) => {
      if (!isian[k]?.trim()) e[k] = `${label} wajib diisi.`;
    };
    if (jenis === 'revisi_akun_operator') {
      wajib('nama_operator_lama', 'Nama operator lama');
      wajib('nama_operator_baru', 'Nama operator baru');
      wajib('email_operator_baru', 'Email operator baru');
      const nik = (isian.nik_operator_baru ?? '').replace(/\s/g, '');
      if (!/^\d{16}$/.test(nik)) e.nik_operator_baru = 'NIK harus 16 digit angka.';
      const email = isian.email_operator_baru ?? '';
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        e.email_operator_baru = 'Format email belum benar.';
    }
    if (jenis === 'perbaikan_data_ptk') {
      if (!pendidikId) e.pendidik_id = 'Pilih PTK yang datanya diperbaiki.';
      wajib('data_diperbaiki', 'Data yang diperbaiki');
    }
    for (const [k, v] of Object.entries(isian))
      if (v.trim().length > MAKS_ISIAN)
        e[k] = `Isian maksimal 1.000 karakter (sekarang ${angka(v.trim().length)}).`;
    if (!uraian.trim()) e.uraian = `${uraianLabel(jenis)} wajib diisi.`;
    else if (uraian.trim().length > MAKS_URAIAN)
      e.uraian = `${uraianLabel(jenis)} maksimal 2.000 karakter.`;
    for (const s of slots) {
      const f = files[s.key];
      if (s.required && !f) e[`file_${s.key}`] = `${s.label} wajib diunggah.`;
      else if (errors[`file_${s.key}`]) e[`file_${s.key}`] = errors[`file_${s.key}`];
    }
    return e;
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    const payload: Record<string, string> = {};
    for (const [k, v] of Object.entries(isian)) if (v.trim()) payload[k] = v.trim();
    if (payload.nik_operator_baru)
      payload.nik_operator_baru = payload.nik_operator_baru.replace(/\s/g, '');
    mutation.mutate({
      jenis,
      uraian: uraian.trim(),
      pendidik_id: jenis === 'perbaikan_data_ptk' ? pendidikId : undefined,
      isian: payload,
      lampiran: slots.map((s) => files[s.key]).filter((f): f is File => !!f)
    });
  };

  const field = (k: string, label: string, props?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <Field label={label} required error={errors[k]}>
      <TrInput value={isian[k] ?? ''} onChange={set(k)} invalid={!!errors[k]} {...props} />
    </Field>
  );

  const sekolahNama = sekolah.data?.nama ?? me?.sekolah_nama;

  return (
    <>
      <PageTitle
        back={{ href: '/dashboard/dapodik', label: 'Kembali ke Layanan Dapodik' }}
        title={judulLayanan(layanan)}
        description={`Tiket baru · ${sekolahNama ?? ''}`}
      />
      <DetailLayout
        main={
          <form onSubmit={submit} className='flex flex-col gap-5' noValidate>
            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Data permintaan</PanelTitle>
              {jenis === 'revisi_akun_operator' && (
                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                  {field('nama_operator_lama', 'Nama operator lama')}
                  <Field label='Nama operator baru' required error={errors.nama_operator_baru}>
                    <NamaGuruInput
                      value={isian.nama_operator_baru ?? ''}
                      onChange={(v) => setIsian((s) => ({ ...s, nama_operator_baru: v }))}
                      onPilih={(p, lama) =>
                        setIsian((s) => ({
                          ...s,
                          nama_operator_baru: p.nama,
                          email_operator_baru: isiDariGuru(
                            s.email_operator_baru ?? '',
                            p.email,
                            lama?.email
                          )
                        }))
                      }
                      invalid={!!errors.nama_operator_baru}
                    />
                  </Field>
                  {field('nik_operator_baru', 'NIK operator baru', {
                    inputMode: 'numeric',
                    maxLength: 19
                  })}
                  {field('email_operator_baru', 'Email operator baru', { type: 'email' })}
                </div>
              )}
              {jenis === 'perbaikan_data_ptk' && (
                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                  <Field label='PTK' required error={errors.pendidik_id}>
                    <TrSelect
                      value={pendidikId}
                      onChange={(e) => setPendidikId(e.target.value)}
                      invalid={!!errors.pendidik_id}
                      disabled={ptk.isLoading}
                    >
                      <option value=''>{ptk.isLoading ? 'Memuat PTK…' : 'Pilih PTK'}</option>
                      {ptk.data?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nama}
                          {p.nip ? ` · ${nip(p.nip)}` : ''}
                        </option>
                      ))}
                    </TrSelect>
                  </Field>
                  {field('data_diperbaiki', 'Data yang diperbaiki', {
                    placeholder: 'Mis. Tanggal lahir'
                  })}
                </div>
              )}
              <Field label={uraianLabel(jenis)} required error={errors.uraian}>
                <TrTextarea
                  rows={3}
                  value={uraian}
                  onChange={(e) => setUraian(e.target.value)}
                  invalid={!!errors.uraian}
                  maxLength={MAKS_URAIAN}
                />
              </Field>
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <PanelTitle sub='PDF, maks. 2 MB per file. Lampiran bertanda * wajib.'>
                Lampiran
              </PanelTitle>
              {slots.map((s) => (
                <LampiranSlot
                  key={s.key}
                  label={s.label}
                  hint={s.hint}
                  required={s.required}
                  file={files[s.key] ?? null}
                  onChange={pickFile(s.key)}
                  error={errors[`file_${s.key}`]}
                />
              ))}
              {wajibKurang.length > 0 && (
                <Callout
                  tone='neutral'
                  icon={<Lu.Clock3 className='size-[18px]' />}
                  title={`Unggah ${wajibKurang.map((s) => s.label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())).join(' dan ')}`}
                >
                  Tiket bisa dikirim setelah semua lampiran wajib terunggah.
                </Callout>
              )}
              <div className='flex flex-wrap justify-end gap-3'>
                <TrButton variant='secondary' onClick={() => router.push('/dashboard/dapodik')}>
                  Batal
                </TrButton>
                <TrButton
                  type='submit'
                  disabled={wajibKurang.length > 0}
                  loading={mutation.isPending}
                  loadingText='Mengirim…'
                  icon={<Lu.Send className='size-4' />}
                >
                  Kirim tiket
                </TrButton>
              </div>
            </Panel>
          </form>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'Sekolah', value: sekolahNama },
                { label: 'NPSN', value: sekolah.isLoading ? '…' : sekolah.data?.npsn },
                { label: 'Pengaju', value: me ? `${me.name} · Operator` : '' },
                {
                  label: 'Admin tujuan',
                  value: sekolah.isLoading
                    ? '…'
                    : `Admin Dapodik Sudin ${sekolah.data?.sudin?.nama ?? ''}`.trim()
                }
              ]}
            />
            <ProgressPanel steps={progresTiket(null, 'operator')} />
          </>
        }
      />
    </>
  );
}
