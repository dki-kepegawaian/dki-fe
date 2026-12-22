'use client';

// /dashboard/pensiun/[id]: tampilan sesuai peran & status.
//   staf_sudin: diajukan → P3 verifikasi, terverifikasi → P4 kirim BKD, diusulkan_ke_bkd → P5 SK.
//   Selain itu (operator, pimpinan, admin, perlu_perbaikan, selesai) → detail hanya-baca.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { TrPage } from '@/components/teralur/page';
import { Badge, StatusBadge } from '@/components/teralur/status-badge';
import {
  Callout,
  DetailLayout,
  ErrorState,
  InfoGrid,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  Skeleton,
  SummaryPanel,
  TrButton
} from '@/components/teralur/ui';
import { useMe } from '@/features/auth/api/queries';
import { AlasanDialog } from '@/features/kenaikan-pangkat/components/alasan-dialog';
import { tgl, tglJam, tglPanjang } from '@/lib/format';
import { statusDef } from '@/lib/status';
import { pensiunDetailQuery, pensiunKeys } from '../api/queries';
import { batalkanPensiun } from '../api/service';
import type { Berkas, Pensiun } from '../api/types';
import { KirimBkd } from './kirim-bkd';
import {
  KelompokTitle,
  kelompokkan,
  LihatButton,
  LinkButton,
  lihatDokumen,
  masaKerjaLabel,
  nipLabel,
  pangkatGol,
  pesanGalat,
  progresOperator,
  progresStaf,
  STATUS_NIKAH,
  tmtLabel
} from './shared';
import { unduhSk } from './status-sekolah';
import { UnggahSk } from './unggah-sk';
import { VerifikasiBerkas } from './verifikasi-berkas';

function NilaiBadge({ b }: { b: Berkas }) {
  if (b.valid === true) return <Badge tone='selesai'>Valid</Badge>;
  if (b.valid === false) return <Badge tone='ditolak'>Tidak valid</Badge>;
  return <Badge tone='draf'>Belum dinilai</Badge>;
}

function BatalkanPengajuan({ p }: { p: Pensiun }) {
  const qc = useQueryClient();
  const [buka, setBuka] = React.useState(false);
  const batal = useMutation({
    mutationFn: (alasan: string) => batalkanPensiun(p.id, alasan),
    onSuccess: () => {
      setBuka(false);
      qc.invalidateQueries({ queryKey: pensiunKeys.all });
      toast.success('Pengajuan pensiun dibatalkan', {
        description: `${p.nomor} · ${p.pendidik?.nama ?? ''}`
      });
    },
    onError: (e) => toast.error('Pengajuan gagal dibatalkan', { description: pesanGalat(e) })
  });
  return (
    <>
      <TrButton variant='secondary' onClick={() => setBuka(true)}>
        Batalkan pengajuan
      </TrButton>
      <AlasanDialog
        open={buka}
        onOpenChange={setBuka}
        title='Batalkan pengajuan pensiun?'
        items={[
          { label: 'Pegawai', value: `${p.pendidik?.nama ?? ''} · ${p.nomor}` },
          { label: 'TMT pensiun', value: tmtLabel(p, true) }
        ]}
        placeholder='Contoh: salah pilih guru atau status pernikahan'
        consequence='Sudin diberi tahu dan guru ini bisa diajukan lagi dengan berkas baru. Pengajuan yang dibatalkan tidak dapat dipulihkan.'
        confirmLabel='Ya, batalkan pengajuan'
        loadingText='Membatalkan…'
        loading={batal.isPending}
        onConfirm={(alasan) => batal.mutate(alasan)}
      />
    </>
  );
}

