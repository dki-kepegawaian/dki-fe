import type { ProgressStep } from '@/components/teralur/ui';
import { rentang, tglPanjang } from '@/lib/format';
import type { Cuti, JenisCuti, StatusCuti } from './api/types';

export const JENIS_CUTI: { value: JenisCuti; label: string }[] = [
  { value: 'tahunan', label: 'Cuti tahunan' },
  { value: 'besar', label: 'Cuti besar' },
  { value: 'sakit', label: 'Cuti sakit' },
  { value: 'melahirkan', label: 'Cuti melahirkan' },
  { value: 'alasan_penting', label: 'Cuti alasan penting' },
  {
    value: 'di_luar_tanggungan_negara',
    label: 'Cuti di luar tanggungan negara'
  }
];

export const jenisLabel = (j: string) => JENIS_CUTI.find((x) => x.value === j)?.label ?? j;

/** "3–7 Nov 2026 · 5 hari kerja" */
export const tanggalCuti = (c: Pick<Cuti, 'tanggal_mulai' | 'tanggal_selesai' | 'hari_kerja'>) =>
  `${rentang(c.tanggal_mulai, c.tanggal_selesai)} · ${c.hari_kerja} hari kerja`;

/** "3–7 November 2026 · 5 hari kerja" (panel Ringkasan). */
export function tanggalCutiPanjang(
  c: Pick<Cuti, 'tanggal_mulai' | 'tanggal_selesai' | 'hari_kerja'>
) {
  const a = new Date(c.tanggal_mulai);
  const b = new Date(c.tanggal_selesai);
  let r: string;
  if (a.getTime() === b.getTime()) r = tglPanjang(a);
  else if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth())
    r = `${a.getDate()}–${tglPanjang(b)}`;
  else r = `${tglPanjang(a)}–${tglPanjang(b)}`;
  return `${r} · ${c.hari_kerja} hari kerja`;
}

/** Hari kerja (Senin–Jumat) antara dua tanggal ISO, inklusif. Libur nasional belum dihitung (sama dengan backend). */
export function hitungHariKerja(mulai: string, selesai: string): number {
  if (!mulai || !selesai) return 0;
  const a = new Date(`${mulai}T00:00:00`);
  const b = new Date(`${selesai}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b < a) return 0;
  let n = 0;
  for (const d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
    const w = d.getDay();
    if (w !== 0 && w !== 6) n++;
  }
  return n;
}

/** Hari kerja yang sudah lewat sejak waktu tertentu sampai hari ini. */
export function hariKerjaSejak(iso: string | null | undefined): number {
  if (!iso) return 0;
  const a = new Date(iso);
  const today = new Date();
  let n = 0;
  for (
    const d = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1);
    d <= today;
    d.setDate(d.getDate() + 1)
  ) {
    const w = d.getDay();
    if (w !== 0 && w !== 6) n++;
  }
  return n;
}

/** Tanggal hari ini (zona lokal) dalam format YYYY-MM-DD untuk <input type='date'>. */
export function hariIniISO(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const URUTAN: StatusCuti[] = ['diajukan', 'menunggu_surat_fisik', 'diproses_sudin', 'disetujui'];

/** Progres 5 langkah layar staf (C3/C5) dan detail. */
export function progresCuti(status: StatusCuti, staf: boolean): ProgressStep[] {
  if (status === 'dibatalkan')
    return [
      { label: 'Diajukan sekolah', state: 'done' },
      { label: 'Dibatalkan sekolah', state: 'done' }
    ];
  const anda = staf ? 'Anda' : undefined;
  const selesai = status === 'disetujui' || status === 'ditolak';
  const pos = selesai ? 4 : status === 'perlu_perbaikan' ? 1 : URUTAN.indexOf(status) + 1;
  const st = (i: number): ProgressStep['state'] =>
    selesai || i < pos ? 'done' : i === pos ? 'current' : 'todo';
  return [
    { label: 'Diajukan sekolah', state: 'done' },
    {
      label:
        status === 'perlu_perbaikan' ? 'Perbaikan berkas oleh sekolah' : 'Periksa berkas digital',
      note: pos === 1 ? (status === 'perlu_perbaikan' ? 'Sekolah' : anda) : undefined,
      state: st(1)
    },
    {
      label: 'Terima surat fisik & nota dinas',
      note: pos === 2 ? anda : undefined,
      state: st(2)
    },
    {
      label: 'Tanda tangan basah pejabat',
      note: 'Di luar sistem',
      state: pos >= 3 ? 'done' : 'todo'
    },
    {
      label: 'Catat keputusan',
      note: pos === 3 ? anda : undefined,
      state: selesai ? 'done' : pos === 3 ? 'current' : 'todo'
    }
  ];
}

export function namaGuru(c: Cuti) {
  return c.pendidik?.nama ?? '—';
}
