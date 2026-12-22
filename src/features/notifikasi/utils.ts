// Pemetaan tautan notifikasi backend → rute & modul frontend, plus nada ikon dari isi pesan.
import { Lu } from '@/components/icons';
import type { Notifikasi } from './api/types';

const SEGMEN: Record<string, { route: string; label: string }> = {
  cuti: { route: 'cuti', label: 'Cuti' },
  pensiun: { route: 'pensiun', label: 'Pensiun' },
  'kenaikan-pangkat': { route: 'kenaikan-pangkat', label: 'Kenaikan Pangkat' },
  kenaikan_pangkat: { route: 'kenaikan-pangkat', label: 'Kenaikan Pangkat' },
  disiplin: { route: 'disiplin', label: 'Sikap Disiplin' },
  dapodik: { route: 'dapodik', label: 'Layanan Dapodik' },
  'kinerja-p3k': { route: 'kinerja-p3k', label: 'Kinerja P3K PW' },
  kinerja: { route: 'kinerja-p3k', label: 'Kinerja P3K PW' },
  surat: { route: 'surat', label: 'Surat & Arsip' },
  arsip: { route: 'arsip', label: 'Surat & Arsip' },
  anjab: { route: 'anjab', label: 'Analisis Jabatan' }
};

/** "/cuti/<id>" → "/dashboard/cuti/<id>"; segmen modul backend dinormalkan ke rute menu. */
export function tautanKeRute(tautan?: string): string | null {
  // "/api/dokumen/<id>" adalah berkas, bukan rute: dibuka lewat apiOpen.
  if (!tautan || tautan.startsWith('/api/')) return null;
  if (tautan.startsWith('/dashboard')) return tautan;
  const [seg, ...rest] = tautan.replace(/^\/+/, '').split('/');
  const m = SEGMEN[seg];
  // Pengingat tenggat menulis "/anjab/<id>", padahal id-nya data Anjab sekolah.
  if (seg === 'anjab' && /^[0-9a-f-]{36}$/i.test(rest[0] ?? '')) rest.unshift('sekolah');
  return ['/dashboard', m?.route ?? seg, ...rest].filter(Boolean).join('/');
}

export function modulLabel(tautan?: string): string {
  const seg = tautan?.replace(/^\/+/, '').split('/')[0] ?? '';
  return SEGMEN[seg]?.label ?? 'Lainnya';
}

export type NadaNotif =
  | 'tindakan'
  | 'tanya'
  | 'selesai'
  | 'eksternal'
  | 'menunggu'
  | 'dokumen'
  | 'jadwal'
  | 'diproses'
  | 'ditolak';

export const NADA: Record<NadaNotif, { cls: string; Icon: typeof Lu.Clock3 }> = {
  tindakan: {
    cls: 'bg-st-tindakan-bg text-st-tindakan-fg',
    Icon: Lu.CircleAlert
  },
  tanya: {
    cls: 'bg-st-tindakan-bg text-st-tindakan-fg',
    Icon: Lu.CircleHelp
  },
  ditolak: { cls: 'bg-st-ditolak-bg text-st-ditolak-fg', Icon: Lu.X },
  selesai: {
    cls: 'bg-st-selesai-bg text-st-selesai-fg',
    Icon: Lu.CircleCheck
  },
  eksternal: { cls: 'bg-st-diproses-bg text-st-diproses-fg', Icon: Lu.Send },
  menunggu: { cls: 'bg-st-menunggu-bg text-st-menunggu-fg', Icon: Lu.Clock3 },
  dokumen: { cls: 'bg-st-draf-bg text-st-draf-fg', Icon: Lu.FileText },
  jadwal: { cls: 'bg-st-draf-bg text-st-draf-fg', Icon: Lu.CalendarDays },
  diproses: {
    cls: 'bg-st-diproses-bg text-st-diproses-fg',
    Icon: Lu.CircleEllipsis
  }
};

/** Nada ikon ditebak dari judul + pesan (backend tidak mengirim jenis notifikasi). */
export function nadaNotif(n: Pick<Notifikasi, 'judul' | 'pesan'>): NadaNotif {
  const t = `${n.judul} ${n.pesan}`.toLowerCase();
  if (/info tambahan|butuh info|pertanyaan/.test(t)) return 'tanya';
  if (/ditolak|dibatalkan/.test(t)) return 'ditolak';
  if (/perbaikan|tidak valid|terlewat|dikembalikan|belum dikirim|pengingat|lengkapi/.test(t))
    return 'tindakan';
  if (/bkd|diusulkan/.test(t)) return 'eksternal';
  if (/disetujui|diterima|selesai|ditetapkan|final|diarsipkan|terbit/.test(t)) return 'selesai';
  if (/tanda tangan|ditandatangani/.test(t)) return 'dokumen';
  if (/dibuka|diperpanjang|periode|tenggat/.test(t)) return 'jadwal';
  if (/menunggu|antar|jadwal/.test(t)) return 'menunggu';
  return 'diproses';
}

export const perluTindakan = (n: Notifikasi) => {
  const nada = nadaNotif(n);
  return nada === 'tindakan' || nada === 'tanya';
};

const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Selisih hari kalender dari hari ini (0 = hari ini). */
export function selisihHari(iso: string): number {
  return Math.round((startOf(new Date()) - startOf(new Date(iso))) / 86_400_000);
}

export type Grup = 'hari_ini' | 'kemarin' | 'minggu_ini' | 'lebih_lama';

export function grupNotif(iso: string): Grup {
  const d = selisihHari(iso);
  if (d <= 0) return 'hari_ini';
  if (d === 1) return 'kemarin';
  if (d < 7) return 'minggu_ini';
  return 'lebih_lama';
}

export const GRUP_LABEL: Record<Grup, string> = {
  hari_ini: 'Hari ini',
  kemarin: 'Kemarin',
  minggu_ini: 'Minggu ini',
  lebih_lama: 'Lebih lama'
};
