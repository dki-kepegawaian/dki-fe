import { inflateSync } from 'node:zlib';
import type { Api, Pelaku } from './api';
import { NPSN, tanggal } from './data';

export const JENIS_SURAT = {
  tunjangan: ['Surat keterangan tunjangan', 'SURAT KETERANGAN'],
  aktif_mengajar: ['Surat keterangan aktif mengajar', 'SURAT KETERANGAN'],
  pengantar_kenaikan_pangkat: ['Surat pengantar kenaikan pangkat', 'SURAT PENGANTAR'],
  izin_cuti: ['Surat izin cuti', 'SURAT IZIN CUTI'],
  pengantar_pensiun: ['Surat pengantar pensiun', 'SURAT PENGANTAR']
} as const;

export const isianSurat = (pendidikId: string, ubah: Record<string, unknown> = {}) => ({
  jenis: 'aktif_mengajar',
  pendidik_id: pendidikId,
  perihal: 'Keterangan aktif mengajar',
  tanggal_surat: tanggal(),
  ...ubah
});

/** Draf untuk guru baru; `dokumen`/`final` memajukan statusnya lewat API. */
export async function buatSurat(
  api: Api,
  sampai: 'draf' | 'menunggu_ttd' = 'draf',
  ubah: Record<string, unknown> = {},
  pelaku: Pelaku = 'staf'
) {
  const guru = await api.guru(NPSN.smpn45);
  const surat = await api.ok(pelaku, 'POST', '/api/surat', { json: isianSurat(guru.id, ubah) });
  if (sampai === 'menunggu_ttd')
    await api.ok(pelaku, 'POST', `/api/surat/${surat.id}/buat-dokumen`);
  return { guru, id: surat.id as string, nomor: surat.nomor as string };
}

/** Teks yang tercetak di PDF buatan server (fpdf, font inti, aliran Flate). */
export function teksPdf(pdf: Buffer): string {
  const isi = pdf.toString('latin1');
  let teks = '';
  for (const m of isi.matchAll(/stream\r?\n([\s\S]*?)\nendstream/g)) {
    let aliran: string;
    try {
      aliran = inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1');
    } catch {
      aliran = m[1];
    }
    for (const t of aliran.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g))
      teks += t[1].replace(/\\(.)/g, '$1') + '\n';
  }
  return teks;
}
