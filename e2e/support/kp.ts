import type { Api, Pelaku } from './api';
import { pdf, tanggal } from './data';

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- bentuk respons API */
type Data = any;

/** 6 berkas persyaratan: kode API dan label di layar, urut seperti backend. */
export const BERKAS_KP = {
  sk_pangkat_terakhir: 'SK pangkat terakhir',
  skp_2_tahun: 'SKP 2 tahun terakhir',
  pak: 'PAK (Penetapan Angka Kredit)',
  ijazah_transkrip: 'Ijazah & transkrip terakhir',
  sertifikat_pendidik: 'Sertifikat pendidik atau surat keterangan belum bersertifikat pendidik',
  pengantar_kepsek: 'Surat pengantar kepala sekolah'
} as const;
export type KodeKP = keyof typeof BERKAS_KP;
export const KODE_KP = Object.keys(BERKAS_KP) as KodeKP[];

export async function unggahKP(api: Api, operator: Pelaku = 'operator') {
  const peta: Record<string, string> = {};
  for (const k of KODE_KP)
    peta[k] = (
      await api.ok(operator, 'POST', '/api/kenaikan-pangkat/berkas', {
        form: { berkas: pdf(`${k}.pdf`) }
      })
    ).id;
  return peta;
}

export async function ajukanKP(
  api: Api,
  pendidikId: string,
  operator: Pelaku = 'operator'
): Promise<Data> {
  return api.ok(operator, 'POST', '/api/kenaikan-pangkat', {
    json: { pendidik_id: pendidikId, berkas: await unggahKP(api, operator) }
  });
}

export const verifikasiKP = (api: Api, id: string) =>
  api.ok('staf', 'POST', `/api/kenaikan-pangkat/${id}/verifikasi`, {
    json: { penilaian: KODE_KP.map((jenis) => ({ jenis, valid: true })) }
  });

export const formKirim = (ids: string[], tgl = tanggal(-1)) => ({
  ids,
  nomor_surat_pengantar: '0045/KP.02.03/E2E',
  tanggal_kirim: tgl
});

export const kirimKP = (api: Api, ids: string[]) =>
  api.ok('staf', 'POST', '/api/kenaikan-pangkat/kirim-bkd', { form: formKirim(ids) });

export const formSK = (tgl = tanggal(-1)) => ({
  nomor_sk: 'KP.1342/BKD/E2E',
  tanggal_sk: tgl,
  tmt_pangkat: tgl,
  sk: pdf('sk-kp.pdf')
});
