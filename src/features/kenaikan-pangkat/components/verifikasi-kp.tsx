'use client';

// K3 Verifikasi Berkas (staf Sudin) + tampilan baca-saja detail berkas (pimpinan / status lain).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import {
  Callout,
  DetailLayout,
  InfoGrid,
  PageTitle,
  Panel,
  ProgressPanel,
  SummaryPanel,
  TrButton,
  TrTextarea
} from '@/components/teralur/ui';
import { apiDownload, apiOpen } from '@/lib/api';
import { nip, tgl } from '@/lib/format';
import { cn } from '@/lib/utils';
import { kpKeys } from '../api/queries';
import { verifikasiKP } from '../api/service';
import type { BerkasKP, KenaikanPangkat } from '../api/types';
import { IsianPanel } from './isian-syarat';
import {
  alasanAkhir,
  formatMb,
  gabung,
  KP_BASE,
  KPBadge,
  langkahKP,
  pangkatGol,
  peranKP,
  tglP
} from './shared';

const MAKS_ALASAN = 1000;

type Nilai = Record<string, { valid: boolean | null; catatan: string }>;

export function ringkasanItems(d: KenaikanPangkat) {
  const pengaju = d.riwayat?.find((r) => r.ke_status === 'diajukan')?.oleh_nama;
  return [
    { label: 'NIP', value: nip(d.pendidik?.nip) },
    { label: 'Unit kerja', value: d.sekolah?.nama },
    {
      label: 'Pangkat/gol',
      value: `${pangkatGol(d.pangkat_lama, d.golongan_lama)} → ${pangkatGol(d.pangkat_baru, d.golongan_baru)}`
    },
    { label: 'Diajukan', value: gabung(tgl(d.created_at), pengaju) }
  ];
}

function Toggle({
  active,
  onClick,
  children,
  disabled
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type='button'
      role='radio'
      aria-checked={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-2 text-sm leading-[1.4] font-medium transition-colors disabled:cursor-default',
        active
          ? 'bg-selected text-ink border-transparent'
          : 'bg-surface border-line text-ink-2 hover:bg-sunken'
      )}
    >
      <span
        className={cn(
          'flex size-4 items-center justify-center rounded-full border-[1.5px]',
          active ? 'border-ink' : 'border-ink-2'
        )}
      >
        {active && <span className='bg-ink size-2 rounded-full' />}
      </span>
      {children}
    </button>
  );
}

function BerkasRow({
  b,
  nilai,
  onNilai,
  readOnly,
  error
}: {
  b: BerkasKP;
  nilai: { valid: boolean | null; catatan: string };
  onNilai?: (v: { valid: boolean | null; catatan: string }) => void;
  readOnly?: boolean;
  error?: string;
}) {
  const v = nilai.valid;
  return (
    <div className='border-line flex flex-col gap-3 border-t py-3.5 first:border-t-0'>
      <div className='flex flex-wrap items-center gap-3'>
        <div
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-[10px]',
            v === true && 'bg-st-selesai-bg text-st-selesai-fg',
            v === false && 'bg-st-ditolak-bg text-st-ditolak-fg',
            v === null && 'bg-sunken text-ink-2'
          )}
        >
          <Lu.FileText className='size-[18px]' />
        </div>
        <div className='flex min-w-[180px] flex-1 flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink text-sm font-medium'>{b.label}</p>
          <p className='text-ink-2 truncate text-xs'>
            {b.dokumen
              ? `${b.dokumen.nama_asli} · ${formatMb(b.dokumen.ukuran)}`
              : 'Belum diunggah'}
          </p>
        </div>
        {b.dokumen && (
          <button
            type='button'
            onClick={() => b.dokumen && apiOpen(b.dokumen.url)}
            className='text-action inline-flex cursor-pointer items-center gap-1.5 px-2 text-sm font-medium hover:underline'
          >
            <Lu.Eye className='size-4' />
            Buka
          </button>
        )}
        {readOnly ? (
          v === null ? (
            <span className='text-ink-3 text-xs'>Belum dinilai</span>
          ) : (
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[6px] py-1 pr-2.5 pl-2 text-xs font-medium',
                v ? 'bg-st-selesai-bg text-st-selesai-fg' : 'bg-st-ditolak-bg text-st-ditolak-fg'
              )}
            >
              {v ? <Lu.Check className='size-3.5' /> : <Lu.X className='size-3.5' />}
              {v ? 'Valid' : 'Tidak Valid'}
            </span>
          )
        ) : (
          <div className='flex gap-2' role='radiogroup' aria-label={`Penilaian ${b.label}`}>
            <Toggle active={v === true} onClick={() => onNilai?.({ valid: true, catatan: '' })}>
              Valid
            </Toggle>
            <Toggle
              active={v === false}
              onClick={() => onNilai?.({ valid: false, catatan: nilai.catatan })}
            >
              Tidak Valid
            </Toggle>
          </div>
        )}
      </div>
      {v === false &&
        (readOnly ? (
          b.catatan && <p className='text-st-ditolak-fg pl-12 text-xs leading-[1.5]'>{b.catatan}</p>
        ) : (
          <div className='flex flex-col gap-1.5 sm:pl-12'>
            <TrTextarea
              rows={2}
              value={nilai.catatan}
              invalid={!!error}
              onChange={(e) => onNilai?.({ valid: false, catatan: e.target.value })}
              placeholder='Alasan tidak valid, mis. SKP tahun 2025 belum ditandatangani pejabat penilai.'
              className='text-sm'
            />
            {error && <p className='text-st-ditolak-fg text-xs'>{error}</p>}
          </div>
        ))}
    </div>
  );
}

