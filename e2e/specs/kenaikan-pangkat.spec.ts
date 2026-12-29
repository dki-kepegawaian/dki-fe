import type { Locator } from '@playwright/test';
import { HalamanKP } from '../pages/kenaikan-pangkat';
import { HalamanMasuk } from '../pages/masuk';
import type { Api } from '../support/api';
import { NPSN, pdf, tanggal, unik } from '../support/data';
import { notifikasi } from '../support/cuti';
import {
  ajukanKP,
  BERKAS_KP,
  formKirim,
  formSK,
  KODE_KP,
  kirimKP,
  unggahKP,
  verifikasiKP
} from '../support/kp';
import { bulanTahun } from '../../src/lib/format';
import { expect, test } from '../support/test';

const POST_KP = /\/api\/kenaikan-pangkat$/;

/** Guru PNS III/a yang sudah lebih dari 4 tahun di golongannya. */
const guruKP = (api: Api, ubah: Record<string, unknown> = {}, npsn: string = NPSN.smpn45) =>
  api.guru(npsn, { tmt_golongan: '2018-04-01', ...ubah });

const perkiraan = (api: Api, pendidikId: string) =>
  api.ok('operator', 'GET', '/api/kenaikan-pangkat/perkiraan', {
    query: { pendidik_id: pendidikId }
  });

const detail = (api: Api, id: string) => api.ok('staf', 'GET', `/api/kenaikan-pangkat/${id}`);

/** Usulan yang sudah diusulkan ke BKD. */
async function diusulkan(api: Api) {
  const guru = await guruKP(api);
  const k = await ajukanKP(api, guru.id);
  await verifikasiKP(api, k.id);
  await kirimKP(api, [k.id]);
  return { guru, k };
}

/** Peta jenis berkas → id dokumen. */
const dok = (d: { berkas: { jenis: string; dokumen: { id: string } }[] }) =>
  Object.fromEntries(d.berkas.map((b) => [b.jenis, b.dokumen.id]));

async function isiAlasan(api: Api, m: HalamanKP, panjang: number) {
  const k = await ajukanKP(api, (await guruKP(api)).id);
  await m.bukaDetail(k.id, 'Verifikasi berkas kenaikan pangkat');
  await m.nilaiSemua(['pak']);
  await m.alasan().fill('a'.repeat(panjang));
  await m.tombol('Kirim catatan perbaikan').click();
  return k;
}

async function tabKe(m: HalamanKP, tujuan: Locator) {
  for (let i = 0; i < 60; i++) {
    if (await tujuan.evaluate((el) => el === document.activeElement)) return;
    await m.page.keyboard.press('Tab');
  }
  await expect(tujuan).toBeFocused();
}

