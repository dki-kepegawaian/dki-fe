import type { Api } from './api';
import { pdf, tanggal } from './data';

export const LOGBOOK = '/api/kinerja-p3k/logbook';

/** Bulan lalu (YYYY-MM): semua harinya sudah lewat. */
export function bulanLalu(): string {
  const [t, b] = tanggal().split('-').map(Number);
  return b === 1 ? `${t - 1}-12` : `${t}-${String(b - 1).padStart(2, '0')}`;
}

export const entri = (api: Api, pendidikId: string, ubah: Record<string, string> = {}) =>
  api.ok('operator', 'POST', LOGBOOK, {
    form: {
      pendidik_id: pendidikId,
      tanggal: `${bulanLalu()}-05`,
      kehadiran: 'hadir',
      uraian: 'Mengarsipkan berkas siswa',
      capaian: '30 berkas selesai',
      bukti: pdf('bukti.pdf'),
      ...ubah
    }
  });

export const ajukan = (api: Api, pendidikId: string, bulan = bulanLalu()) =>
  api.ok('operator', 'POST', `${LOGBOOK}/ajukan`, { json: { pendidik_id: pendidikId, bulan } });

export const bulanIsi = (api: Api, pendidikId: string, bulan = bulanLalu()) =>
  api.ok('operator', 'GET', LOGBOOK, { query: { pendidik_id: pendidikId, bulan } });
