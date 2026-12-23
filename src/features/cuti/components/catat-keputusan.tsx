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
import { DateInput } from '@/components/teralur/tanggal';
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
import { LihatButton, PillRadio, cekBerkas, pesanGalat } from './shared';

type Err = Partial<Record<'nomor' | 'tanggal' | 'berkas' | 'catatan', string>>;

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

  const ditolak = keputusan === 'ditolak';
  const namaBerkas = ditolak ? 'Surat penolakan hasil pindai' : 'Surat izin cuti hasil pindai';

  const gantiKeputusan = (v: 'disetujui' | 'ditolak') => {
    if (v === keputusan) return;
    setKeputusan(v);
    // Surat penolakan opsional, jadi tanggalnya tidak diisi otomatis.
    setTanggal(v === 'ditolak' ? '' : hariIniISO());
    setErr({});
  };

  const mut = useMutation({
    mutationFn: () =>
      catatKeputusan(c.id, {
        keputusan,
        nomor_surat_izin: nomor.trim() || undefined,
        tanggal_surat_izin: tanggal || undefined,
        surat_izin: berkas ?? undefined,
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
    if (!ditolak && !nomor.trim()) e.nomor = 'Nomor surat izin wajib diisi.';
    else if (nomor.length > 100) e.nomor = 'Nomor surat maksimal 100 karakter.';
    if (!ditolak && !tanggal) e.tanggal = 'Tanggal surat wajib diisi.';
    if (!ditolak || berkas) {
      const eb = cekBerkas(berkas, 'Unggah hasil pindai surat bertanda tangan basah.');
      if (eb) e.berkas = eb;
    }
    if (ditolak && !catatan.trim()) e.catatan = 'Alasan penolakan wajib diisi.';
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
                onChange={gantiKeputusan}
                options={[
                  { value: 'disetujui', label: 'Disetujui' },
                  { value: 'ditolak', label: 'Ditolak' }
                ]}
              />
            </Field>
            <div className='flex flex-col gap-4 sm:flex-row'>
              <Field
                label={ditolak ? 'Nomor surat penolakan (opsional)' : 'Nomor surat izin'}
                required={!ditolak}
                error={err.nomor}
                className='sm:flex-1'
              >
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
              <Field
                label={ditolak ? 'Tanggal surat (opsional)' : 'Tanggal surat'}
                required={!ditolak}
                error={err.tanggal}
                className='sm:w-[240px]'
              >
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
                  name={namaBerkas}
                  meta={`${berkas.name} · ${formatSize(berkas.size)}`}
                  action={
                    <div className='flex items-center gap-1'>
                      <LihatButton file={berkas} nama={namaBerkas} />
                      <button
                        type='button'
                        aria-label={`Hapus berkas ${namaBerkas}`}
                        onClick={() => {
                          setBerkas(null);
                          setErr((x) => ({ ...x, berkas: undefined }));
                        }}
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
                  label={ditolak ? `${namaBerkas} (opsional)` : namaBerkas}
                  onChange={(f) => {
                    setBerkas(f);
                    setErr((x) => ({ ...x, berkas: f ? cekBerkas(f) : undefined }));
                  }}
                />
              )}
            </Field>
            <Field
              label={ditolak ? 'Alasan penolakan' : 'Catatan untuk sekolah (opsional)'}
              required={ditolak}
              error={err.catatan}
            >
              <TrTextarea
                rows={2}
                maxLength={1000}
                value={catatan}
                invalid={!!err.catatan}
                placeholder={
                  ditolak
                    ? 'Tulis alasan pejabat menolak cuti ini'
                    : 'Mis. surat asli dapat diambil di loket mulai 3 Nov'
                }
                onChange={(e) => {
                  setCatatan(e.target.value);
                  setErr((x) => ({ ...x, catatan: undefined }));
                }}
              />
            </Field>
            <Callout tone='warning' title='Keputusan tidak bisa diubah setelah disimpan'>
              {ditolak
                ? 'Periksa alasan penolakan sebelum menyimpan.'
                : 'Periksa nomor dan tanggal surat sebelum menyimpan.'}
            </Callout>
            <div className='flex flex-wrap items-center justify-end gap-3'>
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
        title={ditolak ? 'Simpan keputusan: cuti ditolak?' : 'Simpan keputusan: cuti disetujui?'}
        items={[
          {
            label: 'Guru',
            value: `${c.pendidik?.nama ?? ''} · ${jenisLabel(c.jenis)}`
          },
          ...(c.tanpa_surat_dokter ? [{ label: 'Surat dokter', value: 'Tidak dilampirkan' }] : []),
          ...(ditolak ? [{ label: 'Alasan penolakan', value: catatan }] : []),
          ...(nomor.trim()
            ? [{ label: ditolak ? 'Nomor surat penolakan' : 'Nomor surat izin', value: nomor }]
            : []),
          ...(tanggal ? [{ label: 'Tanggal surat', value: tglPanjang(tanggal) }] : [])
        ]}
        consequence={
          ditolak
            ? 'Keputusan tersimpan final dan sekolah mendapat notifikasi beserta alasannya. Keputusan tidak dapat diubah.'
            : 'Keputusan tersimpan final, surat izin diarsipkan, dan sekolah mendapat notifikasi. Keputusan tidak dapat diubah.'
        }
        confirmLabel={ditolak ? 'Ya, tolak cuti' : 'Ya, setujui cuti'}
        danger={ditolak}
        loading={mut.isPending}
        loadingText='Menyimpan…'
        onConfirm={() => mut.mutate()}
      />
    </>
  );
}
