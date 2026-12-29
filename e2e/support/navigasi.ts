// Penyiap data lintas modul lewat API, dipakai spec NAV, DASH, NOTIF, GURU, dan DAPODIK.
import { type Locator, type Page, expect } from '@playwright/test';
import type { Api, Sesi } from './api';
import { NPSN, hariKerja, pdf, tanggal, unik } from './data';

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- bentuk respons beragam per modul */
type Data = any;

/** Operator baru beserta sesinya, supaya test tidak bergantung pada akun demo. */
export async function buatOperator(api: Api, npsn: string, ubah: Record<string, unknown> = {}) {
  const akun = await api.akun('operator_sekolah', {
    sekolah_id: await api.sekolahId(npsn),
    ...ubah
  });
  return { akun, sesi: await api.login(akun.email, akun.password) };
}

/** Staf baru di Sudin pemilik sekolah `npsn`; notifikasinya hanya berisi kejadian sesudah dibuat. */
export async function buatStaf(api: Api, npsn: string) {
  const [s] = await api.ok('admin', 'GET', '/api/sekolah', { query: { search: npsn } });
  const akun = await api.akun('staf_sudin', { sudin_id: s.sudin_id });
  return { akun, sesi: await api.login(akun.email, akun.password) };
}

/** Guru yang boleh cuti: hanya KKI dan PPPK paruh waktu. */
export const guruCuti = (api: Api, npsn: string, ubah: Record<string, unknown> = {}) =>
  api.guru(npsn, { status_kepegawaian: 'KKI', pangkat: '', golongan: '', ...ubah });

/** Sekolah Jakarta Selatan: hanya dipakai spec ini, jadi antreannya terpisah dari Jakarta Barat. */
export const JS = NPSN.smpn1Js;

export function buatCuti(api: Api, op: Sesi | 'operator', pendidikId: string, hari?: string) {
  const mulai = hari ?? hariKerja(20);
  return api.ok(op, 'POST', '/api/cuti', {
    form: {
      pendidik_id: pendidikId,
      jenis: 'sakit',
      tanggal_mulai: mulai,
      tanggal_selesai: mulai,
      alasan: 'Uji e2e',
      disetujui_kepsek: true,
      berkas: pdf('permohonan.pdf')
    }
  });
}

/** Staf mengembalikan cuti ke sekolah. */
export const kembalikanCuti = (api: Api, staf: 'staf' | 'stafJs' | Sesi, id: string) =>
  api.ok(staf, 'POST', `/api/cuti/${id}/periksa`, {
    json: { berkas_lengkap: false, berkas_terbaca: true, catatan: 'Lampiran kurang' }
  });

export const perbaikiCuti = (api: Api, op: Sesi | 'operator', id: string) =>
  api.ok(op, 'POST', `/api/cuti/${id}/perbaikan`, { form: { berkas: pdf('perbaikan.pdf') } });

async function berkasPersyaratan(
  api: Api,
  op: Sesi | 'operator',
  modul: 'pensiun' | 'kenaikan-pangkat'
) {
  const syarat: Data[] =
    modul === 'pensiun'
      ? await api.ok(op, 'GET', '/api/pensiun/persyaratan')
      : (await api.ok(op, 'GET', '/api/kenaikan-pangkat/pengaturan')).persyaratan.filter(
          (s: Data) => s.tipe === 'berkas'
        );
  const berkas: Record<string, string> = {};
  for (const s of syarat)
    berkas[s.kode] = (
      await api.ok(op, 'POST', `/api/${modul}/berkas`, { form: { berkas: pdf(`${s.kode}.pdf`) } })
    ).id;
  return berkas;
}

export async function buatPensiun(api: Api, op: Sesi | 'operator', pendidikId: string) {
  const tahun = Number(tanggal().slice(0, 4)) + 1;
  return api.ok(op, 'POST', '/api/pensiun', {
    json: {
      pendidik_id: pendidikId,
      jenis: 'atas_permintaan_sendiri',
      tmt_pensiun: `${tahun}-06-01`,
      pernyataan_diperiksa: true,
      berkas: await berkasPersyaratan(api, op, 'pensiun')
    }
  });
}

