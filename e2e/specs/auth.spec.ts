import { HalamanMasuk } from '../pages/masuk';
import { AKUN, type Peran } from '../support/api';
import { sandiAdmin, sandiDemo } from '../support/env';
import { expect, pelanggaranAxe, test } from '../support/test';

const LOGIN = '**/api/auth/login';
const REFRESH = '**/api/auth/refresh';
const PERAN: Peran[] = ['staf', 'operator', 'pimpinan', 'admin'];

test.describe('Masuk & Sesi', () => {
  for (const peran of PERAN) {
    test(`AUTH-POS-01 masuk sebagai ${peran}`, { tag: '@smoke' }, async ({ page }) => {
      const m = new HalamanMasuk(page);
      await m.bukaMasuk();
      await m.masuk(AKUN[peran], peran === 'admin' ? sandiAdmin() : sandiDemo());
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole('navigation', { name: 'Menu utama' })).toBeVisible();
    });
  }

  test(
    'AUTH-POS-02 email tanpa membedakan huruf besar',
    { tag: '@regression' },
    async ({ page }) => {
      const m = new HalamanMasuk(page);
      await m.bukaMasuk();
      await m.masuk(AKUN.operator.replace('operator', 'Operator'), sandiDemo());
      await expect(page).toHaveURL(/\/dashboard$/);
    }
  );

  test(
    'AUTH-POS-08 tanpa "Ingat saya", sesi berakhir saat browser ditutup',
    { tag: '@regression' },
    async ({ page }) => {
      const m = new HalamanMasuk(page);
      const kedaluwarsa = async () =>
        (await page.context().cookies()).find((c) => c.name === 'access_token')?.expires;
      await m.bukaMasuk();
      await m.centang(/Ingat saya/).click();
      await m.masuk(AKUN.operator, sandiDemo());
      await expect(page).toHaveURL(/\/dashboard$/);
      expect(await kedaluwarsa()).toBe(-1);
    }
  );

  test('AUTH-POS-03 keluar dari aplikasi', { tag: '@sanity' }, async ({ api, masuk }) => {
    // Keluar mencabut semua sesi akun, jadi memakai akun sendiri.
    const a = await api.akun('admin');
    const page = await masuk(await api.login(a.email, a.password));
    const m = new HalamanMasuk(page);
    await m.buka('/dashboard');
    await m.tombol(new RegExp(a.name)).click();
    await page.getByText('Keluar', { exact: true }).click();
    await expect(page).toHaveURL(/\/auth\/sign-in/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\/sign-in/);
  });

  test(
    'AUTH-NEG-11 ganti akun di tab yang sama tidak menampilkan data akun sebelumnya',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const a = await api.akun('admin');
      const page = await masuk(await api.login(a.email, a.password));
      const m = new HalamanMasuk(page);
      const menuGuru = page.locator('a[href="/dashboard/pendidik"]').first();
      await m.buka('/dashboard/pendidik');
      await expect(page.locator('main').getByText('SMP Negeri 45 Jakarta').first()).toBeVisible();
      await m.tombol(new RegExp(a.name)).click();
      await page.getByText('Keluar', { exact: true }).click();
      await expect(page).toHaveURL(/\/auth\/sign-in/);

      // Tanpa memuat ulang halaman, supaya data di memori tab masih ada.
      await m.masuk('staf.js', sandiDemo());
      await expect(page).toHaveURL(/\/dashboard$/);
      const dariServer = page.waitForResponse((r) => r.url().includes('/api/pendidik?'));
      await menuGuru.click();
      await dariServer;
      await expect(page.locator('main').getByText('SMP Negeri 45 Jakarta')).toHaveCount(0);
    }
  );

  test(
    'AUTH-POS-04 token akses diperbarui otomatis',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const s = await api.sesiBaru('staf');
      const page = await masuk({ ...s, access_token: 'kedaluwarsa' });
      let refresh = 0;
      page.on('request', (r) => {
        if (r.url().endsWith('/api/auth/refresh') && r.method() === 'POST') refresh++;
      });
      const m = new HalamanMasuk(page);
      await m.buka('/dashboard/cuti', 'Cuti');
      await expect(m.page.getByRole('table')).toBeVisible();
      expect(refresh).toBe(1);
    }
  );

  for (const [id, judul, pengguna] of [
    ['AUTH-NEG-01', 'kata sandi salah', AKUN.staf],
    ['AUTH-NEG-02', 'akun tidak terdaftar', 'tidak.ada']
  ]) {
    test(
      `${id} ${judul}`,
      { tag: id === 'AUTH-NEG-01' ? '@sanity' : '@regression' },
      async ({ page }) => {
        const m = new HalamanMasuk(page);
        await m.bukaMasuk();
        await m.masuk(pengguna, 'bukan-sandinya-1');
        await expect(m.galat).toHaveText('Nama pengguna atau kata sandi salah.');
        expect((await page.context().cookies()).map((c) => c.name)).not.toContain('access_token');
      }
    );
  }

  test('AUTH-NEG-03 isian kosong', { tag: '@regression' }, async ({ page }) => {
    let kirim = 0;
    await page.route(LOGIN, (r) => (kirim++, r.abort()));
    const m = new HalamanMasuk(page);
    await m.bukaMasuk();
    await m.tombolMasuk.click();
    await expect(page.getByText('Nama pengguna wajib diisi.')).toBeVisible();
    await expect(page.getByText('Kata sandi wajib diisi.')).toBeVisible();
    expect(kirim).toBe(0);
  });

  test('AUTH-NEG-04 akun nonaktif', { tag: '@regression' }, async ({ api, page }) => {
    const a = await api.akun('admin');
    await api.ok('admin', 'DELETE', `/api/akun/${a.id}`);
    const m = new HalamanMasuk(page);
    await m.bukaMasuk();
    await m.masuk(a.email, a.password);
    await expect(m.galat).toContainText('akun dinonaktifkan, hubungi Sudin');
  });

  test('AUTH-NEG-05 dasbor tanpa sesi', { tag: '@smoke' }, async ({ page }) => {
    await page.goto('/dashboard/cuti');
    await expect(page).toHaveURL(/\/auth\/sign-in/);
  });

  test('AUTH-NEG-06 sesi berakhir total', { tag: '@regression' }, async ({ masuk }) => {
    const page = await masuk({ access_token: 'x', refresh_token: 'y', role: 'staf_sudin' });
    await page.goto('/dashboard/cuti');
    await expect(page).toHaveURL(/sign-in\?sesi=berakhir/);
    await expect(page.getByText('Sesi berakhir. Masuk lagi untuk melanjutkan.')).toBeVisible();
  });

  test('AUTH-NEG-07 server mati saat masuk', { tag: '@regression' }, async ({ page }) => {
    await page.route(LOGIN, (r) => r.abort());
    const m = new HalamanMasuk(page);
    await m.bukaMasuk();
    await m.masuk(AKUN.staf, 'apa-saja-1');
    await expect(m.galat).toHaveText('Koneksi ke server terputus. Coba lagi.');
    await expect(m.pengguna).toHaveValue(AKUN.staf);
    await expect(m.tombolMasuk).toBeEnabled();
  });

  test('AUTH-NEG-08 server menjawab 500', { tag: '@regression' }, async ({ page }) => {
    await page.route(LOGIN, (r) =>
      r.fulfill({ status: 500, json: {}, headers: { 'Access-Control-Allow-Origin': '*' } })
    );
    const m = new HalamanMasuk(page);
    await m.bukaMasuk();
    await m.masuk(AKUN.staf, 'apa-saja-1');
    await expect(m.galat).toBeVisible();
    await expect(page).toHaveURL(/sign-in/);
  });

  test(
    'AUTH-NEG-09 dua tab memperbarui token bersamaan',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const s = await api.sesiBaru('staf');
      const satu = await masuk({ ...s, access_token: 'kedaluwarsa' });
      const dua = await satu.context().newPage();
      // Tahan kedua permintaan sampai sama-sama terkirim, supaya balapannya pasti terjadi.
      let tiba = 0;
      let lepas = () => {};
      const berdua = new Promise<void>((r) => (lepas = r));
      await satu.context().route(REFRESH, async (r) => {
        if (r.request().method() === 'POST' && ++tiba === 2) lepas();
        if (r.request().method() === 'POST') await berdua;
        await r.continue();
      });
      await Promise.all([satu.goto('/dashboard/cuti'), dua.goto('/dashboard/cuti')]);
      for (const p of [satu, dua]) await expect(p.getByRole('table')).toBeVisible();
    }
  );

  test(
    'AUTH-NEG-10 jaringan putus saat memperbarui token',
    { tag: '@regression' },
    async ({ api, masuk }) => {
      const page = await masuk({ ...(await api.sesiBaru('staf')), access_token: 'kedaluwarsa' });
      await page.route(REFRESH, (r) => r.abort());
      const gagal = page.waitForEvent('requestfailed', (r) =>
        r.url().endsWith('/api/auth/refresh')
      );
      await page.goto('/dashboard/cuti');
      await gagal;
      await expect(page.getByText(/koneksi ke server terputus/i).first()).toBeVisible();
      await expect(page).toHaveURL(/\/dashboard\/cuti/);
    }
  );

  test('AUTH-BND-01 batas panjang isian masuk', { tag: '@api' }, async ({ api }) => {
    const coba = (username: string, password: string) =>
      api.kirim(null, 'POST', '/api/auth/login', { json: { username, password } });
    expect((await coba('a'.repeat(50), 'x')).status()).toBe(401);
    expect((await coba('a', 'x'.repeat(72))).status()).toBe(401);
    for (const res of [await coba('a'.repeat(51), 'x'), await coba('a', 'x'.repeat(73))]) {
      expect(res.status()).toBe(400);
      expect(await res.text()).not.toContain('Field validation');
    }
  });

  test('AUTH-BND-02 klik ganda tombol Masuk', { tag: '@regression' }, async ({ page }) => {
    let kirim = 0;
    let lepas = () => {};
    const tahan = new Promise<void>((r) => (lepas = r));
    await page.route(LOGIN, async (r) => {
      kirim++;
      await tahan;
      await r.abort();
    });
    const m = new HalamanMasuk(page);
    await m.bukaMasuk();
    await m.pengguna.fill('a');
    await m.sandi.fill('b');
    await m.tombolMasuk.dblclick();
    await expect(m.tombol('Memeriksa…')).toBeDisabled();
    lepas();
    await expect(m.galat).toBeVisible();
    expect(kirim).toBe(1);
  });

  test('AUTH-A11Y-01 axe halaman masuk', { tag: '@regression' }, async ({ page }) => {
    const m = new HalamanMasuk(page);
    await m.bukaMasuk();
    expect(await pelanggaranAxe(page)).toEqual([]);
    await m.tombolMasuk.click();
    await expect(page.getByText('Kata sandi wajib diisi.')).toBeVisible();
    expect(await pelanggaranAxe(page)).toEqual([]);
  });

  test('AUTH-A11Y-02 masuk dengan keyboard', { tag: '@regression' }, async ({ page }) => {
    const m = new HalamanMasuk(page);
    await m.bukaMasuk();
    await m.pengguna.focus();
    await page.keyboard.type(AKUN.staf);
    await page.keyboard.press('Tab');
    await expect(m.sandi).toBeFocused();
    await page.keyboard.type(sandiDemo());
    await page.keyboard.press('Tab');
    await expect(m.tombol('Tampilkan kata sandi')).toBeFocused();
    await m.sandi.press('Enter');
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
