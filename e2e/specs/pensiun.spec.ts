import type { Locator } from '@playwright/test';
import { HalamanPensiun } from '../pages/pensiun';
import type { Api } from '../support/api';
import { MB, NPSN, pdf, pdfPalsu, png, tanggal, unik } from '../support/data';
import {
  ajukanPensiun,
  BERKAS_PENSIUN,
  bodiPensiun,
  KODE_PENSIUN,
  kirimBkdPensiun,
  type KodePensiun,
  kodeUntuk,
  unggahSemua,
  verifikasiPensiun
} from '../support/pensiun';
import { notifikasi } from '../support/cuti';
import { bulanTahun, tglJam } from '../../src/lib/format';
import { expect, test } from '../support/test';

const POST_BERKAS = /\/api\/pensiun\/berkas$/;
const POST_PENSIUN = /\/api\/pensiun$/;
const TANPA_NIKAH = KODE_PENSIUN.filter((k) => k !== 'akta_nikah' && k !== 'karsu_karis');

/** Guru PNS sekolah operator dengan tanggal lahir (batas usia 1 Juni 2028). */
const guruPensiun = (api: Api, ubah: Record<string, unknown> = {}) =>
  api.guru(NPSN.smpn45, { tanggal_lahir: '1968-05-10', tmt_cpns: '1995-03-01', ...ubah });

const bulanDepan = () => {
  const [t, b] = tanggal().split('-').map(Number);
  return new Date(Date.UTC(t, b, 1)).toISOString().slice(0, 7);
};

/** Tekan Tab sampai elemen terfokus. */
async function tabKe(m: HalamanPensiun, tujuan: Locator) {
  for (let i = 0; i < 80; i++) {
    if (await tujuan.evaluate((el) => el === document.activeElement)) return;
    await m.page.keyboard.press('Tab');
  }
  await expect(tujuan).toBeFocused();
}

const suratBelumMenikah = () => pdf('surat-pernyataan-belum-menikah.pdf');

