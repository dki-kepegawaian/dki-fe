import type { ProgressStep } from '@/components/teralur/ui';
import { rentang, tglPanjang } from '@/lib/format';
import { besok, hitungHariKerja, isoLokal } from '@/lib/hari-kerja';
import type { Cuti, JenisCuti, RiwayatCuti, StatusCuti } from './api/types';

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

/** Hari kerja yang sudah lewat sejak waktu tertentu sampai hari ini. */
export function hariKerjaSejak(iso: string | null | undefined, libur?: string[]): number {
  return iso ? hitungHariKerja(besok(isoLokal(new Date(iso))), hariIniISO(), libur) : 0;
}

/** Tanggal hari ini (zona lokal) dalam format YYYY-MM-DD untuk <input type='date'>. */
export const hariIniISO = () => isoLokal(new Date());

/** Cuti sakit tidak butuh nota dinas kecamatan. */
export const perluNotaDinas = (jenis: string) => jenis !== 'sakit';

/** Hanya KKI dan PPPK paruh waktu yang mengajukan cuti lewat Teralur. */
export const STATUS_BOLEH_CUTI = 'KKI,PPPK_PW';

const URUTAN: StatusCuti[] = ['diajukan', 'menunggu_surat_fisik', 'diproses_sudin', 'disetujui'];

/** Progres 5 langkah layar staf (C3/C5) dan detail. */
export function progresCuti(
  { status, jenis }: Pick<Cuti, 'status' | 'jenis'>,
  staf: boolean
): ProgressStep[] {
  if (status === 'dibatalkan')
    return [
      { label: 'Diajukan sekolah', state: 'done' },
      { label: 'Dibatalkan sekolah', state: 'done' }
    ];
  const anda = staf ? 'Anda' : 'Menunggu Sudin';
  const selesai = status === 'disetujui' || status === 'ditolak';
  const pos = selesai ? 4 : status === 'perlu_perbaikan' ? 1 : URUTAN.indexOf(status) + 1;
  const st = (i: number): ProgressStep['state'] =>
    selesai || i < pos ? 'done' : i === pos ? 'current' : 'todo';
  return [
    { label: 'Diajukan sekolah', state: 'done' },
    {
      label:
        status === 'perlu_perbaikan' ? 'Perbaikan berkas oleh sekolah' : 'Periksa berkas digital',
      note: pos === 1 ? (status === 'perlu_perbaikan' ? 'Menunggu sekolah' : anda) : undefined,
      state: st(1)
    },
    {
      label: perluNotaDinas(jenis) ? 'Terima surat fisik & nota dinas' : 'Terima surat fisik',
      note: pos === 2 ? (staf ? 'Anda' : 'Menunggu sekolah mengantar surat') : undefined,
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

/** Siapa yang sedang ditunggu dan apa langkahnya; tanpa `pihak` berarti pengajuan sudah berakhir. */
const POSISI_CUTI: Record<
  StatusCuti,
  { pihak?: 'Sekolah' | 'Sudin'; judul: string; langkah: string }
> = {
  diajukan: {
    pihak: 'Sudin',
    judul: 'Sudin memeriksa berkas digital',
    langkah:
      'Sekolah menyiapkan surat permohonan asli dan nota dinas kecamatan untuk diantar ke Sudin.'
  },
  perlu_perbaikan: {
    pihak: 'Sekolah',
    judul: 'Sekolah memperbaiki pengajuan',
    langkah: 'Penuhi catatan Sudin, lalu kirim ulang. Setelah itu Sudin memeriksa kembali.'
  },
  menunggu_surat_fisik: {
    pihak: 'Sekolah',
    judul: 'Sekolah mengantar surat fisik',
    langkah:
      'Antar surat permohonan asli dan nota dinas kecamatan ke Sudin dalam 3 hari kerja. Setelah diterima, Sudin meneruskannya ke pejabat.'
  },
  diproses_sudin: {
    pihak: 'Sudin',
    judul: 'Sudin meminta tanda tangan pejabat dan mencatat keputusan',
    langkah: 'Sekolah tidak perlu melakukan apa-apa. Notifikasi dikirim begitu ada keputusan.'
  },
  disetujui: {
    judul: 'Pengajuan selesai',
    langkah: 'Tidak ada yang perlu dilakukan. Surat izin ada di bagian Keputusan pejabat.'
  },
  ditolak: {
    judul: 'Pengajuan selesai',
    langkah: 'Alasannya ada di bagian Keputusan pejabat. Bila masih perlu, buat pengajuan baru.'
  },
  dibatalkan: {
    judul: 'Pengajuan dihentikan',
    langkah: 'Tidak ada yang perlu dilakukan. Bila masih perlu, buat pengajuan baru.'
  }
};

/** Posisi pengajuan; untuk cuti sakit tanpa menyebut nota dinas. */
export function posisiCuti(c: Pick<Cuti, 'status' | 'jenis'>) {
  const p = POSISI_CUTI[c.status];
  return perluNotaDinas(c.jenis)
    ? p
    : { ...p, langkah: p.langkah.replace(' dan nota dinas kecamatan', '') };
}

/** Kejadian di riwayat sebagai kalimat: siapa melakukan apa. */
export function kejadianCuti(
  h: Pick<RiwayatCuti, 'dari_status' | 'ke_status'>,
  jenis: string
): string {
  switch (h.ke_status as StatusCuti) {
    case 'diajukan':
      return h.dari_status ? 'Sekolah mengirim ulang pengajuan' : 'Sekolah mengajukan cuti';
    case 'perlu_perbaikan':
      return h.dari_status === 'menunggu_surat_fisik'
        ? 'Sudin mengembalikan pengajuan ke sekolah'
        : 'Sudin meminta perbaikan berkas';
    case 'menunggu_surat_fisik':
      return 'Sudin menyatakan berkas digital lengkap';
    case 'diproses_sudin':
      return perluNotaDinas(jenis)
        ? 'Sudin menerima surat fisik dan nota dinas'
        : 'Sudin menerima surat fisik';
    case 'disetujui':
      return 'Cuti disetujui pejabat';
    case 'ditolak':
      return 'Cuti ditolak pejabat';
    case 'dibatalkan':
      return 'Sekolah membatalkan pengajuan';
  }
}

export function namaGuru(c: Cuti) {
  return c.pendidik?.nama ?? '—';
}