export function VerifikasiKP({ data, role }: { data: KenaikanPangkat; role?: string }) {
  const qc = useQueryClient();
  const peran = peranKP(role);
  const bisaNilai = peran === 'staf' && data.status === 'diajukan';
  const berkas = React.useMemo(() => data.berkas ?? [], [data.berkas]);
  const [nilai, setNilai] = React.useState<Nilai>(() =>
    Object.fromEntries(berkas.map((b) => [b.jenis, { valid: b.valid, catatan: b.catatan }]))
  );
  const [tried, setTried] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);

  const dinilai = berkas.filter(
    (b) => nilai[b.jenis]?.valid !== null && nilai[b.jenis]?.valid !== undefined
  ).length;
  const tidakValid = berkas.filter((b) => nilai[b.jenis]?.valid === false);
  const tanpaAlasan = tidakValid.filter((b) => !nilai[b.jenis]?.catatan.trim());
  const kepanjangan = tidakValid.some((b) => nilai[b.jenis].catatan.trim().length > MAKS_ALASAN);
  const galatAlasan = (b: BerkasKP) => {
    const n = nilai[b.jenis];
    if (n?.valid !== false) return undefined;
    if (n.catatan.trim().length > MAKS_ALASAN) return 'Alasan maksimal 1.000 karakter.';
    if (tried && !n.catatan.trim()) return 'Tulis alasan agar operator tahu yang harus diperbaiki.';
    return undefined;
  };
  const semuaDinilai = dinilai === berkas.length && berkas.length > 0;
  const semuaValid = semuaDinilai && tidakValid.length === 0;

  const simpan = useMutation({
    mutationFn: () =>
      verifikasiKP(
        data.id,
        berkas.map((b) => ({
          jenis: b.jenis,
          valid: nilai[b.jenis].valid === true,
          catatan: nilai[b.jenis].catatan.trim()
        }))
      ),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: kpKeys.all });
      setConfirm(false);
      toast.success(
        res.status === 'terverifikasi' ? 'Berkas terverifikasi' : 'Catatan perbaikan terkirim',
        { description: `${res.nomor} · ${res.pendidik?.nama ?? ''}` }
      );
    },
    onError: (e) => toast.error('Gagal menyimpan verifikasi', { description: e.message })
  });

  function lanjut() {
    setTried(true);
    if (!semuaDinilai || tanpaAlasan.length > 0 || kepanjangan) return;
    setConfirm(true);
  }

  const titleRO = peran === 'staf' ? 'Berkas kenaikan pangkat' : 'Pengajuan kenaikan pangkat';

  return (
    <>
      <PageTitle
        back={{
          href: KP_BASE,
          label:
            peran === 'staf' ? 'Kembali ke antrean kenaikan pangkat' : 'Kembali ke kenaikan pangkat'
        }}
        title={bisaNilai ? 'Verifikasi berkas kenaikan pangkat' : titleRO}
        badge={<KPBadge status={data.status} />}
        description={gabung(data.nomor, data.pendidik?.nama)}
      />
      <DetailLayout
        main={
          <>
            <StatusInfo data={data} peran={peran} />
            <Panel className='flex flex-col gap-2'>
              <div className='flex items-start gap-2'>
                <div className='flex flex-1 flex-col gap-1'>
                  <h2 className='text-ink text-[15px] leading-[1.4] font-semibold'>
                    Berkas persyaratan
                  </h2>
                  {bisaNilai && (
                    <p className='text-ink-2 text-[13px] leading-[1.4]'>
                      Buka tiap berkas, lalu tandai Valid atau Tidak Valid.
                    </p>
                  )}
                </div>
                <span className='text-ink-2 text-[13px]'>
                  {dinilai} dari {berkas.length} dinilai
                </span>
              </div>
              <div className='flex flex-col'>
                {berkas.map((b) => (
                  <BerkasRow
                    key={b.jenis}
                    b={b}
                    readOnly={!bisaNilai}
                    nilai={bisaNilai ? nilai[b.jenis] : { valid: b.valid, catatan: b.catatan }}
                    onNilai={(v) => setNilai((p) => ({ ...p, [b.jenis]: v }))}
                    error={galatAlasan(b)}
                  />
                ))}
              </div>
              {bisaNilai && (
                <div className='flex flex-col gap-4 pt-2'>
                  {semuaValid ? (
                    <Callout tone='success' title='Semua berkas Valid'>
                      Tandai terverifikasi agar berkas masuk antrean usulan ke BKD.
                    </Callout>
                  ) : tidakValid.length > 0 ? (
                    <Callout tone='warning' title={`${tidakValid.length} berkas Tidak Valid`}>
                      Catatan dikirim ke operator sekolah, status menjadi Perlu Perbaikan.
                    </Callout>
                  ) : (
                    <Callout tone='neutral' title='Penilaian belum lengkap'>
                      Nilai {berkas.length - dinilai} berkas lagi sebelum menyimpan.
                    </Callout>
                  )}
                  {tried && !semuaDinilai && (
                    <p className='text-st-ditolak-fg text-xs'>Semua berkas wajib dinilai.</p>
                  )}
                  <p className='text-ink-2 text-xs leading-[1.4]'>
                    Jika ada berkas Tidak Valid, tombol menjadi &quot;Kirim catatan perbaikan&quot;.
                  </p>
                  <div className='flex justify-end'>
                    <TrButton
                      className='text-sm'
                      icon={
                        tidakValid.length > 0 ? (
                          <Lu.Send className='size-4' />
                        ) : (
                          <Lu.Check className='size-4' />
                        )
                      }
                      onClick={lanjut}
                    >
                      {tidakValid.length > 0 ? 'Kirim catatan perbaikan' : 'Tandai terverifikasi'}
                    </TrButton>
                  </div>
                </div>
              )}
            </Panel>
            <IsianPanel isian={data.isian} />
          </>
        }
        aside={
          <>
            <SummaryPanel items={ringkasanItems(data)} />
            <ProgressPanel steps={langkahKP(data.status, peran)} />
          </>
        }
      />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={tidakValid.length > 0 ? 'Kirim catatan perbaikan?' : 'Tandai berkas terverifikasi?'}
        items={[
          { label: 'Pegawai', value: gabung(data.pendidik?.nama, nip(data.pendidik?.nip)) },
          { label: 'Nomor registrasi', value: data.nomor },
          {
            label: 'Hasil penilaian',
            value:
              tidakValid.length > 0
                ? `${tidakValid.length} berkas Tidak Valid: ${tidakValid.map((b) => b.label).join(', ')}`
                : `${berkas.length} berkas Valid`
          }
        ]}
        consequence={
          tidakValid.length > 0
            ? 'Status menjadi Perlu Perbaikan dan operator sekolah diberi tahu untuk mengunggah ulang berkas yang tidak valid.'
            : 'Status menjadi Terverifikasi dan usulan masuk antrean kirim ke BKD. Tindakan ini tidak dapat dibatalkan.'
        }
        confirmLabel={tidakValid.length > 0 ? 'Ya, kirim catatan' : 'Ya, tandai terverifikasi'}
        loadingText='Menyimpan…'
        loading={simpan.isPending}
        onConfirm={() => simpan.mutate()}
      />
    </>
  );
}

