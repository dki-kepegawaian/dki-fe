'use client';

import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Lu } from '@/components/icons';
import { type ProgressStep, TrButton, type TrButtonProps } from '@/components/teralur/ui';
import { ApiError, apiBlob, apiOpen } from '@/lib/api';
import { nip, tgl, tglPanjang } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
  Berkas,
  Dokumen,
  MasaKerja,
  PendidikRingkas,
  Pensiun,
  PensiunStatus,
  StatusNikah
} from '../api/types';

/** TrButton yang berpindah halaman (hindari tombol di dalam tautan). */
export function LinkButton({ href, ...props }: TrButtonProps & { href: string }) {
  const router = useRouter();
  return <TrButton {...props} onClick={() => router.push(href)} />;
}

/* ---------------------------------------------------------------- Teks */

export const pangkatGol = (p?: Pick<PendidikRingkas, 'pangkat' | 'golongan'> | null) =>
  p ? [p.pangkat, p.golongan].filter(Boolean).join(', ') : '';

export const masaKerjaLabel = (m?: MasaKerja | null) =>
  m ? `${m.tahun} tahun ${m.bulan} bulan` : '';

/** "1 Jan 2027 (atas permintaan sendiri)" untuk APS, selain itu tanggal saja. */
export function tmtLabel(p: Pick<Pensiun, 'tmt_pensiun' | 'jenis'>, panjang = false) {
  const t = panjang ? tglPanjang(p.tmt_pensiun) : tgl(p.tmt_pensiun);
  return p.jenis === 'atas_permintaan_sendiri' ? `${t} (atas permintaan sendiri)` : t;
}

export const STATUS_NIKAH: Record<StatusNikah, string> = {
  menikah: 'Menikah',
  belum_menikah: 'Belum menikah',
  cerai: 'Cerai',
  pasangan_meninggal: 'Pasangan meninggal'
};

export const pesanGalat = (e: unknown) =>
  e instanceof ApiError ? e.message : 'Terjadi kesalahan. Coba lagi.';

const pad2 = (n: number) => String(n).padStart(2, '0');

