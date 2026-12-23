'use client';

// Potongan bersama layar Sikap Disiplin (DS1–DS9).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { ConfirmDialog } from '@/components/teralur/confirm-dialog';
import { Badge, StatusBadge } from '@/components/teralur/status-badge';
import {
  FileRow,
  PageTitle,
  Panel,
  ProgressPanel,
  type ProgressStep,
  SummaryPanel,
  TrButton,
  controlCls,
  formatSize,
  panahRadio
} from '@/components/teralur/ui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { useMe } from '@/features/auth/api/queries';
import { ApiError } from '@/lib/api';
import { nip, tgl, tglJam } from '@/lib/format';
import { besok, hariLiburQuery, hitungHariKerja } from '@/lib/hari-kerja';
import { cn } from '@/lib/utils';
import { disiplinKeys } from '../api/queries';
import { lihatBerkas, resetPinDisiplin } from '../api/service';
import type { Berkas, Disiplin, DisiplinStatus, ResetPinResponse } from '../api/types';
import type { Peran } from '../constants';

/* ---------------------------------------------------------------- Lencana */

export function AksesTerbatas() {
  return (
    <span className='bg-sunken text-ink-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-[1.4] font-medium'>
      <Lu.ShieldHalf className='size-3.5' />
      Akses terbatas
    </span>
  );
}

/** Lencana kecil di judul kartu ("Di luar sistem", "Diterima", "4/4 lengkap"). */
export function Pill({
  tone = 'neutral',
  icon,
  children
}: {
  tone?: 'neutral' | 'info' | 'ok';
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-[6px] px-2 py-0.5 text-xs leading-[1.5] font-medium whitespace-nowrap',
        tone === 'neutral' && 'bg-sunken text-ink-2',
        tone === 'info' && 'bg-st-diproses-bg text-st-diproses-fg',
        tone === 'ok' && 'bg-st-selesai-bg text-st-selesai-fg'
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/* ---------------------------------------------------------------- Judul halaman kasus */

/**
 * Penanda tenggat dalam hari kerja: kuning mulai 5 hari sebelumnya, merah setelah lewat,
 * merah pekat setelah lewat lebih dari 5 hari.
 */
export function PenandaTenggat({ d }: { d: Pick<Disiplin, 'tenggat' | 'status' | 'terkunci'> }) {
  const { data: libur } = useQuery(hariLiburQuery());
  const t = d.tenggat;
  if (!t || !libur || d.terkunci || d.status === 'selesai' || d.status === 'tidak_dilanjutkan')
    return null;
  const kini = hariIni();
  if (t === kini) return <Badge tone='tindakan'>Tenggat hari ini</Badge>;
  if (t > kini) {
    const sisa = hitungHariKerja(besok(kini), t, libur);
    if (sisa > 5) return null;
    return (
      <Badge tone='tindakan' icon={Lu.Clock3}>
        {sisa ? `Sisa ${sisa} hari kerja` : 'Sisa < 1 hari kerja'}
      </Badge>
    );
  }
  const lewat = hitungHariKerja(besok(t), kini, libur);
  return (
    <Badge
      tone='ditolak'
      icon={Lu.CircleAlert}
      className={cn(lewat > 5 && 'bg-st-ditolak-fg text-white')}
    >
      {lewat ? `Lewat ${lewat} hari kerja` : 'Lewat tenggat'}
    </Badge>
  );
}

export function KasusHeader({
  d,
  title,
  back
}: {
  d: Disiplin;
  title: string;
  back: { href: string; label: string };
}) {
  return (
    <PageTitle
      back={back}
      title={title}
      badge={
        <>
          <StatusBadge modul='disiplin' status={d.status} />
          <PenandaTenggat d={d} />
        </>
      }
      description={[d.nomor, d.pendidik?.nama].filter(Boolean).join(' · ')}
      action={<AksesTerbatas />}
    />
  );
}

/* ---------------------------------------------------------------- Pilihan mendatar */

/** Pilihan radio mendatar (DS2 "Keputusan verifikasi awal", DS5 "Tingkat hukuman"). */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  invalid
}: {
  options: { value: V; label: string }[];
  value: V | undefined;
  onChange: (v: V) => void;
  invalid?: boolean;
}) {
  return (
    <div className='flex flex-wrap gap-2' role='radiogroup' tabIndex={-1} onKeyDown={panahRadio}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type='button'
            role='radio'
            aria-checked={active}
            tabIndex={active || (!value && o === options[0]) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex cursor-pointer items-center gap-2 rounded-[8px] border px-3.5 py-2 text-[13px] leading-[1.4] transition-colors',
              active
                ? 'bg-selected text-ink border-transparent font-medium'
                : 'bg-surface text-ink-2 hover:bg-sunken',
              !active && (invalid ? 'border-st-ditolak-fg' : 'border-line')
            )}
          >
            <span
              className={cn(
                'flex size-4 items-center justify-center rounded-full border-[1.5px]',
                active ? 'border-action' : 'border-ink-3'
              )}
            >
              {active && <span className='bg-action size-2 rounded-full' />}
            </span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- Berkas */

export function LihatButton({ url, iconOnly }: { url: string; iconOnly?: boolean }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <TrButton
      variant='ghost'
      size='sm'
      loading={busy}
      aria-label={iconOnly ? 'Lihat berkas' : undefined}
      className={iconOnly ? 'px-1.5' : undefined}
      icon={<Lu.Eye className='size-4' />}
      onClick={async () => {
        setBusy(true);
        try {
          await lihatBerkas(url);
        } catch (e) {
          toast.error('Berkas tidak dapat dibuka', {
            description: e instanceof ApiError ? e.message : undefined
          });
        } finally {
          setBusy(false);
        }
      }}
    >
      {iconOnly ? null : 'Lihat'}
    </TrButton>
  );
}

