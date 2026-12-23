import type { Api, Pelaku } from './api';
import { type Berkas, hariKerja, pdf, tanggal } from './data';

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- bentuk respons API */
type Data = any;

export type TahapCuti = 'diajukan' | 'menunggu_surat_fisik' | 'diproses_sudin';

/** Hari Senin kedua Februari tahun depan: masa depan, dan 13 hari kerja sesudahnya bebas libur (2027). */
export const senin = () => hariKerjaSenin(`${new Date().getFullYear() + 1}-02-08`);

function hariKerjaSenin(dari: string): string {
  const d = new Date(`${dari}T00:00:00Z`);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export interface IsiCuti {
  jenis?: string;
  mulai?: string;
  selesai?: string;
  alasan?: string;
  berkas?: Berkas;
}

/** Field multipart POST /api/cuti; bawaan: cuti tahunan 3 hari kerja. */
export function formCuti(pendidikId: string, o: IsiCuti = {}) {
  const mulai = o.mulai ?? senin();
  return {
    pendidik_id: pendidikId,
    jenis: o.jenis ?? 'tahunan',
    tanggal_mulai: mulai,
    tanggal_selesai: o.selesai ?? hariKerja(2, mulai),
    alasan: o.alasan ?? 'Keperluan keluarga',
    disetujui_kepsek: true,
    berkas: o.berkas ?? pdf('surat-permohonan.pdf')
  };
}

export const periksaCuti = (api: Api, id: string, staf: Pelaku = 'staf') =>
  api.ok(staf, 'POST', `/api/cuti/${id}/periksa`, {
    json: { berkas_lengkap: true, berkas_terbaca: true }
  });

export const terimaSurat = (api: Api, ids: string[], staf: Pelaku = 'staf') =>
  api.ok(staf, 'POST', '/api/cuti/terima-surat-fisik', {
    json: { cuti_ids: ids, tanggal_diterima: tanggal(-1), nota_dinas_ada: true }
  });

/** Ajukan cuti lewat API, lalu majukan sampai tahap yang diminta. */
export async function ajukanCuti(
  api: Api,
  pendidikId: string,
  tahap: TahapCuti = 'diajukan',
  o: IsiCuti = {}
): Promise<Data> {
  const c = await api.ok('operator', 'POST', '/api/cuti', { form: formCuti(pendidikId, o) });
  if (tahap !== 'diajukan') await periksaCuti(api, c.id);
  if (tahap === 'diproses_sudin') await terimaSurat(api, [c.id]);
  return c;
}

/** Notifikasi pelaku yang pesannya menyebut nomor pengajuan. */
export async function notifikasi(api: Api, pelaku: Pelaku, nomor: string): Promise<string[]> {
  const d = await api.ok(pelaku, 'GET', '/api/notifikasi', { query: { per_page: 100 } });
  return d.filter((n: Data) => n.pesan.includes(nomor)).map((n: Data) => n.judul);
}