test.describe('Kenaikan Pangkat', () => {
  test('KP-POS-01 alur lengkap', { tag: '@e2e' }, async ({ api, masuk }) => {
    test.slow();
    const guru = await guruKP(api);
    const operator = new HalamanKP(await masuk('operator'));
    await operator.bukaAjukan();
    await operator.cari(guru.nip);
    await expect(operator.page.getByText('Data ditemukan · diisi otomatis')).toBeVisible();
    await operator.unggahSemua();
    const dibuat = operator.page.waitForResponse(
      (r) => POST_KP.test(r.url()) && r.request().method() === 'POST'
    );
    await operator.ajukan.click();
    const k = (await (await dibuat).json()).data;
    await expect(operator.toast('Pengajuan kenaikan pangkat terkirim')).toBeVisible();

    const staf = new HalamanKP(await masuk('staf'));
    await staf.bukaDetail(k.id, 'Verifikasi berkas kenaikan pangkat');
    await staf.nilaiSemua();
    await staf.tombol('Tandai terverifikasi').click();
    await staf.tombol('Ya, tandai terverifikasi').click();
    await expect(staf.toast('Berkas terverifikasi')).toBeVisible();

    await staf.bukaKirim();
    await staf.pilihUsulan([k.nomor]);
    await staf.isian('Nomor surat pengantar').fill(unik('0045/KP'));
    await staf.isiTanggal(staf.isian('Tanggal kirim'), tanggal(-1));
    await staf.tombol('Catat pengiriman (1)').click();
    await staf.tombol('Ya, catat pengiriman').click();
    await expect(staf.toast('1 usulan dikirim ke BKD')).toBeVisible();

    await staf.bukaDetail(k.id, 'Unggah SK kenaikan pangkat');
    const nomorSk = unik('KP.1342/BKD');
    await staf.isian('Nomor SK').fill(nomorSk);
    await staf.isiTanggal(staf.isian('Tanggal SK'), tanggal(-1));
    await staf.isiTanggal(staf.isian('TMT pangkat baru'), tanggal(-1));
    await staf.page.locator('input[type=file]').setInputFiles(pdf('sk-kp.pdf'));
    await staf.tombol('Simpan SK & perbarui pangkat').click();
    await staf.tombol('Ya, simpan dan perbarui').click();
    await expect(staf.toast('SK tersimpan, pangkat diperbarui')).toBeVisible();
    await expect(staf.page.getByText('Selesai', { exact: true }).first()).toBeVisible();

    expect(await api.ok('staf', 'GET', `/api/pendidik/${guru.id}`)).toMatchObject({
      golongan: 'III/b',
      pangkat: 'Penata Muda Tk. I',
      tmt_golongan: expect.stringContaining(tanggal(-1))
    });
    const arsip = await api.ok('staf', 'GET', '/api/arsip', { query: { pendidik_id: guru.id } });
    expect(arsip.map((a: { nomor: string }) => a.nomor)).toContain(nomorSk);
    await staf.buka(`/dashboard/pendidik/${guru.id}`);
    await expect(staf.page.getByText('III/b', { exact: true }).first()).toBeVisible();
  });

  test(
    'KP-POS-02 ajukan dari daftar guru memenuhi syarat',
    { tag: '@sanity' },
    async ({ api, masuk }) => {
      const guru = await guruKP(api);
      const m = new HalamanKP(await masuk('operator'));
      await m.bukaBeranda();
      await m.baris(guru.nama).getByRole('link', { name: 'Buat pengajuan' }).click();
      await expect(m.judul('Buat pengajuan kenaikan pangkat')).toBeVisible();
      await expect(m.nip).toHaveValue(new RegExp(guru.nip.split('').join('\\s*')));
      await m.unggahSemua();
      await m.ajukan.click();
      await expect(m.toast('Pengajuan kenaikan pangkat terkirim')).toContainText(/KP-\d{4}-\d{4,}/);
      await expect(m.page).toHaveURL(/\/kenaikan-pangkat\/[0-9a-f-]{36}$/);
      await expect(m.page.getByText('Diajukan', { exact: true }).first()).toBeVisible();
    }
  );

  test(
    'KP-POS-03 kirim beberapa usulan dalam satu batch',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const satu = await ajukanKP(api, (await guruKP(api)).id);
      const dua = await ajukanKP(api, (await guruKP(api, {}, NPSN.rawaBuaya)).id, 'operatorSd');
      for (const k of [satu, dua]) await verifikasiKP(api, k.id);

      const m = new HalamanKP(await masuk('staf'));
      await m.bukaKirim();
      await m.pilihUsulan([satu.nomor, dua.nomor]);
      await m.isian('Nomor surat pengantar').fill(unik('0046/KP'));
      await m.isiTanggal(m.isian('Tanggal kirim'), tanggal(-1));
      await m.tombol('Catat pengiriman (2)').click();
      await m.tombol('Ya, catat pengiriman').click();
      await expect(m.toast('2 usulan dikirim ke BKD')).toBeVisible();

      for (const k of [satu, dua])
        expect((await detail(api, k.id)).status).toBe('diusulkan_ke_bkd');
      const judul = 'Usulan kenaikan pangkat dikirim ke BKD';
      expect(await notifikasi(api, 'operator', satu.nomor)).toContain(judul);
      expect(await notifikasi(api, 'operatorSd', dua.nomor)).toContain(judul);
    }
  );

  test('KP-POS-04 simpan dan pulihkan draf', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await guruKP(api);
    const awal = await masuk('operator');
    let m = new HalamanKP(awal);
    await m.bukaAjukan();
    await m.cari(guru.nip);
    await expect(m.page.getByText('Data ditemukan · diisi otomatis')).toBeVisible();
    for (const k of KODE_KP.slice(0, 3)) await m.unggahKe(k);
    await m.tombol('Simpan draf').click();
    await expect(m.toast('Draf tersimpan')).toContainText('3 dari 6 berkas wajib');

    m = new HalamanKP(await awal.context().newPage());
    await awal.close();
    await m.bukaAjukan();
    await expect(m.page.getByText(guru.nama)).toBeVisible();
    await expect(m.page.getByText('3 dari 6 berkas wajib siap')).toBeVisible();
    for (const k of KODE_KP.slice(0, 3)) await expect(m.slot(k)).toContainText(`${k}.pdf`);
  });

  test('KP-POS-05 perbaikan berkas', { tag: '@regression' }, async ({ api, masuk }) => {
    const k = await ajukanKP(api, (await guruKP(api)).id);
    const lama = await detail(api, k.id);

    const staf = new HalamanKP(await masuk('staf'));
    await staf.bukaDetail(k.id, 'Verifikasi berkas kenaikan pangkat');
    await staf.nilaiSemua(['pak']);
    await staf.alasan().fill('PAK belum ditandatangani');
    await staf.tombol('Kirim catatan perbaikan').click();
    await staf.tombol('Ya, kirim catatan').click();
    await expect(staf.toast('Catatan perbaikan terkirim')).toBeVisible();

    const operator = new HalamanKP(await masuk('operator'));
    await operator.bukaDetail(k.id, 'Status kenaikan pangkat');
    await expect(operator.page.getByText('PAK belum ditandatangani').first()).toBeVisible();
    await operator.unggahKe('pak', pdf('pak-baru.pdf'));
    await operator.tombol('Kirim perbaikan').click();
    await expect(operator.toast('Perbaikan berkas terkirim')).toBeVisible();

    const baru = await detail(api, k.id);
    expect(baru.status).toBe('diajukan');
    const diganti = Object.keys(dok(baru)).filter((j) => dok(baru)[j] !== dok(lama)[j]);
    expect(diganti).toEqual(['pak']);
  });

  test(
    'KP-NEG-01 bukan PNS, golongan IV/e, atau golongan kosong',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanKP(await masuk('operator'));
      for (const [ubah, alasan] of [
        [
          { status_kepegawaian: 'PPPK', pangkat: '', golongan: 'IX' },
          'kenaikan pangkat lewat BKD hanya untuk PNS'
        ],
        [{ pangkat: 'Pembina Utama', golongan: 'IV/e' }, 'golongan IV/e sudah tertinggi'],
        [
          { pangkat: '', golongan: '' },
          'golongan pendidik belum diisi atau tidak dikenal di data induk'
        ]
      ] as const) {
        const guru = await guruKP(api, ubah);
        await m.bukaAjukan();
        await m.cari(guru.nip);
        await expect(m.page.getByText('Pengajuan belum bisa dibuat')).toBeVisible();
        await expect(m.page.getByText(alasan)).toBeVisible();
        await expect(m.ajukan).toBeDisabled();
      }
    }
  );

  test('KP-NEG-02 masih ada usulan aktif', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await guruKP(api);
    const k = await ajukanKP(api, guru.id);
    const m = new HalamanKP(await masuk('operator'));
    await m.bukaAjukan();
    await m.cari(guru.nip);
    await expect(
      m.page.getByText(`pendidik masih punya pengajuan kenaikan pangkat ${k.nomor}`)
    ).toBeVisible();
    await expect(m.ajukan).toBeDisabled();
  });

  test(
    'KP-NEG-03 guru tanpa sertifikat pendidik',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruKP(api);
      const operator = new HalamanKP(await masuk('operator'));
      await operator.bukaAjukan();
      await operator.cari(guru.nip);
      await expect(operator.page.getByText('Data ditemukan · diisi otomatis')).toBeVisible();
      await expect(operator.slot('sertifikat_pendidik')).toContainText(
        'Belum bersertifikat? Unggah surat keterangan dari kepala sekolah.'
      );
      for (const k of KODE_KP)
        await operator.unggahKe(
          k,
          k === 'sertifikat_pendidik' ? pdf('keterangan-belum-bersertifikat.pdf') : undefined
        );
      const dibuat = operator.page.waitForResponse(
        (r) => POST_KP.test(r.url()) && r.request().method() === 'POST'
      );
      await operator.ajukan.click();
      const k = (await (await dibuat).json()).data;

      const staf = new HalamanKP(await masuk('staf'));
      await staf.bukaDetail(k.id, 'Verifikasi berkas kenaikan pangkat');
      await staf.nilaiSemua();
      await staf.tombol('Tandai terverifikasi').click();
      await staf.tombol('Ya, tandai terverifikasi').click();
      await expect(staf.toast('Berkas terverifikasi')).toBeVisible();
      // Jangan tinggalkan usulan terverifikasi di antrean bersama.
      await kirimKP(api, [k.id]);
    }
  );

  test('KP-NEG-04 TMT golongan kosong', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await api.guru(NPSN.smpn45);
    const galat = 'TMT golongan belum diisi; minta Sudin melengkapinya di Data Pendidik';
    const m = new HalamanKP(await masuk('operator'));
    await m.bukaAjukan();
    await m.cari(guru.nip);
    await expect(m.page.getByText('Pengajuan belum bisa dibuat')).toBeVisible();
    await expect(m.page.getByText(galat)).toBeVisible();
    await expect(m.ajukan).toBeDisabled();
    expect(
      await api.gagal('operator', 400, 'POST', '/api/kenaikan-pangkat', {
        json: { pendidik_id: guru.id, berkas: await unggahKP(api) }
      })
    ).toBe(galat);
  });

  test(
    'KP-NEG-05 satu usulan berubah status saat batch dikirim',
    { tag: '@api' },
    async ({ api }) => {
      const satu = await ajukanKP(api, (await guruKP(api)).id);
      const dua = await ajukanKP(api, (await guruKP(api)).id);
      for (const k of [satu, dua]) await verifikasiKP(api, k.id);
      await kirimKP(api, [dua.id]);
      const pesan = await api.gagal('staf', 409, 'POST', '/api/kenaikan-pangkat/kirim-bkd', {
        form: formKirim([satu.id, dua.id])
      });
      expect(pesan).toBe(`${dua.nomor} belum terverifikasi atau sudah diusulkan`);
      expect((await detail(api, satu.id)).status).toBe('terverifikasi');
      // Jangan tinggalkan usulan terverifikasi di antrean bersama.
      await kirimKP(api, [satu.id]);
    }
  );

  test('KP-NEG-06 golongan induk berubah sebelum SK', { tag: '@api' }, async ({ api }) => {
    const { guru, k } = await diusulkan(api);
    await api.ok('staf', 'PUT', `/api/pendidik/${guru.id}`, {
      json: {
        sekolah_id: await api.sekolahId(NPSN.smpn45),
        nama: guru.nama,
        nip: guru.nip,
        status_kepegawaian: 'PNS',
        pangkat: 'Penata Tk. I',
        golongan: 'III/d',
        jabatan: 'Guru Mapel',
        tmt_golongan: '2018-04-01'
      }
    });
    const pesan = await api.gagal('staf', 409, 'POST', `/api/kenaikan-pangkat/${k.id}/sk`, {
      form: formSK()
    });
    expect(pesan).toContain('golongan di data induk (III/d) sudah berubah');
    expect((await detail(api, k.id)).status).toBe('diusulkan_ke_bkd');
  });

  test(
    'KP-NEG-07 guru pindah ke Sudin lain sebelum SK',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const { guru, k } = await diusulkan(api);
      const sk = `/api/kenaikan-pangkat/${k.id}/sk`;
      // Selama guru belum pindah, admin hanya memantau.
      expect(await api.gagal('admin', 403, 'POST', sk, { form: formSK() })).toBe(
        'peran Anda tidak diizinkan untuk aksi ini'
      );
      const admin = new HalamanKP(await masuk('admin'));
      await admin.bukaDetail(k.id, 'Pengajuan kenaikan pangkat');

      await api.ok('admin', 'PUT', `/api/pendidik/${guru.id}`, {
        json: {
          sekolah_id: await api.sekolahId(NPSN.smpn1Js),
          nama: guru.nama,
          nip: guru.nip,
          status_kepegawaian: 'PNS',
          pangkat: 'Penata Muda',
          golongan: 'III/a',
          jabatan: 'Guru Mapel',
          tmt_golongan: '2018-04-01'
        }
      });
      const staf = new HalamanKP(await masuk('staf'));
      await staf.bukaDetail(k.id, 'Unggah SK kenaikan pangkat');
      await expect(staf.page.getByText('Hubungi admin untuk mencatat SK ini.')).toBeVisible();
      await expect(staf.tombol('Simpan SK & perbarui pangkat')).toBeDisabled();
      expect(await api.gagal('staf', 409, 'POST', sk, { form: formSK() })).toContain(
        'hubungi admin'
      );

      await admin.bukaDetail(k.id, 'Unggah SK kenaikan pangkat');
      await expect(admin.tombol('Catat penolakan BKD')).toHaveCount(0);
      await admin.isian('Nomor SK').fill(unik('KP.1342/BKD'));
      await admin.isiTanggal(admin.isian('Tanggal SK'), tanggal(-1));
      await admin.isiTanggal(admin.isian('TMT pangkat baru'), tanggal(-1));
      await admin.page.locator('input[type=file]').setInputFiles(pdf('sk-kp.pdf'));
      await admin.tombol('Simpan SK & perbarui pangkat').click();
      await admin.tombol('Ya, simpan dan perbarui').click();
      await expect(admin.toast('SK tersimpan, pangkat diperbarui')).toBeVisible();
      expect((await api.ok('admin', 'GET', `/api/pendidik/${guru.id}`)).golongan).toBe('III/b');
    }
  );

  test(
    'KP-NEG-08 draf terbaca akun lain di komputer yang sama',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      // Keluar mencabut sesi, jadi kedua operator memakai akun sendiri.
      const akunOperator = async (npsn: string) =>
        api.akun('operator_sekolah', { sekolah_id: await api.sekolahId(npsn) });
      const a = await akunOperator(NPSN.smpn45);
      const b = await akunOperator(NPSN.rawaBuaya);
      const guru = await guruKP(api);

      const m = new HalamanKP(await masuk(await api.login(a.email, a.password)));
      await m.bukaAjukan();
      await m.cari(guru.nip);
      await expect(m.page.getByText('Data ditemukan · diisi otomatis')).toBeVisible();
      await m.tombol('Simpan draf').click();
      await expect(m.toast('Draf tersimpan')).toBeVisible();
      await m.tombol(new RegExp(a.name)).click();
      await m.page.getByText('Keluar', { exact: true }).click();

      const masukB = new HalamanMasuk(m.page);
      await expect(m.page).toHaveURL(/\/auth\/sign-in/);
      await masukB.masuk(b.email, b.password);
      await expect(m.page).toHaveURL(/\/dashboard$/);
      await m.bukaAjukan();
      await expect(m.page.getByText(/dari 6 berkas wajib siap/)).toBeVisible();
      await expect(m.nip).toHaveValue('');
    }
  );

  test('KP-NEG-09 BKD menolak usulan', { tag: '@regression' }, async ({ api, masuk }) => {
    test.slow();
    const { guru, k } = await diusulkan(api);
    const alasan = 'Angka kredit belum memenuhi syarat';
    const tolak = `/api/kenaikan-pangkat/${k.id}/tolak-bkd`;
    expect(await api.gagal('staf', 400, 'POST', tolak, { json: { alasan: ' ' } })).toBe(
      'alasan wajib diisi'
    );
    await api.gagal('admin', 403, 'POST', tolak, { json: { alasan } });

    const staf = new HalamanKP(await masuk('staf'));
    await staf.bukaDetail(k.id, 'Unggah SK kenaikan pangkat');
    await staf.tombol('Catat penolakan BKD').click();
    await staf.isian('Alasan penolakan BKD', staf.dialog()).fill(alasan);
    await staf.tombol('Ya, catat penolakan').click();
    await expect(staf.toast('Penolakan BKD tercatat')).toBeVisible();
    await expect(staf.page.getByText('Usulan ditolak BKD')).toBeVisible();
    expect(await notifikasi(api, 'operator', k.nomor)).toContain(
      'Usulan kenaikan pangkat ditolak BKD'
    );

    const operator = new HalamanKP(await masuk('operator'));
    await operator.bukaDetail(k.id, 'Status kenaikan pangkat');
    await expect(operator.page.getByText(alasan).first()).toBeVisible();
    expect(await api.gagal('staf', 409, 'POST', tolak, { json: { alasan } })).toContain(
      'penolakan BKD hanya bisa dicatat'
    );
    await ajukanKP(api, guru.id);
  });

  test(
    'KP-NEG-11 operator membatalkan pengajuan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruKP(api);
      const k = await ajukanKP(api, guru.id);
      const m = new HalamanKP(await masuk('operator'));
      await m.bukaDetail(k.id, 'Status kenaikan pangkat');
      await m.tombol(/^Batalkan pengajuan$/).click();
      await m.isian('Alasan pembatalan', m.dialog()).fill('Salah pilih guru');
      await m.tombol('Ya, batalkan pengajuan').click();
      await expect(m.toast('Pengajuan kenaikan pangkat dibatalkan')).toBeVisible();
      await expect(m.page.getByText('Salah pilih guru').first()).toBeVisible();
      await expect(m.tombol(/^Batalkan pengajuan$/)).toHaveCount(0);
      expect((await detail(api, k.id)).status).toBe('dibatalkan');
      expect(await notifikasi(api, 'staf', k.nomor)).toContain(
        'Pengajuan kenaikan pangkat dibatalkan'
      );

      const lagi = await ajukanKP(api, guru.id);
      await verifikasiKP(api, lagi.id);
      await api.gagal('operator', 409, 'POST', `/api/kenaikan-pangkat/${lagi.id}/batalkan`, {
        json: { alasan: 'Terlambat' }
      });
      // Jangan tinggalkan usulan terverifikasi di antrean bersama.
      await kirimKP(api, [lagi.id]);
    }
  );

  // C-23: hanya terjadi 00.00–06.59 WIB; jam server tidak bisa diatur dari sini.
  test(
    'KP-NEG-10 tanggal kirim atau SK hari ini sebelum pukul 07.00 WIB',
    { tag: '@api' },
    async ({ api }) => {
      test.skip(new Date().getUTCHours() < 17, 'butuh jam server 00.00–06.59 WIB');
      const k = await ajukanKP(api, (await guruKP(api)).id);
      await verifikasiKP(api, k.id);
      await api.ok('staf', 'POST', '/api/kenaikan-pangkat/kirim-bkd', {
        form: formKirim([k.id], tanggal())
      });
      await api.ok('staf', 'POST', `/api/kenaikan-pangkat/${k.id}/sk`, { form: formSK(tanggal()) });
    }
  );

  test(
    'KP-BND-01 masa kerja tepat 4 tahun dan kurang satu hari',
    { tag: '@api' },
    async ({ api }) => {
      // Periode berikut mengikuti jam server, misalnya "2027-04".
      const { periode } = await perkiraan(api, (await guruKP(api)).id);
      const [tahun, bulan] = periode.split('-');
      const tmt = (hari: string) => `${Number(tahun) - 4}-${bulan}-${hari}`;

      const pas = await guruKP(api, { tmt_golongan: tmt('01') });
      expect((await perkiraan(api, pas.id)).kendala).toEqual([]);
      await ajukanKP(api, pas.id);

      const kurang = await guruKP(api, { tmt_golongan: tmt('02') });
      expect((await perkiraan(api, kurang.id)).kendala.join()).toContain('baru 3 tahun 11 bulan');
      const pesan = await api.gagal('operator', 400, 'POST', '/api/kenaikan-pangkat', {
        json: { pendidik_id: kurang.id, berkas: await unggahKP(api) }
      });
      expect(pesan).toContain('minimal 4 tahun');
    }
  );

  // Sebagian: pergantian periode diuji di layar lewat jam browser. Server hanya diperiksa untuk
  // tanggal hari ini, karena jam server tidak bisa diatur.
  test(
    'KP-BND-02 pergantian periode 31 Januari dan 31 Juli',
    { tag: '@api' },
    async ({ api, masuk }) => {
      const [t, b] = tanggal().split('-').map(Number);
      const hariIni = b <= 1 ? `${t}-04` : b <= 7 ? `${t}-10` : `${t + 1}-04`;
      expect((await perkiraan(api, (await guruKP(api)).id)).periode).toBe(hariIni);

      const m = new HalamanKP(await masuk('operator'));
      const y = t + 1;
      for (const [jam, periode] of [
        [`${y}-01-31T12:00:00+07:00`, `April ${y}`],
        [`${y}-02-01T12:00:00+07:00`, `Oktober ${y}`],
        [`${y}-07-31T12:00:00+07:00`, `Oktober ${y}`],
        [`${y}-08-01T12:00:00+07:00`, `April ${y + 1}`]
      ]) {
        await m.page.clock.setFixedTime(new Date(jam));
        await m.bukaBeranda();
        await expect(m.page.getByText(`Periode kenaikan pangkat ${periode}`)).toBeVisible();
      }
    }
  );

  test(
    'KP-BND-03 alasan tidak valid 1.000 karakter diterima',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanKP(await masuk('staf'));
      const k = await isiAlasan(api, m, 1000);
      await m.tombol('Ya, kirim catatan').click();
      await expect(m.toast('Catatan perbaikan terkirim')).toBeVisible();
      const d = await detail(api, k.id);
      expect(d.berkas.find((x: { jenis: string }) => x.jenis === 'pak').catatan).toHaveLength(1000);
    }
  );

  test(
    'KP-BND-03 alasan 1.001 karakter dicegah di layar',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanKP(await masuk('staf'));
      await isiAlasan(api, m, 1001);
      // Dicegah = isian memotong di 1.000, atau ada pesan Indonesia dan dialog tidak terbuka.
      const panjang = (await m.alasan().inputValue()).length;
      if (panjang > 1000) {
        await expect(m.page.getByText(/maksimal 1\.000 karakter/i)).toBeVisible();
        await expect(m.dialog()).toBeHidden();
      }
    }
  );

  test('KP-A11Y-01 unggah bisa dengan keyboard', { tag: '@regression' }, async ({ masuk }) => {
    const m = new HalamanKP(await masuk('operator'));
    await m.bukaAjukan();
    for (const kode of KODE_KP) {
      const tombol = m.slot(kode).getByRole('button', { name: 'Pilih file' });
      await tabKe(m, tombol);
      const dialog = m.page.waitForEvent('filechooser');
      await m.page.keyboard.press('Enter');
      await (await dialog).setFiles(pdf(`${kode}.pdf`));
      await expect(m.slot(kode)).toContainText(`${kode}.pdf`);
    }
    await expect(m.page.getByText('6 dari 6 berkas wajib siap')).toBeVisible();
  });

  test(
    'KP-A11Y-01 tombol unggah menyebut nama berkas',
    { tag: '@regression' },
    async ({ masuk }) => {
      const m = new HalamanKP(await masuk('operator'));
      await m.bukaAjukan();
      for (const kode of KODE_KP)
        await expect(m.slot(kode).getByRole('button')).toHaveAccessibleName(
          new RegExp(BERKAS_KP[kode].split(' (')[0])
        );
    }
  );

  test(
    'KP-POS-20 Semua menampilkan seluruh status, dan filter bekerja',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const { guru, k } = await diusulkan(api);
      await api.ok('staf', 'POST', `/api/kenaikan-pangkat/${k.id}/sk`, { form: formSK() });
      const d = await detail(api, k.id);
      expect(d.status).toBe('selesai');
      const m = new HalamanKP(await masuk('staf'));
      await m.bukaBeranda();
      await m.page.getByLabel('Cari nama, NIP, atau nomor').fill(guru.nip);
      await expect(m.baris(k.nomor)).toBeVisible();
      await m.pilih(m.page.getByLabel('Saring sekolah'), d.sekolah.nama);
      await m.pilih(m.page.getByLabel('Saring periode'), bulanTahun(`${d.periode.slice(0, 7)}-01`));
      await expect(m.baris(k.nomor)).toBeVisible();
      await m.page.getByLabel('Saring periode').click();
      await m.page.getByRole('option').nth(8).click();
      await expect(m.page.getByText('Tidak ada usulan yang cocok')).toBeVisible();
      await m.tombol('Hapus filter').click();
      await expect(m.page.getByLabel('Saring periode')).toContainText('Periode: semua');
    }
  );

  test(
    'KP-POS-30 staf mengatur syarat dan masa kerja',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const PENGATURAN = '/api/kenaikan-pangkat/pengaturan';
      const awal = await api.ok('staf', 'GET', PENGATURAN);
      const label = unik('Nomor PAK');
      const staf = new HalamanKP(await masuk('staf'));
      try {
        await staf.page.goto('/dashboard/kenaikan-pangkat');
        await staf.tombol('Atur syarat').click();
        await staf.tombol('Tambah persyaratan').click();
        const n = awal.persyaratan.length + 1;
        await staf.page.getByLabel(`Nama persyaratan ${n}`).fill(label);
        await staf.pilih(staf.page.getByLabel(`Jenis isian ${n}`), 'Teks');
        // Tidak wajib: test lain yang berjalan bersamaan tetap bisa mengajukan.
        await staf.dialog().getByRole('checkbox', { name: 'Wajib' }).last().click();
        await staf.tombol('Simpan syarat').click();
        await expect(staf.toast('Syarat kenaikan pangkat tersimpan')).toBeVisible();

        const guru = await guruKP(api);
        const op = new HalamanKP(await masuk('operator'));
        await op.bukaAjukan();
        await op.cari(guru.nip);
        await op.unggahSemua();
        await op.isian(label).fill('PAK-123');
        const dibuat = op.page.waitForResponse(
          (r) => POST_KP.test(r.url()) && r.request().method() === 'POST'
        );
        await op.ajukan.click();
        const { id } = (await (await dibuat).json()).data;
        await staf.bukaDetail(id, 'Verifikasi berkas kenaikan pangkat');
        await expect(staf.page.getByText('PAK-123')).toBeVisible();
      } finally {
        await api.ok('staf', 'PUT', PENGATURAN, { json: awal });
      }
      for (const json of [
        { ...awal, tahun_di_golongan: 0 },
        { ...awal, persyaratan: [] }
      ])
        await api.gagal('staf', 400, 'PUT', PENGATURAN, { json });
    }
  );
});
