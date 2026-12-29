'use client';

// Pengaturan syarat kenaikan pangkat (staf Sudin): masa kerja minimal dan isian formulir pengajuan.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrSelect } from '@/components/teralur/pilihan';
import {
  ErrorState,
  Field,
  Skeleton,
  TrButton,
  TrCheckbox,
  TrInput
} from '@/components/teralur/ui';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { kpKeys, kpPengaturanQuery } from '../api/queries';
import { ubahPengaturanKP } from '../api/service';
import type { PengaturanKP, SyaratKP } from '../api/types';

const TIPE: { value: SyaratKP['tipe']; label: string }[] = [
  { value: 'berkas', label: 'Berkas PDF' },
  { value: 'teks', label: 'Teks' },
  { value: 'angka', label: 'Angka' },
  { value: 'tanggal', label: 'Tanggal' }
];

export function PengaturanKPDialog({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const q = useQuery({ ...kpPengaturanQuery(), enabled: open });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='bg-surface flex max-h-[calc(100dvh-2rem)] w-[720px] max-w-[calc(100%-2rem)] flex-col gap-5 overflow-y-auto rounded-[20px] p-7 sm:max-w-[720px]'>
        <DialogTitle className='text-ink text-lg leading-[1.3] font-semibold'>
          Atur syarat kenaikan pangkat
        </DialogTitle>
        <DialogDescription className='text-ink-2 text-sm leading-[1.5]'>
          Berlaku untuk pengajuan baru. Pengajuan yang sudah masuk tetap memakai syarat saat
          diajukan.
        </DialogDescription>
        {q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <Skeleton className='h-[300px] w-full rounded-[12px]' />
        ) : (
          <Formulir awal={q.data} onSelesai={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Formulir({ awal, onSelesai }: { awal: PengaturanKP; onSelesai: () => void }) {
  const qc = useQueryClient();
  const [tahun, setTahun] = React.useState(String(awal.tahun_di_golongan));
  // `id` hanya kunci baris; kode kosong = persyaratan baru.
  const [baris, setBaris] = React.useState(() =>
    awal.persyaratan.map((s) => ({ ...s, id: s.kode }))
  );
  const urut = React.useRef(0);
  const [error, setError] = React.useState<{ tahun?: string; syarat?: string }>({});

  const simpan = useMutation({
    mutationFn: () =>
      ubahPengaturanKP({
        tahun_di_golongan: Number(tahun),
        persyaratan: baris.map(({ kode, label, tipe, wajib }) => ({
          kode,
          label: label.trim(),
          tipe,
          wajib
        }))
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: kpKeys.all });
      toast.success('Syarat kenaikan pangkat tersimpan');
      onSelesai();
    },
    onError: (e) => toast.error('Syarat gagal disimpan', { description: e.message })
  });

  const ubah = (id: string, v: Partial<SyaratKP>) =>
    setBaris((x) => x.map((b) => (b.id === id ? { ...b, ...v } : b)));

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: typeof error = {};
    const n = Number(tahun);
    if (!Number.isInteger(n) || n < 1 || n > 20) e.tahun = 'Isi 1 sampai 20 tahun.';
    if (baris.some((b) => !b.label.trim())) e.syarat = 'Isi nama setiap persyaratan.';
    else if (!baris.some((b) => b.tipe === 'berkas' && b.wajib))
      e.syarat = 'Minimal satu persyaratan harus berupa berkas wajib.';
    setError(e);
    if (!e.tahun && !e.syarat) simpan.mutate();
  };

  return (
    <form onSubmit={submit} noValidate className='flex flex-col gap-5'>
      <Field
        label='Masa kerja minimal di golongan (tahun)'
        required
        error={error.tahun}
        className='sm:w-[300px]'
      >
        <TrInput
          value={tahun}
          inputMode='numeric'
          maxLength={2}
          invalid={!!error.tahun}
          onChange={(e) => setTahun(e.target.value.replace(/\D/g, ''))}
        />
      </Field>
      <div className='flex flex-col gap-3'>
        <h3 className='text-ink text-sm font-semibold'>Persyaratan yang diisi sekolah</h3>
        {baris.map((b, i) => (
          <div
            key={b.id}
            className='border-line flex flex-wrap items-center gap-3 rounded-[12px] border p-3'
          >
            <div className='min-w-[220px] flex-1'>
              <TrInput
                value={b.label}
                maxLength={150}
                aria-label={`Nama persyaratan ${i + 1}`}
                placeholder='Nama persyaratan'
                invalid={!!error.syarat && !b.label.trim()}
                onChange={(e) => ubah(b.id, { label: e.target.value })}
              />
            </div>
            <div className='w-[140px]'>
              <TrSelect
                value={b.tipe}
                aria-label={`Jenis isian ${i + 1}`}
                onChange={(e) => ubah(b.id, { tipe: e.target.value as SyaratKP['tipe'] })}
              >
                {TIPE.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </TrSelect>
            </div>
            <TrCheckbox
              checked={b.wajib}
              onChange={(wajib) => ubah(b.id, { wajib })}
              label='Wajib'
            />
            <button
              type='button'
              aria-label={`Hapus persyaratan ${b.label || i + 1}`}
              disabled={baris.length === 1}
              onClick={() => setBaris((x) => x.filter((y) => y.id !== b.id))}
              className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5 disabled:opacity-40'
            >
              <Lu.Trash2 className='size-4' />
            </button>
          </div>
        ))}
        {error.syarat && (
          <p role='alert' className='text-st-ditolak-fg text-xs'>
            {error.syarat}
          </p>
        )}
        {baris.length < 30 && (
          <TrButton
            variant='ghost'
            size='sm'
            className='w-fit'
            icon={<Lu.Plus className='size-4' />}
            onClick={() =>
              setBaris((x) => [
                ...x,
                { id: `baru-${urut.current++}`, kode: '', label: '', tipe: 'berkas', wajib: true }
              ])
            }
          >
            Tambah persyaratan
          </TrButton>
        )}
      </div>
      <div className='flex justify-end gap-3'>
        <TrButton variant='secondary' disabled={simpan.isPending} onClick={onSelesai}>
          Batal
        </TrButton>
        <TrButton type='submit' loading={simpan.isPending} loadingText='Menyimpan…'>
          Simpan syarat
        </TrButton>
      </div>
    </form>
  );
}