function DetailBaca({ p, operator }: { p: Pensiun; operator: boolean }) {
  const berkas = p.berkas ?? [];
  const salah = berkas.filter((b) => b.valid === false);
  return (
    <>
      <PageTitle
        back={
          operator
            ? { href: '/dashboard/pensiun', label: 'Kembali ke status pensiun' }
            : {
                href: '/dashboard/pensiun',
                label: 'Kembali ke antrean pensiun'
              }
        }
        title={p.pendidik?.nama ?? p.nomor}
        badge={<StatusBadge modul='pensiun' status={p.status} />}
        description={[p.nomor, p.sekolah?.nama, nipLabel(p.pendidik?.nip)]
          .filter(Boolean)
          .join(' · ')}
        action={
          operator && (p.status === 'diajukan' || p.status === 'perlu_perbaikan') ? (
            <div className='flex flex-wrap items-center gap-2'>
              <BatalkanPengajuan p={p} />
              {p.status === 'perlu_perbaikan' && (
                <LinkButton
                  href={`/dashboard/pensiun/${p.id}/berkas`}
                  icon={<Lu.Upload className='size-4' />}
                >
                  Unggah ulang {salah.length} berkas
                </LinkButton>
              )}
            </div>
          ) : p.status === 'selesai' && p.sk ? (
            <TrButton icon={<Lu.Download className='size-4' />} onClick={() => unduhSk(p.sk!)}>
              Unduh SK pensiun
            </TrButton>
          ) : undefined
        }
      />
      <DetailLayout
        main={
          <>
            {p.status === 'dibatalkan' && (
              <Callout tone='neutral' title='Pengajuan dibatalkan sekolah'>
                {p.riwayat?.find((r) => r.ke_status === 'dibatalkan')?.catatan}
              </Callout>
            )}
            {p.status === 'perlu_perbaikan' && salah.length > 0 && (
              <Callout tone='warning' title={`${salah.length} berkas tidak valid menurut Sudin`}>
                <ul className='flex flex-col gap-1'>
                  {salah.map((b) => (
                    <li key={b.jenis}>
                      <span className='font-medium'>{b.label}</span>: {b.catatan}
                    </li>
                  ))}
                </ul>
              </Callout>
            )}
            {p.status === 'selesai' && (
              <Panel className='flex flex-col gap-4 p-5'>
                <PanelTitle>SK pensiun</PanelTitle>
                <InfoGrid
                  columns={3}
                  items={[
                    { label: 'Nomor SK', value: p.nomor_sk },
                    { label: 'Tanggal SK', value: tglPanjang(p.tanggal_sk) },
                    { label: 'TMT pensiun', value: tglPanjang(p.tmt_pensiun) }
                  ]}
                />
                {p.sk && (
                  <div className='bg-sunken flex items-center gap-3 rounded-[12px] px-4 py-3'>
                    <Lu.FileText className='text-action size-5 shrink-0' />
                    <p className='text-ink min-w-0 flex-1 truncate text-sm font-medium'>
                      {p.sk.nama_asli}
                    </p>
                    <LihatButton onClick={() => lihatDokumen(p.sk!)} />
                  </div>
                )}
              </Panel>
            )}
            {p.tanggal_kirim && (
              <Panel className='flex flex-col gap-4 p-5'>
                <PanelTitle>Pengiriman ke BKD</PanelTitle>
                <InfoGrid
                  items={[
                    {
                      label: 'Nomor surat pengantar',
                      value: p.nomor_surat_pengantar
                    },
                    {
                      label: 'Tanggal kirim',
                      value: tglPanjang(p.tanggal_kirim)
                    },
                    { label: 'Cara kirim', value: p.cara_kirim },
                    { label: 'Catatan', value: p.catatan_kirim }
                  ]}
                />
                {p.bukti_kirim && (
                  <div className='bg-sunken flex items-center gap-3 rounded-[12px] px-4 py-3'>
                    <Lu.FileText className='text-action size-5 shrink-0' />
                    <p className='text-ink min-w-0 flex-1 truncate text-sm font-medium'>
                      {p.bukti_kirim.nama_asli}
                    </p>
                    <LihatButton onClick={() => lihatDokumen(p.bukti_kirim!)} />
                  </div>
                )}
              </Panel>
            )}
            <Panel className='flex flex-col gap-3 p-5'>
              <PanelTitle>Berkas pengajuan</PanelTitle>
              {kelompokkan(berkas).map((g) => (
                <div key={g.kelompok} className='flex flex-col gap-1'>
                  <KelompokTitle nama={g.kelompok} jumlah={g.items.length} />
                  {g.items.map(({ item: b, no }) => (
                    <div
                      key={b.jenis}
                      className='border-line flex flex-col gap-1 border-t px-2.5 py-2 first:border-t-0'
                    >
                      <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
                        <span className='text-ink-2 w-5 shrink-0 text-xs'>{no}</span>
                        <div className='flex min-w-0 flex-1 flex-col leading-[1.4]'>
                          <span className='text-ink text-sm font-medium'>{b.label}</span>
                          {b.dokumen && (
                            <span className='text-ink-2 truncate text-xs'>
                              {b.dokumen.nama_asli}
                            </span>
                          )}
                        </div>
                        <NilaiBadge b={b} />
                        {b.dokumen && (
                          <LihatButton label='Buka' onClick={() => lihatDokumen(b.dokumen!)} />
                        )}
                      </div>
                      {b.valid === false && b.catatan && (
                        <p className='text-st-ditolak-fg pl-8 text-xs leading-[1.4]'>{b.catatan}</p>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </Panel>
            {p.riwayat && p.riwayat.length > 0 && (
              <Panel className='flex flex-col gap-3 p-5'>
                <PanelTitle>Riwayat</PanelTitle>
                <ol className='flex flex-col gap-3'>
                  {[...p.riwayat].reverse().map((r, i) => (
                    <li key={i} className='flex flex-col gap-0.5 leading-[1.4]'>
                      <span className='text-ink text-sm font-medium'>
                        {statusDef('pensiun', r.ke_status).label}
                        <span className='text-ink-2 font-normal'>
                          {' '}
                          · {[r.oleh_nama, tglJam(r.created_at)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      {r.catatan && <span className='text-ink-2 text-xs'>{r.catatan}</span>}
                    </li>
                  ))}
                </ol>
              </Panel>
            )}
          </>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'Guru', value: p.pendidik?.nama },
                { label: 'Pangkat/gol.', value: pangkatGol(p.pendidik) },
                { label: 'Status pernikahan', value: STATUS_NIKAH[p.status_nikah] },
                { label: 'TMT pensiun', value: tmtLabel(p, true) },
                { label: 'Masa kerja', value: masaKerjaLabel(p.masa_kerja) },
                { label: 'Diajukan', value: tgl(p.created_at) }
              ]}
            />
            <ProgressPanel
              steps={
                operator ? progresOperator(p.status, p.jumlah_berkas_wajib) : progresStaf(p, false)
              }
            />
          </>
        }
      />
    </>
  );
}

const SUB_CRUMB: Partial<Record<Pensiun['status'], string>> = {
  terverifikasi: ' / Pengiriman BKD',
  diusulkan_ke_bkd: ' / SK pensiun'
};

export function PensiunDetail({ id }: { id: string }) {
  const { data: me } = useMe();
  const q = useQuery(pensiunDetailQuery(id));
  const p = q.data;
  const staf = me?.role === 'staf_sudin';
  const crumb = p ? `Pensiun / ${p.nomor}${staf ? (SUB_CRUMB[p.status] ?? '') : ''}` : 'Pensiun';

  let body: React.ReactNode;
  if (q.isError)
    body = (
      <Panel>
        <ErrorState
          title={
            q.error && 'status' in q.error && q.error.status === 404
              ? 'Pengajuan tidak ditemukan'
              : undefined
          }
          message={pesanGalat(q.error)}
          onRetry={() => q.refetch()}
        />
      </Panel>
    );
  else if (!p || !me)
    body = (
      <div className='flex flex-col gap-5'>
        <Skeleton className='h-8 w-[320px]' />
        <Skeleton className='h-[420px] w-full rounded-[14px]' />
      </div>
    );
  else if (staf && p.status === 'diajukan') body = <VerifikasiBerkas key={p.updated_at} p={p} />;
  else if (staf && p.status === 'terverifikasi') body = <KirimBkd p={p} />;
  else if (staf && p.status === 'diusulkan_ke_bkd') body = <UnggahSk p={p} />;
  else body = <DetailBaca p={p} operator={me.role === 'operator_sekolah'} />;

  return <TrPage crumb={crumb}>{body}</TrPage>;
}
