import type { Api } from './api';
import { NPSN, hariKerja, pdf, tanggal } from './data';

export const CEK_LENGKAP = {
  identitas_sesuai: true,
  kronologi_jelas: true,
  bukti_memadai: true,
  dalam_kewenangan: true
};

export const REKOMENDASI = {
  ringkasan_fakta: '12 hari kerja tanpa keterangan.',
  dugaan_terbukti: 'Tidak hadir tanpa keterangan 10 hari kerja',
  dasar_hukum: 'PP 94/2021 ketentuan kehadiran',
  tingkat: 'ringan',
  jenis_hukuman: 'teguran_tertulis',
  justifikasi: 'Pegawai kooperatif.'
};

const URUT = [
  'registrasi',
  'pemeriksaan',
  'menunggu_keputusan',
  'sanksi_ditetapkan',
  'tindak_lanjut'
] as const;
export type Tahap = (typeof URUT)[number] | 'perlu_kelengkapan';

export function isianLaporan(pendidikId: string, ubah: Record<string, string> = {}) {
  return {
    pendidik_id: pendidikId,
    jenis_pelanggaran: 'ketidakhadiran',
    uraian: 'Rekap presensi: 12 hari kerja tanpa keterangan.',
    kronologi: JSON.stringify([{ tanggal: tanggal(-10), kejadian: 'Tidak hadir' }]),
    pernyataan: 'true',
    bukti_awal: pdf('rekap-presensi.pdf'),
    ...ubah
  };
}

export const verifikasi = (api: Api, id: string, keputusan: string, ubah = {}) =>
  api.ok('staf', 'POST', `/api/disiplin/${id}/verifikasi`, {
    json: { keputusan, ...CEK_LENGKAP, ...ubah }
  });

export const pemeriksaan = (api: Api, id: string, lengkap = true) =>
  api.ok('staf', 'POST', `/api/disiplin/${id}/pemeriksaan`, {
    form: {
      nomor_surat_panggilan: 'e-0412/KP.03.02',
      waktu_pemeriksaan: `${tanggal(-1)}T09:00`,
      ringkasan_pemeriksaan: 'Pegawai mengakui.',
      bap: pdf('bap.pdf'),
      ...(lengkap ? { tanggapan_pegawai: pdf('tanggapan.pdf') } : {})
    }
  });

export const detail = (api: Api, id: string) => api.ok('staf', 'GET', `/api/disiplin/${id}`);

/** Kasus baru untuk guru baru, dimajukan lewat API sampai `tahap`. */
export async function kasus(
  api: Api,
  tahap: Tahap = 'registrasi',
  { guru: ubahGuru = {}, rekomendasi = {} as Record<string, string> } = {}
) {
  const guru = await api.guru(NPSN.smpn45, ubahGuru);
  const { id, nomor, pin } = await api.ok('operator', 'POST', '/api/disiplin', {
    form: isianLaporan(guru.id)
  });
  const hasil = { guru, id: id as string, nomor: nomor as string, pin: pin as string };
  if (tahap === 'perlu_kelengkapan') {
    await verifikasi(api, id, 'perlu_kelengkapan', {
      bukti_memadai: false,
      catatan: 'Rekap presensi bertanda tangan.',
      batas_kelengkapan: hariKerja(12)
    });
    return hasil;
  }
  const sampai = URUT.indexOf(tahap);
  if (sampai >= 1) await verifikasi(api, id, 'layak');
  if (sampai >= 2) {
    await pemeriksaan(api, id);
    await api.ok('staf', 'POST', `/api/disiplin/${id}/rekomendasi`, {
      json: { ...REKOMENDASI, ...rekomendasi }
    });
  }
  if (sampai >= 3)
    await api.ok('pimpinan', 'POST', `/api/disiplin/${id}/keputusan`, {
      json: { keputusan: 'setujui' }
    });
  if (sampai >= 4)
    await api.ok('staf', 'POST', `/api/disiplin/${id}/catat-keputusan`, {
      form: {
        nomor_keputusan: `e-${nomor}`,
        tanggal_keputusan: tanggal(),
        salinan_keputusan: pdf('sk.pdf')
      }
    });
  return hasil;
}
