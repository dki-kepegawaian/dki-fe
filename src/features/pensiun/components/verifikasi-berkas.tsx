'use client';

// P3 Verifikasi 14 Berkas (staf Sudin, status diajukan).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { PratinjauPdf } from '@/components/teralur/pratinjau-pdf';
import { Badge, StatusBadge } from '@/components/teralur/status-badge';
import {
  DetailLayout,
  FieldError,
  FieldLabel,
  PageTitle,
  Panel,
  PanelTitle,
  ProgressPanel,
  SummaryPanel,
  TrButton,
  TrInput
} from '@/components/teralur/ui';
import { apiBlob, apiDownload } from '@/lib/api';
import { tglPanjang } from '@/lib/format';
import { cn } from '@/lib/utils';
import { pensiunKeys } from '../api/queries';
import { verifikasiPensiun } from '../api/service';
import type { Berkas, Pensiun } from '../api/types';
import {
  KelompokTitle,
  kelompokkan,
  pangkatGol,
  pesanGalat,
  progresStaf,
  STATUS_NIKAH
} from './shared';

type Nilai = { valid: boolean | null; catatan: string };

/** Pratinjau PDF berkas terpilih (blob dengan token). */
function Pratinjau({ berkas, no }: { berkas?: Berkas; no: number }) {
  const dok = berkas?.dokumen;
  const blob = useQuery({
    queryKey: [...pensiunKeys.all, 'dokumen', dok?.id],
    queryFn: () => apiBlob(dok!.url, { inline: '1' }),
    enabled: !!dok,
    staleTime: Infinity,
    gcTime: 60_000
  });
  const src = React.useMemo(
    () =>
      blob.data
        ? URL.createObjectURL(
            blob.data.type ? blob.data : new Blob([blob.data], { type: 'application/pdf' })
          )
        : undefined,
    [blob.data]
  );
  React.useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src);
    },
    [src]
  );
  const error = blob.isError ? pesanGalat(blob.error) : undefined;

  return (
    <Panel className='flex flex-col gap-4 p-5'>
      <div className='flex items-center gap-3'>
        <p className='text-ink min-w-0 flex-1 truncate text-sm leading-[1.4] font-semibold'>
          {berkas
            ? `${no}. ${berkas.label} · ${dok?.nama_asli ?? 'belum diunggah'}`
            : 'Pilih berkas'}
        </p>
        {dok && (
          <TrButton
            variant='secondary'
            icon={<Lu.Download className='size-4' />}
            onClick={() =>
              apiDownload(dok.url, dok.nama_asli).catch((e) =>
                toast.error('Gagal mengunduh berkas', {
                  description: pesanGalat(e)
                })
              )
            }
          >
            Unduh
          </TrButton>
        )}
      </div>
      <div className='bg-sunken flex h-[420px] items-center justify-center overflow-hidden rounded-[12px] md:h-[520px]'>
        {src ? (
          <PratinjauPdf src={src} title={berkas?.label ?? 'Pratinjau berkas'} />
        ) : error ? (
          <p className='text-st-ditolak-fg px-6 text-center text-[13px]'>{error}</p>
        ) : (
          <Lu.LoaderCircle className='text-ink-3 size-6 animate-spin' />
        )}
      </div>
    </Panel>
  );
}

function Toggle({
  active,
  tone,
  onClick,
  children
}: {
  active: boolean;
  tone: 'ok' | 'bad';
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type='button'
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border px-2.5 py-2.5 text-xs leading-[1.4] font-medium whitespace-nowrap transition-colors sm:py-1.5',
        !active && 'border-line bg-surface text-ink-2 hover:bg-sunken',
        active && tone === 'ok' && 'bg-st-selesai-bg text-st-selesai-fg border-transparent',
        active && tone === 'bad' && 'bg-st-ditolak-bg text-st-ditolak-fg border-transparent'
      )}
    >
      {active ? (
        <span className='flex size-3.5 items-center justify-center rounded-full bg-current'>
          <span className='size-1.5 rounded-full bg-white' />
        </span>
      ) : (
        <Lu.Circle className='size-3.5' />
      )}
      {children}
    </button>
  );
}

