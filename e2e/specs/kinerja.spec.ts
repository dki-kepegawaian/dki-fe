import { readFile } from 'node:fs/promises';
import { HalamanKinerja } from '../pages/kinerja';
import { NPSN, pdf, unik } from '../support/data';
import {
  PARAMETER,
  TUJUH_EMPAT,
  detail,
  nilai,
  pegawaiBaru,
  penilaian,
  periodeKini
} from '../support/kinerja';
import { expect, test } from '../support/test';

const labelSemester = (p: { tahun: number; semester: number }) =>
  `Semester ${p.semester} · ${p.semester === 1 ? 'Januari–Juni' : 'Juli–Desember'} ${p.tahun}`;

test.describe('Kinerja P3K Paruh Waktu', () => {
  test('KINERJA-POS-01 alur penilaian sampai Final', { tag: '@e2e' }, async ({ api, masuk }) => {
    const pegawai = await pegawaiBaru(api);
    const op = new HalamanKinerja(await masuk('operator'));
    await op.bukaNilai(pegawai.id, periodeKini());
    await op.isiNilai([4, 4, 5, 4, 4, 4, 5]);
    await op.buatDokumen();
    await expect(op.lencana).toHaveText('Menunggu TTD');
    const id = new URL(op.page.url()).pathname.split('/').pop()!;

    const staf = new HalamanKinerja(await masuk('staf'));
    await staf.buka('/dashboard/kinerja-p3k', 'Unggah dokumen bertanda tangan');
    const baris = staf.baris(pegawai.nama);
    // Antrean urut terbaru; baris pertama sudah terpilih sendiri.
    await expect(baris).toBeVisible();
    const pilih = baris.getByRole('button', { name: 'Pilih' });
    if (await pilih.isVisible()) await pilih.click();
    await expect(staf.page.getByRole('heading', { level: 2, name: pegawai.nama })).toBeVisible();
    await staf.page.locator('input[type=file]').setInputFiles(pdf('ttd.pdf'));
    await staf.centang(/^Tanda tangan dan stempel/).check();
    await staf.centang(/^Nama pegawai, periode, dan nilai sama/).check();
    await staf.tombol('Tetapkan Final & arsipkan').click();
    await staf.dialog().getByRole('button', { name: 'Ya, tetapkan Final' }).click();
    await expect(staf.toast('Dokumen ditetapkan Final')).toBeVisible();

    await op.page.reload();
    await expect(op.lencana).toHaveText('Final');
    const unduhan = op.page.waitForEvent('download');
    await op.tombol('Unduh dokumen Final').click();
    const isi = await readFile(await (await unduhan).path());
    expect(isi.subarray(0, 4).toString()).toBe('%PDF');

    const k = await detail(api, id);
    expect(k.riwayat.map((r: { ke_status: string }) => r.ke_status)).toEqual([
      'draf',
      'menunggu_ttd',
      'final'
    ]);
    const arsip = await api.ok('staf', 'GET', '/api/arsip', { query: { pendidik_id: pegawai.id } });
    expect(arsip.map((a: { nomor: string }) => a.nomor)).toContain(k.nomor);
  });

  test('KINERJA-POS-02 simpan draf sebagian', { tag: '@sanity' }, async ({ api, masuk }) => {
    const pegawai = await pegawaiBaru(api);
    const k = new HalamanKinerja(await masuk('operator'));
    await k.bukaNilai(pegawai.id, periodeKini());
    await k.isiNilai([3, 4, 5]);
    await k.tombol('Simpan draf').click();
    await expect(k.toast('Draf tersimpan')).toContainText(/P3K-\d{4}-\d{4,}/);
    await expect(k.page).toHaveURL(/\/kinerja-p3k\/[0-9a-f-]{36}\/nilai$/);
    await k.page.reload();
    for (const [i, n] of [3, 4, 5].entries())
      await expect(k.nilai(PARAMETER[i][1], n)).toBeChecked();
    await expect(k.page.getByRole('radio', { checked: true })).toHaveCount(3);
  });

  test('KINERJA-POS-03 arsip Final tersaring', { tag: '@regression' }, async ({ api, masuk }) => {
    const kode = unik('Arsip').slice(-8);
    const { tahun, semester } = periodeKini();
    const lalu = semester === 2 ? { tahun, semester: 1 } : { tahun: tahun - 1, semester: 2 };
    const a = await pegawaiBaru(api, { nama: `Saring ${kode} A` });
    const b = await pegawaiBaru(api, { nama: `Saring ${kode} B` });
    await penilaian(api, 'final', { pendidik: a, periode: { tahun, semester } });
    await penilaian(api, 'final', { pendidik: a, periode: lalu });
    await penilaian(api, 'final', { pendidik: b, periode: { tahun, semester } });

    const k = new HalamanKinerja(await masuk('operator'));
    await k.buka('/dashboard/kinerja-p3k/arsip', 'Unduh dokumen kinerja Final');
    const periode = k.isian('Periode');
    const cari = k.page.getByPlaceholder('Cari nama pegawai');
    await k.pilih(periode, labelSemester(lalu));
    await cari.fill(kode);
    await expect(k.baris(kode)).toHaveCount(1);
    await expect(k.baris(a.nama)).toBeVisible();
    await k.pilih(periode, labelSemester({ tahun, semester }));
    await expect(k.baris(kode)).toHaveCount(2);
    await cari.fill(b.nama);
    await expect(k.baris(kode)).toHaveCount(1);
    await expect(k.baris(b.nama)).toBeVisible();
  });

  test(
    'KINERJA-NEG-01 dokumen saat nilai belum lengkap',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const d = await penilaian(api, 'draf', { nilai: nilai([4, 4, 4, 4, 4, 4]) });
      const k = new HalamanKinerja(await masuk('operator'));
      await k.bukaDraf(d.id);
      await expect(k.page.getByText('1 parameter belum diisi')).toBeVisible();
      await expect(k.tombol('Buat dokumen penilaian')).toBeDisabled();
      const galat = await api.gagal('operator', 400, 'POST', `/api/kinerja-p3k/${d.id}/dokumen`);
      expect(galat).toContain('1 parameter belum diisi');
    }
  );

  test(
    'KINERJA-NEG-02 pegawai bukan PPPK Paruh Waktu',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      const k = new HalamanKinerja(await masuk('operator'));
      await k.bukaNilai(guru.id, periodeKini());
      await k.isiNilai([4, 4, 4, 4, 4, 4, 4]);
      await k.tombol('Simpan draf').click();
      await expect(k.toast('Draf gagal disimpan')).toContainText(
        'penilaian ini hanya untuk pegawai PPPK Paruh Waktu'
      );
    }
  );

  test('KINERJA-NEG-03 mengubah nilai setelah dokumen dibuat', { tag: '@api' }, async ({ api }) => {
    const d = await penilaian(api, 'menunggu_ttd');
    await api.gagal('operator', 409, 'PUT', `/api/kinerja-p3k/${d.id}`, {
      json: { nilai: nilai([1, 1, 1, 1, 1, 1, 1]) }
    });
    expect((await detail(api, d.id)).nilai).toEqual(TUJUH_EMPAT);
  });

  test(
    'KINERJA-NEG-04 koreksi nilai sesudah dokumen',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const d = await penilaian(api, 'menunggu_ttd');
      const buka = `/api/kinerja-p3k/${d.id}/buka-kembali`;
      await api.gagal('operator', 403, 'POST', buka, { json: { alasan: 'Salah nilai' } });
      for (const alasan of ['', '   ', 'a'.repeat(1001)])
        await api.gagal('staf', 400, 'POST', buka, { json: { alasan } });

      const alasan = unik('Nilai Loyal keliru');
      const staf = new HalamanKinerja(await masuk('staf'));
      await staf.page.goto(`/dashboard/kinerja-p3k/${d.id}`);
      await staf.tombol('Buka kembali nilai').click();
      const ya = staf.dialog().getByRole('button', { name: 'Ya, buka kembali' });
      await ya.click();
      await expect(staf.dialog().getByText(/^Alasan wajib diisi/)).toBeVisible();
      await staf.isian('Alasan', staf.dialog()).fill(alasan);
      await ya.click();
      await expect(staf.toast('Penilaian dibuka kembali')).toBeVisible();
      const draf = await detail(api, d.id);
      expect(draf.status).toBe('draf');
      expect(draf.dokumen_sistem ?? null).toBeNull();
      const notif = await api.ok('operator', 'GET', '/api/notifikasi');
      expect(JSON.stringify(notif)).toContain(alasan);

      const op = new HalamanKinerja(await masuk('operator'));
      await op.bukaDraf(d.id);
      await expect(op.page.getByText(alasan)).toBeVisible();
      await op.nilai('Loyal', 5).click();
      await op.buatDokumen();
      await expect(op.lencana).toHaveText('Menunggu TTD');
      const baru = await detail(api, d.id);
      expect(baru.nilai).toEqual({ ...TUJUH_EMPAT, loyal: 5 });
      expect(baru.dokumen_sistem).toBeTruthy();

      const final = await penilaian(api, 'final');
      await api.gagal('staf', 409, 'POST', `/api/kinerja-p3k/${final.id}/buka-kembali`, {
        json: { alasan }
      });
    }
  );

  test(
    'KINERJA-NEG-05 buat dokumen gagal lalu diulang',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const pegawai = await pegawaiBaru(api);
      const k = new HalamanKinerja(await masuk('operator'));
      await k.page.route('**/api/kinerja-p3k/*/dokumen', (r) => r.abort(), { times: 1 });
      await k.bukaNilai(pegawai.id, periodeKini());
      await k.isiNilai([4, 4, 4, 4, 4, 4, 4]);
      await k.buatDokumen();
      await expect(k.toast('Dokumen gagal dibuat')).toBeVisible();
      await expect(k.dialog()).toBeHidden();
      const ulang = k.page.waitForResponse(
        (r) => r.url().includes('/api/kinerja-p3k') && r.request().method() !== 'GET'
      );
      await k.buatDokumen();
      expect((await ulang).status(), 'permintaan simpan saat diulang').toBeLessThan(300);
      await expect(k.lencana).toHaveText('Menunggu TTD');
    }
  );

  test('KINERJA-NEG-06 pegawai pindah sekolah', { tag: '@regression' }, async ({ api }) => {
    const d = await penilaian(api);
    const p = d.pegawai as Awaited<ReturnType<typeof pegawaiBaru>>;
    await api.ok('admin', 'PUT', `/api/pendidik/${p.id}`, {
      json: {
        sekolah_id: await api.sekolahId(NPSN.rawaBuaya),
        nama: p.nama,
        status_kepegawaian: 'PPPK_PW',
        jabatan: p.jabatan
      }
    });
    const daftar = await api.ok('operatorSd', 'GET', '/api/kinerja-p3k/pegawai', {
      query: { ...periodeKini(), search: p.nama }
    });
    // Satu penilaian per periode: sekolah baru melihat pegawai sudah dinilai (tanpa nilainya),
    // sekolah lama tetap bisa menyelesaikannya.
    expect(daftar).toHaveLength(1);
    expect(daftar[0].penilaian).toMatchObject({
      id: '',
      status: 'draf',
      nilai_akhir: null,
      di_sekolah_lain: true
    });
    expect(daftar[0].penilaian.sekolah_nama).toBeTruthy();
    const lama = await api.ok('operator', 'GET', '/api/kinerja-p3k/pegawai', {
      query: { ...periodeKini(), search: p.nama }
    });
    expect(lama).toHaveLength(1);
    expect(lama[0].penilaian).toMatchObject({ id: d.id, di_sekolah_lain: false });
    await api.ok('operator', 'POST', `/api/kinerja-p3k/${d.id}/dokumen`);
  });

  test('KINERJA-NEG-07 pindaian tanpa centang pernyataan', { tag: '@api' }, async ({ api }) => {
    const d = await penilaian(api, 'menunggu_ttd');
    for (const centang of [{ data_sesuai: true }, { ttd_jelas: true }] as Record<string, boolean>[])
      await api.gagal('staf', 400, 'POST', `/api/kinerja-p3k/${d.id}/final`, {
        form: { berkas: pdf(), ...centang }
      });
    expect((await detail(api, d.id)).status).toBe('menunggu_ttd');
  });

  test('KINERJA-BND-01 pembulatan dan batas predikat', { tag: '@api' }, async ({ api }) => {
    // Paling banyak 7 parameter, jadi rata-rata 1,45–1,499 (dst.) tidak mungkin; dipakai tetangganya.
    const kasus: [number[], number, string][] = [
      [[2, 2, 2, 1, 1, 1, 1], 1.4, 'Sangat kurang'],
      [[2, 1], 1.5, 'Kurang'],
      [[3, 3, 3, 2, 2, 2, 2], 2.4, 'Kurang'],
      [[3, 2], 2.5, 'Cukup'],
      [[4, 4, 4, 3, 3, 3, 3], 3.4, 'Cukup'],
      [[4, 3], 3.5, 'Baik'],
      [[5, 5, 5, 4, 4, 4, 4], 4.4, 'Baik'],
      [[5, 4], 4.5, 'Sangat baik'],
      [[5, 5, 5, 5, 4, 4, 4], 4.6, 'Sangat baik']
    ];
    const d = await penilaian(api, 'draf', { nilai: {} });
    for (const [angka, akhir, predikat] of kasus) {
      const r = await api.ok('operator', 'PUT', `/api/kinerja-p3k/${d.id}`, {
        json: { nilai: nilai(angka) }
      });
      expect([r.nilai_akhir, r.predikat], angka.join(',')).toEqual([akhir, predikat]);
    }
  });

  test('KINERJA-BND-02 pergantian semester', { tag: '@regression' }, async ({ masuk }) => {
    const k = new HalamanKinerja(await masuk('operator'));
    for (const [jam, periode] of [
      ['2026-06-30T23:30:00+07:00', 'Semester 1 · Januari–Juni 2026'],
      ['2026-07-01T00:30:00+07:00', 'Semester 2 · Juli–Desember 2026']
    ]) {
      await k.page.clock.setFixedTime(new Date(jam));
      await k.buka('/dashboard/kinerja-p3k', 'Nilai kinerja P3K Paruh Waktu');
      await expect(k.isian('Periode')).toContainText(periode);
    }
  });

  test(
    'KINERJA-BND-03 rekap lebih dari 10 penilaian',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const nomor: string[] = [];
      for (let i = 0; i < 15; i++) nomor.push((await penilaian(api)).nomor);
      const k = new HalamanKinerja(await masuk('staf'));
      await k.buka('/dashboard/kinerja-p3k', 'Unggah dokumen bertanda tangan');
      const unduhan = k.page.waitForEvent('download');
      await k.tombol('Unduh rekap').click();
      const csv = await readFile(await (await unduhan).path(), 'utf8');
      expect(csv.split('\n').length - 1).toBeGreaterThanOrEqual(15);
      for (const n of nomor) expect(csv).toContain(n);
    }
  );

  test(
    'KINERJA-A11Y-01 pilihan nilai per parameter',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const pegawai = await pegawaiBaru(api);
      const k = new HalamanKinerja(await masuk('operator'));
      await k.bukaNilai(pegawai.id, periodeKini());
      for (const [, label] of PARAMETER) {
        const grup = k.page.getByRole('radiogroup', { name: label, exact: true });
        await expect(grup.getByRole('radio')).toHaveCount(5);
      }
      // Hanya keyboard: Tab menuju pilihan 4 tiap kelompok, lalu spasi.
      await k.nilai(PARAMETER[0][1], 1).focus();
      for (const [i, [, label]] of PARAMETER.entries()) {
        for (let t = 0; t < (i === 0 ? 3 : 5); t++) await k.page.keyboard.press('Tab');
        await expect(k.nilai(label, 4)).toBeFocused();
        await k.page.keyboard.press('Space');
        await expect(k.nilai(label, 4)).toBeChecked();
      }
      await expect(k.tombol('Buat dokumen penilaian')).toBeEnabled();
    }
  );

  test(
    'KINERJA-POS-20 antrean TTD menyebut periode tiap dokumen',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const p = { tahun: periodeKini().tahun - 1, semester: 1 };
      const k = await penilaian(api, 'menunggu_ttd', { periode: p });
      const staf = new HalamanKinerja(await masuk('staf'));
      await staf.buka('/dashboard/kinerja-p3k');
      await expect(staf.page.getByText('Periode', { exact: true }).first()).toBeVisible();
      await expect(
        staf.page
          .locator('div')
          .filter({ hasText: k.pegawai.nama })
          .filter({ hasText: `Semester ${p.semester} ${p.tahun}` })
          .first()
      ).toBeVisible();
    }
  );
});
