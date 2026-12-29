'use client';

// DS3 Lengkapi laporan kasus (staf Sudin).

import * as React from 'react';
import { Lu } from '@/components/icons';
import { Callout, DetailLayout, Field, Panel, TrButton, TrTextarea } from '@/components/teralur/ui';
import { tgl } from '@/lib/format';
import { lengkapiDisiplin } from '../api/service';
import type { Disiplin } from '../api/types';
import {
  CardTitle,
  KasusHeader,
  LaporanCard,
  ProgresDisiplin,
  RingkasanPegawai,
  UploadRow,
  useKasusMutation
} from './parts';

export function KelengkapanScreen({ d }: { d: Disiplin }) {
  const v = d.verifikasi;
  const [files, setFiles] = React.useState<File[]>([]);
  const [tanggapan, setTanggapan] = React.useState('');
  const [err, setErr] = React.useState<{ berkas?: string; tanggapan?: string }>({});

  const m = useKasusMutation(
    d,
    () =>
      lengkapiDisiplin(d.id, {
        tanggapan: tanggapan.trim(),
        berkas: files
      }),
    'Kelengkapan tersimpan'
  );

  const submit = () => {
    const e: typeof err = {};
    if (files.length === 0) e.berkas = 'Unggah minimal satu dokumen kelengkapan.';
    if (!tanggapan.trim()) e.tanggapan = 'Tulis catatan kelengkapan.';
    setErr(e);
    if (!Object.keys(e).length) m.mutate(undefined);
  };

  return (
    <div className='flex w-full flex-col gap-5'>
      <KasusHeader
        d={d}
        title='Lengkapi laporan kasus'
        back={{ href: '/dashboard/disiplin', label: 'Kembali ke rekap kasus' }}
      />
      <DetailLayout
        main={
          <>
            <Callout
              tone='warning'
              title={`Lengkapi dokumen paling lambat ${tgl(v?.batas_kelengkapan ?? d.tenggat)}`}
            >
              Dicatat {v?.oleh?.nama ?? 'Sudin'} pada {tgl(v?.at)}.
            </Callout>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Dokumen kelengkapan</CardTitle>
              {v?.catatan && (
                <div className='bg-sunken text-ink rounded-[12px] p-4 text-[13px] leading-[1.6] whitespace-pre-line'>
                  {v.catatan}
                </div>
              )}
              {files.map((f, i) => (
                <UploadRow
                  key={i}
                  title={`Dokumen ${i + 1}`}
                  file={f}
                  onChange={(nf) =>
                    setFiles((x) =>
                      nf ? x.map((y, j) => (j === i ? nf : y)) : x.filter((_, j) => j !== i)
                    )
                  }
                />
              ))}
              {files.length < 5 && (
                <UploadRow
                  title={files.length === 0 ? 'Dokumen kelengkapan' : 'Dokumen tambahan (opsional)'}
                  hint='PDF, JPG, atau PNG · maks. 10 MB · maks. 5 berkas'
                  file={null}
                  invalid={!!err.berkas}
                  onChange={(nf) => nf && setFiles((x) => [...x, nf])}
                />
              )}
              {err.berkas && <p className='text-st-ditolak-fg text-xs'>{err.berkas}</p>}
            </Panel>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Catatan kelengkapan</CardTitle>
              <Field label='Catatan' required error={err.tanggapan}>
                <TrTextarea
                  rows={3}
                  maxLength={2000}
                  value={tanggapan}
                  invalid={!!err.tanggapan}
                  onChange={(e) => setTanggapan(e.target.value)}
                />
              </Field>
              <div className='flex justify-end'>
                <TrButton
                  loading={m.isPending}
                  loadingText='Menyimpan…'
                  icon={<Lu.Save className='size-4' />}
                  onClick={submit}
                >
                  Simpan dan verifikasi ulang
                </TrButton>
              </div>
            </Panel>
            <LaporanCard d={d} />
          </>
        }
        aside={
          <>
            <RingkasanPegawai d={d} title='Ringkasan kasus' />
            <ProgresDisiplin d={d} peran='staf' />
          </>
        }
      />
    </div>
  );
}