export const hariIni = () => {
  const d = new Date();
  const p = pad2;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const subNomor = (p: Pensiun, ...extra: (string | null | undefined)[]) =>
  [p.nomor, ...extra].filter(Boolean).join(' · ');

export const nipLabel = (v?: string | null) => (v ? `NIP ${nip(v)}` : '');

/** Kelompokkan berkas berurutan sesuai daftar backend. */
export function kelompokkan<T extends { kelompok: string }>(list: T[]) {
  const out: { kelompok: string; items: { item: T; no: number }[] }[] = [];
  list.forEach((item, i) => {
    let g = out.find((x) => x.kelompok === item.kelompok);
    if (!g) {
      g = { kelompok: item.kelompok, items: [] };
      out.push(g);
    }
    g.items.push({ item, no: i + 1 });
  });
  return out;
}

/** Judul kelompok: "Kepegawaian  6 berkas". */
export function KelompokTitle({ nama, jumlah }: { nama: string; jumlah?: number }) {
  return (
    <p className='flex items-baseline gap-2 pt-1 leading-[1.4]'>
      <span className='text-ink-2 text-[13px] font-semibold'>{nama}</span>
      {jumlah !== undefined && <span className='text-ink-3 text-xs'>{jumlah} berkas</span>}
    </p>
  );
}

/* ---------------------------------------------------------------- Progres */

const STAF_STEPS = [
  'Diajukan sekolah',
  'Verifikasi berkas',
  'Kirim usulan ke BKD',
  'BKD terbitkan SK',
  'Unggah SK · Selesai'
];

const LANGKAH_BATAL: ProgressStep[] = [
  { label: 'Diajukan sekolah', state: 'done' },
  { label: 'Dibatalkan sekolah', state: 'current' }
];

/** Progres sisi Sudin (P3–P5). */
export function progresStaf(p: Pensiun, bisaBertindak: boolean): ProgressStep[] {
  if (p.status === 'dibatalkan') return LANGKAH_BATAL;
  const current: Record<Exclude<PensiunStatus, 'dibatalkan'>, number> = {
    diajukan: 1,
    perlu_perbaikan: 1,
    terverifikasi: 2,
    diusulkan_ke_bkd: 4,
    selesai: 5
  };
  const cur = current[p.status];
  const anda = bisaBertindak ? 'Anda' : '';
  return STAF_STEPS.map((label, i) => {
    const state: ProgressStep['state'] = i < cur ? 'done' : i === cur ? 'current' : 'todo';
    let note: string | undefined;
    if (i === 1 && state === 'current') {
      label = `Verifikasi ${p.jumlah_berkas_wajib} berkas`;
      note = p.status === 'perlu_perbaikan' ? 'Menunggu perbaikan sekolah' : anda;
    }
    if (i === 2)
      note =
        state === 'done' && p.tanggal_kirim
          ? `Di luar sistem · ${tgl(p.tanggal_kirim).replace(/ \d{4}$/, '')}`
          : state === 'current'
            ? [anda, 'di luar sistem'].filter(Boolean).join(' · ')
            : 'Di luar sistem';
    if (i === 3 && state !== 'done') note = 'Di luar sistem';
    if (i === 4 && state === 'current') {
      label = 'Unggah SK';
      note = anda;
    }
    return { label, note: note || undefined, state };
  });
}

/** Progres sisi sekolah (P2). */
export function progresOperator(status: PensiunStatus | 'baru', jumlah: number): ProgressStep[] {
  if (status === 'dibatalkan') return LANGKAH_BATAL;
  const cur = {
    baru: 1,
    diajukan: 2,
    perlu_perbaikan: 1,
    terverifikasi: 3,
    diusulkan_ke_bkd: 3,
    selesai: 5
  }[status];
  const labels: [string, string?][] = [
    ['Pilih guru'],
    [`Unggah ${jumlah} berkas & ajukan`, 'Anda'],
    ['Sudin verifikasi berkas'],
    ['Usulan ke BKD', 'Di luar sistem'],
    ['SK terbit · Selesai']
  ];
  return labels.map(([label, note], i) => ({
    label,
    note: i === 1 ? (i === cur ? note : undefined) : note,
    state: i < cur ? 'done' : i === cur ? 'current' : 'todo'
  }));
}

/* ---------------------------------------------------------------- Berkas */

/** Buka dokumen backend di tab baru (pratinjau). */
export function lihatDokumen(d: Pick<Dokumen, 'url'>) {
  apiOpen(d.url, { inline: '1' }).catch((e) =>
    toast.error('Gagal membuka berkas', { description: pesanGalat(e) })
  );
}

/** Buka berkas lokal (belum diunggah) di tab baru. */
export function lihatLokal(f: File) {
  const url = URL.createObjectURL(f);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function LihatButton({ onClick, label = 'Lihat' }: { onClick: () => void; label?: string }) {
  return (
    <button
      type='button'
      onClick={onClick}
      className='text-action hover:bg-selected inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-sm font-medium'
    >
      <Lu.Eye className='size-4' />
      {label}
    </button>
  );
}

/** Kartu satu berkas (P2/P4/P5): ikon, judul, nama berkas, aksi. */
export function BerkasCard({
  title,
  meta,
  action,
  tone = 'default',
  icon
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  tone?: 'default' | 'active' | 'error' | 'empty';
  icon?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-[12px] border px-5 py-4 sm:flex-nowrap',
        tone === 'default' && 'border-line bg-surface',
        tone === 'active' && 'border-action bg-surface',
        tone === 'error' && 'border-st-ditolak-fg bg-surface',
        tone === 'empty' && 'border-control bg-sunken border-dashed'
      )}
    >
      <div
        className={cn(
          'text-action flex size-9 shrink-0 items-center justify-center rounded-[10px]',
          tone === 'empty' && 'bg-surface border-line border'
        )}
      >
        {icon ?? <Lu.FileText className='size-5' />}
      </div>
      <div className='flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]'>
        <p className='text-ink text-sm font-medium'>{title}</p>
        {meta && <p className='text-ink-2 truncate text-xs'>{meta}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------------------------------------------------------------- ZIP & cetak (P4) */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** ZIP tanpa kompresi (store), cukup untuk PDF yang sudah terkompresi. */
function buatZip(files: { name: string; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder();
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const size = f.data.length;
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    const cen = new Uint8Array(46 + name.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    cen.set(name, 46);
    parts.push(local, f.data);
    central.push(cen);
    offset += local.length + size;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end] as BlobPart[], {
    type: 'application/zip'
  });
}

const namaAman = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '_').trim();

export async function unduhZipBerkas(p: Pensiun) {
  const list = (p.berkas ?? []).filter((b) => b.dokumen);
  const files = await Promise.all(
    list.map(async (b, i) => {
      const blob = await apiBlob(b.dokumen!.url);
      const no = String(i + 1).padStart(2, '0');
      return {
        name: namaAman(`${no} ${b.label} - ${b.dokumen!.nama_asli}`),
        data: new Uint8Array(await blob.arrayBuffer())
      };
    })
  );
  const url = URL.createObjectURL(buatZip(files));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${p.nomor}_berkas_pensiun.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

export function cetakDaftarBerkas(p: Pensiun) {
  const w = window.open('', '_blank');
  if (!w) return;
  const rows = (p.berkas ?? [])
    .map(
      (b: Berkas, i) =>
        `<tr><td>${i + 1}</td><td>${esc(b.label)}</td><td>${esc(b.dokumen?.nama_asli ?? '-')}</td><td>${
          b.valid ? 'Valid' : b.valid === false ? 'Tidak valid' : '-'
        }</td></tr>`
    )
    .join('');
  w.document.write(`<!doctype html><html><head><title>Daftar berkas ${esc(p.nomor)}</title>
<style>body{font-family:Poppins,Arial,sans-serif;font-size:13px;padding:32px;color:#1a2b33}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd;padding:6px 8px;text-align:left}
h1{font-size:18px;margin:0 0 4px}p{margin:0 0 16px;color:#556}</style></head><body>
<h1>Daftar berkas pensiun · ${esc(p.nomor)}</h1>
<p>${esc(p.pendidik?.nama ?? '')} · ${esc(nipLabel(p.pendidik?.nip))} · ${esc(p.sekolah?.nama ?? '')} · TMT pensiun ${esc(
    tglPanjang(p.tmt_pensiun)
  )}</p>
<table><thead><tr><th>No</th><th>Berkas</th><th>Nama berkas</th><th>Penilaian</th></tr></thead><tbody>${rows}</tbody></table>
</body></html>`);
  w.document.close();
  w.focus();
  w.print();
}