/** Kotak status di atas berkas untuk tampilan baca-saja. */
function StatusInfo({
  data,
  peran
}: {
  data: KenaikanPangkat;
  peran: 'operator' | 'staf' | 'lain';
}) {
  if (data.status === 'perlu_perbaikan')
    return (
      <Callout tone='warning' title='Menunggu perbaikan sekolah'>
        {data.berkas_tidak_valid} berkas Tidak Valid. Catatan sudah dikirim ke operator.
      </Callout>
    );
  if (data.status === 'terverifikasi')
    return (
      <Callout
        tone='info'
        title='Terverifikasi, belum dikirim ke BKD'
        icon={<Lu.CircleCheck className='size-[18px]' />}
      >
        {peran === 'staf' ? (
          <>
            Usulan siap dikirim.{' '}
            <Link href={`${KP_BASE}/kirim-bkd`} className='font-semibold underline'>
              Kirim usulan ke BKD
            </Link>
          </>
        ) : (
          'Menunggu Sudin mengirim usulan ke BKD.'
        )}
      </Callout>
    );
  if (data.status === 'diusulkan_ke_bkd')
    return (
      <Panel className='flex flex-col gap-4'>
        <Callout tone='info' title='Diusulkan ke BKD' icon={<Lu.Send className='size-[18px]' />}>
          Menunggu SK dari BKD Provinsi DKI Jakarta (di luar sistem).
        </Callout>
        <InfoGrid
          columns={3}
          items={[
            { label: 'Nomor surat pengantar', value: data.nomor_surat_pengantar },
            { label: 'Tanggal kirim', value: tglP(data.tanggal_kirim) },
            {
              label: 'Bukti pengiriman',
              value: data.bukti_kirim ? (
                <button
                  type='button'
                  className='text-action cursor-pointer hover:underline'
                  onClick={() => data.bukti_kirim && apiOpen(data.bukti_kirim.url)}
                >
                  Lihat
                </button>
              ) : (
                '—'
              )
            }
          ]}
        />
      </Panel>
    );
  if (data.status === 'ditolak_bkd' || data.status === 'dibatalkan')
    return <AkhirTanpaSk data={data} />;
  if (data.status === 'selesai') return <SkTerbit data={data} />;
  return null;
}

