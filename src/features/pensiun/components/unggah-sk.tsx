'use client';

// P5 Unggah SK Pensiun (staf Sudin, status diusulkan_ke_bkd) + konfirmasi "Selesaikan pengajuan pensiun?".

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  DetailLayout,
  Field,
  FilePicker,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  TrButton,
  TrInput,
  formatSize
} from '@/components/teralur/ui';
import { tgl, tglPanjang } from '@/lib/format';
import { pensiunKeys } from '../api/queries';
import { simpanSk } from '../api/service';
import type { Pensiun } from '../api/types';
import { LinkButton, hariIni, nipLabel, pesanGalat, progresStaf } from './shared';

const lamaHari = (d?: string | null) => {
  if (!d) return 0;
  const a = new Date(`${d}T00:00:00`);
  return Math.max(
    0,
    Math.round((new Date(`${hariIni()}T00:00:00`).getTime() - a.getTime()) / 86_400_000)
  );
};

export function UnggahSk({ p }: { p: Pensiun }) {
  const qc = useQueryClient();
  const [nomor, setNomor] = React.useState('');
  const [tanggal, setTanggal] = React.useState(hariIni());
  const [tmt, setTmt] = React.useState(p.tmt_pensiun);
  const [file, setFile] = React.useState<File | null>(null);
  const [coba, setCoba] = React.useState(false);
  const [konfirmasi, setKonfirmasi] = React.useState(false);

  const errors = {
    nomor: !nomor.trim() ? 'Nomor SK wajib diisi.' : undefined,
    tanggal: !tanggal
      ? 'Tanggal SK wajib diisi.'
      : tanggal > hariIni()
        ? 'Tanggal SK tidak boleh di masa depan.'
        : undefined,
    tmt: !tmt ? 'TMT pensiun wajib diisi.' : undefined,
    file: !file ? 'Unggah SK pensiun hasil pindai.' : undefined
  };
  const valid = !errors.nomor && !errors.tanggal && !errors.tmt && !errors.file;
  const sekolah = p.sekolah?.nama ?? 'sekolah';

  const simpan = useMutation({
    mutationFn: () =>
      simpanSk(p.id, {
        nomor_sk: nomor.trim(),
        tanggal_sk: tanggal,
        tmt_pensiun: tmt !== p.tmt_pensiun ? tmt : '',
        sk: file!
      }),
    onSuccess: (hasil) => {
      qc.setQueryData(pensiunKeys.detail(p.id), hasil);
      qc.invalidateQueries({ queryKey: pensiunKeys.all });
      setKonfirmasi(false);
      toast.success('Pengajuan pensiun selesai', {
        description: `${p.nomor} · ${p.pendidik?.nama ?? ''}`
      });
    },
    onError: (e) => toast.error('SK gagal disimpan', { description: pesanGalat(e) })
  });

  const hari = lamaHari(p.tanggal_kirim);

  return (
    <>
      <PageTitle
        back={{
          href: '/dashboard/pensiun',
          label: 'Kembali ke antrean pensiun'
        }}
        title='Unggah SK pensiun'
        description='Catat SK dari BKD untuk menyelesaikan pengajuan.'
      />
      <DetailLayout
        main={
          <>
            <Panel className='flex flex-col gap-4 p-5'>
              <div className='flex items-start gap-3'>
                <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
                  <p className='text-ink text-[15px] font-medium'>{p.pendidik?.nama}</p>
                  <p className='text-ink-2 text-xs'>
                    {[p.nomor, p.sekolah?.nama, nipLabel(p.pendidik?.nip)]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <StatusBadge modul='pensiun' status={p.status} />
              </div>
              <div className='bg-sunken grid grid-cols-1 gap-4 rounded-[12px] px-4 py-3.5 sm:grid-cols-[auto_1fr] sm:gap-20'>
                <div className='flex flex-col gap-0.5 leading-[1.4]'>
                  <span className='text-ink-2 text-xs'>Diusulkan ke BKD sejak</span>
                  <span className='text-ink text-[15px] font-medium'>
                    {tgl(p.tanggal_kirim)} · {hari} hari
                  </span>
                </div>
                <div className='flex flex-col gap-0.5 leading-[1.4]'>
                  <span className='text-ink-2 text-xs'>Surat pengantar</span>
                  <span className='text-ink text-[15px] font-medium break-all'>
                    {p.nomor_surat_pengantar}
                  </span>
                </div>
              </div>
            </Panel>
            <Panel className='flex flex-col gap-5'>
              <PanelTitle>Data SK dari BKD</PanelTitle>
              <Field label='Nomor SK' required error={coba ? errors.nomor : undefined}>
                <TrInput
                  value={nomor}
                  maxLength={100}
                  invalid={coba && !!errors.nomor}
                  placeholder='Contoh: 882/3215/BKD/2026'
                  onChange={(e) => setNomor(e.target.value)}
                />
              </Field>
              <div className='grid grid-cols-1 gap-5 sm:grid-cols-2'>
                <Field label='Tanggal SK' required error={coba ? errors.tanggal : undefined}>
                  <TrInput
                    type='date'
                    value={tanggal}
                    max={hariIni()}
                    invalid={coba && !!errors.tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                  />
                </Field>
                <Field
                  label='TMT pensiun'
                  required
                  error={coba ? errors.tmt : undefined}
                  hint={
                    tmt !== p.tmt_pensiun
                      ? `Mengganti TMT pengajuan ${tglPanjang(p.tmt_pensiun)}.`
                      : undefined
                  }
                >
                  <TrInput
                    type='date'
                    value={tmt}
                    invalid={coba && !!errors.tmt}
                    onChange={(e) => setTmt(e.target.value)}
                  />
                </Field>
              </div>
              <Field
                label='SK pensiun (hasil pindai)'
                required
                error={coba ? errors.file : undefined}
              >
                <FilePicker
                  file={file}
                  onChange={setFile}
                  invalid={coba && !!errors.file}
                  label='Pilih SK pensiun'
                />
              </Field>
              <Callout tone='success' title='Setelah disimpan'>
                Status menjadi Selesai, SK diarsipkan, dan operator {sekolah} dapat mengunduhnya.
              </Callout>
              <div className='flex items-center justify-end gap-3'>
                <LinkButton href='/dashboard/pensiun' variant='secondary'>
                  Batal
                </LinkButton>
                <TrButton
                  icon={<Lu.Check className='size-4' />}
                  onClick={() => {
                    setCoba(true);
                    if (valid) setKonfirmasi(true);
                  }}
                >
                  Simpan SK & selesaikan
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={<ProgressPanel steps={progresStaf(p, true)} />}
      />
      <ConfirmDialog
        open={konfirmasi}
        onOpenChange={setKonfirmasi}
        title='Selesaikan pengajuan pensiun?'
        items={[
          { label: 'Pegawai', value: `${p.pendidik?.nama ?? ''} · ${p.nomor}` },
          { label: 'Nomor SK', value: nomor.trim() },
          { label: 'TMT pensiun', value: tglPanjang(tmt) },
          {
            label: 'Dokumen SK',
            value: file ? `${file.name} · ${formatSize(file.size)}` : ''
          }
        ]}
        consequence={`Status menjadi Selesai, SK diarsipkan, dan operator ${sekolah} dapat mengunduhnya. Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel='Ya, selesaikan'
        loading={simpan.isPending}
        onConfirm={() => simpan.mutate()}
      />
    </>
  );
}
