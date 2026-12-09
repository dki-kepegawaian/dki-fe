'use client';

// Layar operator sekolah: DS3 Lengkapi laporan kasus, DS8 Status kasus sekolah.

import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import {
  Callout,
  DetailLayout,
  Field,
  Panel,
  SummaryPanel,
  TrButton,
  TrTextarea
} from '@/components/teralur/ui';
import { ApiError } from '@/lib/api';
import { nip, tgl } from '@/lib/format';
import { kirimLaporanPelaksanaan, lengkapiDisiplin, unduhBerkas } from '../api/service';
import type { Disiplin } from '../api/types';
import { LABEL_BERKAS, tingkatLabel } from '../constants';
import {
  BerkasItem,
  CardTitle,
  KasusHeader,
  LaporanSekolahCard,
  Pill,
  ProgresDisiplin,
  UploadRow,
  berkasJenis,
  useKasusMutation
} from './parts';
import { Info } from './staf-screens';

const BACK_OPERATOR = { href: '/dashboard/disiplin', label: 'Kembali ke Sikap Disiplin' };

/* ================================================================ DS3 */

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
    'Kelengkapan terkirim ke Sudin'
  );

  const submit = () => {
    const e: typeof err = {};
    if (files.length === 0) e.berkas = 'Unggah minimal satu dokumen yang diminta.';
    if (!tanggapan.trim()) e.tanggapan = 'Tulis tanggapan untuk Sudin.';
    setErr(e);
    if (!Object.keys(e).length) m.mutate(undefined);
  };

  const sudah = berkasJenis(d, 'kelengkapan');

  return (
    <div className='flex w-full flex-col gap-5'>
      <KasusHeader
        d={d}
        title='Lengkapi laporan kasus'
        back={{ href: '/dashboard/disiplin', label: 'Kembali ke status kasus' }}
      />
      <DetailLayout
        main={
          <>
            <Callout
              tone='warning'
              title={`Lengkapi dokumen paling lambat ${tgl(v?.batas_kelengkapan ?? d.tenggat)}`}
            >
              Diminta {v?.oleh?.nama ?? 'Sudin'} (Sudin) pada {tgl(v?.at)}.
            </Callout>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Dokumen yang diminta</CardTitle>
              {v?.catatan && (
                <div className='bg-sunken text-ink rounded-[12px] p-4 text-[13px] leading-[1.6] whitespace-pre-line'>
                  {v.catatan}
                </div>
              )}
              {sudah.map((b) => (
                <BerkasItem key={b.id} berkas={b} />
              ))}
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
                  title={
                    files.length === 0 ? 'Dokumen yang diminta' : 'Dokumen tambahan (opsional)'
                  }
                  hint='PDF, JPG, atau PNG · maks. 10 MB · maks. 5 berkas'
                  file={null}
                  invalid={!!err.berkas}
                  onChange={(nf) => nf && setFiles((x) => [...x, nf])}
                />
              )}
              {err.berkas && <p className='text-st-ditolak-fg text-xs'>{err.berkas}</p>}
            </Panel>
            <Panel className='flex flex-col gap-4'>
              <CardTitle>Tanggapan untuk Sudin</CardTitle>
              <Field label='Tanggapan' required error={err.tanggapan}>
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
                  loadingText='Mengirim…'
                  icon={<Lu.Send className='size-4' />}
                  onClick={submit}
                >
                  Kirim ulang
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <>
            <SummaryPanel
              title='Ringkasan kasus'
              items={[
                { label: 'NIP', value: nip(d.pendidik?.nip) },
                { label: 'Jenis dugaan', value: d.jenis_pelanggaran_label },
                {
                  label: 'Dilaporkan',
                  value: `${tgl(d.created_at)}${d.pelapor?.nama ? ` oleh ${d.pelapor.nama}` : ''}`
                }
              ]}
            />
            <ProgresDisiplin d={d} peran='operator' />
          </>
        }
      />
    </div>
  );
}

/* ================================================================ DS8 */

