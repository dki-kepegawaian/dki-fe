import type { Api, Pelaku } from './api';
import { type Berkas, pdf, tanggal } from './data';

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- bentuk respons API */
type Data = any;

/** 14 berkas persyaratan guru menikah: kode API dan label di layar, urut seperti backend. */
export const BERKAS_PENSIUN = {
  sk_cpns: 'SK CPNS',
  sk_pns: 'SK PNS',
  sk_kp_terakhir: 'SK kenaikan pangkat terakhir',
  karpeg: 'Kartu Pegawai (Karpeg)',
  skp_terakhir: 'SKP tahun terakhir',
  dpcp: 'DPCP (Data Perorangan Calon Penerima Pensiun)',
  ktp: 'KTP',
  kartu_keluarga: 'Kartu Keluarga',
  akta_nikah: 'Akta nikah',
  karsu_karis: 'Karsu / Karis',
  npwp: 'NPWP',
  sp_tidak_hukdis: 'Surat pernyataan tidak pernah dijatuhi hukuman disiplin',
  sp_tidak_pidana: 'Surat pernyataan tidak sedang menjalani proses pidana',
  pengantar_skpd: 'Surat pengantar SKPD'
} as const;
/** Pengganti akta nikah dan Karsu/Karis menurut status pernikahan. */
export const BERKAS_NIKAH = {
  sp_belum_menikah: 'Surat pernyataan belum menikah',
  akta_cerai: 'Akta cerai',
  akta_kematian_pasangan: 'Akta kematian pasangan'
} as const;
export type KodePensiun = keyof typeof BERKAS_PENSIUN | keyof typeof BERKAS_NIKAH;
export const LABEL_PENSIUN: Record<KodePensiun, string> = { ...BERKAS_PENSIUN, ...BERKAS_NIKAH };
export const KODE_PENSIUN = Object.keys(BERKAS_PENSIUN) as (keyof typeof BERKAS_PENSIUN)[];

export const STATUS_NIKAH = {
  belum_menikah: 'Belum menikah',
  cerai: 'Cerai',
  pasangan_meninggal: 'Pasangan meninggal'
} as const;
export type StatusNikah = keyof typeof STATUS_NIKAH;

const PENGGANTI_NIKAH: Record<StatusNikah, KodePensiun[]> = {
  belum_menikah: ['sp_belum_menikah'],
  cerai: ['akta_cerai'],
  pasangan_meninggal: ['akta_nikah', 'akta_kematian_pasangan']
};

/** Berkas wajib menurut status pernikahan, urut seperti backend. */
export const kodeUntuk = (status: StatusNikah): KodePensiun[] =>
  KODE_PENSIUN.flatMap((k): KodePensiun[] =>
    k === 'akta_nikah' ? PENGGANTI_NIKAH[status] : k === 'karsu_karis' ? [] : [k]
  );

export const unggahPensiun = (api: Api, berkas: Berkas, operator: Pelaku = 'operator') =>
  api.ok(operator, 'POST', '/api/pensiun/berkas', { form: { berkas } });

/** Unggah tiap jenis; mengembalikan peta kode → id dokumen. */
export async function unggahSemua(
  api: Api,
  kode: readonly KodePensiun[] = KODE_PENSIUN,
  operator: Pelaku = 'operator',
  nama: (k: KodePensiun) => string = (k) => `${k}.pdf`
): Promise<Record<string, string>> {
  const peta: Record<string, string> = {};
  for (const k of kode) peta[k] = (await unggahPensiun(api, pdf(nama(k)), operator)).id;
  return peta;
}

export const bodiPensiun = (pendidikId: string, berkas: Record<string, string>) => ({
  pendidik_id: pendidikId,
  jenis: 'batas_usia',
  pernyataan_diperiksa: true,
  berkas
});

export async function ajukanPensiun(api: Api, pendidikId: string): Promise<Data> {
  return api.ok('operator', 'POST', '/api/pensiun', {
    json: bodiPensiun(pendidikId, await unggahSemua(api))
  });
}

/** Staf menilai semua berkas; `ditolak` berisi kode → alasan. */
export const verifikasiPensiun = (
  api: Api,
  id: string,
  ditolak: Partial<Record<KodePensiun, string>> = {},
  kode: readonly KodePensiun[] = KODE_PENSIUN
) =>
  api.ok('staf', 'POST', `/api/pensiun/${id}/verifikasi`, {
    json: {
      penilaian: kode.map((jenis) => ({
        jenis,
        valid: !ditolak[jenis],
        catatan: ditolak[jenis] ?? ''
      }))
    }
  });

export const kirimBkdPensiun = (api: Api, id: string, tgl = tanggal(-1)) =>
  api.ok('staf', 'POST', `/api/pensiun/${id}/kirim-bkd`, {
    form: { nomor_surat_pengantar: '800/BKD/E2E', tanggal_kirim: tgl }
  });
