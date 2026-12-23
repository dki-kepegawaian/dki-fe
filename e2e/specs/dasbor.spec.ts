import { readFile } from 'node:fs/promises';
import { HalamanDasbor } from '../pages/dasbor';
import { NPSN, hariKerja, tanggal, unik } from '../support/data';
import {
  JS,
  buatCuti,
  buatDisiplin,
  buatOperator,
  buatStaf,
  buatTiket,
  cariBerhalaman,
  kembalikanCuti,
  perbaikiCuti
} from '../support/navigasi';
import { bulanTahun } from '../../src/lib/format';
import { expect, test } from '../support/test';

test.describe('Dasbor, Tugas & Rekap', () => {
  test(
    'DASH-POS-01 tugas staf muncul setelah operator mengajukan',
    { tag: '@sanity' },
    async ({ api, masuk }) => {
      const staf = await buatStaf(api, JS);
      const op = await buatOperator(api, JS);
      const guru = await api.guru(JS, { nama: unik('Tugasan') });
      const cuti = await buatCuti(api, op.sesi, guru.id);
      const d = new HalamanDasbor(await masuk(staf.sesi));
      await d.buka('/dashboard/tugas?modul=cuti', 'Tugas Saya');
      const baris = d.baris(guru.nama);
      await cariBerhalaman(d.page, baris);
      await expect(baris).toContainText('Periksa berkas digital');
      await baris.getByRole('link', { name: 'Tinjau' }).click();
      await expect(d.page).toHaveURL(new RegExp(`/dashboard/cuti/${cuti.id}$`));
      await expect(d.page.getByText(cuti.nomor).first()).toBeVisible();
    }
  );

  test('DASH-POS-02 saring Daftar Pengajuan', { tag: '@regression' }, async ({ api, masuk }) => {
    const staf = await buatStaf(api, JS);
    const op = await buatOperator(api, JS);
    const guru = await api.guru(JS);
    const cuti = await buatCuti(api, op.sesi, guru.id);
    await buatTiket(api, op.sesi);
    const [milik] = await api.ok(staf.sesi, 'GET', '/api/dasbor/pengajuan', {
      query: { search: cuti.nomor }
    });
    const label: Record<string, string> = {
      perlu_perbaikan: 'Perlu Perbaikan',
      menunggu_surat_fisik: 'Menunggu Surat Fisik',
      diproses: 'Diproses',
      selesai: 'Selesai'
    };
    const d = new HalamanDasbor(await masuk(staf.sesi));
    await d.buka('/dashboard/pengajuan', 'Daftar Pengajuan');
    await d.saring('Status', new RegExp(`^${label[milik.kelompok]}\\s*\\d+$`));
    await d.tombol(/^Layanan/).click();
    for (const l of ['Cuti', 'Layanan Dapodik'])
      await d.page.getByRole('menuitemcheckbox', { name: l }).click();
    await d.page.keyboard.press('Escape');
    await expect(d.page).toHaveURL(/kelompok=/);
    await expect(d.page).toHaveURL(/modul=cuti(,|%2C)dapodik/);
    await d.page.reload();

    await expect(async () => {
      const res = await api.kirim(staf.sesi, 'GET', '/api/dasbor/pengajuan', {
        query: { kelompok: milik.kelompok, modul: 'cuti,dapodik', per_page: 20 }
      });
      const { data, pagination } = await res.json();
      await expect(d.isiTabel).toHaveCount(data.length);
      await expect(d.saringan('Status')).toHaveText(
        new RegExp(`^Status: ${label[milik.kelompok]}\\s*${pagination.total}$`),
        { timeout: 2000 }
      );
    }).toPass();
    for (const baris of await d.isiTabel.all()) await expect(baris).toContainText(/Cuti|Dapodik/);
  });

  test('DASH-POS-03 unduh rekap pengajuan CSV', { tag: '@regression' }, async ({ api, masuk }) => {
    const staf = await buatStaf(api, JS);
    const op = await buatOperator(api, JS);
    const cuti = await buatCuti(api, op.sesi, (await api.guru(JS)).id);
    const tiket = await buatTiket(api, op.sesi);
    const d = new HalamanDasbor(await masuk(staf.sesi));
    await d.buka('/dashboard/pengajuan?modul=cuti', 'Daftar Pengajuan');
    const unduhan = d.page.waitForEvent('download');
    await d.tombol('Unduh rekap').click();
    // Diperiksa sebelum membaca berkas: notifikasi hilang sendiri setelah beberapa detik.
    await expect(d.toast('Rekap diunduh')).toBeVisible();
    const berkas = await unduhan;
    expect(berkas.suggestedFilename()).toBe('rekap-pengajuan.csv');
    const [judul, ...isi] = (await readFile(await berkas.path(), 'utf8')).trim().split(/\r?\n/);
    expect(judul).toContain('modul,nomor,pegawai,sekolah,status');
    expect(isi.filter((b) => !/^cuti,/i.test(b))).toEqual([]);
    expect(isi.join('\n')).toContain(cuti.nomor);
    expect(isi.join('\n')).not.toContain(tiket.nomor);
  });

  test(
    'DASH-POS-04 rekap pimpinan per bulan dan PDF',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      await buatCuti(api, 'operator', (await api.guru(NPSN.smpn45)).id);
      const d = new HalamanDasbor(await masuk('pimpinan'));
      await d.buka('/dashboard');
      await d.tautan('Rekap kepegawaian').first().click();
      await expect(d.judul('Rekap kepegawaian')).toBeVisible();
      // Pilihan: bulan ini dan 11 bulan sebelumnya.
      const [y, m] = tanggal().split('-').map(Number);
      const bulanIni = tanggal().slice(0, 7);
      const lalu = new Date(Date.UTC(y, m - 12, 1)).toISOString().slice(0, 7);

      for (const bulan of [lalu, bulanIni]) {
        await d.pilih(d.pilihBulan, bulanTahun(`${bulan}-01`));
        await expect(async () => {
          const r = await api.ok('pimpinan', 'GET', '/api/dasbor/ringkasan', { query: { bulan } });
          const cuti = r.modul.find((m: { kode: string }) => m.kode === 'cuti');
          await expect(d.kartu('Cuti')).toContainText(
            `Selesai ${cuti.selesai} dari ${cuti.total}`,
            {
              timeout: 3000
            }
          );
        }).toPass();
      }

      await d.pilih(d.pilihBulan, bulanTahun(`${lalu}-01`));
      const unduhan = d.page.waitForEvent('download');
      await d.tombol('Unduh rekap (PDF)').click();
      const berkas = await unduhan;
      expect(berkas.suggestedFilename()).toBe(`rekap-kepegawaian-${lalu}.pdf`);
      expect((await readFile(await berkas.path())).subarray(0, 4).toString()).toBe('%PDF');
    }
  );

  test(
    'DASH-POS-05 beranda operator menampilkan perlu tindakan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const staf = await buatStaf(api, JS);
      const op = await buatOperator(api, JS);
      const guru = await api.guru(JS, { nama: unik('Perbaikan') });
      const cuti = await buatCuti(api, op.sesi, guru.id);
      await kembalikanCuti(api, staf.sesi, cuti.id);
      try {
        const d = new HalamanDasbor(await masuk(op.sesi));
        await d.buka('/dashboard');
        const baris = d.baris(guru.nama);
        await expect(baris).toBeVisible();
        await baris.getByRole('link', { name: 'Perbaiki' }).click();
        await expect(d.page).toHaveURL(new RegExp(`/dashboard/cuti/${cuti.id}`));
      } finally {
        // Supaya panel "Perlu tindakan" sekolah JS tidak menumpuk antar-run.
        await perbaikiCuti(api, op.sesi, cuti.id);
      }
    }
  );

  test('DASH-NEG-01 parameter URL diubah manual', { tag: '@regression' }, async ({ masuk }) => {
    const d = new HalamanDasbor(await masuk('pimpinan'));
    await d.page.goto('/dashboard/rekap?bulan=2026-13');
    await expect(d.page.getByText('bulan harus berformat YYYY-MM')).toBeVisible({
      timeout: 30_000
    });
    await expect(d.pilihBulan).toBeVisible();

    const s = new HalamanDasbor(await masuk('staf'));
    await s.page.goto('/dashboard/pengajuan?modul=abc');
    await expect(s.page.getByText('modul tidak dikenal: abc')).toBeVisible({ timeout: 30_000 });
    await expect(s.judul('Daftar Pengajuan')).toBeVisible();
  });

  test('DASH-NEG-02 status disiplin tidak bocor ke operator', { tag: '@api' }, async ({ api }) => {
    const guru = await api.guru(NPSN.smpn45);
    const kasus = await buatDisiplin(api, 'operator', guru.id);
    const [asli] = await api.ok('staf', 'GET', '/api/dasbor/pengajuan', {
      query: { search: kasus.nomor }
    });
    const [lihat] = await api.ok('operator', 'GET', '/api/dasbor/pengajuan', {
      query: { search: kasus.nomor }
    });
    expect(lihat.pegawai ?? null).toBeNull();
    expect.soft(lihat.status).not.toBe(asli.status);
    const csv = await (
      await api.kirim('operator', 'GET', '/api/dasbor/pengajuan/ekspor', {
        query: { search: kasus.nomor }
      })
    ).text();
    expect(csv).toContain(kasus.nomor);
    expect.soft(csv).not.toContain(`,${asli.status},`);
  });

  test(
    'DASH-NEG-03 riwayat layanan guru tidak membuka kasus disiplin',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const guru = await api.guru(NPSN.smpn45);
      // Cuti sebagai penanda bahwa riwayat sudah termuat.
      await buatCuti(api, 'operator', guru.id);
      await buatDisiplin(api, 'operator', guru.id);
      for (const peran of ['operator', 'pimpinan'] as const) {
        const d = new HalamanDasbor(await masuk(peran));
        await d.buka(`/dashboard/pendidik/${guru.id}`, guru.nama);
        const main = d.page.getByRole('main');
        await expect(main.getByText('Cuti').first()).toBeVisible();
        await expect.soft(main.getByText('Sikap Disiplin'), peran).toHaveCount(0);
      }
    }
  );

  test(
    'DASH-NEG-04 pintasan Layanan Dapodik di beranda',
    { tag: '@regression' },
    async ({ masuk }) => {
      const d = new HalamanDasbor(await masuk('operator'));
      await d.buka('/dashboard');
      await d.page
        .getByRole('main')
        .getByRole('link', { name: /Layanan Dapodik/ })
        .click();
      await expect(d.page).toHaveURL(/\/dashboard\/dapodik/);
      await expect(d.page.getByRole('radio').first()).toBeVisible({ timeout: 5000 });
    }
  );

  test(
    'DASH-BND-01 bulan tanpa data dan pergantian bulan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      // Sekolah JS: bulan terlama pada pilihan pasti kosong. Jam browser saja yang diatur.
      const staf = await buatStaf(api, JS);
      const d = new HalamanDasbor(await masuk(staf.sesi));
      await d.page.clock.setFixedTime('2027-01-01T00:30:00+07:00');
      await d.page.goto('/dashboard/rekap');
      await expect(d.pilihBulan).toHaveText('Januari 2027');
      await d.pilih(d.pilihBulan, 'Februari 2026');
      await expect(d.kartu('Cuti').getByText('Belum ada data bulan ini.')).toBeVisible();
    }
  );

  test('DASH-BND-02 tenggat tugas melewati akhir pekan', { tag: '@api' }, async ({ api }) => {
    const hari = new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      timeZone: 'Asia/Jakarta'
    });
    // Tenggat dihitung dari jam server; hanya Kamis/Jumat yang melewati akhir pekan.
    test.skip(!['Thu', 'Fri'].includes(hari), 'butuh jam server: hanya berlaku Kamis atau Jumat');
    const staf = await buatStaf(api, JS);
    const op = await buatOperator(api, JS);
    const guru = await api.guru(JS);
    const cuti = await buatCuti(api, op.sesi, guru.id);
    const tugas: { id: string; tenggat: string }[] = await api.ok(
      staf.sesi,
      'GET',
      '/api/dasbor/tugas',
      { query: { modul: 'cuti', per_page: 100 } }
    );
    expect(tugas.find((t) => t.id === cuti.id)?.tenggat.slice(0, 10)).toBe(hariKerja(2));
  });
});
