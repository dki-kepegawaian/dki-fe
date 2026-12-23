'use client';

// C3 Periksa Berkas Cuti (staf_sudin, status diajukan).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Crumb } from '@/components/teralur/app-shell';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  DetailLayout,
  Field,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  SummaryPanel,
  TrButton,
  TrTextarea
} from '@/components/teralur/ui';
import { apiDownload } from '@/lib/api';
import { cutiKeys } from '../api/queries';
import { periksaCuti } from '../api/service';
import type { Cuti } from '../api/types';
import { jenisLabel, progresCuti, tanggalCutiPanjang } from '../utils';
import { BarisSuratDokter, BerkasPreview, PillRadio, TanpaSuratDokter, pesanGalat } from './shared';

export function ringkasanItems(c: Cuti) {
  return [
    { label: 'Guru', value: c.pendidik?.nama },
    { label: 'Jenis cuti', value: jenisLabel(c.jenis) },
    ...(c.jenis === 'sakit'
      ? [
          {
            label: 'Surat dokter',
            value: c.tanpa_surat_dokter ? <TanpaSuratDokter cuti={c} /> : 'Terlampir'
          }
        ]
      : []),
    { label: 'Tanggal', value: tanggalCutiPanjang(c) }
  ];
}

export function PeriksaBerkas({ cuti: c }: { cuti: Cuti }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [lengkap, setLengkap] = React.useState<'ya' | 'tidak'>();
  const [terbaca, setTerbaca] = React.useState<'ya' | 'tidak'>();
  const [catatan, setCatatan] = React.useState('');
  const [err, setErr] = React.useState<{
    lengkap?: string;
    terbaca?: string;
    catatan?: string;
  }>({});
  const [unduh, setUnduh] = React.useState(false);

  const perluPerbaikan = lengkap === 'tidak' || terbaca === 'tidak';

  const mut = useMutation({
    mutationFn: () =>
      periksaCuti(c.id, {
        berkas_lengkap: lengkap === 'ya',
        berkas_terbaca: terbaca === 'ya',
        catatan: catatan.trim() || undefined
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: cutiKeys.all });
      toast.success(
        r.status === 'perlu_perbaikan' ? 'Catatan perbaikan terkirim' : 'Berkas digital lengkap',
        {
          description: `${r.nomor} · ${c.pendidik?.nama ?? ''} ${
            r.status === 'perlu_perbaikan' ? 'dikembalikan ke sekolah.' : 'menunggu surat fisik.'
          }`
        }
      );
    },
    onError: (e) => toast.error('Gagal menyimpan', { description: pesanGalat(e) })
  });

  const submit = () => {
    const e: typeof err = {};
    if (!lengkap) e.lengkap = 'Pilih kelengkapan berkas.';
    if (!terbaca) e.terbaca = 'Pilih keterbacaan berkas.';
    if (perluPerbaikan && !catatan.trim()) e.catatan = 'Catatan untuk sekolah wajib diisi.';
    setErr(e);
    if (Object.keys(e).length === 0) mut.mutate();
  };

  const berkas = c.berkas_permohonan;
  const unduhBerkas = async () => {
    if (!berkas) return;
    setUnduh(true);
    try {
      await apiDownload(berkas.url, berkas.nama_asli);
    } catch (e) {
      toast.error('Gagal mengunduh berkas', { description: pesanGalat(e) });
    } finally {
      setUnduh(false);
    }
  };

  return (
    <>
      <Crumb trail={`Cuti / ${c.nomor}`} />
      <PageTitle
        back={{ href: '/dashboard/cuti', label: 'Kembali ke antrean cuti' }}
        title='Periksa berkas cuti'
        badge={<StatusBadge modul='cuti' status={c.status} />}
        description={`${c.nomor} · ${c.pendidik?.nama ?? ''}`}
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4 p-5'>
              <div className='flex items-center gap-3'>
                <p className='text-ink min-w-0 flex-1 truncate text-sm font-semibold'>
                  {berkas?.nama_asli ?? 'Berkas permohonan tidak ada'}
                </p>
                {berkas && (
                  <TrButton
                    variant='secondary'
                    loading={unduh}
                    loadingText='Mengunduh…'
                    onClick={unduhBerkas}
                    icon={<Lu.Download className='size-4' />}
                  >
                    Unduh
                  </TrButton>
                )}
              </div>
              {berkas && <BerkasPreview url={berkas.url} mime={berkas.mime_type} />}
              <BarisSuratDokter cuti={c} />
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Hasil pemeriksaan</PanelTitle>
              <div className='flex flex-col gap-4 sm:flex-row sm:gap-6'>
                <Field label='Kelengkapan berkas' error={err.lengkap} className='sm:w-auto'>
                  <PillRadio
                    invalid={!!err.lengkap}
                    value={lengkap}
                    onChange={(v) => {
                      setLengkap(v);
                      setErr((x) => ({ ...x, lengkap: undefined }));
                    }}
                    options={[
                      { value: 'ya', label: 'Lengkap' },
                      { value: 'tidak', label: 'Tidak lengkap' }
                    ]}
                  />
                </Field>
                <Field label='Keterbacaan' error={err.terbaca} className='sm:w-auto'>
                  <PillRadio
                    invalid={!!err.terbaca}
                    value={terbaca}
                    onChange={(v) => {
                      setTerbaca(v);
                      setErr((x) => ({ ...x, terbaca: undefined }));
                    }}
                    options={[
                      { value: 'ya', label: 'Terbaca' },
                      { value: 'tidak', label: 'Tidak terbaca' }
                    ]}
                  />
                </Field>
              </div>
              <Field
                label={
                  perluPerbaikan ? 'Catatan untuk sekolah' : 'Catatan untuk sekolah (opsional)'
                }
                required={perluPerbaikan}
                error={err.catatan}
              >
                <TrTextarea
                  rows={3}
                  maxLength={1000}
                  value={catatan}
                  invalid={!!err.catatan}
                  placeholder='Mis. halaman 2 buram, mohon pindai ulang minimal 200 dpi'
                  onChange={(e) => {
                    setCatatan(e.target.value);
                    setErr((x) => ({ ...x, catatan: undefined }));
                  }}
                />
              </Field>
              <div className='flex flex-wrap items-center justify-end gap-3'>
                <TrButton
                  variant='secondary'
                  disabled={mut.isPending}
                  onClick={() => router.push('/dashboard/cuti')}
                >
                  Batal
                </TrButton>
                <TrButton
                  loading={mut.isPending}
                  loadingText={perluPerbaikan ? 'Mengirim…' : 'Menyimpan…'}
                  onClick={submit}
                  icon={
                    perluPerbaikan ? (
                      <Lu.Send className='size-4' />
                    ) : (
                      <Lu.Check className='size-4' />
                    )
                  }
                >
                  {perluPerbaikan
                    ? 'Kirim catatan perbaikan'
                    : 'Berkas lengkap, tunggu surat fisik'}
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <>
            <SummaryPanel items={[...ringkasanItems(c), { label: 'Alasan', value: c.alasan }]} />
            <ProgressPanel steps={progresCuti(c.status, true)} />
          </>
        }
      />
    </>
  );
}