/** Baris berkas kasus: judul, nama berkas · ukuran · tanggal, tombol Lihat. */
export function BerkasItem({
  berkas,
  title,
  meta
}: {
  berkas: Berkas;
  title?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <FileRow
      name={title ?? berkas.nama_asli}
      meta={
        meta ?? [berkas.nama_asli, formatSize(berkas.ukuran), tgl(berkas.created_at)].join(' · ')
      }
      action={<LihatButton url={berkas.url} />}
    />
  );
}

export const berkasJenis = (d: Disiplin, ...jenis: string[]) =>
  (d.berkas ?? []).filter((b) => jenis.includes(b.jenis));

/** Kotak unggah gaya Figma (latar abu, ikon unggah, "Pilih file"). */
export function UploadRow({
  title,
  hint = 'PDF, JPG, atau PNG · maks. 10 MB',
  file,
  onChange,
  invalid,
  accept = '.pdf,.jpg,.jpeg,.png'
}: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  file: File | null | undefined;
  onChange: (f: File | null) => void;
  invalid?: boolean;
  accept?: string;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type='file'
      accept={accept}
      className='hidden'
      onChange={(e) => {
        onChange(e.target.files?.[0] ?? null);
        e.target.value = '';
      }}
    />
  );
  if (file)
    return (
      <>
        {input}
        <FileRow
          name={title}
          meta={`${file.name} · ${formatSize(file.size)} · siap dikirim`}
          action={
            <div className='flex items-center gap-1'>
              <TrButton
                variant='ghost'
                size='sm'
                aria-label={typeof title === 'string' ? `Ganti ${title}` : undefined}
                onClick={() => ref.current?.click()}
              >
                Ganti
              </TrButton>
              <button
                type='button'
                aria-label='Hapus berkas'
                onClick={() => onChange(null)}
                className='text-ink-2 hover:bg-sunken cursor-pointer rounded-md p-1.5'
              >
                <Lu.X className='size-4' />
              </button>
            </div>
          }
        />
      </>
    );
  return (
    <div
      className={cn(
        'bg-sunken flex w-full items-center gap-3 rounded-[12px] border px-4 py-3',
        invalid ? 'border-st-ditolak-fg' : 'border-line'
      )}
    >
      {input}
      <div className='bg-surface text-ink flex size-9 shrink-0 items-center justify-center rounded-[10px]'>
        <Lu.Upload className='size-[18px]' />
      </div>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
        <p className='text-ink text-sm font-medium'>{title}</p>
        <p className='text-ink-2 text-xs'>{hint}</p>
      </div>
      <TrButton
        variant='secondary'
        size='sm'
        aria-label={typeof title === 'string' ? `Pilih file ${title}` : undefined}
        onClick={() => ref.current?.click()}
      >
        Pilih file
      </TrButton>
    </div>
  );
}

