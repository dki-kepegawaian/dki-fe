import type { Api } from './api';
import { NPSN, pdf, tanggal } from './data';

export const PARAMETER = [
  ['berorientasi_pelayanan', 'Berorientasi Pelayanan'],
  ['akuntabel', 'Akuntabel'],
  ['kompeten', 'Kompeten'],
  ['harmonis', 'Harmonis'],
  ['loyal', 'Loyal'],
  ['adaptif', 'Adaptif'],
  ['kolaboratif', 'Kolaboratif']
] as const;

/** Nilai untuk n parameter pertama. */
export const nilai = (angka: number[]) =>
  Object.fromEntries(angka.map((v, i) => [PARAMETER[i][0], v]));
export const TUJUH_EMPAT = nilai([4, 4, 4, 4, 4, 4, 4]);

export function periodeKini() {
  const [tahun, bulan] = tanggal().split('-').map(Number);
  return { tahun, semester: bulan >= 7 ? 2 : 1 };
}

export const pegawaiBaru = (api: Api, ubah: Record<string, unknown> = {}) =>
  api.guru(NPSN.smpn45, {
    status_kepegawaian: 'PPPK_PW',
    nip: undefined,
    jabatan: 'Tenaga Administrasi',
    ...ubah
  });

export async function penilaian(
  api: Api,
  sampai: 'draf' | 'menunggu_ttd' | 'final' = 'draf',
  o: {
    pendidik?: { id: string; nama: string };
    periode?: { tahun: number; semester: number };
    nilai?: Record<string, number>;
  } = {}
) {
  const pegawai = o.pendidik ?? (await pegawaiBaru(api));
  const p = await api.ok('operator', 'POST', '/api/kinerja-p3k', {
    json: {
      pendidik_id: pegawai.id,
      ...(o.periode ?? periodeKini()),
      nilai: o.nilai ?? TUJUH_EMPAT
    }
  });
  if (sampai !== 'draf') await api.ok('operator', 'POST', `/api/kinerja-p3k/${p.id}/dokumen`);
  if (sampai === 'final')
    await api.ok('staf', 'POST', `/api/kinerja-p3k/${p.id}/final`, {
      form: { berkas: pdf('ttd.pdf'), ttd_jelas: true, data_sesuai: true }
    });
  return { pegawai, id: p.id as string, nomor: p.nomor as string };
}

export const detail = (api: Api, id: string) => api.ok('operator', 'GET', `/api/kinerja-p3k/${id}`);
