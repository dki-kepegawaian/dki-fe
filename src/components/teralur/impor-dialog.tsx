'use client';

// Impor massal dari .xlsx: unduh templat, pilih berkas (langsung diperiksa), lalu simpan baris valid.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { DialogForm } from '@/features/akun/components/akun-dialogs';
import { api, apiDownload, toFormData } from '@/lib/api';
import { angka } from '@/lib/format';
import { Callout, Field, FilePicker, SkeletonRows, TrButton } from './ui';

interface Hasil {
  total_baris: number;
  baris_valid: number;
  baris_bermasalah: number;
  galat: { baris: number; kolom: string; nilai: string; masalah: string }[];
}

const MAKS_GALAT = 100;

export function ImporDialog({
  jenis,
  path,
  templat,
  tambahan,
  siap = true,
  children,
  onClose
}: {
  /** "sekolah" atau "guru". */
  jenis: string;
  /** Awalan endpoint; /templat dan /impor ditambahkan di sini. */
  path: string;
  templat: string;
  /** Isian lain yang ikut dikirim, mis. sudin_id. */
  tambahan?: Record<string, string>;
  /** false = isian lain belum lengkap. */
  siap?: boolean;
  children?: React.ReactNode;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [file, setFile] = React.useState<File | null>(null);

  const unduh = useMutation({
    mutationFn: () => apiDownload(`${path}/templat`, templat, tambahan),
    onError: (e) => toast.error('Gagal mengunduh templat', { description: e.message })
  });
  const kirim = (berkas: File, simpan: boolean) =>
    api<Hasil>(`${path}/impor`, {
      method: 'POST',
      body: toFormData({ ...tambahan, berkas, simpan })
    });
  const periksa = useMutation({ mutationFn: (f: File) => kirim(f, false) });
  const simpan = useMutation({
    mutationFn: (f: File) => kirim(f, true),
    onSuccess: (r) => {
      toast.success(`${angka(r.baris_valid)} ${jenis} ditambahkan`);
      qc.invalidateQueries();
      onClose();
    },
    onError: (e) => toast.error(`Gagal menyimpan ${jenis}`, { description: e.message })
  });
  const hasil = periksa.data;

  return (
    <DialogForm
      open
      onOpenChange={onClose}
      busy={simpan.isPending}
      width={640}
      title={`Impor ${jenis} dari Excel`}
      description={`Unduh templat, isi satu baris per ${jenis}, lalu unggah. Data yang sudah terdaftar tidak ditimpa.`}
    >
      {children}
      <TrButton
        variant='secondary'
        className='w-fit'
        disabled={!siap}
        icon={<Lu.Download className='size-4' />}
        loading={unduh.isPending}
        loadingText='Mengunduh…'
        onClick={() => unduh.mutate()}
      >
        Unduh templat
      </TrButton>
      <Field label='Berkas Excel' error={periksa.error?.message}>
        <FilePicker
          file={file}
          accept='.xlsx'
          label='Pilih berkas Excel'
          hint='Berkas .xlsx dari templat · maks 10 MB'
          disabled={!siap || simpan.isPending}
          invalid={periksa.isError}
          onChange={(f) => {
            setFile(f);
            if (f) periksa.mutate(f);
            else periksa.reset();
          }}
        />
      </Field>
      {periksa.isPending && <SkeletonRows rows={2} />}
      {hasil && (
        <Callout
          tone={hasil.baris_valid === 0 || hasil.baris_bermasalah > 0 ? 'warning' : 'success'}
          title={
            hasil.total_baris === 0
              ? 'Berkas belum berisi data'
              : `${angka(hasil.baris_valid)} dari ${angka(hasil.total_baris)} baris siap disimpan`
          }
        >
          {hasil.baris_bermasalah > 0 &&
            'Baris bermasalah di bawah tidak ikut disimpan. Perbaiki lalu unggah lagi bila perlu.'}
        </Callout>
      )}
      {hasil && hasil.galat.length > 0 && (
        <ul
          aria-label='Baris bermasalah'
          className='border-line divide-line max-h-56 shrink-0 divide-y overflow-y-auto rounded-[10px] border text-[13px]'
        >
          {hasil.galat.slice(0, MAKS_GALAT).map((g, i) => (
            <li key={i} className='px-3.5 py-2 break-words'>
              <span className='text-ink font-medium'>
                Baris {g.baris} · {g.kolom}
              </span>
              <span className='text-ink-2'>
                {' '}
                {g.masalah}
                {g.nilai && ` (“${g.nilai}”)`}
              </span>
            </li>
          ))}
          {hasil.galat.length > MAKS_GALAT && (
            <li className='text-ink-2 px-3.5 py-2'>
              dan {angka(hasil.galat.length - MAKS_GALAT)} masalah lain.
            </li>
          )}
        </ul>
      )}
      <div className='flex flex-wrap items-center justify-end gap-3'>
        <TrButton variant='secondary' disabled={simpan.isPending} onClick={onClose}>
          Batal
        </TrButton>
        <TrButton
          disabled={!file || !hasil?.baris_valid}
          loading={simpan.isPending}
          loadingText='Menyimpan…'
          onClick={() => file && simpan.mutate(file)}
        >
          {hasil?.baris_valid ? `Simpan ${angka(hasil.baris_valid)} ${jenis}` : `Simpan ${jenis}`}
        </TrButton>
      </div>
    </DialogForm>
  );
}
