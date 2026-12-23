'use client';

// Dialog tambah/ubah sekolah dan rinciannya (Kelola sekolah, tanpa frame Figma; gaya Kelola akun).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import {
  ErrorState,
  Field,
  InfoGrid,
  Skeleton,
  TrButton,
  TrInput,
  TrSelect,
  TrTextarea
} from '@/components/teralur/ui';
import { DialogForm } from '@/features/akun/components/akun-dialogs';
import { sekolahProfilQuery, sudinListQuery } from '@/features/profil/api/queries';
import { tambahSekolah, ubahSekolah } from '@/features/profil/api/service';
import type { Sekolah, SekolahPayload } from '@/features/profil/api/types';

export const JENJANG = ['PAUD', 'SD', 'SMP', 'SMA', 'SMK', 'SLB'];

type FormState = SekolahPayload & { sudin_id: string };
type Errors = Partial<Record<keyof FormState, string>>;

export function SekolahFormDialog({
  open,
  onOpenChange,
  sekolah,
  admin
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  sekolah: Sekolah | null;
  admin: boolean;
}) {
  const qc = useQueryClient();
  const [f, setF] = React.useState<FormState>({
    npsn: sekolah?.npsn ?? '',
    nama: sekolah?.nama ?? '',
    jenjang: sekolah?.jenjang ?? '',
    kecamatan: sekolah?.kecamatan ?? '',
    alamat: sekolah?.alamat ?? '',
    kepala_sekolah: sekolah?.kepala_sekolah ?? '',
    sudin_id: ''
  });
  const [errors, setErrors] = React.useState<Errors>({});
  const pilihSudin = admin && !sekolah;
  const terkunci = !!sekolah && !admin;
  const sudin = useQuery({ ...sudinListQuery(), enabled: open && pilihSudin });

  const mutation = useMutation({
    mutationFn: () => {
      const { sudin_id, ...isi } = f;
      return sekolah ? ubahSekolah(sekolah.id, isi) : tambahSekolah({ ...isi, sudin_id });
    },
    onSuccess: (s) => {
      toast.success(sekolah ? 'Data sekolah disimpan' : 'Sekolah ditambahkan', {
        description: `${s.nama} · NPSN ${s.npsn}`
      });
      // Nama sekolah tampil di hampir semua modul.
      qc.invalidateQueries();
      onOpenChange(false);
    },
    onError: (e) => toast.error('Gagal menyimpan sekolah', { description: e.message })
  });

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Errors = {};
    if (!/^\d{8}$/.test(f.npsn)) e.npsn = 'NPSN 8 digit angka.';
    if (!f.nama.trim()) e.nama = 'Isi nama sekolah.';
    if (!f.jenjang) e.jenjang = 'Pilih jenjang.';
    if (pilihSudin && !f.sudin_id) e.sudin_id = 'Pilih Sudin.';
    setErrors(e);
    if (Object.keys(e).length === 0) mutation.mutate();
  };

  const set =
    (k: keyof FormState) =>
    (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setF((s) => ({ ...s, [k]: ev.target.value }));

  return (
    <DialogForm
      open={open}
      onOpenChange={onOpenChange}
      busy={mutation.isPending}
      title={sekolah ? 'Ubah sekolah' : 'Tambah sekolah'}
      description={
        terkunci
          ? 'NPSN dan jenjang hanya bisa diubah admin karena dipakai impor dan perhitungan Anjab.'
          : undefined
      }
    >
      <form onSubmit={submit} className='flex flex-col gap-4' noValidate>
        {pilihSudin && (
          <Field label='Sudin' required error={errors.sudin_id}>
            <TrSelect value={f.sudin_id} onChange={set('sudin_id')} invalid={!!errors.sudin_id}>
              <option value=''>{sudin.isPending ? 'Memuat Sudin…' : 'Pilih Sudin'}</option>
              {sudin.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  Sudin {s.nama}
                </option>
              ))}
            </TrSelect>
          </Field>
        )}
        <Field label='Nama sekolah' required error={errors.nama}>
          <TrInput value={f.nama} onChange={set('nama')} maxLength={150} invalid={!!errors.nama} />
        </Field>
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          <Field label='NPSN' required error={errors.npsn}>
            <TrInput
              value={f.npsn}
              onChange={set('npsn')}
              inputMode='numeric'
              maxLength={8}
              disabled={terkunci}
              invalid={!!errors.npsn}
            />
          </Field>
          <Field label='Jenjang' required error={errors.jenjang}>
            <TrSelect
              value={f.jenjang}
              onChange={set('jenjang')}
              disabled={terkunci}
              invalid={!!errors.jenjang}
            >
              <option value=''>Pilih jenjang</option>
              {JENJANG.map((j) => (
                <option key={j}>{j}</option>
              ))}
            </TrSelect>
          </Field>
          <Field label='Kepala sekolah'>
            <TrInput value={f.kepala_sekolah} onChange={set('kepala_sekolah')} maxLength={150} />
          </Field>
          <Field label='Kecamatan'>
            <TrInput value={f.kecamatan} onChange={set('kecamatan')} maxLength={100} />
          </Field>
        </div>
        <Field label='Alamat'>
          <TrTextarea value={f.alamat} onChange={set('alamat')} rows={2} maxLength={500} />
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
            {sekolah ? 'Simpan perubahan' : 'Simpan sekolah'}
          </TrButton>
        </div>
      </form>
    </DialogForm>
  );
}

export function SekolahDetailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useQuery(sekolahProfilQuery(id));
  const s = q.data;
  return (
    <DialogForm open onOpenChange={onClose} busy={false} title={s?.nama ?? 'Detail sekolah'}>
      {q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : !s ? (
        <Skeleton className='h-48 w-full' />
      ) : (
        <InfoGrid
          items={[
            { label: 'NPSN', value: s.npsn },
            { label: 'Jenjang', value: s.jenjang },
            { label: 'Sudin', value: s.sudin?.nama },
            { label: 'Kecamatan', value: s.kecamatan },
            { label: 'Kepala sekolah', value: s.kepala_sekolah },
            { label: 'Alamat', value: s.alamat },
            { label: 'Jumlah guru', value: String(s.jumlah_guru) },
            { label: 'Operator aktif', value: s.operator.join(', ') || 'Belum ada operator' }
          ]}
        />
      )}
      <div className='flex justify-end'>
        <TrButton variant='secondary' onClick={onClose}>
          Tutup
        </TrButton>
      </div>
    </DialogForm>
  );
}
