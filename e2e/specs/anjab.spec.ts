import { readFile } from 'node:fs/promises';
import { HalamanAnjab } from '../pages/anjab';
import {
  KEPALA,
  barisGuru,
  beban,
  berkasSah,
  buatPeriode,
  dataSekolah,
  detail,
  imporApi,
  isianPeriode,
  rombel,
  siapkan,
  tambahGuru,
  xlsx
} from '../support/anjab';
import { NPSN, tanggal, unik } from '../support/data';
import { expect, test } from '../support/test';

// Satu periode per tahun ajaran per Sudin, jadi berkas ini berjalan berurutan.
test.describe.configure({ mode: 'default' });

test.describe('Analisis Jabatan', () => {
  test('ANJAB-POS-01 alur satu periode', { tag: '@e2e' }, async ({ api, masuk }) => {
    test.slow();
    // Periode contoh: formulir periode baru menyalin parameternya dan memilih tahun sesudahnya.
    const contoh = await buatPeriode(api, {}, 'atas');
    const staf = new HalamanAnjab(await masuk('staf'));
    await staf.buka('/dashboard/anjab/periode', 'Buat periode Anjab baru');
    const y = Number(contoh.tahun_ajaran.slice(0, 4)) + 1;
    await expect(staf.isian('Tahun ajaran')).toContainText(`${y}/${y + 1}`);
    await staf.isiTanggal(staf.isian('Tanggal buka pembaruan'), tanggal());
    await staf.isiTanggal(staf.isian('Tanggal tutup pembaruan'), tanggal(21));
    await staf.isiTanggal(staf.isian('Batas pensiun dikeluarkan'), '2027-04-01');
    await expect(staf.page.getByLabel('JP IPA Kelas VII', { exact: true })).toHaveValue('5');
    await staf.tombol('Simpan parameter').click();
    await expect(staf.judul('Impor data master Anjab')).toBeVisible();
    const periodeId = new URL(staf.page.url()).pathname.split('/').at(-2)!;

    await staf.pilihBerkas(berkasSah());
    await staf.tombol('Simpan 3 baris valid').click();
    await expect(staf.page.getByText('3 baris tersimpan')).toBeVisible();
    await staf.tombol('Buka masa pembaruan').click();
    await staf.konfirmasi('Ya, buka pembaruan');
    await expect(staf.toast('Masa pembaruan dibuka')).toBeVisible();

    const id = await dataSekolah(api, periodeId);
    const op = new HalamanAnjab(await masuk('operator'));
    await op.bukaSekolah(id);
    await expect(op.lencana).toHaveText('Draf');
    await op.siswa('VII').fill('280');
    await expect(op.tersimpanOtomatis).toBeVisible();
    await op.kirim();
    await expect(op.lencana).toHaveText('Dikirim');

    await staf.bukaSekolah(id);
    await staf.tombol('Tetapkan hasil').click();
    await staf.konfirmasi('Ya, tetapkan hasil');
    await expect(staf.lencana).toHaveText('Ditetapkan');

    const d = await detail(api, id);
    expect(d.riwayat.map((r: { ke_status: string }) => r.ke_status)).toEqual([
      'draf',
      'dikirim',
      'ditetapkan'
    ]);
    const m = await api.ok('staf', 'GET', `/api/anjab/periode/${periodeId}/monitoring`);
    // 9 rombel × 5 JP / 24 = 2 guru IPA, tersedia 1.
    expect([m.sekolah_ditetapkan, m.kekurangan_guru, m.kelebihan_guru]).toEqual([1, 1, 0]);
    await staf.bukaMonitoring(periodeId);
    await expect(staf.page.getByText(`1 / ${m.total_sekolah}`, { exact: true })).toBeVisible();
  });

  test(
    'ANJAB-POS-02 operator memperbarui rombel dan guru',
    { tag: '@sanity' },
    async ({ api, masuk }) => {
      const k = await siapkan(api);
      const op = new HalamanAnjab(await masuk('operator'));
      await op.bukaSekolah(k.id);
      await op.rombel('VIII').fill('4');
      await expect(op.tersimpanOtomatis).toBeVisible();
      const simpan = op.page.waitForResponse(
        (r) => r.url().includes('/guru/') && r.request().method() === 'PUT'
      );
      await op.pilih(op.mapelRiil(k.guru.nama), 'IPA');
      await op.jpRiil(k.guru.nama).fill('18');
      await op.jpRiil(k.guru.nama).press('Enter');
      expect((await simpan).ok()).toBe(true);
      await op.page.reload();
      await expect(op.rombel('VIII')).toHaveValue('4');
      await expect(op.jpRiil(k.guru.nama)).toHaveValue('18');
      await expect(op.mapelRiil(k.guru.nama)).toContainText('IPA');
    }
  );

  test(
    'ANJAB-POS-03 kembalikan lalu kirim ulang',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await siapkan(api, { sampai: 'dikirim' });
      const catatan = unik('Sesuaikan jumlah siswa');
      const staf = new HalamanAnjab(await masuk('staf'));
      await staf.bukaSekolah(k.id);
      await staf.isian('Catatan untuk sekolah').fill(catatan);
      await staf.tombol('Kembalikan ke sekolah').click();
      await staf.konfirmasi('Ya, kembalikan');
      await expect(staf.lencana).toHaveText('Dikembalikan');

      const op = new HalamanAnjab(await masuk('operator'));
      await op.bukaSekolah(k.id);
      await expect(op.page.getByText(catatan)).toBeVisible();
      await op.siswa('VII').fill('270');
      await expect(op.tersimpanOtomatis).toBeVisible();
      await op.kirim('Kirim ulang');
      await expect(op.lencana).toHaveText('Dikirim');
      expect((await detail(api, k.id)).kiriman_ke).toBe(2);
    }
  );

  test(
    'ANJAB-POS-04 validasi impor dengan baris bermasalah',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const periode = await buatPeriode(api);
      const salahNip = barisGuru();
      salahNip[1] = '123';
      const tanpaNik = barisGuru();
      tanpaNik[2] = '';
      // Baris Excel: 1 judul, 2 sah, 3 NIP salah, 4 sah, 5 NIK kosong.
      const berkas = berkasSah([barisGuru(), salahNip, barisGuru(), tanpaNik]);
      const staf = new HalamanAnjab(await masuk('staf'));
      await staf.bukaImpor(periode.id);
      await staf.pilihBerkas(berkas);
      const angka = (label: string) => staf.page.getByText(label, { exact: true }).locator('..');
      await expect(angka('Total baris')).toContainText('6');
      await expect(angka('Baris valid')).toContainText('4');
      await expect(angka('Baris bermasalah')).toContainText('2');
      const unduhan = staf.page.waitForEvent('download');
      await staf.tombol('Unduh daftar galat').click();
      const csv = await readFile(await (await unduhan).path(), 'utf8');
      const baris = csv.trim().split(/\r\n/).slice(1);
      expect(baris.map((b) => b.split(',').slice(0, 3).join(','))).toEqual([
        '"3","Guru","NIP"',
        '"5","Guru","NIK"'
      ]);
      await staf.tombol('Simpan 4 baris valid').click();
      await expect(staf.page.getByText('4 baris tersimpan')).toBeVisible();
    }
  );

  test('ANJAB-POS-05 perpanjang tenggat', { tag: '@regression' }, async ({ api, masuk }) => {
    // Tenggat lewat tidak bisa dibuat lewat API (butuh jam server); diperpanjang dari hari ini.
    const k = await siapkan(api, { letak: 'atas', periode: { tanggal_tutup: tanggal() } });
    const staf = new HalamanAnjab(await masuk('staf'));
    await staf.bukaPantau(k.periode.id);
    await staf.tombol('Perpanjang tenggat').click();
    await staf.isiTanggal(staf.isian('Tenggat baru', staf.dialog()), tanggal(10));
    await staf.konfirmasi('Simpan tenggat');
    await expect(staf.toast('Tenggat diperpanjang')).toBeVisible();

    await api.ok('operator', 'PUT', `/api/anjab/sekolah/${k.id}/rombel`, {
      json: { rombel: rombel(8, 256) }
    });
    expect((await detail(api, k.id)).tenggat).toBe(tanggal(10));
    const notif = await api.ok('operator', 'GET', '/api/notifikasi');
    expect(JSON.stringify(notif)).toContain(
      `Tenggat pembaruan Analisis Jabatan ${k.periode.tahun_ajaran} diperpanjang`
    );
  });

  test(
    'ANJAB-POS-06 unduh Excel dan PDF monitoring',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await siapkan(api, { letak: 'atas', sampai: 'dikirim' });
      await api.ok('staf', 'POST', `/api/anjab/sekolah/${k.id}/tinjau`, {
        json: { keputusan: 'ditetapkan' }
      });
      const staf = new HalamanAnjab(await masuk('staf'));
      await staf.bukaMonitoring(k.periode.id);
      for (const [tombol, awalan] of [
        ['Unduh Excel', 'PK'],
        ['Unduh laporan Anjab (PDF)', '%PDF']
      ]) {
        const unduhan = staf.page.waitForEvent('download');
        await staf.tombol(tombol).click();
        const isi = await readFile(await (await unduhan).path());
        expect(isi.subarray(0, awalan.length).toString()).toBe(awalan);
        expect(isi.length).toBeGreaterThan(1000);
      }
    }
  );

  test('ANJAB-NEG-01 buka tanpa beban JP', { tag: '@regression' }, async ({ api, masuk }) => {
    const periode = await buatPeriode(api, { beban: [] });
    const staf = new HalamanAnjab(await masuk('staf'));
    await staf.bukaImpor(periode.id);
    await staf.tombol('Buka masa pembaruan').click();
    await expect(staf.dialog()).toBeVisible();
    await expect(staf.page.getByText(/beban JP/i)).toBeVisible({ timeout: 3000 });
    await staf.konfirmasi('Atur parameter');
    await expect(staf.page).toHaveURL(new RegExp(`/anjab/periode\\?id=${periode.id}$`));
    const p = await api.ok('staf', 'GET', `/api/anjab/periode/${periode.id}`);
    expect(p.terkunci).toBe(false);
  });

  test('ANJAB-POS-07 mapel pilihan dihitung per kelompok', { tag: '@api' }, async ({ api }) => {
    const pilihan = { jenjang: 'SMP', mapel: 'Koding', tingkat: 7, jp: 2.5, pilihan: true };
    const k = await siapkan(api, { periode: { beban: [...beban(), pilihan] } });
    const butuh = async () =>
      (await detail(api, k.id)).hasil.versi_sk.mapel.find(
        (m: { mapel: string }) => m.mapel === 'Koding'
      )?.kebutuhan;
    expect(await butuh()).toBeUndefined();
    const isi = (mapel: string) => ({ json: { kelompok: [{ mapel, tingkat: 7, jumlah: 10 }] } });
    await api.ok('operator', 'PUT', `/api/anjab/sekolah/${k.id}/kelompok`, isi('koding'));
    expect(await butuh()).toBe(2); // 10 × 2,5 = 25 JP / 24
    await api.gagal('operator', 400, 'PUT', `/api/anjab/sekolah/${k.id}/kelompok`, isi('IPA'));
  });

  test(
    'ANJAB-POS-08 JP resmi terisi dan kelompok belajar',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const periode = await buatPeriode(api, { beban: [], dasar_jp: 'total' });
      const staf = new HalamanAnjab(await masuk('staf'));
      await staf.page.goto(`/dashboard/anjab/periode?id=${periode.id}`);
      const ipa = staf.page.getByLabel('JP Ilmu Pengetahuan Alam Kelas VII', { exact: true });
      await staf.tombol('Isi sesuai peraturan').click();
      await expect(ipa).toHaveValue('5');
      await staf.pilih(staf.isian('Dasar JP'), 'Intrakurikuler saja');
      await expect(ipa).toHaveValue('4');
      // Isian yang sudah disesuaikan tidak ikut berubah saat dasar JP diganti.
      await ipa.fill('4.5');
      await staf.pilih(staf.isian('Dasar JP'), 'Intrakurikuler + kokurikuler');
      await expect(ipa).toHaveValue('4.5');
      await staf.tombol('Simpan parameter').click();
      await expect(staf.toast('Parameter tersimpan')).toBeVisible();
      await api.ok('staf', 'POST', `/api/anjab/periode/${periode.id}/buka`);

      const id = await dataSekolah(api, periode.id);
      const op = new HalamanAnjab(await masuk('operator'));
      await op.bukaSekolah(id);
      await op.page
        .getByLabel('Kelompok belajar Koding dan Kecerdasan Artifisial Kelas VII', { exact: true })
        .fill('13');
      await expect(op.tersimpanOtomatis).toBeVisible();
      const d = await detail(api, id);
      expect(d.kelompok).toEqual([
        { mapel: 'Koding dan Kecerdasan Artifisial', tingkat: 7, jumlah: 13 }
      ]);
    }
  );

  test('ANJAB-POS-09 pindah antar periode', { tag: '@regression' }, async ({ api, masuk }) => {
    const { periode: berjalan } = await siapkan(api, { letak: 'atas' });
    const disiapkan = await buatPeriode(api, {}, 'atas');
    const pemilih = (h: HalamanAnjab) => h.tombol(/^Ganti periode/);
    const kembali = `Kembali ke periode saat ini (${berjalan.tahun_ajaran})`;

    const staf = new HalamanAnjab(await masuk('staf'));
    await staf.buka('/dashboard/anjab', 'Analisis Jabatan');
    // Periode yang masih diisi sekolah tetap tampil walau tahun berikutnya sudah disiapkan.
    await expect(pemilih(staf)).toContainText(berjalan.tahun_ajaran);
    await pemilih(staf).click();
    await staf.page
      .getByRole('menuitemradio', { name: new RegExp(`^${disiapkan.tahun_ajaran}`) })
      .click();
    await expect(pemilih(staf)).toContainText(disiapkan.tahun_ajaran);
    await expect(staf.page).toHaveURL(new RegExp(`periode=${disiapkan.id}`));
    await staf.tombol(kembali).click();
    await expect(pemilih(staf)).toContainText(berjalan.tahun_ajaran);

    const op = new HalamanAnjab(await masuk('operator'));
    await op.buka('/dashboard/anjab', 'Perbarui rombel & data guru');
    await expect(pemilih(op)).toContainText(berjalan.tahun_ajaran);
    await expect(op.rombel('VII')).toHaveValue('9');
    await pemilih(op).click();
    await expect(
      op.page.getByRole('menuitemradio', { name: new RegExp(`^${disiapkan.tahun_ajaran}`) })
    ).toHaveCount(0);
  });

  test('ANJAB-NEG-10 satu tingkat tanpa beban JP', { tag: '@api' }, async ({ api }) => {
    const p = await buatPeriode(api, { beban: beban().filter((b) => b.tingkat !== 9) });
    const galat = await api.gagal('staf', 400, 'POST', `/api/anjab/periode/${p.id}/buka`);
    expect(galat).toContain('SMP kelas 9');
  });

  test('ANJAB-NEG-02 ubah atau impor sesudah dibuka', { tag: '@api' }, async ({ api }) => {
    const k = await siapkan(api);
    const galat = await api.gagal('staf', 409, 'PUT', `/api/anjab/periode/${k.periode.id}`, {
      json: isianPeriode(Number(k.periode.tahun_ajaran.slice(0, 4)))
    });
    expect(galat).toContain('parameter terkunci');
    await api.gagal('staf', 409, 'POST', `/api/anjab/periode/${k.periode.id}/impor`, {
      form: { berkas: berkasSah(), simpan: true }
    });
  });

  test('ANJAB-NEG-03 kirim data belum lengkap', { tag: '@regression' }, async ({ api, masuk }) => {
    const k = await siapkan(api);
    const op = new HalamanAnjab(await masuk('operator'));
    await op.bukaSekolah(k.id);
    await op.rombel('VII').fill('0');
    await expect(op.tersimpanOtomatis).toBeVisible();
    await op.kirim();
    await expect(op.toast('isi jumlah rombel sebelum mengirim')).toBeVisible();
    expect((await detail(api, k.id)).status).toBe('draf');
  });

  test(
    'ANJAB-NEG-04 mapel riil kosong sesuai petunjuk',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await siapkan(api);
      const guru = await api.guru(NPSN.smpn45);
      const op = new HalamanAnjab(await masuk('operator'));
      await op.bukaSekolah(k.id);
      await op.tombol('Tambah guru').click();
      const dialog = op.dialog();
      await expect(dialog.getByText('Kosongkan bila sama dengan SK.')).toBeVisible();
      await dialog.getByPlaceholder('Nama atau NIP').fill(guru.nama);
      await dialog.getByRole('button', { name: guru.nama }).click();
      await op.isian('Mapel menurut SK', dialog).fill('IPA');
      await dialog.getByRole('button', { name: 'Tambah guru' }).click();
      await expect(dialog).toBeHidden();
      await op.kirim();
      await expect(op.lencana).toHaveText('Dikirim', { timeout: 5000 });
    }
  );

  test('ANJAB-NEG-05 isian terkunci sesudah tenggat', { tag: '@api' }, async ({ api, masuk }) => {
    // Hanya sisi layar (jam peramban); penolakan API ada di test berikutnya.
    const k = await siapkan(api);
    const op = new HalamanAnjab(await masuk('operator'));
    await op.page.clock.setFixedTime(new Date(`${tanggal(22)}T08:00:00+07:00`));
    await op.bukaSekolah(k.id);
    await expect(op.page.getByText('Masa pembaruan sudah ditutup')).toBeVisible();
    await expect(op.rombel('VII')).toHaveCount(0);
    await expect(op.tombol('Kirim pembaruan')).toHaveCount(0);
  });

  test.fixme(
    'ANJAB-NEG-05 API menolak perubahan sesudah tenggat (butuh jam server)',
    { tag: '@api' },
    async () => {}
  );

  test(
    'ANJAB-NEG-06 berkas impor rusak, lembar hilang, atau bukan xlsx',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const periode = await buatPeriode(api);
      await imporApi(api, periode.id, berkasSah());
      const id = await dataSekolah(api, periode.id);
      const sebelum = await detail(api, id);
      const staf = new HalamanAnjab(await masuk('staf'));
      await staf.bukaImpor(periode.id);
      const sah = berkasSah();
      await staf.pilihBerkas({ ...sah, name: 'master.csv', mimeType: 'text/csv' });
      await expect(staf.page.getByText('Pakai berkas .xlsx dari templat resmi.')).toBeVisible();
      await staf.pilihBerkas({ ...sah, buffer: Buffer.from('bukan zip') });
      await expect(staf.toast('berkas bukan spreadsheet .xlsx yang valid')).toBeVisible();
      await staf.pilihBerkas(xlsx({ Sekolah: [KEPALA.Sekolah] }));
      await expect(staf.toast('lembar Rombel tidak ditemukan')).toBeVisible();
      const sesudah = await detail(api, id);
      expect([sesudah.rombel, sesudah.guru]).toEqual([sebelum.rombel, sebelum.guru]);
    }
  );

  test('ANJAB-NEG-07 membuat periode kedua', { tag: '@regression' }, async ({ api, masuk }) => {
    await buatPeriode(api);
    const staf = new HalamanAnjab(await masuk('staf'));
    await staf.buka('/dashboard/anjab', 'Analisis Jabatan');
    await expect(staf.tombol('Buat periode').or(staf.tautan('Buat periode')).first()).toBeVisible({
      timeout: 3000
    });
  });

  test(
    'ANJAB-NEG-08 catatan penetapan terlihat sekolah',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await siapkan(api, { sampai: 'dikirim' });
      const catatan = unik('Catatan penetapan');
      await api.ok('staf', 'POST', `/api/anjab/sekolah/${k.id}/tinjau`, {
        json: { keputusan: 'ditetapkan', catatan }
      });
      const op = new HalamanAnjab(await masuk('operator'));
      await op.bukaSekolah(k.id);
      await expect(op.lencana).toHaveText('Ditetapkan');
      await expect(op.page.getByText(catatan)).toBeVisible({ timeout: 3000 });
    }
  );

  test('ANJAB-NEG-09 simpan otomatis gagal', { tag: '@regression' }, async ({ api, masuk }) => {
    const k = await siapkan(api);
    const op = new HalamanAnjab(await masuk('operator'));
    await op.page.route('**/api/anjab/sekolah/*/rombel', (r) => r.abort(), { times: 1 });
    await op.bukaSekolah(k.id);
    await op.rombel('VIII').fill('5');
    await expect(op.toast('Gagal menyimpan rombel')).toBeVisible();
    await expect(op.tersimpanOtomatis).toBeHidden();
    await op.rombel('VIII').fill('6');
    await expect(op.tersimpanOtomatis).toBeVisible();
    await op.page.reload();
    await expect(op.rombel('VIII')).toHaveValue('6');
  });

  test('ANJAB-BND-01 rombel dihitung dari rasio', { tag: '@api' }, async ({ api }) => {
    const k = await siapkan(api);
    await api.ok('operator', 'PUT', `/api/anjab/sekolah/${k.id}/rombel`, {
      json: { rombel: rombel(10, 288) }
    });
    const { hasil } = await detail(api, k.id);
    expect(hasil.rombel[0].rombel_dihitung).toBe(9);
    const ipa = hasil.versi_sk.mapel.find((m: { mapel: string }) => m.mapel === 'IPA');
    expect(ipa.kebutuhan).toBe(2);
  });

  test('ANJAB-BND-02 batas pensiun guru', { tag: '@api' }, async ({ api }) => {
    const k = await siapkan(api);
    const keluar = await tambahGuru(api, k.id, { tanggalLahir: '1967-03-05' });
    const tetap = await tambahGuru(api, k.id, { tanggalLahir: '1967-04-05' });
    const d = await detail(api, k.id);
    const cari = (nama: string) => d.guru.find((g: { nama: string }) => g.nama === nama);
    expect(cari(keluar.nama)).toMatchObject({ dihitung: false, tmt_pensiun: '2027-04-01' });
    expect(cari(tetap.nama)).toMatchObject({ dihitung: true, tmt_pensiun: '2027-05-01' });
    expect([d.hasil.guru_total, d.hasil.guru_dihitung]).toEqual([3, 2]);
  });

  test('ANJAB-BND-03 batas rombel, siswa, JP', { tag: '@regression' }, async ({ api, masuk }) => {
    const k = await siapkan(api);
    const op = new HalamanAnjab(await masuk('operator'));
    await op.bukaSekolah(k.id);
    const galat = op.page.getByText('Isi bilangan bulat: rombel 0–200, siswa 0–20.000.');
    for (const [isian, batas] of [
      [op.rombel('VII'), 200],
      [op.siswa('VII'), 20000]
    ] as const) {
      await isian.fill(String(batas + 1));
      await expect(galat).toBeVisible();
      await expect(op.tombol('Kirim pembaruan')).toBeDisabled();
      await isian.fill(String(batas));
      await expect(galat).toBeHidden();
    }
    await expect
      .poll(async () => (await detail(api, k.id)).rombel[0])
      .toMatchObject({ jumlah_rombel: 200, jumlah_siswa: 20000 });

    const jp = op.jpRiil(k.guru.nama);
    await jp.fill('61');
    await jp.press('Enter');
    await expect(op.toast('JP riil harus 0–60')).toBeVisible();
    await expect(jp).toHaveValue('24');
    await jp.fill('60');
    await jp.press('Enter');
    await expect.poll(async () => (await detail(api, k.id)).guru[0].jp_riil).toBe(60);

    const url = `/api/anjab/sekolah/${k.id}`;
    for (const r of [rombel(201, 1), rombel(1, 20001)])
      await api.gagal('operator', 400, 'PUT', `${url}/rombel`, { json: { rombel: r } });
    const guruId = (await detail(api, k.id)).guru[0].id;
    await api.gagal('operator', 400, 'PUT', `${url}/guru/${guruId}`, {
      json: { mapel_riil: 'IPA', jp_riil: 61 }
    });
  });

  test('ANJAB-BND-04 kirim pada hari tenggat diterima', { tag: '@api' }, async ({ api }) => {
    // Hanya separuh: jam server tidak bisa diatur ke 23.59.
    const k = await siapkan(api, { periode: { tanggal_tutup: tanggal() } });
    await api.ok('operator', 'POST', `/api/anjab/sekolah/${k.id}/kirim`);
    expect((await detail(api, k.id)).status).toBe('dikirim');
  });

  test.fixme(
    'ANJAB-BND-04 kirim pukul 00.00 sesudah tenggat ditolak (butuh jam server)',
    { tag: '@api' },
    async () => {}
  );

  test('ANJAB-BND-05 impor 20.000 dan 20.001 baris', { tag: '@api' }, async ({ api }) => {
    test.slow();
    const periode = await buatPeriode(api);
    const dasar = barisGuru();
    const urut = (i: number) =>
      dasar.map((v, j) => (j === 1 ? `1990${String(i).padStart(14, '0')}` : v));
    const berkas = (n: number) =>
      xlsx({
        Sekolah: [KEPALA.Sekolah],
        Rombel: [KEPALA.Rombel],
        Guru: [KEPALA.Guru, ...Array.from({ length: n }, (_, i) => urut(i))]
      });
    // Validasi saja (tanpa simpan) agar basis data tidak diisi 20.000 guru.
    const h = await imporApi(api, periode.id, berkas(20000), false);
    expect([h.total_baris, h.baris_valid]).toEqual([20000, 20000]);
    const galat = await api.gagal('staf', 400, 'POST', `/api/anjab/periode/${periode.id}/impor`, {
      form: { berkas: berkas(20001) }
    });
    expect(galat).toContain('maksimal 20000 baris');
  });

  test(
    'ANJAB-A11Y-01 nama sel isian JP dan rombel',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const draf = await buatPeriode(api, {}, 'atas');
      const staf = new HalamanAnjab(await masuk('staf'));
      await staf.page.goto(`/dashboard/anjab/periode?id=${draf.id}`);
      const jp = staf.page.getByRole('table').getByRole('spinbutton');
      await expect(jp).toHaveCount(3);
      for (const [i, kelas] of ['VII', 'VIII', 'IX'].entries())
        await expect(jp.nth(i)).toHaveAccessibleName(`JP IPA Kelas ${kelas}`);

      const k = await siapkan(api);
      const op = new HalamanAnjab(await masuk('operator'));
      await op.bukaSekolah(k.id);
      for (const kelas of ['VII', 'VIII', 'IX']) {
        await expect(op.rombel(kelas)).toBeVisible();
        await expect(op.siswa(kelas)).toBeVisible();
      }
      await expect(op.jpRiil(k.guru.nama)).toBeVisible();
    }
  );

  test(
    'ANJAB-POS-20 tinjauan Sudin memuat sertifikasi dan JP riil per guru',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await siapkan(api, { sampai: 'dikirim' });
      const staf = new HalamanAnjab(await masuk('staf'));
      await staf.bukaSekolah(k.id);
      await expect(staf.judul(/./)).toBeVisible();
      await expect(staf.page.getByRole('columnheader', { name: 'Sertifikasi' })).toBeVisible();
      await expect(staf.baris(k.guru.nama)).toContainText('24');
    }
  );

  test(
    'ANJAB-POS-21 filter jenjang dan hapus filter',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const k = await siapkan(api, { sampai: 'dikirim' });
      const staf = new HalamanAnjab(await masuk('staf'));
      await staf.bukaPantau(k.periode.id);
      await staf.pilih(staf.isian('Jenjang'), 'SMP');
      await expect(staf.baris(/SMP Negeri 45/)).toBeVisible();
      await staf.tombol('Hapus filter').first().click();
      await expect(staf.isian('Jenjang')).toHaveText(/semua/i);
      await staf.bukaMonitoring(k.periode.id);
      await staf.pilih(staf.isian('Jenjang'), 'SMP');
      await expect(staf.isian('Sekolah')).toBeVisible();
      await staf.tombol('Hapus filter').first().click();
      await expect(staf.isian('Jenjang')).toHaveText(/semua/i);
    }
  );
});