export function VerifikasiBerkas({ p }: { p: Pensiun }) {
  const qc = useQueryClient();
  const berkas = React.useMemo(() => p.berkas ?? [], [p.berkas]);
  const [nilai, setNilai] = React.useState<Record<string, Nilai>>(() =>
    Object.fromEntries(berkas.map((b) => [b.jenis, { valid: b.valid, catatan: b.catatan }]))
  );
  const [pilih, setPilih] = React.useState(
    () => (berkas.find((b) => b.valid === null) ?? berkas[0])?.jenis
  );
  const [coba, setCoba] = React.useState(false);
  const [konfirmasi, setKonfirmasi] = React.useState<'valid' | 'kembali' | null>(null);
  const atas = React.useRef<HTMLDivElement>(null);

  const daftar = Object.values(nilai);
  const nValid = daftar.filter((n) => n.valid === true).length;
  const nTidak = daftar.filter((n) => n.valid === false).length;
  const nBelum = daftar.filter((n) => n.valid === null).length;
  const tanpaAlasan = berkas.filter(
    (b) => nilai[b.jenis]?.valid === false && !nilai[b.jenis].catatan.trim()
  );

  const set = (jenis: string, v: Partial<Nilai>) =>
    setNilai((s) => ({ ...s, [jenis]: { ...s[jenis], ...v } }));

  const simpan = useMutation({
    mutationFn: () =>
      verifikasiPensiun(
        p.id,
        berkas
          .filter((b) => nilai[b.jenis].valid !== null)
          .map((b) => ({
            jenis: b.jenis,
            valid: nilai[b.jenis].valid!,
            catatan: nilai[b.jenis].valid ? undefined : nilai[b.jenis].catatan.trim()
          }))
      ),
    onSuccess: (hasil) => {
      qc.setQueryData(pensiunKeys.detail(p.id), hasil);
      qc.invalidateQueries({ queryKey: pensiunKeys.all });
      setKonfirmasi(null);
      toast.success(
        hasil.status === 'terverifikasi'
          ? 'Berkas terverifikasi'
          : 'Dikembalikan ke sekolah untuk perbaikan',
        { description: `${p.nomor} · ${p.pendidik?.nama ?? ''}` }
      );
    },
    onError: (e) => toast.error('Penilaian gagal disimpan', { description: pesanGalat(e) })
  });

  function mulai(aksi: 'valid' | 'kembali') {
    setCoba(true);
    if (aksi === 'kembali' && tanpaAlasan.length > 0) {
      setPilih(tanpaAlasan[0].jenis);
      toast.error('Isi alasan tidak valid', {
        description: tanpaAlasan.map((b) => b.label).join(', ')
      });
      return;
    }
    setKonfirmasi(aksi);
  }

  const idx = berkas.findIndex((b) => b.jenis === pilih);
  const pesan =
    nBelum > 0
      ? `${nBelum} berkas belum dinilai.`
      : nTidak > 0
        ? `${nTidak} berkas tidak valid. Kembalikan ke sekolah untuk perbaikan.`
        : 'Semua berkas valid. Tandai terverifikasi untuk melanjutkan ke BKD.';

  return (
    <>
      <div ref={atas} className='-mt-5' />
      <PageTitle
        back={{
          href: '/dashboard/pensiun',
          label: 'Kembali ke antrean pensiun'
        }}
        title='Verifikasi berkas pensiun'
        badge={<StatusBadge modul='pensiun' status={p.status} />}
        description={`${p.nomor} · ${p.pendidik?.nama ?? ''}`}
      />
      <DetailLayout
        main={
          <>
            <Pratinjau berkas={berkas[idx]} no={idx + 1} />
            <Panel className='flex flex-col gap-3 p-5'>
              <PanelTitle
                action={
                  <div className='flex items-center gap-2'>
                    <Badge tone='selesai'>{nValid} valid</Badge>
                    {nTidak > 0 && <Badge tone='ditolak'>{nTidak} tidak valid</Badge>}
                  </div>
                }
              >
                Penilaian {berkas.length} berkas
              </PanelTitle>
              {kelompokkan(berkas).map((g) => (
                <div key={g.kelompok} className='flex flex-col gap-1'>
                  <KelompokTitle nama={g.kelompok} />
                  {g.items.map(({ item: b, no }) => {
                    const n = nilai[b.jenis];
                    const terpilih = b.jenis === pilih;
                    const alasanKosong = coba && n.valid === false && !n.catatan.trim();
                    return (
                      <div
                        key={b.jenis}
                        className={cn(
                          'flex flex-col gap-2 rounded-[10px] px-2.5 py-2',
                          (terpilih || n.valid === false) && 'bg-selected'
                        )}
                      >
                        <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
                          <span className='text-ink-2 w-5 shrink-0 text-xs'>{no}</span>
                          <span className='text-ink min-w-0 flex-1 text-sm leading-[1.4] font-medium'>
                            {b.label}
                          </span>
                          <div className='order-last grid w-full grid-cols-2 gap-2 sm:order-none sm:flex sm:w-auto sm:gap-3'>
                            <Toggle
                              active={n.valid === true}
                              tone='ok'
                              onClick={() => set(b.jenis, { valid: true })}
                            >
                              Valid
                            </Toggle>
                            <Toggle
                              active={n.valid === false}
                              tone='bad'
                              onClick={() => {
                                set(b.jenis, { valid: false });
                                setPilih(b.jenis);
                              }}
                            >
                              Tidak valid
                            </Toggle>
                          </div>
                          <button
                            type='button'
                            onClick={() => {
                              setPilih(b.jenis);
                              atas.current?.scrollIntoView({
                                behavior: 'smooth'
                              });
                            }}
                            className='text-action inline-flex cursor-pointer items-center gap-1 px-1 py-1.5 text-[13px] font-medium hover:underline'
                          >
                            Buka
                            <Lu.ChevronRight className='size-3.5' />
                          </button>
                        </div>
                        {n.valid === false && (
                          <div className='flex flex-col gap-1.5 pb-1 sm:pl-8'>
                            <FieldLabel required>Alasan tidak valid</FieldLabel>
                            <TrInput
                              value={n.catatan}
                              invalid={alasanKosong}
                              maxLength={1000}
                              placeholder='Tulis yang perlu diperbaiki sekolah'
                              onChange={(e) => set(b.jenis, { catatan: e.target.value })}
                            />
                            {alasanKosong && <FieldError>Alasan wajib diisi.</FieldError>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
              <div className='border-line flex flex-wrap items-center gap-3 border-t pt-4'>
                <p className='text-ink-2 min-w-[200px] flex-1 text-xs leading-[1.4]'>{pesan}</p>
                <TrButton
                  variant={nTidak === 0 && nBelum === 0 ? 'primary' : 'secondary'}
                  disabled={nBelum > 0 || nTidak > 0}
                  icon={<Lu.Check className='size-4' />}
                  onClick={() => mulai('valid')}
                >
                  Tandai terverifikasi
                </TrButton>
                <TrButton
                  variant={nTidak > 0 ? 'primary' : 'secondary'}
                  disabled={nBelum > 0 || nTidak === 0}
                  icon={<Lu.Send className='size-4' />}
                  onClick={() => mulai('kembali')}
                >
                  Kembalikan untuk perbaikan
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
                { label: 'TMT pensiun', value: tglPanjang(p.tmt_pensiun) }
              ]}
            />
            <ProgressPanel steps={progresStaf(p, true)} />
          </>
        }
      />
      <ConfirmDialog
        open={konfirmasi !== null}
        onOpenChange={(o) => !o && setKonfirmasi(null)}
        title={
          konfirmasi === 'valid' ? 'Tandai berkas terverifikasi?' : 'Kembalikan untuk perbaikan?'
        }
        items={[
          { label: 'Pegawai', value: `${p.pendidik?.nama ?? ''} · ${p.nomor}` },
          { label: 'Sekolah', value: p.sekolah?.nama },
          konfirmasi === 'valid'
            ? { label: 'Penilaian', value: `${nValid} berkas valid` }
            : {
                label: 'Berkas tidak valid',
                value: berkas
                  .filter((b) => nilai[b.jenis]?.valid === false)
                  .map((b) => b.label)
                  .join(', ')
              }
        ]}
        consequence={
          konfirmasi === 'valid'
            ? 'Status menjadi Terverifikasi dan pengajuan siap dikirim ke BKD. Tindakan ini tidak dapat dibatalkan.'
            : `Operator ${p.sekolah?.nama ?? 'sekolah'} menerima catatan dan mengunggah ulang berkas yang tidak valid.`
        }
        confirmLabel={konfirmasi === 'valid' ? 'Ya, tandai terverifikasi' : 'Ya, kembalikan'}
        loadingText='Menyimpan…'
        loading={simpan.isPending}
        onConfirm={() => simpan.mutate()}
      />
    </>
  );
}