test.describe('Pensiun', () => {
  test('PENSIUN-POS-01 alur lengkap sampai SK', { tag: '@e2e' }, async ({ api, masuk }) => {
    test.slow();
    const guru = await guruPensiun(api);
    const operator = new HalamanPensiun(await masuk('operator'));
    await operator.keLangkahBerkas(guru);
    for (const k of KODE_PENSIUN) await operator.unggahKe(k);
    await operator.periksa.check();
    const dibuat = operator.page.waitForResponse(
      (r) => POST_PENSIUN.test(r.url()) && r.request().method() === 'POST'
    );
    await operator.ajukan.click();
    const p = (await (await dibuat).json()).data;
    await expect(operator.toast('Pengajuan pensiun terkirim')).toBeVisible();
    await expect(operator.page.getByText('Diajukan', { exact: true }).first()).toBeVisible();

    const staf = new HalamanPensiun(await masuk('staf'));
    await staf.bukaDetail(p.id, 'Verifikasi berkas pensiun');
    for (const k of KODE_PENSIUN) await staf.nilai(k, 'Valid').click();
    await staf.tombol('Tandai terverifikasi').click();
    await staf.tombol('Ya, tandai terverifikasi').click();
    await expect(staf.toast('Berkas terverifikasi')).toBeVisible();

    await expect(staf.judul('Catat pengiriman ke BKD')).toBeVisible();
    await staf.isian('Nomor surat pengantar').fill(unik('800/BKD'));
    await staf.isiTanggal(staf.isian('Tanggal kirim'), tanggal(-1));
    await staf.tombol('Catat pengiriman').click();
    await staf.tombol('Ya, catat pengiriman').click();
    await expect(staf.toast('Pengiriman ke BKD tercatat')).toBeVisible();

    await expect(staf.judul('Unggah SK pensiun')).toBeVisible();
    const nomorSk = unik('882/BKD');
    await staf.isian('Nomor SK').fill(nomorSk);
    await staf.isiTanggal(staf.isian('Tanggal SK'), tanggal(-1));
    await staf.page.locator('input[type=file]').setInputFiles(pdf('sk-pensiun.pdf'));
    await staf.tombol('Simpan SK & selesaikan').click();
    await staf.tombol('Ya, selesaikan').click();
    await expect(staf.toast('Pengajuan pensiun selesai')).toBeVisible();
    await expect(staf.page.getByText('Selesai', { exact: true }).first()).toBeVisible();

    await operator.bukaDetail(p.id, guru.nama);
    const unduh = operator.page.waitForEvent('download');
    await operator.tombol('Unduh SK pensiun').click();
    expect((await unduh).suggestedFilename()).toBe('sk-pensiun.pdf');

    const d = await api.ok('staf', 'GET', `/api/pensiun/${p.id}`);
    expect(d.riwayat.map((r: { ke_status: string }) => r.ke_status)).toEqual([
      'diajukan',
      'terverifikasi',
      'diusulkan_ke_bkd',
      'selesai'
    ]);
    const arsip = await api.ok('staf', 'GET', '/api/arsip', { query: { pendidik_id: guru.id } });
    expect(arsip.map((a: { nomor: string }) => a.nomor)).toContain(nomorSk);
  });

  test('PENSIUN-POS-02 pengajuan batas usia', { tag: '@sanity' }, async ({ api, masuk }) => {
    const guru = await guruPensiun(api);
    const m = new HalamanPensiun(await masuk('operator'));
    await m.keLangkahBerkas(guru);
    for (const k of KODE_PENSIUN) await m.unggahKe(k);
    await expect(m.page.getByText('14 dari 14 berkas')).toBeVisible();
    await m.periksa.check();
    await m.ajukan.click();
    await expect(m.toast('Pengajuan pensiun terkirim')).toContainText(/PEN-\d{4}-\d{4,}/);
    await expect(m.judul(guru.nama)).toBeVisible();
    await expect(m.page.getByText('Diajukan', { exact: true }).first()).toBeVisible();
  });

  test(
    'PENSIUN-POS-03 pengajuan atas permintaan sendiri',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruPensiun(api);
      const m = new HalamanPensiun(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await m.aps.check();
      await m.isiBulan(m.bulanAps(), bulanDepan());
      await m.lanjut.click();
      for (const k of KODE_PENSIUN) await m.unggahKe(k);
      await m.periksa.check();
      await m.ajukan.click();
      await expect(m.toast('Pengajuan pensiun terkirim')).toBeVisible();
      const [p] = await api.ok('operator', 'GET', '/api/pensiun', { query: { search: guru.nip } });
      expect(p).toMatchObject({
        jenis: 'atas_permintaan_sendiri',
        tmt_pensiun: `${bulanDepan()}-01`,
        status: 'diajukan'
      });
    }
  );

  test(
    'PENSIUN-POS-04 perbaikan hanya berkas tidak valid',
    { tag: '@e2e' },
    async ({ api, masuk }) => {
      test.slow();
      const p = await ajukanPensiun(api, (await guruPensiun(api)).id);
      const salah: KodePensiun[] = ['ktp', 'npwp'];

      const staf = new HalamanPensiun(await masuk('staf'));
      await staf.bukaDetail(p.id, 'Verifikasi berkas pensiun');
      for (const k of KODE_PENSIUN)
        await staf.nilai(k, salah.includes(k) ? 'Tidak valid' : 'Valid').click();
      for (const k of salah) await staf.alasan(k).fill(`Buram: ${k}`);
      await staf.tombol('Kembalikan untuk perbaikan').click();
      await staf.tombol('Ya, kembalikan').click();
      await expect(staf.toast('Dikembalikan ke sekolah untuk perbaikan')).toBeVisible();

      const operator = new HalamanPensiun(await masuk('operator'));
      await operator.buka(`/dashboard/pensiun/${p.id}/berkas`, 'Unggah ulang 2 berkas');
      await expect(operator.page.locator('input[type=file]')).toHaveCount(2);
      for (const k of salah) await operator.unggahKe(k, pdf(`${k}-baru.pdf`));
      await operator.tombol('Kirim perbaikan').click();
      await expect(operator.toast('Perbaikan terkirim ke Sudin')).toBeVisible();

      const d = await api.ok('staf', 'GET', `/api/pensiun/${p.id}`);
      expect(d.status).toBe('diajukan');
      for (const b of d.berkas)
        expect(b.valid, b.jenis).toBe(salah.includes(b.jenis) ? null : true);
      await staf.page.reload();
      await expect(staf.judul('Verifikasi berkas pensiun')).toBeVisible();
      await expect(staf.page.getByText('2 berkas belum dinilai.')).toBeVisible();
      for (const k of salah) await staf.nilai(k, 'Valid').click();
      await staf.tombol('Tandai terverifikasi').click();
      await staf.tombol('Ya, tandai terverifikasi').click();
      await expect(staf.toast('Berkas terverifikasi')).toBeVisible();
    }
  );

  test(
    'PENSIUN-POS-05 unduh ZIP berkas untuk BKD',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const p = await ajukanPensiun(api, (await guruPensiun(api)).id);
      await verifikasiPensiun(api, p.id);
      const m = new HalamanPensiun(await masuk('staf'));
      await m.bukaDetail(p.id, 'Catat pengiriman ke BKD');
      const unduh = m.page.waitForEvent('download');
      await m.tombol('Unduh 14 berkas (ZIP)').click();
      const berkas = await unduh;
      expect(berkas.suggestedFilename()).toBe(`${p.nomor}_berkas_pensiun.zip`);
      const zip = (await import('node:fs')).readFileSync(await berkas.path());
      // Direktori pusat ZIP: tanda 0x02014b50, panjang nama di +28, nama mulai +46.
      const nama: string[] = [];
      for (let i = 0; (i = zip.indexOf(Buffer.from('504b0102', 'hex'), i)) >= 0; i += 4)
        nama.push(zip.subarray(i + 46, i + 46 + zip.readUInt16LE(i + 28)).toString('utf8'));
      expect(nama).toEqual(
        KODE_PENSIUN.map(
          (k, i) =>
            `${String(i + 1).padStart(2, '0')} ${BERKAS_PENSIUN[k].replace('/', '_')} - ${k}.pdf`
        )
      );
    }
  );

  // C-01: status bawaan "Menikah" tetap mewajibkan akta nikah dan Karsu/Karis. Jalan keluarnya
  // mengganti status pernikahan; berkas yang sudah diunggah tetap ada.
  test(
    'PENSIUN-NEG-01 belum menikah: tanpa akta nikah dan Karsu/Karis',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const guru = await guruPensiun(api);
      const m = new HalamanPensiun(await masuk('operator'));
      let kirim = 0;
      m.page.on('request', (r) => {
        if (POST_PENSIUN.test(r.url()) && r.method() === 'POST') kirim++;
      });
      await m.keLangkahBerkas(guru);
      for (const k of TANPA_NIKAH) await m.unggahKe(k);
      await m.periksa.check();
      await expect(m.page.getByText('12 dari 14 berkas')).toBeVisible();
      for (const k of ['akta_nikah', 'karsu_karis'] as const)
        await expect(m.slot(k).getByRole('button', { name: 'Pilih file' })).toBeVisible();
      await expect(m.ajukan).toBeDisabled();
      await expect(
        m.page.getByText('Lengkapi 14 berkas dan centang pernyataan untuk mengajukan.')
      ).toBeVisible();
      await m.ajukan.click({ force: true });
      expect(kirim).toBe(0);

      const berkas = await unggahSemua(api, TANPA_NIKAH);
      const pesan = await api.gagal('operator', 400, 'POST', '/api/pensiun', {
        json: bodiPensiun(guru.id, berkas)
      });
      expect(pesan).toBe('lengkapi 2 berkas: Akta nikah; Karsu / Karis');
      const d = await api.ok('operator', 'GET', '/api/pensiun/perkiraan', {
        query: { pendidik_id: guru.id }
      });
      expect(d.pengajuan_nomor).toBeNull();

      await m.tombol('Kembali ke data guru').click();
      await m.pilih(m.statusNikah(), 'Belum menikah');
      await m.lanjut.click();
      await expect(m.page.getByText('12 dari 13 berkas')).toBeVisible();
      await expect(m.slot('karsu_karis')).toHaveCount(0);
      await m.unggahKe('sp_belum_menikah');
      await m.periksa.check();
      await expect(m.ajukan).toBeEnabled();
    }
  );

  // C-01, C-08: operator lupa memilih status, staf menolak surat pengganti. Jalan keluar: batalkan.
  test(
    'PENSIUN-NEG-02 belum menikah: berkas pengganti ditolak staf',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const guru = await guruPensiun(api);
      const pengganti = ['akta_nikah', 'karsu_karis'] as const;
      const alasan = 'Surat pernyataan bukan akta nikah atau Karsu/Karis';

      const operator = new HalamanPensiun(await masuk('operator'));
      await operator.keLangkahBerkas(guru);
      for (const k of KODE_PENSIUN)
        await operator.unggahKe(
          k,
          pengganti.includes(k as never) ? suratBelumMenikah() : undefined
        );
      await operator.periksa.check();
      const dibuat = operator.page.waitForResponse(
        (r) => POST_PENSIUN.test(r.url()) && r.request().method() === 'POST'
      );
      await operator.ajukan.click();
      const p = (await (await dibuat).json()).data;
      expect(p.status).toBe('diajukan');

      const staf = new HalamanPensiun(await masuk('staf'));
      await staf.bukaDetail(p.id, 'Verifikasi berkas pensiun');
      for (const k of KODE_PENSIUN)
        await staf.nilai(k, pengganti.includes(k as never) ? 'Tidak valid' : 'Valid').click();
      for (const k of pengganti) await staf.alasan(k).fill(alasan);
      await staf.tombol('Kembalikan untuk perbaikan').click();
      await staf.tombol('Ya, kembalikan').click();
      await expect(staf.toast('Dikembalikan ke sekolah untuk perbaikan')).toBeVisible();

      await operator.bukaDetail(p.id, guru.nama);
      await expect(operator.page.getByText('Perlu Perbaikan').first()).toBeVisible();
      await expect(operator.tombol(/^Batalkan pengajuan$/)).toBeVisible();
      await operator.tombol('Unggah ulang 2 berkas').click();
      await expect(operator.judul('Unggah ulang 2 berkas')).toBeVisible();
      for (const k of pengganti) await operator.unggahKe(k, suratBelumMenikah());
      await operator.tombol('Kirim perbaikan').click();
      await expect(operator.toast('Perbaikan terkirim ke Sudin')).toBeVisible();

      const status = async () => (await api.ok('staf', 'GET', `/api/pensiun/${p.id}`)).status;
      expect(await status()).toBe('diajukan');
      // Putaran kedua lewat API: hasilnya sama.
      await verifikasiPensiun(api, p.id, { akta_nikah: alasan, karsu_karis: alasan });
      expect(await status()).toBe('perlu_perbaikan');
      await operator.bukaDetail(p.id, guru.nama);
      await expect(operator.tombol('Unggah ulang 2 berkas')).toBeVisible();
      await operator.batalkan('Salah memilih status pernikahan');
      expect(await status()).toBe('dibatalkan');

      const kode = kodeUntuk('belum_menikah');
      const baru = await api.ok('operator', 'POST', '/api/pensiun', {
        json: {
          ...bodiPensiun(guru.id, await unggahSemua(api, kode)),
          status_nikah: 'belum_menikah'
        }
      });
      await verifikasiPensiun(api, baru.id, {}, kode);
    }
  );

  test(
    'PENSIUN-NEG-03 belum menikah: pengajuan tanpa dokumen pernikahan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const guru = await guruPensiun(api);
      const kode = kodeUntuk('belum_menikah');
      const operator = new HalamanPensiun(await masuk('operator'));
      await operator.keLangkahBerkas(guru, 'belum_menikah');
      await expect(operator.page.locator('input[type=file]')).toHaveCount(13);
      for (const k of ['akta_nikah', 'karsu_karis'] as const)
        await expect(operator.slot(k)).toHaveCount(0);
      for (const k of kode) await operator.unggahKe(k);
      await expect(operator.page.getByText('13 dari 13 berkas')).toBeVisible();
      await operator.periksa.check();
      const dibuat = operator.page.waitForResponse(
        (r) => POST_PENSIUN.test(r.url()) && r.request().method() === 'POST'
      );
      await operator.ajukan.click();
      const p = (await (await dibuat).json()).data;
      expect(p).toMatchObject({ status_nikah: 'belum_menikah', jumlah_berkas_wajib: 13 });
      await expect(operator.judul(guru.nama)).toBeVisible();
      await expect(operator.page.getByText('Belum menikah', { exact: true })).toBeVisible();

      const staf = new HalamanPensiun(await masuk('staf'));
      await staf.bukaDetail(p.id, 'Verifikasi berkas pensiun');
      await expect(staf.page.getByText('Belum menikah', { exact: true })).toBeVisible();
      for (const k of kode) await staf.nilai(k, 'Valid').click();
      await staf.tombol('Tandai terverifikasi').click();
      await staf.tombol('Ya, tandai terverifikasi').click();
      await expect(staf.toast('Berkas terverifikasi')).toBeVisible();
      await expect(staf.tombol('Unduh 13 berkas (ZIP)')).toBeVisible();
    }
  );

  test(
    'PENSIUN-NEG-04 cerai atau pasangan meninggal',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const operator = new HalamanPensiun(await masuk('operator'));
      for (const [status, label, wajib, kurang] of [
        ['cerai', 'Cerai', 'akta_cerai', 'lengkapi 1 berkas: Akta cerai'],
        [
          'pasangan_meninggal',
          'Pasangan meninggal',
          'akta_kematian_pasangan',
          'lengkapi 1 berkas: Akta kematian pasangan'
        ]
      ] as const) {
        const guru = await guruPensiun(api);
        await operator.keLangkahBerkas(guru, status);
        await expect(operator.slot(wajib)).toBeVisible();
        await expect(operator.slot('karsu_karis')).toHaveCount(0);

        const kode = kodeUntuk(status);
        const berkas = await unggahSemua(api, kode);
        const { [wajib]: _, ...tanpa } = berkas;
        const bodi = { ...bodiPensiun(guru.id, berkas), status_nikah: status };
        expect(
          await api.gagal('operator', 400, 'POST', '/api/pensiun', {
            json: { ...bodi, berkas: tanpa }
          })
        ).toBe(kurang);
        const p = await api.ok('operator', 'POST', '/api/pensiun', { json: bodi });
        await verifikasiPensiun(api, p.id, {}, kode);
        await operator.bukaDetail(p.id, guru.nama);
        await expect(operator.page.getByText(label, { exact: true })).toBeVisible();
        await expect(
          operator.page.getByText('Terverifikasi', { exact: true }).first()
        ).toBeVisible();
      }
    }
  );

  test(
    'PENSIUN-NEG-05 bukan PNS berhenti di langkah 1',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruPensiun(api, {
        status_kepegawaian: 'PPPK',
        pangkat: '',
        golongan: 'IX'
      });
      const m = new HalamanPensiun(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await expect(m.page.getByText('pengajuan pensiun lewat BKD hanya untuk PNS')).toBeVisible();
      await expect(m.aps).toBeHidden();
      await expect(m.lanjut).toBeDisabled();
    }
  );

  test(
    'PENSIUN-NEG-06 guru sudah punya pengajuan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await guruPensiun(api);
      const p = await ajukanPensiun(api, guru.id);
      const m = new HalamanPensiun(await masuk('operator'));
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await expect(m.page.getByText('Guru ini sudah punya pengajuan pensiun')).toBeVisible();
      await expect(m.page.getByText(`Nomor ${p.nomor}.`)).toBeVisible();
      await expect(m.lanjut).toBeDisabled();
    }
  );

  test('PENSIUN-NEG-07 tanggal lahir kosong', { tag: '@regression' }, async ({ api, masuk }) => {
    const guru = await api.guru(NPSN.smpn45);
    const m = new HalamanPensiun(await masuk('operator'));
    await m.bukaAjukan();
    await m.pilihGuru(guru);
    await expect(m.page.getByText(/tanggal lahir belum diisi di data induk/)).toBeVisible();
    await expect(m.aps).toBeChecked();
    await expect(m.lanjut).toBeDisabled();
    // Mematikan atas permintaan sendiri tidak membuat batas usia bisa dipakai.
    await m.aps.uncheck();
    await expect(m.lanjut).toBeDisabled();
  });

  test(
    'PENSIUN-NEG-08 berkas salah format atau palsu',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanPensiun(await masuk('operator'));
      await m.keLangkahBerkas(await guruPensiun(api));
      const input = m.slot('ktp').locator('input[type=file]');
      await input.setInputFiles({ ...png('ktp.jpg'), mimeType: 'image/jpeg' });
      await expect(m.toast('Format berkas harus PDF')).toBeVisible();
      await expect(m.slot('ktp').getByRole('button', { name: 'Pilih file' })).toBeVisible();

      await input.setInputFiles(pdfPalsu('ktp.pdf'));
      await expect(m.slot('ktp')).toContainText(/berkas harus PDF, JPG, atau PNG/);
      await expect(m.slot('ktp').getByRole('button', { name: 'Pilih ulang' })).toBeVisible();
      await m.unggahKe('ktp');
      await expect(m.page.getByText('1 dari 14 berkas')).toBeVisible();
    }
  );

  test(
    'PENSIUN-NEG-09 jaringan putus pada berkas ke-7',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const m = new HalamanPensiun(await masuk('operator'));
      await m.keLangkahBerkas(await guruPensiun(api));
      let ke = 0;
      await m.page.route(POST_BERKAS, (r) => {
        if (r.request().method() !== 'POST') return r.continue();
        return ++ke === 7 ? r.abort('connectionfailed') : r.continue();
      });
      for (const [i, k] of KODE_PENSIUN.entries()) {
        if (i !== 6) await m.unggahKe(k);
        else {
          await m
            .slot(k)
            .locator('input[type=file]')
            .setInputFiles(pdf(`${k}.pdf`));
          await expect(m.slot(k).getByRole('button', { name: 'Pilih ulang' })).toBeVisible();
        }
      }
      await expect(m.tombol('Pilih ulang')).toHaveCount(1);
      await expect(m.page.getByText('13 dari 14 berkas')).toBeVisible();
      await m.unggahKe(KODE_PENSIUN[6]);
      await expect(m.page.getByText('14 dari 14 berkas')).toBeVisible();
      await m.periksa.check();
      await expect(m.ajukan).toBeEnabled();
    }
  );

  test('PENSIUN-NEG-10 satu dokumen dipakai dua kali', { tag: '@api' }, async ({ api }) => {
    const guru = await guruPensiun(api);
    const berkas = await unggahSemua(api);
    berkas.sk_pns = berkas.sk_cpns;
    const pesan = await api.gagal('operator', 400, 'POST', '/api/pensiun', {
      json: bodiPensiun(guru.id, berkas)
    });
    expect(pesan).toBe('satu dokumen tidak boleh dipakai untuk dua berkas');
  });

  test(
    'PENSIUN-NEG-11 dua operator mengajukan guru yang sama',
    { tag: '@api' },
    async ({ api }) => {
      const guru = await guruPensiun(api);
      const operator = await Promise.all(
        [1, 2].map(async () => {
          const a = await api.akun('operator_sekolah', {
            sekolah_id: await api.sekolahId(NPSN.smpn45)
          });
          return api.login(a.email, a.password);
        })
      );
      const bodi: ReturnType<typeof bodiPensiun>[] = [];
      for (const o of operator)
        bodi.push(bodiPensiun(guru.id, await unggahSemua(api, KODE_PENSIUN, o)));
      const hasil = await Promise.all(
        operator.map((o, i) => api.kirim(o, 'POST', '/api/pensiun', { json: bodi[i] }))
      );
      expect(hasil.map((r) => r.status()).toSorted()).toEqual([201, 409]);
      const gagal = hasil.find((r) => r.status() === 409)!;
      expect(await gagal.text()).toContain('pendidik sudah memiliki pengajuan pensiun');
    }
  );

  test(
    'PENSIUN-NEG-12 verifikasi tidak lengkap',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const p = await ajukanPensiun(api, (await guruPensiun(api)).id);
      const m = new HalamanPensiun(await masuk('staf'));
      await m.bukaDetail(p.id, 'Verifikasi berkas pensiun');
      for (const k of KODE_PENSIUN.slice(0, 13)) await m.nilai(k, 'Valid').click();
      await expect(m.page.getByText('1 berkas belum dinilai.')).toBeVisible();
      await expect(m.tombol('Tandai terverifikasi')).toBeDisabled();
      await expect(m.tombol('Kembalikan untuk perbaikan')).toBeDisabled();

      await m.nilai('pengantar_skpd', 'Tidak valid').click();
      await m.tombol('Kembalikan untuk perbaikan').click();
      await expect(m.page.getByText('Alasan wajib diisi.')).toBeVisible();
      await expect(m.dialog()).toBeHidden();
      const d = await api.ok('staf', 'GET', `/api/pensiun/${p.id}`);
      expect(d.status).toBe('diajukan');
      expect(d.berkas.every((b: { valid: boolean | null }) => b.valid === null)).toBe(true);
    }
  );

  // C-23: hanya terjadi 00.00–06.59 WIB; jam server tidak bisa diatur dari sini.
  test(
    'PENSIUN-NEG-13 tanggal kirim atau SK hari ini sebelum pukul 07.00 WIB',
    { tag: '@api' },
    async ({ api }) => {
      test.skip(new Date().getUTCHours() < 17, 'butuh jam server 00.00–06.59 WIB');
      const p = await ajukanPensiun(api, (await guruPensiun(api)).id);
      await verifikasiPensiun(api, p.id);
      await kirimBkdPensiun(api, p.id, tanggal());
      await api.ok('staf', 'POST', `/api/pensiun/${p.id}/sk`, {
        form: { nomor_sk: 'SK/E2E', tanggal_sk: tanggal(), sk: pdf('sk.pdf') }
      });
    }
  );

  test(
    'PENSIUN-NEG-14 salah pilih guru lalu ingin membatalkan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const guru = await guruPensiun(api);
      const p = await ajukanPensiun(api, guru.id);
      const batalkan = `/api/pensiun/${p.id}/batalkan`;
      expect(await api.gagal('operator', 400, 'POST', batalkan, { json: { alasan: '   ' } })).toBe(
        'alasan wajib diisi'
      );
      await api.gagal('operatorSd', 404, 'POST', batalkan, { json: { alasan: 'Bukan milik' } });
      await api.gagal('staf', 403, 'POST', batalkan, { json: { alasan: 'Bukan operator' } });

      const m = new HalamanPensiun(await masuk('operator'));
      await m.bukaDetail(p.id, guru.nama);
      await m.tombol(/^Batalkan pengajuan$/).click();
      await m.tombol('Ya, batalkan pengajuan').click();
      await expect(m.page.getByText('Alasan wajib diisi.')).toBeVisible();
      await m.dialog().getByRole('button', { name: 'Kembali' }).click();
      await m.batalkan('Salah pilih guru');
      await expect(m.page.getByText('Dibatalkan', { exact: true }).first()).toBeVisible();
      await expect(m.page.getByText('Salah pilih guru').first()).toBeVisible();
      await expect(m.tombol(/^Batalkan pengajuan$/)).toHaveCount(0);
      expect(await notifikasi(api, 'staf', p.nomor)).toContain('Pengajuan pensiun dibatalkan');

      // Guru yang sama bisa diajukan lagi; sesudah terverifikasi tidak bisa dibatalkan.
      const lagi = await ajukanPensiun(api, guru.id);
      await verifikasiPensiun(api, lagi.id);
      expect(
        await api.gagal('operator', 409, 'POST', `/api/pensiun/${lagi.id}/batalkan`, {
          json: { alasan: 'Terlambat' }
        })
      ).toContain('hanya pengajuan berstatus diajukan atau perlu perbaikan');
    }
  );

  test(
    'PENSIUN-BND-01 berkas tepat 2 MB dan lebih satu byte',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanPensiun(await masuk('operator'));
      await m.keLangkahBerkas(await guruPensiun(api));
      await m
        .slot('ktp')
        .locator('input[type=file]')
        .setInputFiles(pdf('lebih.pdf', 2 * MB + 1));
      await expect(m.toast('Ukuran berkas melebihi 2 MB')).toBeVisible();
      await expect(m.slot('ktp').getByRole('button', { name: 'Pilih file' })).toBeVisible();
      await m.unggahKe('ktp', pdf('pas.pdf', 2 * MB));

      const pesan = await api.gagal('operator', 400, 'POST', '/api/pensiun/berkas', {
        form: { berkas: pdf('lebih.pdf', 2 * MB + 1) }
      });
      expect(pesan).toContain('ukuran berkas melebihi 2 MB');
    }
  );

  test(
    'PENSIUN-BND-02 TMT batas usia di pergantian bulan dan tahun',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanPensiun(await masuk('operator'));
      for (const [lahir, tmt] of [
        ['1967-03-01', '1 April 2027'],
        ['1967-12-31', '1 Januari 2028']
      ]) {
        const guru = await guruPensiun(api, { tanggal_lahir: lahir });
        await m.bukaAjukan();
        await m.pilihGuru(guru);
        await expect(m.page.getByText(`TMT pensiun ${tmt} (batas usia 60 tahun)`)).toBeVisible();
      }
    }
  );

  test(
    'PENSIUN-BND-03 atas permintaan sendiri pada bulan berjalan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanPensiun(await masuk('operator'));
      const guru = await guruPensiun(api);
      // Server menolak bulan berjalan, jadi layar seharusnya tidak menawarkannya.
      expect(
        await api.gagal('operator', 400, 'POST', '/api/pensiun', {
          json: {
            ...bodiPensiun(guru.id, await unggahSemua(api)),
            jenis: 'atas_permintaan_sendiri',
            tmt_pensiun: `${tanggal().slice(0, 7)}-01`
          }
        })
      ).toBe('TMT pensiun harus di masa depan');
      await m.bukaAjukan();
      await m.pilihGuru(guru);
      await m.aps.check();
      await m.bulanAps().click();
      await expect(
        m.tombol(bulanTahun(tanggal())).or(m.tombol('Tahun sebelumnya')).first()
      ).toBeDisabled();
      await m.page.keyboard.press('Escape');
      await expect(m.lanjut).toBeDisabled();
    }
  );

  test('PENSIUN-BND-04 cari nama dua kata', { tag: '@regression' }, async ({ api, masuk }) => {
    const nama = unik('Siti Aminah');
    const guru = await guruPensiun(api, { nama });
    const m = new HalamanPensiun(await masuk('operator'));
    await m.bukaAjukan();
    const cari = m.page.waitForResponse((r) => r.url().includes('/api/pendidik?'));
    await m.nip().fill(guru.nama);
    await cari;
    await expect(m.opsi(new RegExp(nama))).toBeVisible();
  });

  test(
    'PENSIUN-BND-05 kembali ke langkah 1 setelah mengunggah',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const m = new HalamanPensiun(await masuk('operator'));
      await m.keLangkahBerkas(await guruPensiun(api));
      for (const k of KODE_PENSIUN.slice(0, 10)) await m.unggahKe(k);
      await expect(m.page.getByText('10 dari 14 berkas')).toBeVisible();
      await m.tombol('Kembali ke data guru').click();
      await m.lanjut.click();
      await expect(m.page.getByText('10 dari 14 berkas')).toBeVisible();
    }
  );

  test(
    'PENSIUN-POS-20 kartu tahap menyaring daftar pengajuan sekolah',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const baru = await ajukanPensiun(api, (await guruPensiun(api)).id);
      const valid = await ajukanPensiun(api, (await guruPensiun(api)).id);
      await verifikasiPensiun(api, valid.id);
      const m = new HalamanPensiun(await masuk('operator'));
      await m.buka('/dashboard/pensiun', 'Status pensiun sekolah');
      await expect(m.baris(baru.nomor)).toContainText(tglJam(baru.created_at));
      await expect(m.baris(valid.nomor)).toBeVisible();

      await m.tombol(/^Terverifikasi/).click();
      await expect(m.baris(valid.nomor)).toBeVisible();
      await expect(m.baris(baru.nomor)).toHaveCount(0);
      await m.tombol(/^Diajukan/).click();
      await expect(m.baris(baru.nomor)).toBeVisible();
      await expect(m.baris(valid.nomor)).toHaveCount(0);
      await m.tombol(/^Diajukan/).click();
      await expect(m.baris(valid.nomor)).toBeVisible();
    }
  );

  test(
    'PENSIUN-POS-21 tombol hapus mengosongkan NIP guru',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanPensiun(await masuk('operator'));
      await m.bukaAjukan();
      await expect(m.tombol('Hapus isian')).toHaveCount(0);
      await m.pilihGuru(await guruPensiun(api));
      await m.tombol('Hapus isian').click();
      await expect(m.nip()).toHaveValue('');
      await expect(m.nip()).toBeFocused();
      await expect(m.page.getByText('Data ditemukan')).toHaveCount(0);
    }
  );

  // Keputusan 22-12-2026: dibiarkan dulu.
  test.fixme('PENSIUN-BND-06 TMT pada SK bukan tanggal 1', { tag: '@regression' }, async () => {});

  test(
    'PENSIUN-A11Y-01 tombol unggah dapat dibedakan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const m = new HalamanPensiun(await masuk('operator'));
      await m.keLangkahBerkas(await guruPensiun(api));
      await expect(m.page.locator('input[type=file]')).toHaveCount(14);
      for (const k of KODE_PENSIUN) {
        const tombol = m.slot(k).getByRole('button', { name: 'Pilih file' });
        await expect(tombol).toHaveAccessibleName(new RegExp(BERKAS_PENSIUN[k].split(' (')[0]));
      }
    }
  );

  test(
    'PENSIUN-A11Y-02 penilaian berkas dengan keyboard',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      test.slow();
      const p = await ajukanPensiun(api, (await guruPensiun(api)).id);
      const m = new HalamanPensiun(await masuk('staf'));
      await m.bukaDetail(p.id, 'Verifikasi berkas pensiun');
      for (const k of KODE_PENSIUN) {
        await tabKe(m, m.nilai(k, 'Valid'));
        await m.page.keyboard.press('Enter');
        // aria-pressed = status terpilih yang dibacakan pembaca layar.
        await expect(m.nilai(k, 'Valid')).toHaveAttribute('aria-pressed', 'true');
        await expect(m.nilai(k, 'Tidak valid')).toHaveAttribute('aria-pressed', 'false');
      }
      await tabKe(m, m.tombol('Tandai terverifikasi'));
      await m.page.keyboard.press('Enter');
      await tabKe(m, m.tombol('Ya, tandai terverifikasi'));
      await m.page.keyboard.press('Enter');
      await expect(m.toast('Berkas terverifikasi')).toBeVisible();
    }
  );
});
