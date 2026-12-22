'use client';

// K5 Unggah SK & Perbarui Pangkat (staf Sudin) + konfirmasi.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import {
  Callout,
  DetailLayout,
  Field,
  PageTitle,
  Panel,
  ProgressPanel,
  SummaryPanel,
  TrButton,
  TrInput
} from '@/components/teralur/ui';
import { nip, tgl } from '@/lib/format';
import { kpKeys, pendidikQuery } from '../api/queries';
import { tolakBkdKP, unggahSKKP } from '../api/service';
import type { KenaikanPangkat } from '../api/types';
import { AlasanDialog } from './alasan-dialog';
import {
  cekPdf,
  gabung,
  KP_BASE,
  KPBadge,
  langkahKP,
  pangkatGol,
  PdfPicker,
  tglIso,
  tglP
} from './shared';

interface Errors {
  nomor_sk?: string;
  tanggal_sk?: string;
  tmt_pangkat?: string;
  sk?: string;
}

export function SkKP({ data, staf }: { data: KenaikanPangkat; staf: boolean }) {
  const qc = useQueryClient();
  const pendidik = useQuery(pendidikQuery(data.pendidik?.id ?? ''));
  const [nomor, setNomor] = React.useState('');
  const [tanggal, setTanggal] = React.useState('');
  const [tmt, setTmt] = React.useState('');
  const [file, setFile] = React.useState<File | null>(null);
  const [errors, setErrors] = React.useState<Errors>({});
  const [confirm, setConfirm] = React.useState(false);

  const simpan = useMutation({
    mutationFn: () =>
      unggahSKKP(data.id, {
        nomor_sk: nomor.trim(),
        tanggal_sk: tanggal,
        tmt_pangkat: tmt,
        sk: file as File
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: kpKeys.all });
      qc.invalidateQueries({ queryKey: ['pendidik'] });
      setConfirm(false);
      toast.success('SK tersimpan, pangkat diperbarui', {
        description: `${res.nomor} · ${res.pendidik?.nama ?? ''}`
      });
    },
    onError: (e) => toast.error('Gagal menyimpan SK', { description: e.message })
  });

  const [tolak, setTolak] = React.useState(false);
  const catatTolak = useMutation({
    mutationFn: (alasan: string) => tolakBkdKP(data.id, alasan),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: kpKeys.all });
      setTolak(false);
      toast.success('Penolakan BKD tercatat', {
        description: `${res.nomor} · ${res.pendidik?.nama ?? ''}`
      });
    },
    onError: (e) => toast.error('Gagal mencatat penolakan', { description: e.message })
  });
  // Guru sudah pindah ke Sudin lain: hanya admin yang boleh mencatat SK.
  const lewatAdmin = staf && data.pindah_sudin;

  function lanjut() {
    const e: Errors = {};
    if (!nomor.trim()) e.nomor_sk = 'Nomor SK wajib diisi.';
    if (!tanggal) e.tanggal_sk = 'Tanggal SK wajib diisi.';
    else if (tanggal > tglIso()) e.tanggal_sk = 'Tanggal SK tidak boleh di masa depan.';
    if (!tmt) e.tmt_pangkat = 'TMT pangkat baru wajib diisi.';
    if (!file) e.sk = 'Unggah dokumen SK (PDF).';
    else {
      const err = cekPdf(file);
      if (err) e.sk = err;
    }
    setErrors(e);
    if (Object.keys(e).length === 0) setConfirm(true);
  }

  const sebelum = pangkatGol(data.pangkat_lama, data.golongan_lama);
  const sesudah = pangkatGol(data.pangkat_baru, data.golongan_baru);

  return (
    <>
      <PageTitle
        back={{ href: KP_BASE, label: 'Kembali ke kenaikan pangkat' }}
        title='Unggah SK kenaikan pangkat'
        badge={<KPBadge status={data.status} />}
        description={gabung(data.nomor, data.pendidik?.nama)}
      />
      <DetailLayout
        main={
          <>
            {data.pindah_sudin && (
              <Callout tone='warning' title='Guru sudah pindah ke Sudin lain'>
                {staf
                  ? 'Hubungi admin untuk mencatat SK ini.'
                  : 'SK dicatat oleh admin karena Sudin asal tidak lagi berwenang atas data guru ini.'}
              </Callout>
            )}
            <Panel className='flex flex-col gap-4'>
              <h2 className='text-ink text-base leading-[1.4] font-semibold'>Data SK dari BKD</h2>
              <Field label='Nomor SK' required error={errors.nomor_sk}>
                <TrInput
                  value={nomor}
                  invalid={!!errors.nomor_sk}
                  maxLength={100}
                  onChange={(e) => setNomor(e.target.value)}
                  placeholder='mis. KP.1342/BKD/III/2027'
                />
              </Field>
              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <Field label='Tanggal SK' required error={errors.tanggal_sk}>
                  <TrInput
                    type='date'
                    value={tanggal}
                    max={tglIso()}
                    invalid={!!errors.tanggal_sk}
                    onChange={(e) => setTanggal(e.target.value)}
                  />
                </Field>
                <Field
                  label='TMT pangkat baru'
                  required
                  error={errors.tmt_pangkat}
                  hint='Mengikuti TMT yang tertulis di SK.'
                >
                  <TrInput
                    type='date'
                    value={tmt}
                    invalid={!!errors.tmt_pangkat}
                    onChange={(e) => setTmt(e.target.value)}
                  />
                </Field>
              </div>
              <PdfPicker
                label='Dokumen SK kenaikan pangkat'
                file={file}
                onChange={(f) => {
                  setFile(f);
                  setErrors((p) => ({ ...p, sk: f ? (cekPdf(f) ?? undefined) : p.sk }));
                }}
                error={errors.sk}
              />
            </Panel>

            <Panel className='flex flex-col gap-4'>
              <h2 className='text-ink text-base leading-[1.4] font-semibold'>
                Perubahan data induk
              </h2>
              <div className='w-full overflow-x-auto'>
                <div className='flex min-w-[560px] flex-col'>
                  <div className='bg-sunken text-ink-2 flex rounded-[10px] px-3.5 py-2.5 text-xs font-medium'>
                    <span className='w-[200px]'>Data</span>
                    <span className='w-[247px]'>Sebelum</span>
                    <span className='flex-1'>Sesudah</span>
                  </div>
                  <DiffRow label='Pangkat/golongan' before={sebelum} after={sesudah} />
                  <DiffRow
                    label='TMT golongan'
                    before={pendidik.isLoading ? '…' : tglP(pendidik.data?.tmt_golongan)}
                    after={tmt ? tglP(tmt) : '—'}
                  />
                </div>
              </div>
              <Callout tone='info' title='Saat disimpan'>
                Pangkat di data induk diperbarui, status menjadi Selesai, dan sekolah diberi tahu.
              </Callout>
              <div className='flex flex-wrap items-center justify-end gap-3'>
                {staf && (
                  <TrButton
                    variant='secondary'
                    className='mr-auto text-[15px]'
                    icon={<Lu.X className='size-4' />}
                    onClick={() => setTolak(true)}
                  >
                    Catat penolakan BKD
                  </TrButton>
                )}
                <Link
                  href={KP_BASE}
                  className='text-action px-4 py-2.5 text-[15px] font-medium hover:underline'
                >
                  Batal
                </Link>
                <TrButton
                  className='text-[15px]'
                  icon={<Lu.Save className='size-4' />}
                  disabled={lewatAdmin}
                  onClick={lanjut}
                >
                  Simpan SK &amp; perbarui pangkat
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'NIP', value: nip(data.pendidik?.nip) },
                { label: 'Jabatan', value: data.pendidik?.jabatan },
                { label: 'Unit kerja', value: data.sekolah?.nama },
                {
                  label: 'Diusulkan ke BKD',
                  value: gabung(tgl(data.tanggal_kirim), data.nomor_surat_pengantar)
                }
              ]}
            />
            <ProgressPanel steps={langkahKP(data.status, 'staf', { skMode: true })} />
          </>
        }
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Simpan SK dan perbarui pangkat?'
        items={[
          { label: 'Pegawai', value: gabung(data.pendidik?.nama, nip(data.pendidik?.nip)) },
          { label: 'Nomor SK', value: nomor.trim() },
          { label: 'Pangkat', value: `${sebelum} → ${sesudah}` },
          { label: 'TMT pangkat baru', value: tglP(tmt) }
        ]}
        consequence='Pangkat di data induk diperbarui, status menjadi Selesai, dan sekolah diberi tahu. Tindakan ini tidak dapat dibatalkan.'
        confirmLabel='Ya, simpan dan perbarui'
        loadingText='Menyimpan…'
        loading={simpan.isPending}
        onConfirm={() => simpan.mutate()}
      />
      <AlasanDialog
        open={tolak}
        onOpenChange={setTolak}
        title='Catat penolakan BKD?'
        items={[
          { label: 'Pegawai', value: gabung(data.pendidik?.nama, nip(data.pendidik?.nip)) },
          { label: 'Pangkat', value: `${sebelum} → ${sesudah}` }
        ]}
        label='Alasan penolakan BKD'
        placeholder='mis. Angka kredit belum memenuhi syarat.'
        consequence='Status menjadi Ditolak BKD, sekolah diberi tahu, dan guru bisa diusulkan lagi. Tindakan ini tidak dapat dibatalkan.'
        confirmLabel='Ya, catat penolakan'
        loadingText='Menyimpan…'
        loading={catatTolak.isPending}
        onConfirm={(alasan) => catatTolak.mutate(alasan)}
      />
    </>
  );
}

function DiffRow({ label, before, after }: { label: string; before: string; after: string }) {
  return (
    <div className='border-line flex items-center border-b px-3.5 py-5 text-sm leading-[1.4]'>
      <span className='text-ink w-[200px] font-medium'>{label}</span>
      <span className='text-ink-2 w-[247px]'>{before}</span>
      <span className='text-action flex flex-1 items-center gap-2 font-semibold'>
        <Lu.ChevronRight className='text-ink-2 size-4' />
        {after}
      </span>
    </div>
  );
}
