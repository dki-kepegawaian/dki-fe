'use client';

// C5 Catat Keputusan Cuti (staf_sudin, status diproses_sudin). Keputusan final → ConfirmDialog.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Crumb } from '@/components/teralur/app-shell';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  DetailLayout,
  Field,
  FilePicker,
  FileRow,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  SummaryPanel,
  TrButton,
  TrInput,
  TrTextarea,
  formatSize
} from '@/components/teralur/ui';
import { tgl, tglPanjang } from '@/lib/format';
import { cutiKeys } from '../api/queries';
import { catatKeputusan } from '../api/service';
import type { Cuti } from '../api/types';
import { hariIniISO, jenisLabel, progresCuti } from '../utils';
import { ringkasanItems } from './periksa-berkas';
import { DateInput, LihatButton, PillRadio, cekBerkas, pesanGalat } from './shared';

type Err = Partial<Record<'nomor' | 'tanggal' | 'berkas', string>>;

export function CatatKeputusan({ cuti: c }: { cuti: Cuti }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [keputusan, setKeputusan] = React.useState<'disetujui' | 'ditolak'>('disetujui');
  const [nomor, setNomor] = React.useState('');
  const [tanggal, setTanggal] = React.useState(hariIniISO);
  const [berkas, setBerkas] = React.useState<File | null>(null);
  const [catatan, setCatatan] = React.useState('');
  const [err, setErr] = React.useState<Err>({});
  const [konfirmasi, setKonfirmasi] = React.useState(false);

  const mut = useMutation({
    mutationFn: () =>
      catatKeputusan(c.id, {
        keputusan,
        nomor_surat_izin: nomor.trim(),
        tanggal_surat_izin: tanggal,
        surat_izin: berkas as File,
        catatan: catatan.trim() || undefined
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: cutiKeys.all });
      setKonfirmasi(false);
      toast.success(r.status === 'disetujui' ? 'Cuti disetujui' : 'Cuti ditolak', {
        description: `${r.nomor} · ${c.pendidik?.nama ?? ''} · keputusan dikirim ke sekolah.`
      });
    },
    onError: (e) => {
      setKonfirmasi(false);
      toast.error('Gagal menyimpan keputusan', { description: pesanGalat(e) });
    }
  });

  const cek = () => {
    const e: Err = {};
    if (!nomor.trim()) e.nomor = 'Nomor surat izin wajib diisi.';
    else if (nomor.length > 100) e.nomor = 'Nomor surat maksimal 100 karakter.';
    if (!tanggal) e.tanggal = 'Tanggal surat wajib diisi.';
    const eb = cekBerkas(berkas, 'Unggah hasil pindai surat bertanda tangan basah.');
    if (eb) e.berkas = eb;
    setErr(e);
    if (Object.keys(e).length === 0) setKonfirmasi(true);
  };

  const diterima = [
    c.surat_fisik_diterima_tanggal ? tgl(c.surat_fisik_diterima_tanggal) : '',
    c.surat_fisik_penerima_nama
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <Crumb trail={`Cuti / ${c.nomor} / Keputusan`} />
      <PageTitle
        back={{ href: '/dashboard/cuti', label: 'Kembali ke antrean cuti' }}
        title='Catat keputusan cuti'
        badge={<StatusBadge modul='cuti' status={c.status} />}
        description={`${c.nomor} · ${c.pendidik?.nama ?? ''}`}
      />
      <DetailLayout
        main={
          <Panel className='flex flex-col gap-4'>
            <PanelTitle>Keputusan pejabat</PanelTitle>
            <Field label='Keputusan'>
              <PillRadio
                value={keputusan}
                onChange={setKeputusan}
                options={[
                  { value: 'disetujui', label: 'Disetujui' },
                  { value: 'ditolak', label: 'Ditolak' }
                ]}
              />
            </Field>
            <div className='flex flex-col gap-4 sm:flex-row'>
              <Field label='Nomor surat izin' required error={err.nomor} className='sm:flex-1'>
                <TrInput
                  value={nomor}
                  invalid={!!err.nomor}
                  maxLength={100}
                  placeholder='Mis. 800.1.11.3/1287/SDP.I/XI/2026'
                  onChange={(e) => {
                    setNomor(e.target.value);
                    setErr((x) => ({ ...x, nomor: undefined }));
                  }}
                />
              </Field>
              <Field label='Tanggal surat' required error={err.tanggal} className='sm:w-[240px]'>
                <DateInput
                  value={tanggal}
                  invalid={!!err.tanggal}
                  onChange={(v) => {
                    setTanggal(v);
                    setErr((x) => ({ ...x, tanggal: undefined }));
                  }}
                />
              </Field>
            </div>
            <Field error={err.berkas}>
              {berkas ? (
                <FileRow
                  className='px-5 py-4'
                  tone={err.berkas ? 'error' : 'default'}
                  name='Surat izin cuti hasil pindai'
                  meta={`${berkas.name} · ${formatSize(berkas.size)}`}
                  action={
                    <div className='flex items-center gap-1'>
                      <LihatButton file={berkas} />
                      <button
                        type='button'
                        aria-label='Hapus berkas'
                        onClick={() => setBerkas(null)}
                        className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5'
                      >
                        <Lu.X className='size-4' />
                      </button>
                    </div>
                  }
                />
              ) : (
                <FilePicker
                  file={null}
                  invalid={!!err.berkas}
                  label='Surat izin cuti hasil pindai'
                  onChange={(f) => {
                    setBerkas(f);
                    setErr((x) => ({ ...x, berkas: cekBerkas(f) }));
                  }}
                />
              )}
            </Field>
            <Field label='Catatan untuk sekolah (opsional)'>
              <TrTextarea
                rows={2}
                maxLength={1000}
                value={catatan}
                placeholder='Mis. surat asli dapat diambil di loket mulai 3 Nov'
                onChange={(e) => setCatatan(e.target.value)}
              />
            </Field>
            <Callout tone='warning' title='Keputusan tidak bisa diubah setelah disimpan'>
              Periksa nomor dan tanggal surat sebelum menyimpan.
            </Callout>
            <div className='flex items-center justify-end gap-3'>
              <TrButton variant='secondary' onClick={() => router.push('/dashboard/cuti')}>
                Kembali
              </TrButton>
              <TrButton onClick={cek} icon={<Lu.Archive className='size-4' />}>
                Simpan keputusan
              </TrButton>
            </div>
          </Panel>
        }
        aside={
          <>
            <SummaryPanel
              items={[...ringkasanItems(c), { label: 'Surat fisik diterima', value: diterima }]}
            />
            <ProgressPanel
              steps={progresCuti(c.status, true).map((s, i) =>
                i === 4 ? { ...s, label: 'Catat keputusan & arsipkan' } : s
              )}
            />
          </>
        }
      />
      <ConfirmDialog
        open={konfirmasi}
        onOpenChange={setKonfirmasi}
        title={
          keputusan === 'disetujui'
            ? 'Simpan keputusan: cuti disetujui?'
            : 'Simpan keputusan: cuti ditolak?'
        }
        items={[
          {
            label: 'Guru',
            value: `${c.pendidik?.nama ?? ''} · ${jenisLabel(c.jenis)}`
          },
          { label: 'Nomor surat izin', value: nomor },
          { label: 'Tanggal surat', value: tglPanjang(tanggal) }
        ]}
        consequence='Keputusan tersimpan final, surat izin diarsipkan, dan sekolah mendapat notifikasi. Keputusan tidak dapat diubah.'
        confirmLabel={keputusan === 'disetujui' ? 'Ya, setujui cuti' : 'Ya, tolak cuti'}
        danger={keputusan === 'ditolak'}
        loading={mut.isPending}
        loadingText='Menyimpan…'
        onConfirm={() => mut.mutate()}
      />
    </>
  );
}