export function StatusSekolahScreen({ d }: { d: Disiplin }) {
  const h = d.hukuman;
  const laporan = berkasJenis(d, 'laporan_pelaksanaan');
  const salinan = berkasJenis(d, 'salinan_keputusan').at(-1);
  const tugas = d.status === 'tindak_lanjut' && laporan.length === 0;
  const [file, setFile] = React.useState<File | null>(null);
  const [catatan, setCatatan] = React.useState('');
  const [err, setErr] = React.useState<{ file?: string; catatan?: string }>({});
  const [confirm, setConfirm] = React.useState(false);
  const [unduh, setUnduh] = React.useState(false);

  const m = useKasusMutation(
    d,
    () => kirimLaporanPelaksanaan(d.id, { catatan: catatan.trim(), berkas: file! }),
    'Laporan pelaksanaan terkirim',
    () => setConfirm(false)
  );

  const submit = () => {
    const e: typeof err = {};
    if (!file) e.file = 'Unggah laporan pelaksanaan.';
    if (!catatan.trim()) e.catatan = 'Tulis catatan untuk Sudin.';
    setErr(e);
    if (!Object.keys(e).length) setConfirm(true);
  };

  const statusInfo: Record<
    string,
    { tone: 'info' | 'warning' | 'neutral' | 'error' | 'success'; title: string; body?: string }
  > = {
    registrasi: {
      tone: 'info',
      title: 'Laporan sedang diverifikasi Sudin',
      body: d.tenggat
        ? `Perkiraan selesai ${tgl(d.tenggat)}. Sudin akan meminta kelengkapan bila perlu.`
        : undefined
    },
    pemeriksaan: {
      tone: 'info',
      title: 'Kasus dalam pemeriksaan Sudin',
      body: 'Pemanggilan dan pemeriksaan pegawai dilakukan oleh Sudin.'
    },
    menunggu_keputusan: {
      tone: 'neutral',
      title: 'Menunggu keputusan pimpinan',
      body: 'Sekolah akan diberi tahu setelah hukuman ditetapkan.'
    },
    sanksi_ditetapkan: {
      tone: 'neutral',
      title: 'Hukuman telah ditetapkan',
      body: 'Sudin sedang mencatat keputusan final. Setelah itu sekolah diminta mengirim laporan pelaksanaan.'
    },
    tindak_lanjut: {
      tone: 'success',
      title: 'Laporan pelaksanaan terkirim',
      body: 'Sudin akan menutup kasus setelah semua tindak lanjut selesai.'
    },
    selesai: { tone: 'success', title: 'Kasus selesai', body: 'Kasus telah ditutup oleh Sudin.' },
    tidak_dilanjutkan: {
      tone: 'error',
      title: 'Laporan tidak dilanjutkan',
      body: d.verifikasi?.catatan || undefined
    }
  };
  const info = statusInfo[d.status];

  return (
    <div className='flex w-full flex-col gap-5'>
      <KasusHeader d={d} title='Status kasus' back={BACK_OPERATOR} />
      <DetailLayout
        main={
          <>
            {tugas ? (
              <Panel className='flex flex-col gap-4'>
                <CardTitle>Tugas sekolah</CardTitle>
                <Callout
                  tone='warning'
                  title={`Kirim laporan pelaksanaan paling lambat ${tgl(d.tenggat)}`}
                >
                  Laporkan bahwa keputusan sudah disampaikan dan dijalankan di sekolah.
                </Callout>
                <Field error={err.file}>
                  <UploadRow
                    title={LABEL_BERKAS.laporan_pelaksanaan}
                    file={file}
                    onChange={setFile}
                    invalid={!!err.file}
                  />
                </Field>
                <Field label='Catatan untuk Sudin' required error={err.catatan}>
                  <TrTextarea
                    rows={3}
                    maxLength={2000}
                    value={catatan}
                    invalid={!!err.catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                  />
                </Field>
                <div className='flex justify-end'>
                  <TrButton icon={<Lu.Send className='size-4' />} onClick={submit}>
                    Kirim laporan pelaksanaan
                  </TrButton>
                </div>
              </Panel>
            ) : (
              info && (
                <Callout tone={info.tone} title={info.title}>
                  {info.body}
                </Callout>
              )
            )}

            {!tugas && laporan.length > 0 && (
              <Panel className='flex flex-col gap-4'>
                <CardTitle
                  action={
                    <Pill tone='ok' icon={<Lu.CircleCheck className='size-3.5' />}>
                      Terkirim
                    </Pill>
                  }
                >
                  Laporan pelaksanaan
                </CardTitle>
                {laporan.map((b) => (
                  <BerkasItem key={b.id} berkas={b} title={LABEL_BERKAS.laporan_pelaksanaan} />
                ))}
                {d.catatan_pelaksanaan && (
                  <p className='text-ink text-[13px] leading-[1.6] whitespace-pre-line'>
                    {d.catatan_pelaksanaan}
                  </p>
                )}
              </Panel>
            )}

            {h && (
              <Panel className='flex flex-col gap-4'>
                <CardTitle
                  action={
                    <Pill tone='ok' icon={<Lu.CircleCheck className='size-3.5' />}>
                      Sanksi Ditetapkan
                    </Pill>
                  }
                >
                  Keputusan final
                </CardTitle>
                <div className='grid gap-4 sm:grid-cols-[1fr_auto_1.3fr]'>
                  <Info label='Nomor keputusan' value={h.nomor_keputusan || 'Belum dicatat'} />
                  <Info label='Tanggal' value={tgl(h.tanggal_keputusan)} />
                  <Info
                    label='Masa hukuman'
                    value={
                      h.masa_mulai
                        ? `${tgl(h.masa_mulai)} – ${tgl(h.masa_selesai)}`
                        : 'Tidak bermasa'
                    }
                  />
                </div>
                <Info
                  label='Jenis hukuman'
                  value={`Hukuman disiplin ${tingkatLabel(h.tingkat).toLowerCase()} · ${h.jenis_hukuman_label}`}
                />
                {salinan && (
                  <div className='flex justify-end'>
                    <TrButton
                      variant='secondary'
                      loading={unduh}
                      loadingText='Mengunduh…'
                      icon={<Lu.Download className='size-4' />}
                      onClick={async () => {
                        setUnduh(true);
                        try {
                          await unduhBerkas(salinan.url, salinan.nama_asli);
                        } catch (e) {
                          toast.error('Salinan gagal diunduh', {
                            description: e instanceof ApiError ? e.message : undefined
                          });
                        } finally {
                          setUnduh(false);
                        }
                      }}
                    >
                      Unduh salinan keputusan
                    </TrButton>
                  </div>
                )}
              </Panel>
            )}

            <LaporanSekolahCard d={d} title='Laporan sekolah' />
          </>
        }
        aside={
          <>
            <ProgresDisiplin
              d={d}
              peran='operator'
              footer='Rincian pemeriksaan dan BAP hanya untuk Sudin.'
            />
            {d.petugas_sudin && (
              <Panel className='flex flex-col gap-3 p-5'>
                <CardTitle>Pertanyaan tentang kasus</CardTitle>
                <p className='text-ink-2 text-[13px] leading-[1.5]'>
                  Hubungi admin Sudin untuk pertanyaan tentang kasus ini.
                </p>
                <div className='flex flex-col gap-0.5 leading-[1.4]'>
                  <p className='text-ink text-sm font-medium'>{d.petugas_sudin.nama}</p>
                  <p className='text-ink-2 text-xs'>
                    Staf Sudin{d.petugas_sudin.email ? ` · ${d.petugas_sudin.email}` : ''}
                  </p>
                </div>
              </Panel>
            )}
          </>
        }
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Kirim laporan pelaksanaan?'
        items={[
          { label: 'Kasus', value: [d.nomor, d.pendidik?.nama].filter(Boolean).join(' · ') },
          { label: 'Berkas', value: file?.name },
          { label: 'Catatan untuk Sudin', value: catatan }
        ]}
        consequence='Laporan dikirim ke Sudin untuk penutupan kasus dan tidak dapat diganti setelah terkirim.'
        confirmLabel='Ya, kirim laporan'
        loadingText='Mengirim…'
        loading={m.isPending}
        onConfirm={() => m.mutate(undefined)}
      />
    </div>
  );
}