/* ---------------------------------------------------------------- Isian tanggal */

export function DateInput({
  value,
  onChange,
  invalid,
  type = 'date',
  max,
  min,
  'aria-label': ariaLabel
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  type?: 'date' | 'datetime-local';
  max?: string;
  min?: string;
  'aria-label'?: string;
}) {
  return (
    <div className='relative w-full'>
      <Lu.CalendarDays className='text-ink-2 pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2' />
      <input
        type={type}
        aria-label={ariaLabel}
        value={value}
        max={max}
        min={min}
        onChange={(e) => onChange(e.target.value)}
        className={cn(controlCls(invalid), 'pl-10')}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- Kolom samping */

export function ResetPinPanel({ d }: { d: Disiplin }) {
  const [confirm, setConfirm] = React.useState(false);
  const [hasil, setHasil] = React.useState<ResetPinResponse | null>(null);
  const m = useMutation({
    mutationFn: () => resetPinDisiplin(d.id),
    onSuccess: (res) => {
      setConfirm(false);
      setHasil(res);
      toast.success('PIN baru dibuat', { description: res.nomor });
    },
    onError: (e) => {
      toast.error('Gagal mereset PIN', {
        description: e instanceof ApiError ? e.message : 'Coba lagi beberapa saat lagi.'
      });
    }
  });

  return (
    <>
      <Panel className='flex flex-col gap-3 p-5'>
        <CardTitle>Akses PIN sekolah</CardTitle>
        <p className='text-ink-2 text-xs leading-[1.5]'>
          Jika operator sekolah lupa PIN untuk melihat status kasus, buat PIN baru dan sampaikan ke
          sekolah.
        </p>
        <TrButton
          variant='secondary'
          size='sm'
          icon={<Lu.KeyRound className='size-3.5' />}
          onClick={() => setConfirm(true)}
        >
          Reset PIN sekolah
        </TrButton>
      </Panel>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title='Reset PIN akses sekolah?'
        items={[
          { label: 'Kasus', value: [d.nomor, d.pendidik?.nama].filter(Boolean).join(' · ') },
          { label: 'Sekolah', value: d.sekolah?.nama }
        ]}
        consequence='PIN lama tidak akan berlaku lagi dan digantikan dengan PIN 6 digit baru.'
        confirmLabel='Ya, buat PIN baru'
        loadingText='Memproses…'
        loading={m.isPending}
        onConfirm={() => m.mutate()}
      />
      <Dialog open={hasil !== null} onOpenChange={(o) => !o && setHasil(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-base font-semibold'>
              <Lu.KeyRound className='text-action size-5' />
              PIN baru kasus {hasil?.nomor}
            </DialogTitle>
            <DialogDescription className='text-ink-2 text-[13px] leading-[1.5]'>
              Berikan PIN 6 digit ini kepada operator sekolah. PIN tidak disimpan dalam bentuk asli
              dan hanya tampil satu kali.
            </DialogDescription>
          </DialogHeader>
          <div className='bg-sunken border-line flex flex-col items-center gap-2 rounded-[12px] border p-4 text-center'>
            <span className='text-ink-2 text-xs'>PIN baru (6 digit)</span>
            <span className='text-ink font-mono text-3xl font-bold tracking-[0.28em]'>
              {hasil?.pin}
            </span>
            <TrButton
              variant='secondary'
              size='sm'
              icon={<Lu.Copy className='size-3.5' />}
              onClick={async () => {
                if (!hasil) return;
                await navigator.clipboard?.writeText(hasil.pin).catch(() => undefined);
                toast.success('PIN disalin ke papan klip');
              }}
            >
              Salin PIN
            </TrButton>
          </div>
          <DialogFooter>
            <TrButton onClick={() => setHasil(null)}>Selesai</TrButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RingkasanPegawai({
  d,
  title = 'Ringkasan',
  extra = []
}: {
  d: Disiplin;
  title?: string;
  extra?: { label: React.ReactNode; value: React.ReactNode }[];
}) {
  const { data: me } = useMe();
  const p = d.pendidik;
  return (
    <>
      <SummaryPanel
        title={title}
        items={[
          { label: 'NIP', value: nip(p?.nip) },
          {
            label: 'Pangkat/golongan',
            value: [p?.golongan, p?.pangkat].filter(Boolean).join(' · ')
          },
          { label: 'Unit kerja', value: d.sekolah?.nama },
          ...extra
        ]}
      />
      {me?.role === 'staf_sudin' && <ResetPinPanel d={d} />}
    </>
  );
}

const LANGKAH = [
  'Laporan sekolah',
  'Verifikasi awal',
  'Pemeriksaan & rekomendasi',
  'Keputusan pimpinan',
  'Tindak lanjut & selesai'
];

const POSISI: Record<DisiplinStatus, number> = {
  registrasi: 1,
  perlu_kelengkapan: 1,
  pemeriksaan: 2,
  menunggu_keputusan: 3,
  sanksi_ditetapkan: 4,
  tindak_lanjut: 4,
  selesai: 5,
  tidak_dilanjutkan: 5,
  terkunci: 0
};

/** Siapa yang memegang langkah sekarang. */
function pemegang(d: Disiplin | undefined): Peran | null {
  if (!d) return 'operator';
  switch (d.status) {
    case 'perlu_kelengkapan':
      return 'operator';
    case 'tindak_lanjut':
      return d.catatan_pelaksanaan || d.pelaksanaan_at ? 'staf' : 'operator';
    case 'menunggu_keputusan':
      return 'pimpinan';
    case 'selesai':
    case 'tidak_dilanjutkan':
      return null;
    default:
      return 'staf';
  }
}

/** Panel "Progres" lima langkah kasus disiplin. `d` kosong = laporan baru (DS1). */
export function ProgresDisiplin({
  d,
  peran,
  footer
}: {
  d?: Disiplin;
  peran: Peran;
  footer?: React.ReactNode;
}) {
  const pos = d ? POSISI[d.status] : 0;
  const ditolak = d?.status === 'tidak_dilanjutkan';
  const anda = pemegang(d) === peran;
  const steps: ProgressStep[] = LANGKAH.map((label, i) => {
    const state: ProgressStep['state'] = ditolak
      ? i <= 1
        ? 'done'
        : 'todo'
      : i < pos
        ? 'done'
        : i === pos
          ? 'current'
          : 'todo';
    let text: React.ReactNode = label;
    if (i === 1 && d?.status === 'perlu_kelengkapan') text = 'Perlu kelengkapan';
    if (i === 1 && ditolak) text = 'Verifikasi awal: tidak layak';
    if (
      i === 4 &&
      peran === 'staf' &&
      (d?.status === 'sanksi_ditetapkan' || d?.status === 'tindak_lanjut')
    )
      text = 'Tindak lanjut & penutupan';
    const notes: string[] = [];
    if (state === 'current' && anda) notes.push('Anda');
    if (i === 2 && state === 'current' && peran === 'staf') notes.push('BAP di luar sistem');
    else if (i === 2) notes.push('Di luar sistem');
    if (i === 4 && state === 'current' && anda && peran === 'operator')
      notes.push('laporan pelaksanaan');
    return { label: text, state, note: notes.length ? notes.join(' · ') : undefined };
  });
  return (
    <div className='flex flex-col'>
      <ProgressPanel steps={steps} className={footer ? 'rounded-b-none border-b-0 pb-3' : ''} />
      {footer && (
        <div className='bg-surface border-line text-ink-2 -mt-px rounded-b-[14px] border border-t-0 px-5 pb-5 text-xs leading-[1.4]'>
          {footer}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Kartu ringkasan laporan */

export function LaporanSekolahCard({
  d,
  title = 'Ringkasan laporan sekolah'
}: {
  d: Disiplin;
  title?: string;
}) {
  const awal = berkasJenis(d, 'bukti_awal', 'bukti_pendukung', 'kelengkapan');
  return (
    <Panel className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center gap-2'>
        <h2 className='text-ink flex-1 text-base leading-[1.4] font-semibold'>{title}</h2>
        <p className='text-ink-2 text-xs'>
          Dikirim {tglJam(d.created_at)}
          {d.pelapor?.nama ? ` oleh ${d.pelapor.nama}` : ''}
        </p>
      </div>
      <div className='flex flex-col gap-0.5 leading-[1.4]'>
        <p className='text-ink-2 text-xs'>Jenis dugaan</p>
        <p className='text-ink text-sm font-medium'>{d.jenis_pelanggaran_label}</p>
      </div>
      {d.uraian && (
        <p className='text-ink text-[13px] leading-[1.6] whitespace-pre-line'>{d.uraian}</p>
      )}
      {d.kronologi && d.kronologi.length > 0 && (
        <div className='bg-sunken flex flex-col gap-2 rounded-[12px] p-4'>
          <p className='text-ink-2 text-xs'>Kronologi</p>
          {d.kronologi.map((k, i) => (
            <div key={i} className='flex gap-4 text-[13px] leading-[1.4]'>
              <span className='text-ink w-[100px] shrink-0 font-medium'>{tgl(k.tanggal)}</span>
              <span className='text-ink'>{k.kejadian}</span>
            </div>
          ))}
        </div>
      )}
      {d.tanggapan_sekolah && (
        <div className='flex flex-col gap-0.5 leading-[1.4]'>
          <p className='text-ink-2 text-xs'>
            Tanggapan sekolah{d.dilengkapi_at ? ` · ${tglJam(d.dilengkapi_at)}` : ''}
          </p>
          <p className='text-ink text-[13px] leading-[1.6] whitespace-pre-line'>
            {d.tanggapan_sekolah}
          </p>
        </div>
      )}
      {awal.length > 0 ? (
        awal.map((b) => (
          <BerkasItem key={b.id} berkas={b} title={b.nama_asli} meta={labelBerkasMeta(b)} />
        ))
      ) : (
        <p className='text-ink-2 text-xs leading-[1.5]'>
          Berkas laporan tersimpan aman dan hanya dapat diakses oleh Sudin.
        </p>
      )}
    </Panel>
  );
}

const LABEL_JENIS_SINGKAT: Record<string, string> = {
  bukti_awal: 'Bukti awal',
  bukti_pendukung: 'Bukti pendukung',
  kelengkapan: 'Kelengkapan'
};

const labelBerkasMeta = (b: Berkas) =>
  [LABEL_JENIS_SINGKAT[b.jenis] ?? b.jenis, formatSize(b.ukuran), tgl(b.created_at)].join(' · ');

/* ---------------------------------------------------------------- Mutasi */

/** useMutation + invalidasi + toast (judul singkat, deskripsi nomor · nama). */
export function useKasusMutation<V>(
  d: Disiplin | undefined,
  fn: (v: V) => Promise<Disiplin>,
  sukses: string,
  onDone?: (res: Disiplin) => void
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (res) => {
      qc.setQueryData(disiplinKeys.detail(res.id), res);
      void qc.invalidateQueries({ queryKey: disiplinKeys.all });
      void qc.invalidateQueries({ queryKey: ['shell'] });
      const src = d ?? res;
      toast.success(sukses, {
        description: [src.nomor || res.nomor, src.pendidik?.nama ?? res.pendidik?.nama]
          .filter(Boolean)
          .join(' · ')
      });
      onDone?.(res);
    },
    onError: (e) => {
      toast.error('Gagal menyimpan', {
        description: e instanceof ApiError ? e.message : 'Coba lagi beberapa saat lagi.'
      });
    }
  });
}

/** Judul kartu formulir (16 semibold) + aksi kanan. */
export function CardTitle({
  children,
  action
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      <h2 className='text-ink flex-1 text-base leading-[1.4] font-semibold'>{children}</h2>
      {action}
    </div>
  );
}

export const hariIni = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