/** Kotak alasan untuk usulan yang ditolak BKD atau dibatalkan sekolah. */
export function AkhirTanpaSk({ data }: { data: KenaikanPangkat }) {
  const ditolak = data.status === 'ditolak_bkd';
  return (
    <Callout
      tone={ditolak ? 'error' : 'neutral'}
      title={ditolak ? 'Usulan ditolak BKD' : 'Pengajuan dibatalkan sekolah'}
    >
      {alasanAkhir(data)}
    </Callout>
  );
}

/** Kartu "SK kenaikan pangkat sudah terbit" (K6, juga detail selesai). */
export function SkTerbit({ data, bare }: { data: KenaikanPangkat; bare?: boolean }) {
  const [unduh, setUnduh] = React.useState(false);
  const body = (
    <>
      <div className='bg-st-selesai-bg text-st-selesai-fg flex items-start gap-2.5 rounded-[12px] px-[18px] py-4'>
        <Lu.CircleCheck className='mt-0.5 size-[18px] shrink-0' />
        <div className='flex flex-col gap-1 leading-[1.4]'>
          <p className='text-sm font-semibold'>SK kenaikan pangkat sudah terbit</p>
          <p className='text-[13px]'>
            Pangkat di data induk sudah menjadi {pangkatGol(data.pangkat_baru, data.golongan_baru)}.
          </p>
        </div>
      </div>
      <InfoGrid
        columns={3}
        items={[
          { label: 'Nomor SK', value: data.nomor_sk },
          { label: 'Tanggal SK', value: tglP(data.tanggal_sk) },
          { label: 'TMT pangkat baru', value: tglP(data.tmt_pangkat) }
        ]}
      />
      {data.sk && (
        <div className='flex justify-end'>
          <TrButton
            icon={<Lu.Download className='size-4' />}
            loading={unduh}
            loadingText='Mengunduh…'
            onClick={async () => {
              if (!data.sk) return;
              setUnduh(true);
              try {
                await apiDownload(data.sk.url, data.sk.nama_asli || `SK_${data.nomor}.pdf`);
              } catch (e) {
                toast.error('Gagal mengunduh SK', { description: (e as Error).message });
              } finally {
                setUnduh(false);
              }
            }}
          >
            Unduh SK kenaikan pangkat
          </TrButton>
        </div>
      )}
    </>
  );
  if (bare) return body;
  return <Panel className='flex flex-col gap-4'>{body}</Panel>;
}
