'use client';

// /dashboard/cuti/[id]: tampilan sesuai peran & status.
//   staf_sudin: diajukan → C3, menunggu_surat_fisik → C4 (terpilih), diproses_sudin → C5.
//   operator_sekolah: perlu_perbaikan → detail + form perbaikan. Lainnya: detail baca saja.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { Crumb } from '@/components/teralur/app-shell';
import { StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  DetailLayout,
  ErrorState,
  Field,
  FilePicker,
  FileRow,
  InfoGrid,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  SkeletonRows,
  SummaryPanel,
  TrButton,
  TrTextarea,
  formatSize
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { nip, tgl, tglJam } from '@/lib/format';
import { statusDef } from '@/lib/status';
import { cutiDetailQuery, cutiKeys } from '../api/queries';
import { perbaikiCuti } from '../api/service';
import type { Cuti } from '../api/types';
import { progresCuti, tanggalCuti } from '../utils';
import { CatatKeputusan } from './catat-keputusan';
import { PeriksaBerkas, ringkasanItems } from './periksa-berkas';
import { LihatButton, cekBerkas, pesanGalat } from './shared';
import { TerimaSuratFisik } from './terima-surat-fisik';

export function CutiDetail({ id }: { id: string }) {
  const { data: me } = useMe();
  const q = useQuery(cutiDetailQuery(id));

  if (q.isError)
    return (
      <Panel>
        {q.error instanceof ApiError && q.error.status === 404 ? (
          <ErrorState
            title='Pengajuan tidak ditemukan'
            message='Pengajuan cuti ini tidak ada atau di luar wilayah Anda.'
          />
        ) : (
          <ErrorState onRetry={() => q.refetch()} />
        )}
      </Panel>
    );
  if (!q.data || !me)
    return (
      <Panel>
        <SkeletonRows rows={5} />
      </Panel>
    );

  const c = q.data;
  const staf = me.role === 'staf_sudin';
  if (staf && c.status === 'diajukan') return <PeriksaBerkas key={c.status} cuti={c} />;
  if (staf && c.status === 'menunggu_surat_fisik') return <TerimaSuratFisik preselect={c.id} />;
  if (staf && c.status === 'diproses_sudin') return <CatatKeputusan key={c.status} cuti={c} />;
  return <DetailBaca cuti={c} bisaPerbaiki={me.role === 'operator_sekolah'} staf={staf} />;
}

function DetailBaca({
  cuti: c,
  bisaPerbaiki,
  staf
}: {
  cuti: Cuti;
  bisaPerbaiki: boolean;
  staf: boolean;
}) {
  const perbaikan = c.status === 'perlu_perbaikan';
  const selesai = c.status === 'disetujui' || c.status === 'ditolak';
  return (
    <>
      <Crumb trail={`Cuti / ${c.nomor}`} />
      <PageTitle
        back={{
          href: '/dashboard/cuti',
          label: staf ? 'Kembali ke antrean cuti' : 'Kembali ke daftar cuti'
        }}
        title='Pengajuan cuti'
        badge={<StatusBadge modul='cuti' status={c.status} />}
        description={`${c.nomor} · ${c.pendidik?.nama ?? ''}`}
      />
      <DetailLayout
        main={
          <>
            {perbaikan && (
              <Callout tone='warning' title='Catatan Sudin'>
                {c.catatan_perbaikan || 'Berkas perlu diperbaiki.'}
              </Callout>
            )}
            {perbaikan && bisaPerbaiki && <FormPerbaikan cuti={c} />}

            {selesai && (
              <Panel className='flex flex-col gap-4'>
                <PanelTitle>Keputusan pejabat</PanelTitle>
                <InfoGrid
                  items={[
                    {
                      label: 'Keputusan',
                      value: statusDef('cuti', c.status).label
                    },
                    { label: 'Nomor surat izin', value: c.nomor_surat_izin },
                    {
                      label: 'Tanggal surat',
                      value: tgl(c.tanggal_surat_izin)
                    },
                    { label: 'Dicatat', value: tglJam(c.diputuskan_at) },
                    ...(c.catatan_keputusan
                      ? [
                          {
                            label: 'Catatan untuk sekolah',
                            value: c.catatan_keputusan
                          }
                        ]
                      : [])
                  ]}
                />
                {c.surat_izin && (
                  <FileRow
                    name='Surat izin cuti hasil pindai'
                    meta={`${c.surat_izin.nama_asli} · ${formatSize(c.surat_izin.ukuran)}`}
                    action={<LihatButton url={c.surat_izin.url} />}
                  />
                )}
              </Panel>
            )}

            <Panel className='flex flex-col gap-4'>
              <PanelTitle>Rincian pengajuan</PanelTitle>
              <InfoGrid
                items={[
                  { label: 'Guru', value: c.pendidik?.nama },
                  { label: 'NIP', value: nip(c.pendidik?.nip) },
                  { label: 'Sekolah', value: c.sekolah?.nama },
                  {
                    label: 'Pangkat/gol.',
                    value: [c.pendidik?.pangkat, c.pendidik?.golongan].filter(Boolean).join(', ')
                  },
                  { label: 'Tanggal cuti', value: tanggalCuti(c) },
                  { label: 'Diajukan', value: tglJam(c.created_at) },
                  { label: 'Alasan', value: c.alasan }
                ]}
              />
              {c.berkas_permohonan && (
                <FileRow
                  name='Surat permohonan bertanda tangan Kepala Sekolah'
                  meta={`${c.berkas_permohonan.nama_asli} · ${formatSize(c.berkas_permohonan.ukuran)}`}
                  action={<LihatButton url={c.berkas_permohonan.url} />}
                />
              )}
              {c.surat_fisik_diterima_tanggal && (
                <InfoGrid
                  items={[
                    {
                      label: 'Surat fisik diterima',
                      value: [tgl(c.surat_fisik_diterima_tanggal), c.surat_fisik_penerima_nama]
                        .filter(Boolean)
                        .join(' · ')
                    },
                    {
                      label: 'Catatan penerimaan',
                      value: c.catatan_penerimaan
                    }
                  ]}
                />
              )}
            </Panel>

            {c.riwayat && c.riwayat.length > 0 && (
              <Panel className='flex flex-col gap-4'>
                <PanelTitle>Riwayat</PanelTitle>
                <ol className='flex flex-col'>
                  {[...c.riwayat].reverse().map((h, i) => (
                    <li
                      key={i}
                      className='border-line flex items-start gap-3 border-t py-3 first:border-t-0 first:pt-0'
                    >
                      <StatusBadge modul='cuti' status={h.ke_status} />
                      <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
                        <p className='text-ink-2 text-xs'>
                          {tglJam(h.created_at)}
                          {h.oleh_nama ? ` · ${h.oleh_nama}` : ''}
                        </p>
                        {h.catatan && <p className='text-ink text-[13px]'>{h.catatan}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </Panel>
            )}
          </>
        }
        aside={
          <>
            <SummaryPanel items={[...ringkasanItems(c), { label: 'Alasan', value: c.alasan }]} />
            <ProgressPanel steps={progresCuti(c.status, staf)} />
          </>
        }
      />
    </>
  );
}

function FormPerbaikan({ cuti: c }: { cuti: Cuti }) {
  const qc = useQueryClient();
  const [berkas, setBerkas] = React.useState<File | null>(null);
  const [alasan, setAlasan] = React.useState(c.alasan);
  const [err, setErr] = React.useState<string>();

  const mut = useMutation({
    mutationFn: () =>
      perbaikiCuti(c.id, {
        berkas: berkas as File,
        alasan: alasan.trim() && alasan.trim() !== c.alasan ? alasan.trim() : undefined
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: cutiKeys.all });
      toast.success('Perbaikan terkirim', {
        description: `${r.nomor} · ${c.pendidik?.nama ?? ''} kembali diperiksa Sudin.`
      });
    },
    onError: (e) => toast.error('Gagal mengirim perbaikan', { description: pesanGalat(e) })
  });

  const submit = () => {
    const e = cekBerkas(berkas, 'Unggah ulang surat permohonan yang sudah diperbaiki.');
    setErr(e);
    if (!e) mut.mutate();
  };

  return (
    <Panel className='flex flex-col gap-4'>
      <PanelTitle sub='Unggah ulang berkas sesuai catatan Sudin. Status kembali menjadi Diajukan.'>
        Perbaiki berkas
      </PanelTitle>
      <Field label='Surat permohonan bertanda tangan Kepala Sekolah' required error={err}>
        {berkas ? (
          <FileRow
            tone={err ? 'error' : 'default'}
            name={berkas.name}
            meta={formatSize(berkas.size)}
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
            invalid={!!err}
            onChange={(f) => {
              setBerkas(f);
              setErr(cekBerkas(f));
            }}
          />
        )}
      </Field>
      <Field label='Alasan cuti' hint='Ubah hanya bila perlu.'>
        <TrTextarea
          rows={2}
          maxLength={1000}
          value={alasan}
          onChange={(e) => setAlasan(e.target.value)}
        />
      </Field>
      <div className='flex items-center justify-end'>
        <TrButton
          loading={mut.isPending}
          loadingText='Mengirim…'
          onClick={submit}
          icon={<Lu.Send className='size-4' />}
        >
          Kirim perbaikan
        </TrButton>
      </div>
    </Panel>
  );
}
