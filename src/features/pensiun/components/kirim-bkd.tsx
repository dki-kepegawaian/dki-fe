'use client';

// P4 Catat Pengiriman ke BKD (staf Sudin, status terverifikasi).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { StatusBadge } from '@/components/teralur/status-badge';
import { TrSelect } from '@/components/teralur/pilihan';
import { DateInput } from '@/components/teralur/tanggal';
import {
  DetailLayout,
  Field,
  FieldLabel,
  FilePicker,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  SummaryPanel,
  TrButton,
  TrInput,
  TrTextarea
} from '@/components/teralur/ui';
import { tgl, tglPanjang } from '@/lib/format';
import { pensiunKeys } from '../api/queries';
import { kirimBkd } from '../api/service';
import type { Pensiun } from '../api/types';
import {
  LinkButton,
  cetakDaftarBerkas,
  hariIni,
  pangkatGol,
  pesanGalat,
  progresStaf,
  STATUS_NIKAH,
  unduhZipBerkas
} from './shared';

const CARA_KIRIM = [
  'Diantar langsung ke BKD',
  'Dikirim lewat pos/ekspedisi',
  'Dikirim lewat surel dinas'
];

export function KirimBkd({ p }: { p: Pensiun }) {
  const qc = useQueryClient();
  const [nomor, setNomor] = React.useState('');
  const [tanggal, setTanggal] = React.useState(hariIni());
  const [cara, setCara] = React.useState(CARA_KIRIM[0]);
  const [bukti, setBukti] = React.useState<File | null>(null);
  const [catatan, setCatatan] = React.useState('');
  const [coba, setCoba] = React.useState(false);
  const [konfirmasi, setKonfirmasi] = React.useState(false);
  const [zip, setZip] = React.useState(false);

  const errors = {
    nomor: !nomor.trim() ? 'Nomor surat pengantar wajib diisi.' : undefined,
    tanggal: !tanggal
      ? 'Tanggal kirim wajib diisi.'
      : tanggal > hariIni()
        ? 'Tanggal kirim tidak boleh di masa depan.'
        : undefined,
    cara: !cara ? 'Pilih cara kirim.' : undefined
  };
  const valid = !errors.nomor && !errors.tanggal && !errors.cara;

  const simpan = useMutation({
    mutationFn: () =>
      kirimBkd(p.id, {
        nomor_surat_pengantar: nomor.trim(),
        tanggal_kirim: tanggal,
        cara_kirim: cara,
        catatan: catatan.trim(),
        bukti
      }),
    onSuccess: (hasil) => {
      qc.setQueryData(pensiunKeys.detail(p.id), hasil);
      qc.invalidateQueries({ queryKey: pensiunKeys.all });
      setKonfirmasi(false);
      toast.success('Pengiriman ke BKD tercatat', {
        description: `${p.nomor} · ${p.pendidik?.nama ?? ''}`
      });
    },
    onError: (e) => toast.error('Pengiriman gagal dicatat', { description: pesanGalat(e) })
  });

  async function unduhZip() {
    setZip(true);
    try {
      await unduhZipBerkas(p);
    } catch (e) {
      toast.error('Gagal menyiapkan ZIP', { description: pesanGalat(e) });
    } finally {
      setZip(false);
    }
  }

  const n = p.berkas?.length ?? p.jumlah_berkas;

  return (
    <>
      <PageTitle
        back={{
          href: '/dashboard/pensiun',
          label: 'Kembali ke antrean pensiun'
        }}
        title='Catat pengiriman ke BKD'
        badge={<StatusBadge modul='pensiun' status={p.status} />}
        description={`${p.nomor} · ${p.pendidik?.nama ?? ''}`}
      />
      <DetailLayout
        main={
          <>
            <div className='bg-selected text-action flex items-start gap-3 rounded-[14px] px-5 py-4'>
              <Lu.Send className='mt-0.5 size-5 shrink-0' />
              <div className='flex flex-col gap-0.5 leading-[1.5]'>
                <p className='text-sm font-semibold'>
                  Kirim usulan ke BKD di luar sistem, lalu catat di sini
                </p>
                <p className='text-[13px]'>
                  Kirim {n} berkas dan surat pengantar ke BKD Provinsi DKI Jakarta.
                </p>
              </div>
            </div>
            <Panel className='flex flex-col gap-3 p-5'>
              <PanelTitle>Berkas yang dikirim</PanelTitle>
              <p className='text-ink-2 text-[13px] leading-[1.4]'>
                {n} berkas terverifikasi
                {p.diverifikasi_at ? ` ${tgl(p.diverifikasi_at)}` : ''}.
              </p>
              <div className='flex flex-wrap items-center gap-2'>
                <TrButton
                  variant='secondary'
                  icon={<Lu.Download className='size-4' />}
                  loading={zip}
                  loadingText='Menyiapkan ZIP…'
                  onClick={unduhZip}
                >
                  Unduh {n} berkas (ZIP)
                </TrButton>
                <TrButton
                  variant='ghost'
                  icon={<Lu.FileText className='size-4' />}
                  onClick={() => cetakDaftarBerkas(p)}
                >
                  Cetak daftar berkas
                </TrButton>
              </div>
            </Panel>
            <Panel className='flex flex-col gap-5'>
              <PanelTitle>Data pengiriman</PanelTitle>
              <Field label='Nomor surat pengantar' required error={coba ? errors.nomor : undefined}>
                <TrInput
                  value={nomor}
                  maxLength={100}
                  invalid={coba && !!errors.nomor}
                  placeholder='Contoh: 800.1.6.1/2214/SDP.I/XI/2026'
                  onChange={(e) => setNomor(e.target.value)}
                />
              </Field>
              <div className='grid grid-cols-1 gap-5 sm:grid-cols-2'>
                <Field label='Tanggal kirim' required error={coba ? errors.tanggal : undefined}>
                  <DateInput
                    value={tanggal}
                    max={hariIni()}
                    invalid={coba && !!errors.tanggal}
                    onChange={setTanggal}
                  />
                </Field>
                <Field label='Cara kirim' required error={coba ? errors.cara : undefined}>
                  <TrSelect value={cara} onChange={(e) => setCara(e.target.value)}>
                    {CARA_KIRIM.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </TrSelect>
                </Field>
              </div>
              <div className='flex flex-col gap-1.5'>
                <FieldLabel>Bukti pengiriman (tanda terima BKD)</FieldLabel>
                <FilePicker file={bukti} onChange={setBukti} label='Pilih tanda terima' />
              </div>
              <Field label='Catatan (opsional)'>
                <TrTextarea
                  rows={2}
                  maxLength={1000}
                  value={catatan}
                  placeholder='Contoh: diterima petugas loket BKD, nomor agenda'
                  onChange={(e) => setCatatan(e.target.value)}
                />
              </Field>
              <div className='flex flex-wrap items-center justify-end gap-3'>
                <LinkButton href='/dashboard/pensiun' variant='secondary'>
                  Batal
                </LinkButton>
                <TrButton
                  icon={<Lu.Send className='size-4' />}
                  onClick={() => {
                    setCoba(true);
                    if (valid) setKonfirmasi(true);
                  }}
                >
                  Catat pengiriman
                </TrButton>
              </div>
            </Panel>
          </>
        }
        aside={
          <>
            <SummaryPanel
              items={[
                { label: 'Guru', value: p.pendidik?.nama },
                { label: 'Pangkat/gol.', value: pangkatGol(p.pendidik) },
                { label: 'Status pernikahan', value: STATUS_NIKAH[p.status_nikah] },
                { label: 'TMT pensiun', value: tglPanjang(p.tmt_pensiun) },
                { label: 'Terverifikasi', value: tgl(p.diverifikasi_at) }
              ]}
            />
            <ProgressPanel steps={progresStaf(p, true)} />
          </>
        }
      />
      <ConfirmDialog
        open={konfirmasi}
        onOpenChange={setKonfirmasi}
        title='Catat pengiriman ke BKD?'
        items={[
          { label: 'Pegawai', value: `${p.pendidik?.nama ?? ''} · ${p.nomor}` },
          { label: 'Nomor surat pengantar', value: nomor.trim() },
          { label: 'Tanggal kirim', value: `${tglPanjang(tanggal)} · ${cara}` }
        ]}
        consequence='Status menjadi Diusulkan ke BKD dan sekolah dapat melihat pengirimannya. Tindakan ini tidak dapat dibatalkan.'
        confirmLabel='Ya, catat pengiriman'
        loading={simpan.isPending}
        onConfirm={() => simpan.mutate()}
      />
    </>
  );
}