export async function buatKp(api: Api, op: Sesi | 'operator', pendidikId: string) {
  return api.ok(op, 'POST', '/api/kenaikan-pangkat', {
    json: {
      pendidik_id: pendidikId,
      berkas: await berkasPersyaratan(api, op, 'kenaikan-pangkat')
    }
  });
}

export const buatDisiplin = (api: Api, pendidikId: string) =>
  api.ok('staf', 'POST', '/api/disiplin', {
    form: {
      pendidik_id: pendidikId,
      jenis_pelanggaran: 'ketidakhadiran',
      uraian: 'Rekap presensi uji e2e.',
      kronologi: JSON.stringify([{ tanggal: tanggal(-3), kejadian: 'Tidak hadir' }]),
      pernyataan: true,
      bukti_awal: pdf('rekap.pdf')
    }
  });

export const REVISI = {
  nama_operator_lama: 'Operator Lama',
  nama_operator_baru: 'Operator Baru',
  nik_operator_baru: '3173050101900008',
  email_operator_baru: 'operator.baru@example.com'
};

export const buatTiket = (
  api: Api,
  op: Sesi | 'operator',
  jenis: 'lainnya' | 'revisi_akun_operator' = 'lainnya'
) =>
  api.ok(op, 'POST', '/api/dapodik', {
    form: {
      jenis,
      uraian: 'Uji e2e',
      ...(jenis === 'revisi_akun_operator'
        ? { isian: JSON.stringify(REVISI), lampiran: [pdf('sk.pdf'), pdf('surat.pdf')] }
        : {})
    }
  });

export const tinjauTiket = (
  api: Api,
  staf: 'staf' | 'stafJs' | Sesi,
  id: string,
  keputusan: 'selesai' | 'perlu_info_tambahan' = 'selesai'
) =>
  api.ok(staf, 'POST', `/api/dapodik/${id}/tinjau`, {
    json: { keputusan, catatan: 'Catatan uji e2e' }
  });

export const guruPw = (api: Api, npsn: string) =>
  api.guru(npsn, {
    status_kepegawaian: 'PPPK_PW',
    nip: null,
    pangkat: '',
    golongan: '',
    jabatan: 'Guru Kelas'
  });

export const buatKinerja = (api: Api, op: Sesi | 'operator', pendidikId: string) =>
  api.ok(op, 'POST', '/api/kinerja-p3k', {
    json: {
      pendidik_id: pendidikId,
      tahun: Number(tanggal().slice(0, 4)),
      semester: 1,
      nilai: {}
    }
  });

export const buatArsip = (api: Api, op: Sesi | 'operator', pendidikId: string) =>
  api.ok(op, 'POST', '/api/arsip', {
    form: {
      pendidik_id: pendidikId,
      kategori: 'ijazah',
      jenis_dokumen: unik('Ijazah'),
      berkas: pdf('ijazah.pdf')
    }
  });

/** Body PUT /api/pendidik dari respons GET (semua kolom harus dikirim ulang). */
export function badanGuru(g: Data, ubah: Record<string, unknown> = {}) {
  return {
    sekolah_id: g.sekolah?.id ?? g.sekolah_id,
    nama: g.nama,
    nip: g.nip,
    status_kepegawaian: g.status_kepegawaian,
    pangkat: g.pangkat,
    golongan: g.golongan,
    jabatan: g.jabatan,
    ...ubah
  };
}

/** Antrean dipakai bersama, jadi barisnya bisa berada di halaman mana pun. */
export async function cariBerhalaman(page: Page, baris: Locator) {
  const berikut = page.getByRole('button', { name: 'Berikutnya' });
  const judul = page.getByRole('row').nth(1);
  await expect(judul).toBeVisible();
  while (!(await baris.isVisible()) && (await berikut.isVisible()) && (await berikut.isEnabled())) {
    const sebelum = await judul.innerText();
    await berikut.click();
    await expect(judul).not.toHaveText(sebelum, { useInnerText: true });
  }
  await expect(baris).toBeVisible();
}
